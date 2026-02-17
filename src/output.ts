import fs from "fs";
import { AnalyzedUser } from "./types.js";
import { formatUsername } from "./utils.js";

const CSV_COLUMNS = [
  "id",
  "username",
  "firstName",
  "lastName",
  "about",
  "personalChannel",
  "messageCount",
  "score",
  "relevant",
  "reasoning",
  "matchedAspects",
] as const;

function escapeCsv(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function userToCsvRow(user: AnalyzedUser): string {
  const channel = user.personalChannelUsername
    ? `https://t.me/${user.personalChannelUsername}`
    : user.personalChannelTitle || "";

  const values = [
    user.id,
    user.username ? `@${user.username}` : "",
    user.firstName,
    user.lastName,
    user.about,
    channel,
    String(user.messageCount),
    String(user.analysis.score),
    String(user.analysis.relevant),
    user.analysis.reasoning,
    user.analysis.matchedAspects.join("; "),
  ];

  return values.map(escapeCsv).join(",");
}

export function loadExistingIds(outputPath: string): Set<string> {
  if (!fs.existsSync(outputPath)) return new Set();
  try {
    const raw = fs.readFileSync(outputPath, "utf-8");
    const lines = raw.split("\n").filter((l) => l.trim());
    // Skip header, extract first column (id)
    const ids = new Set<string>();
    for (let i = 1; i < lines.length; i++) {
      const match = lines[i].match(/^([^,]+)/);
      if (match) ids.add(match[1]);
    }
    return ids;
  } catch {
    return new Set();
  }
}

export function ensureCsvHeader(outputPath: string): void {
  if (!fs.existsSync(outputPath)) {
    fs.writeFileSync(outputPath, CSV_COLUMNS.join(",") + "\n");
  }
}

export function appendResult(user: AnalyzedUser, outputPath: string): void {
  fs.appendFileSync(outputPath, userToCsvRow(user) + "\n");
}

export function printOneResult(user: AnalyzedUser): void {
  const tag = formatUsername(user.username, user.id);
  const name = `${user.firstName} ${user.lastName}`.trim();
  const channel = user.personalChannelUsername
    ? `t.me/${user.personalChannelUsername}`
    : user.personalChannelTitle || "-";

  if (user.analysis.relevant) {
    console.log(`  ✓ [${user.analysis.score}] ${tag} — ${name}`);
    if (user.about) {
      console.log(`       Bio: ${user.about.slice(0, 120)}`);
    }
    console.log(`       Channel: ${channel}`);
    console.log(`       Reasoning: ${user.analysis.reasoning}`);
  } else {
    console.log(`    [${user.analysis.score}] ${tag} — ${name} (not relevant)`);
  }
}

export function printSummary(total: number, relevant: number): void {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`TOTAL: ${relevant} relevant / ${total} processed`);
  console.log(`${"=".repeat(60)}`);
}
