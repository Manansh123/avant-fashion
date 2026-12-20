// Calls the Groq LLM API for two features: trend styling tips and outfit pairing logic.
// Automatically tries multiple fallback models and falls back to a safe hardcoded outfit if Groq is unavailable.

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.6-27b'];

function buildHardcodedFallback(input) {
    const { item, color, fabric, aesthetic, occasion, weather, footwear } = input;

    const neutralBottom = 'Straight Fit Pants';
    const neutralFootwear = footwear || 'White Sneakers';
    const neutralAcc = 'Minimal watch, Simple chain';

    const outfitDescription = `${color} ${fabric || ''} ${item} paired with ${neutralBottom}`.trim();
    const imagePrompt = `High fashion editorial lookbook photography. Complete outfit: ${outfitDescription}. Footwear: ${neutralFootwear}. Accessories: ${neutralAcc}. Style aesthetic: ${aesthetic || 'modern minimal'}. Occasion: ${occasion || 'street style'}. Weather: ${weather || 'clear'}. Clean white studio background, full body shot, sharp clothing detail, vertical 3:4 portrait, no face.`;

    console.log('⚠ Using minimal hardcoded fallback (Groq unavailable)');

    return {
        success: true,
        imagePrompt,
        caption: `${color} ${item} styled for ${aesthetic || 'the occasion'}.`,
        shoppingItems: [`${color} ${item}`, neutralBottom, neutralFootwear].filter(Boolean),
        pairingDetails: {
            mainItem: `${color} ${item}`,
            bottom: neutralBottom,
            footwear: neutralFootwear,
            accessory: neutralAcc,
            colorLogic: 'Neutral / fallback',
            isComplete: false
        }
    };
}

