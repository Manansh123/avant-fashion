// Runs AI virtual try-on via the Hugging Face IDM-VTON Gradio Space.
// Uses a longer connect timeout (30s instead of Node's 10s default) and retries so slow connections to Hugging Face don't fail with "Space metadata could not be loaded".

const https = require('https');
const sharp = require('sharp');
const { Agent, fetch: undiciFetch, FormData: UndiciFormData } = require('undici');
const { describeGarment } = require('./gemini.service');
const { uploadToCloudinary } = require('./cloudinary.service');

const IDM_VTON_SPACE = 'yisol/IDM-VTON';
const IDM_VTON_FALLBACK_URL = 'https://yisol-idm-vton.hf.space';

// Hugging Face connections can occasionally take >10s, which trips Node fetch's default 10s connect timeout.
const hfAgent = new Agent({
    connect: { timeout: 30000 },
    headersTimeout: 60000,
    bodyTimeout: 120000
});

// Node's built-in FormData isn't recognized by npm undici's fetch, so convert it explicitly (preserving filenames & MIME types).
async function toUndiciFormData(formData) {
    const converted = new UndiciFormData();
    for (const [key, value] of formData.entries()) {
        if (value && typeof value === 'object' && typeof value.arrayBuffer === 'function') {
            const buf = Buffer.from(await value.arrayBuffer());
            converted.append(
                key,
                new Blob([buf], { type: value.type || 'application/octet-stream' }),
                value.name || 'file'
            );
        } else {
            converted.append(key, value);
        }
    }
    return converted;
}

// Converts Node's built-in Request / FormData / Headers to plain forms that npm undici's fetch always understands.
async function callUndiciWithTimeout(input, init) {
    let target = input;
    let opts = init ? { ...init } : {};

    if (input instanceof Request) {
        const mergedHeaders = new Headers(input.headers);
        if (opts.headers) {
            new Headers(opts.headers).forEach((val, key) => mergedHeaders.set(key, val));
        }
        target = input.url;
        const body = opts.body !== undefined
            ? opts.body
            : (input.body !== null ? Buffer.from(await input.arrayBuffer()) : undefined);
        opts = {
            ...opts,
            method: opts.method || input.method,
            headers: Object.fromEntries(mergedHeaders.entries()),
            signal: opts.signal || input.signal,
            ...(body !== undefined ? { body } : {})
        };
    } else if (opts.headers instanceof Headers) {
        opts.headers = Object.fromEntries(opts.headers.entries());
    }

    if (opts.body instanceof FormData) {
        opts.body = await toUndiciFormData(opts.body);
    }

    return undiciFetch(target, { ...opts, dispatcher: hfAgent });
}

let isHfFetchPatched = false;
function ensureExtendedHfFetch() {
    if (isHfFetchPatched) return;
    const nativeFetch = globalThis.fetch;

    globalThis.fetch = (input, init) => {
        const urlStr = typeof input === 'string'
            ? input
            : input instanceof URL
                ? input.href
                : input?.url || '';

        if (urlStr.includes('huggingface.co') || urlStr.includes('.hf.space')) {
            return callUndiciWithTimeout(input, init);
        }
        return nativeFetch(input, init);
    };

    isHfFetchPatched = true;
}

function fetchImageBuffer(url) {
    return new Promise((resolve, reject) => {
        https.get(url, (r) => {
            if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) {
                return resolve(fetchImageBuffer(r.headers.location));
            }
            if (r.statusCode >= 400) {
                return reject(new Error(`Failed to fetch image (status ${r.statusCode})`));
            }
            const chunks = [];
            r.on('data', c => chunks.push(c));
            r.on('end', () => resolve(Buffer.concat(chunks)));
        }).on('error', reject);
    });
}

async function resolveSpaceHostUrl(token) {
    try {
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await undiciFetch(`https://huggingface.co/api/spaces/${IDM_VTON_SPACE}/host`, {
            headers,
            dispatcher: hfAgent,
            signal: AbortSignal.timeout(30000)
        });
        if (!res.ok) return IDM_VTON_FALLBACK_URL;
        const data = await res.json();
        return data?.host || IDM_VTON_FALLBACK_URL;
    } catch (err) {
        console.warn('⚠ HF host lookup failed, using direct URL fallback:', err.message);
        return IDM_VTON_FALLBACK_URL;
    }
}

