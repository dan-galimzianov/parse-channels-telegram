import Anthropic from "@anthropic-ai/sdk";
import { UserProfile, AnalysisResult, AnalyzedUser } from "./types.js";
import { formatUsername } from "./utils.js";

export function createAnalyzer(apiKey: string) {
  return new Anthropic({ apiKey });
}

export async function analyzeOne(
  client: Anthropic,
  profile: UserProfile,
  query: string
): Promise<AnalyzedUser> {
  const tag = formatUsername(profile.username, profile.id);
  try {
    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 500,
      messages: [{ role: "user", content: buildPrompt(profile, query) }],
    });
    const text =
      response.content[0].type === "text" ? response.content[0].text : "";
    return { ...profile, analysis: parseAnalysis(text) };
  } catch (err) {
    console.log(`  Failed to analyze ${tag}: ${err}`);
    return {
      ...profile,
      analysis: {
        score: 0,
        relevant: false,
        reasoning: "Analysis failed",
        matchedAspects: [],
      },
    };
  }
}

function buildPrompt(profile: UserProfile, query: string): string {
  const parts: string[] = [];
  parts.push(`Name: ${profile.firstName} ${profile.lastName}`.trim());
  if (profile.username) parts.push(`Username: @${profile.username}`);
  if (profile.about) parts.push(`Bio: ${profile.about}`);
  if (profile.personalChannelTitle) {
    const link = profile.personalChannelUsername
      ? `https://t.me/${profile.personalChannelUsername}`
      : `channel ID ${profile.personalChannelId}`;
    parts.push(`Personal channel: "${profile.personalChannelTitle}" (${link})`);
  }
  if (profile.channelPosts.length > 0) {
    parts.push(`\nRecent posts from their personal channel (${profile.channelPosts.length} posts):`);
    for (const post of profile.channelPosts) {
      parts.push(`- ${post}`);
    }
  }
  parts.push(`\nMessages in chat: ${profile.messageCount}`);
  parts.push(`Premium: ${profile.premium ? "yes" : "no"}`);
  parts.push(`Bot: ${profile.bot ? "yes" : "no"}`);

  return `You are evaluating a Telegram user's profile for relevance to a specific search query.

Search query: "${query}"

User profile:
${parts.join("\n")}

Analyze how relevant this user is to the search query. Consider:
- Their bio/about text
- Their name and username
- Their personal channel name and posts (topics, expertise, interests)
- Activity level (message count)
- Any indirect signals

Scoring scale:
- 0-19: No relevance
- 20-49: Weak relevance (tangential connection)
- 50-79: Medium relevance (some matching aspects)
- 80-100: Strong relevance (clear match)

Respond with ONLY valid JSON, no markdown:
{"score": <number>, "relevant": <boolean>, "reasoning": "<brief explanation>", "matchedAspects": ["<aspect1>", "<aspect2>"]}

Where relevant = true if score >= 50.`;
}

function parseAnalysis(text: string): AnalysisResult {
  const cleaned = text.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    return {
      score: Number(parsed.score) || 0,
      relevant: parsed.score >= 50,
      reasoning: String(parsed.reasoning || ""),
      matchedAspects: Array.isArray(parsed.matchedAspects)
        ? parsed.matchedAspects.map(String)
        : [],
    };
  } catch {
    return {
      score: 0,
      relevant: false,
      reasoning: "Failed to parse AI response",
      matchedAspects: [],
    };
  }
}