async function generateTrendStyleTips(style) {
    const prompt = `You are a fashion stylist for AVANT. Give exactly 5 styling tips for the "${style}" aesthetic for 2026. Plain text only. No markdown, no bold, no asterisks. Number each tip: 1. tip text. One tip per line. Output ONLY the 5 numbered tips.`;

    for (const model of GROQ_MODELS) {
        try {
            const gRes = await fetch(GROQ_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${process.env.GROQ_API_KEY_TRENDS}`
                },
                body: JSON.stringify({
                    model,
                    messages: [{ role: 'user', content: prompt }],
                    max_tokens: 500,
                    temperature: 0.7,
                    reasoning_effort: 'low',
                    reasoning_format: 'hidden'
                })
            });
            const json = await gRes.json();
            if (json?.error) {
                if (json.error.message?.includes('decommissioned')) {
                    console.warn(`⚠ ${model} decommissioned`);
                    continue;
                }
                console.warn(`⚠ ${model}: ${json.error.message}`);
                continue;
            }
            const text = json.choices?.[0]?.message?.content || '';
            if (text.trim().length > 10) {
                console.log(`✅ Trend tips (${model}) success`);
                return { success: true, text };
            }
        } catch (err) {
            console.warn(`⚠ ${model} failed:`, err.message);
        }
    }

    console.error('❌ All Groq models failed for trend tips');
    return null;
}

async function generateOutfitPairing(input) {
    const { item, color, fabric, aesthetic, occasion, weather, footwear, gender, additionalDetails } = input;

    if (!process.env.GROQ_API_KEY_OUTFIT) {
        console.warn('⚠ GROQ_API_KEY_OUTFIT missing, using hardcoded fallback');
        return buildHardcodedFallback(input);
    }

    const genderNorm = (gender || 'unisex').toLowerCase().trim();
    const isUnisex = genderNorm === 'unisex';
    console.log(`🎯 Outfit request — gender received: "${gender}" → normalized: "${genderNorm}" → path: ${isUnisex ? 'DUAL (unisex)' : 'SINGLE (' + genderNorm + ')'}`);
    const garmentDesc = `${color} ${fabric || ''} ${item}`.replace(/\s+/g, ' ').trim();

    const sysPrompt = isUnisex
        ? `You are a fashion stylist AI. The user's main garment is: "${garmentDesc}". This EXACT garment is worn by BOTH models — identical color, identical fabric, identical print/pattern, identical fit. Design TWO pairings around this same garment: one for a male model, one for a female model. Each model's bottom/footwear/accessories are chosen INDEPENDENTLY — they can end up the same or different, whichever genuinely fits best. Do not force a difference and do not force sameness.

CRITICAL for imagePrompt: use the EXACT SAME words for the garment's color/fabric/pattern in both model descriptions — do not use synonyms or reinterpret the color (e.g. if user said "Mint Green", write "Mint Green" both times, never "teal" for one and "forest green" for the other). Any color/pattern drift between the two models is a failure.

CRITICAL for fabric: never just name the fabric — describe its visual TEXTURE, DRAPE, and SHEEN so it looks visually distinct in the image. Examples: Georgette → "flowing sheer georgette with soft, light drape and subtle crinkle texture"; Nylon → "smooth glossy nylon with a slight synthetic sheen and technical finish"; Silk → "lustrous silk with a smooth liquid sheen and fluid drape"; Cotton → "structured matte cotton with a natural woven texture"; Denim → "sturdy denim with visible twill weave and slight stiffness"; Linen → "textured linen with a relaxed, slightly wrinkled matte finish"; Leather → "smooth leather with visible sheen and structured stiffness". Match the given fabric to its real-world texture, don't default everything to a plain/cotton look.

Output ONLY valid JSON, no prose, no markdown fences:
{
  "male":   { "bottom": "string or null", "footwear": "string", "accessories": "2-3 items, comma separated" },
  "female": { "bottom": "string or null", "footwear": "string", "accessories": "2-3 items, comma separated" },
  "contrastColor": "string or null",
  "caption": "1-2 line stylist caption mentioning both looks",
  "imagePrompt": "MAX 550 characters. FULL ready-to-use fashion editorial image generation prompt. Two models standing side by side, one male one female, BOTH wearing the exact same ${garmentDesc} — same color words used for both, no variation. Each with their own bottom/footwear/accessories as specified above. Style aesthetic, occasion, weather mood included. End with: clean white studio background, full body shot, sharp clothing detail, no face visible."
}`
        : `You are a fashion stylist AI. Given user's clothing pick, design a complete complementary outfit and output ONLY valid JSON, no prose, no markdown fences:
{
  "bottom": "string or null (null if item is already complete like Saree/Dress/Co-ord)",
  "footwear": "string",
  "accessories": "2-3 items, comma separated",
  "contrastColor": "string or null",
  "caption": "1-2 line stylist caption for the user",
  "imagePrompt": "MAX 550 characters. FULL ready-to-use fashion editorial image generation prompt. Must include: garment, fabric, color, paired bottom (if any), footwear, accessories, aesthetic, occasion, weather mood. End with: clean white studio background, full body shot, sharp clothing detail, vertical 3:4 portrait, no face visible."
}

The garment (item, color, fabric) is FIXED regardless of gender — pair normally for a ${genderNorm} presentation.

CRITICAL for fabric: never just name the fabric — describe its visual TEXTURE, DRAPE, and SHEEN in the imagePrompt so it looks visually distinct in the image. Examples: Georgette → "flowing sheer georgette with soft, light drape and subtle crinkle texture"; Nylon → "smooth glossy nylon with a slight synthetic sheen and technical finish"; Silk → "lustrous silk with a smooth liquid sheen and fluid drape"; Cotton → "structured matte cotton with a natural woven texture"; Denim → "sturdy denim with visible twill weave and slight stiffness"; Linen → "textured linen with a relaxed, slightly wrinkled matte finish"; Leather → "smooth leather with visible sheen and structured stiffness". Match the given fabric to its real-world texture, don't default everything to a plain/cotton look.`;

    const userMsg = `item:${item}, color:${color}, fabric:${fabric}, aesthetic:${aesthetic}, occasion:${occasion}, weather:${weather}, footwear:${footwear || 'suggest one'}, gender:${genderNorm}, notes:${additionalDetails || 'none'}`;

    for (const model of GROQ_MODELS) {
        let timeout;
        try {
            const controller = new AbortController();
            timeout = setTimeout(() => controller.abort(), 8000); // 8s cap per model

            const gRes = await fetch(GROQ_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${process.env.GROQ_API_KEY_OUTFIT}`
                },
                body: JSON.stringify({
                    model,
                    messages: [{ role: 'system', content: sysPrompt }, { role: 'user', content: userMsg }],
                    max_tokens: 900,
                    temperature: 0.8,
                    reasoning_effort: 'low',
                    reasoning_format: 'hidden'
                }),
                signal: controller.signal
            });
            clearTimeout(timeout);

            const json = await gRes.json();
            if (json?.error) {
                console.warn(`⚠ ${model}: ${json.error.message}`);
                continue;
            }

            const raw = json.choices?.[0]?.message?.content || '';
            const match = raw.match(/\{[\s\S]*\}/);
            if (!match) {
                console.warn(`⚠ ${model}: no JSON in response`);
                continue;
            }

            const parsed = JSON.parse(match[0]);
            if (!parsed.imagePrompt) {
                console.warn(`⚠ ${model}: missing imagePrompt`);
                continue;
            }

            console.log(`✅ Groq (${model}) generated outfit pairing`);

            if (isUnisex) {
                if (!parsed.male || !parsed.female) {
                    console.warn(`⚠ ${model}: missing male/female pairing`);
                    continue;
                }
                console.log('🧪 Debug — unisex dual pairing | male:', parsed.male, '| female:', parsed.female);
                return {
                    success: true,
                    imagePrompt: parsed.imagePrompt,
                    caption: parsed.caption || `${color} ${item} styled two ways for ${aesthetic || 'the occasion'}.`,
                    shoppingItems: [
                        `${color} ${item}`,
                        parsed.male.bottom, parsed.male.footwear,
                        parsed.female.bottom, parsed.female.footwear,
                        ...(parsed.male.accessories?.split(',').map(a => a.trim()).filter(Boolean) || []),
                        ...(parsed.female.accessories?.split(',').map(a => a.trim()).filter(Boolean) || [])
                    ].filter(Boolean),
                    pairingDetails: {
                        mainItem: `${color} ${item}`,
                        male: parsed.male,
                        female: parsed.female,
                        colorLogic: parsed.contrastColor ? `${color} × ${parsed.contrastColor}` : 'Monochrome / complete',
                        isComplete: !parsed.male.bottom && !parsed.female.bottom
                    }
                };
            }

            console.log('🧪 Debug — gender:', genderNorm, '| bottom:', parsed.bottom, '| footwear:', parsed.footwear, '| accessories:', parsed.accessories);
            return {
                success: true,
                imagePrompt: parsed.imagePrompt,
                caption: parsed.caption || `${color} ${item} styled for ${aesthetic || 'the occasion'}.`,
                shoppingItems: [
                    `${color} ${item}`,
                    parsed.bottom,
                    parsed.footwear,
                    ...(parsed.accessories?.split(',').map(a => a.trim()).filter(Boolean) || [])
                ].filter(Boolean),
                pairingDetails: {
                    mainItem: `${color} ${item}`,
                    bottom: parsed.bottom || 'Complete outfit',
                    footwear: parsed.footwear,
                    accessory: parsed.accessories,
                    colorLogic: parsed.contrastColor ? `${color} × ${parsed.contrastColor}` : 'Monochrome / complete',
                    isComplete: !parsed.bottom
                }
            };
        } catch (err) {
            if (timeout) clearTimeout(timeout);
            console.warn(`⚠ ${model} failed:`, err.message);
        }
    }

    console.error('❌ All Groq models failed, falling back to hardcoded sheet');
    return buildHardcodedFallback(input);
}

module.exports = {
    generateTrendStyleTips,
    generateOutfitPairing,
    buildHardcodedFallback
};