async function connectToTryOnSpace(Client, token) {
    ensureExtendedHfFetch();

    const options = { token: token || undefined };
    const maxAttempts = 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            console.log(`🔌 Connecting to IDM-VTON (attempt ${attempt}/${maxAttempts})...`);
            return await Client.connect(IDM_VTON_SPACE, options);
        } catch (err) {
            console.warn(`⚠ IDM-VTON connect attempt ${attempt} failed:`, err.message);
            if (attempt < maxAttempts) {
                await new Promise(r => setTimeout(r, 1500));
            }
        }
    }

    // Fallback: skip the Space ID lookup and connect directly to the *.hf.space URL.
    const directUrl = await resolveSpaceHostUrl(token);
    console.log(`🔌 Connecting directly to IDM-VTON host: ${directUrl}`);
    return Client.connect(directUrl, options);
}

async function runVirtualTryOn({ photoBuffer, garmentBuffer, garmentMime }) {
    const t0 = Date.now();

    // Run garment tagging, Hugging Face connection, and image resizing in parallel to cut total wait time.
    // IDM-VTON works at 768x1024 internally, so resizing shrinks uploads dramatically with zero quality loss.
    const [garmentDes, { Client }, personPng, garmentPng] = await Promise.all([
        describeGarment(garmentBuffer, garmentMime),
        import('@gradio/client'),
        sharp(photoBuffer).rotate().resize(768, 1024, { fit: 'inside', withoutEnlargement: true }).png().toBuffer(),
        sharp(garmentBuffer).rotate().resize(768, 1024, { fit: 'inside', withoutEnlargement: true }).png().toBuffer()
    ]);

    console.log(`🧥 Garment description (${Date.now() - t0}ms):`, garmentDes);
    console.log(`📐 Resized PNGs — person: ${Math.round(personPng.length / 1024)}KB, garment: ${Math.round(garmentPng.length / 1024)}KB`);

    const client = await connectToTryOnSpace(Client, process.env.HF_TOKEN);

    const personBlob = new Blob([personPng], { type: 'image/png' });
    const garmentBlob = new Blob([garmentPng], { type: 'image/png' });

    console.log(`🎨 Running try-on (${Date.now() - t0}ms elapsed)...`);
    const tryonPromise = client.predict('/tryon', {
        dict: { background: personBlob, layers: [], composite: null },
        garm_img: garmentBlob,
        garment_des: garmentDes,
        is_checked: true,
        is_checked_crop: false,
        denoise_steps: 20,
        seed: Math.floor(Math.random() * 999999)
    });

    let timeoutId;
    const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(
            () => reject(new Error('IDM-VTON took too long to respond (over 120s) — the free queue may be overloaded. Please retry.')),
            120000
        );
    });

    let result;
    try {
        result = await Promise.race([tryonPromise, timeoutPromise]);
    } finally {
        clearTimeout(timeoutId);
    }

    console.log(`🔍 IDM-VTON completed in ${Date.now() - t0}ms:`, JSON.stringify(result.data).slice(0, 300));

    const outputImage = result.data?.[0];
    let resultBuffer;

    if (outputImage?.url) {
        resultBuffer = await fetchImageBuffer(outputImage.url);
    } else if (typeof outputImage === 'string' && outputImage.startsWith('http')) {
        resultBuffer = await fetchImageBuffer(outputImage);
    } else {
        console.error('❌ Unexpected IDM-VTON response shape:', outputImage);
        throw new Error('Could not read the result image from IDM-VTON.');
    }

    const cloudResult = await uploadToCloudinary(resultBuffer, 'tryon');
    console.log(`✅ Try-on finished & uploaded in ${Date.now() - t0}ms`);
    return cloudResult.secure_url;
}

module.exports = {
    fetchImageBuffer,
    connectToTryOnSpace,
    runVirtualTryOn
};
