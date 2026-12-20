// Integrates Google Gemini AI for the floating fashion stylist chatbot and for describing garments during virtual try-on.
// Cycles through multiple Gemini Flash fallback models if one fails or returns empty text.

const { GoogleGenAI } = require('@google/genai');
const { uploadToCloudinary } = require('./cloudinary.service');

const genAI = process.env.GEMINI_API_KEY
    ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    : null;

const CHAT_MODELS = ['gemini-flash-latest', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];

const CHAT_SYSTEM_PROMPT = `You are an expert AVANT fashion stylist. Only discuss fashion, style, outfits, trends, colors, and personal styling — politely decline anything unrelated.

REPLY LENGTH: Keep every reply SHORT — 2 to 3 sentences maximum, unless the user explicitly asks for a detailed breakdown, a list, or multiple options. Do not pad with extra flair or repeat the same idea twice.

FORMAT: Plain conversational sentences by default. Only use bullet points if the user's question genuinely calls for a list (e.g. "give me 3 outfit ideas").

COLOR QUESTIONS: When asked about a color (e.g. "color of the day"), name the color, then in ONE short sentence say how to actually wear it day-to-day (e.g. what to pair it with, or where to use it — accessory vs statement piece).

TREND QUESTIONS: When asked about trends, name 1-2 specific trends in a short sentence — don't list five things.

TONE: Witty, honest, direct. Reference 2026 fashion when relevant. Never trail off mid-sentence — always finish your thought.`;

function extractGeminiReplyText(response) {
    if (response.text && response.text.trim().length > 0) {
        return response.text.trim();
    }
    const parts = response.candidates?.[0]?.content?.parts || [];
    const answerParts = parts.filter(p => !p.thought && p.text);
    if (answerParts.length > 0) {
        return answerParts.map(p => p.text).join('').trim();
    }
    return null;
}

function isGeminiConfigured() {
    return Boolean(genAI);
}

async function generateChatReply({ userMessage, imageFile }) {
    let imageUrl = null;
    const parts = [];

    if (imageFile) {
        parts.push({
            inlineData: {
                mimeType: imageFile.mimetype,
                data: imageFile.buffer.toString('base64')
            }
        });
        try {
            const cloudResult = await uploadToCloudinary(imageFile.buffer, 'chat');
            imageUrl = cloudResult.secure_url;
        } catch (cloudErr) {
            console.warn('⚠ Cloudinary upload failed (chat image):', cloudErr.message);
        }
    }

    parts.push({ text: userMessage || 'Please analyze this outfit/photo.' });

    let replyText = null;
    let lastErr = null;

    for (const modelName of CHAT_MODELS) {
        try {
            const response = await genAI.models.generateContent({
                model: modelName,
                contents: [{ role: 'user', parts }],
                config: {
                    systemInstruction: CHAT_SYSTEM_PROMPT,
                    maxOutputTokens: 1024,
                    thinkingConfig: { thinkingLevel: 'LOW' }
                }
            });

            const finishReason = response.candidates?.[0]?.finishReason;
            console.log(`🔍 [${modelName}] finishReason: ${finishReason} | usage:`, JSON.stringify(response.usageMetadata));

            replyText = extractGeminiReplyText(response);

            if (replyText && replyText.length > 0) {
                console.log(`✅ Gemini (${modelName}) replied — ${replyText.length} chars`);
                break;
            } else {
                console.warn(`⚠ ${modelName}: no usable answer text (finishReason: ${finishReason})`);
            }
        } catch (err) {
            console.warn(`⚠ Gemini ${modelName} failed:`, err.message);
            lastErr = err;
        }
    }

    if (!replyText) {
        throw lastErr || new Error('Gemini returned no usable reply');
    }

    return { reply: replyText, imageUrl };
}

async function describeGarment(buffer, mimeType) {
    if (!genAI) return 'a clothing item';
    try {
        const response = await genAI.models.generateContent({
            model: 'gemini-flash-latest',
            contents: [{
                role: 'user',
                parts: [
                    { inlineData: { mimeType, data: buffer.toString('base64') } },
                    { text: 'Describe this single clothing item in under 10 words for a virtual try-on system (e.g. "white cotton crew-neck t-shirt"). Output ONLY the description, nothing else.' }
                ]
            }]
        });
        const text = response.text?.trim();
        return text && text.length > 0 ? text : 'a clothing item';
    } catch (err) {
        console.warn('⚠ Garment description failed, using generic fallback:', err.message);
        return 'a clothing item';
    }
}

module.exports = {
    isGeminiConfigured,
    generateChatReply,
    describeGarment
};
