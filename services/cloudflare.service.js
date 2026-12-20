// Generates editorial outfit images using Cloudflare Workers AI (flux-1-schnell model).
// Trims overly long prompts safely and retries up to 3 times if a request fails or times out.

const https = require('https');

function buildImagePrompt({ prompt, gender, mode }) {
    const genderRaw = (gender || '').toLowerCase().trim();
    const modeNorm = (mode || '').toLowerCase().trim();
    const genderTerm = genderRaw === 'men' || genderRaw === 'male' ? 'male'
        : genderRaw === 'women' || genderRaw === 'female' ? 'female'
            : 'person';

    let finalPrompt = modeNorm === 'product'
        ? `e-commerce product photography, ${prompt}, single garment flat lay or on invisible mannequin, plain white background, studio lighting, sharp detail, no person, no model, no text, no logo, no watermark`
        : genderTerm === 'person' && genderRaw === 'unisex'
            ? `fashion editorial photography, ${prompt}, clean white studio background, vertical portrait, no face`
            : `solo portrait, exactly ONE ${genderTerm} model, no other people in frame, single person only, fashion editorial photography, full body shot, ${prompt}, clean white studio background, vertical portrait, no face`;

    // flux-1-schnell rejects very long prompts, so trim safely at a word boundary.
    const MAX_PROMPT_LEN = 900;
    if (finalPrompt.length > MAX_PROMPT_LEN) {
        finalPrompt = finalPrompt.slice(0, MAX_PROMPT_LEN);
        finalPrompt = finalPrompt.slice(0, finalPrompt.lastIndexOf(' '));
    }

    return finalPrompt;
}

function callCloudflareImage(cfBody, options, attempt, maxAttempts, onDone) {
    console.log(`☁️ Cloudflare attempt ${attempt}/${maxAttempts}...`);

    const cfReq = https.request(options, (cfRes) => {
        const chunks = [];
        cfRes.on('data', c => chunks.push(c));
        cfRes.on('end', () => {
            const buf = Buffer.concat(chunks);
            const ct = cfRes.headers['content-type'] || '';

            console.log(`📊 CF Status: ${cfRes.statusCode} | Content-Type: ${ct}`);

            if (cfRes.statusCode === 200 && ct.startsWith('image/')) {
                console.log('✅ Cloudflare direct image! Bytes:', buf.length);
                return onDone(null, { buffer: buf, contentType: ct });
            }

            if (cfRes.statusCode === 200) {
                try {
                    const json = JSON.parse(buf.toString());
                    if (json.result?.image) {
                        const imgBuf = Buffer.from(json.result.image, 'base64');
                        console.log('✅ Cloudflare base64 image! Bytes:', imgBuf.length);
                        return onDone(null, { buffer: imgBuf, contentType: 'image/png' });
                    }
                } catch (e) { /* fall through to retry */ }
            }

            console.error('❌ CF Error:', buf.toString().slice(0, 300));

            if (attempt < maxAttempts) {
                return callCloudflareImage(cfBody, options, attempt + 1, maxAttempts, onDone);
            }
            onDone(new Error('Image generation failed after multiple attempts'));
        });
    });

    cfReq.on('error', (e) => {
        console.error('❌ CF request error:', e.message);
        if (attempt < maxAttempts) {
            callCloudflareImage(cfBody, options, attempt + 1, maxAttempts, onDone);
        } else {
            onDone(e);
        }
    });

    cfReq.setTimeout(60000, () => {
        cfReq.destroy();
        console.error('❌ CF timeout');
        if (attempt < maxAttempts) {
            callCloudflareImage(cfBody, options, attempt + 1, maxAttempts, onDone);
        } else {
            onDone(new Error('Image generation timed out after multiple attempts'));
        }
    });

    cfReq.write(cfBody);
    cfReq.end();
}

function generateOutfitImage({ prompt, gender, mode }) {
    const finalPrompt = buildImagePrompt({ prompt, gender, mode });
    console.log('☁️ Cloudflare Workers AI call...');
    console.log(`📝 Prompt (${finalPrompt.length} chars):`, finalPrompt);

    const CF_TOKEN = process.env.CF_TOKEN;
    const CF_ACCOUNT = process.env.CF_ACCOUNT_ID;

    const cfBody = JSON.stringify({ prompt: finalPrompt });
    const options = {
        hostname: 'api.cloudflare.com',
        path: `/client/v4/accounts/${CF_ACCOUNT}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${CF_TOKEN}`,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(cfBody)
        }
    };

    return new Promise((resolve, reject) => {
        callCloudflareImage(cfBody, options, 1, 3, (err, result) => {
            if (err) reject(err);
            else resolve(result);
        });
    });
}

module.exports = { generateOutfitImage, buildImagePrompt };
