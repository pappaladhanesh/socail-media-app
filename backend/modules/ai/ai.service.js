import Anthropic from '@anthropic-ai/sdk';
import { redis } from '../../config/redis.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const callClaude = async ({ system, user: userPrompt, maxTokens = 500, cacheKey = null }) => {
  if (cacheKey) {
    const cached = await redis.get(cacheKey).catch(() => null);
    if (cached) return JSON.parse(cached);
  }
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514', max_tokens: maxTokens, system,
    messages: [{ role: 'user', content: userPrompt }],
  });
  const text = response.content[0]?.text ?? '';
  let parsed;
  try { parsed = JSON.parse(text.replace(/\`\`\`json\n?/g,'').replace(/\`\`\`\n?/g,'').trim()); }
  catch { logger.error('Claude parse failed:', text); throw new ApiError(500, 'AI response could not be parsed'); }
  if (cacheKey) await redis.setex(cacheKey, 300, JSON.stringify(parsed)).catch(() => {});
  return parsed;
};

export const generateCaption = async (userId, { context, tone = 'engaging' }) => {
  const cacheKey = \`ai:caption:\${Buffer.from(context||'').toString('base64').slice(0,40)}:\${tone}\`;
  return callClaude({
    cacheKey,
    system: 'You are a social media copywriter. Respond ONLY with valid JSON. Shape: {"captions":[{"text":string,"tone":string,"hashtags":string[]}]}',
    user: \`Generate 3 caption variations. Context: "\${(context||'').slice(0,300)}". Tone: \${tone}. Under 240 chars each. 3-5 hashtags. JSON only.\`,
    maxTokens: 600,
  });
};

export const suggestHashtags = async (userId, { content }) => {
  if (!content?.trim()) throw new ApiError(400, 'Content is required');
  const cacheKey = \`ai:hashtags:\${Buffer.from(content.slice(0,100)).toString('base64')}\`;
  return callClaude({
    cacheKey,
    system: 'You are a social media SEO expert. Respond ONLY with valid JSON. Shape: {"hashtags":string[],"categories":{"trending":string[],"niche":string[],"broad":string[]}}',
    user: \`Suggest hashtags for: "\${content.slice(0,300)}". 5-7 per category. No # prefix. JSON only.\`,
    maxTokens: 400,
  });
};

export const detectToxicity = async (commentText) => {
  if (!commentText?.trim()) return { isToxic: false, score: 0, reason: null };
  return callClaude({
    system: 'You are a content moderation AI. Respond ONLY with valid JSON. Shape: {"isToxic":boolean,"score":number,"categories":string[],"reason":string|null}. score: 0.0-1.0.',
    user: \`Analyze toxicity: "\${commentText.slice(0,500)}". JSON only.\`,
    maxTokens: 200,
  });
};

export const analyzePost = async (content) => {
  return callClaude({
    system: 'You are a social media analytics expert. Respond ONLY with valid JSON. Shape: {"sentiment":string,"readability":string,"estimatedEngagement":string,"improvements":string[],"bestTimeToPost":string}',
    user: \`Analyze: "\${content.slice(0,400)}". JSON only.\`,
    maxTokens: 400,
  });
};
