import "dotenv/config";
import { Command } from "commander";
import { createClient } from "./client.js";
import { ensureAuthorized } from "./auth.js";
import { resolveChannel, getDiscussionGroup } from "./channel.js";
import { collectUsers } from "./messages.js";
import { fetchProfiles } from "./profiles.js";
import { createAnalyzer, analyzeOne } from "./analyzer.js";
import {
  loadExistingIds,
  ensureCsvHeader,
  appendResult,
  printOneResult,
  printSummary,
} from "./output.js";
import { CLIOptions } from "./types.js";

const program = new Command();

program
  .name("parse-channel-tg")
  .description("Parse Telegram channel users and analyze relevance with AI")
  .requiredOption("-c, --channel <channel>", "Channel username or link")
  .requiredOption("-q, --query <query>", "Search query for relevance analysis")
  .option("-d, --days <number>", "Number of days to look back", "30")
  .option("-o, --output <path>", "Output CSV file path", "results.csv")
  .option("-l, --limit <number>", "Max users to process")
  .option("--concurrency <number>", "Concurrent AI requests", "3")
  .parse();

const opts = program.opts<{
  channel: string;
  query: string;
  days: string;
  output: string;
  limit?: string;
  concurrency: string;
}>();

const options: CLIOptions = {
  channel: opts.channel,
  query: opts.query,
  days: parseInt(opts.days, 10),
  output: opts.output,
  limit: opts.limit ? parseInt(opts.limit, 10) : undefined,
  concurrency: parseInt(opts.concurrency, 10),
};

async function main() {
  const apiId = parseInt(process.env.TG_API_ID || "", 10);
  const apiHash = process.env.TG_API_HASH || "";
  const session = process.env.TG_SESSION || "";
  const anthropicKey = process.env.ANTHROPIC_API_KEY || "";

  if (!apiId || !apiHash) {
    console.error("Error: TG_API_ID and TG_API_HASH must be set in .env");
    process.exit(1);
  }

  if (!anthropicKey) {
    console.error("Error: ANTHROPIC_API_KEY must be set in .env");
    process.exit(1);
  }

  // Load existing results to skip already processed users
  const existingIds = loadExistingIds(options.output!);
  if (existingIds.size > 0) {
    console.log(`Loaded ${existingIds.size} already processed users from ${options.output}`);
  }

  // Ensure CSV file has header
  ensureCsvHeader(options.output!);

  // 1. Connect and authorize
  const client = createClient(apiId, apiHash, session);
  await client.connect();

  if (!(await client.checkAuthorization())) {
    console.log("Not authorized. Starting interactive login...");
    await ensureAuthorized(client);
  } else {
    console.log("Authorized (session restored)");
  }

  // 2. Resolve channel
  console.log(`\nResolving channel: ${options.channel}`);
  let channel = await resolveChannel(client, options.channel);
  console.log(`Found: ${channel.title} (${channel.broadcast ? "broadcast" : "supergroup"})`);

  if (channel.broadcast) {
    console.log("Broadcast channel detected, looking for discussion group...");
    const discussion = await getDiscussionGroup(client, channel);
    if (!discussion) {
      console.error(
        "This broadcast channel has no linked discussion group. Cannot collect users."
      );
      await client.disconnect();
      process.exit(1);
    }
    console.log(`Switching to discussion group: ${discussion.title}`);
    channel = discussion;
  }

  // 3. Collect messages and users
  const users = await collectUsers(client, channel, options.days);

  if (users.size === 0) {
    console.log("No users found in the specified time range.");
    await client.disconnect();
    return;
  }

  // Filter out already processed users
  for (const id of existingIds) {
    users.delete(id);
  }

  if (users.size === 0) {
    console.log("All found users are already processed.");
    await client.disconnect();
    printSummary(existingIds.size, 0);
    return;
  }

  console.log(`${users.size} new users to process`);

  // 4. Streaming pipeline: fetch profile → analyze → append to CSV immediately
  const anthropic = createAnalyzer(anthropicKey);
  let totalProcessed = existingIds.size;
  let relevantCount = 0;

  await fetchProfiles(client, users, options.limit, async (profile) => {
    const result = await analyzeOne(anthropic, profile, options.query);
    appendResult(result, options.output!);
    printOneResult(result);
    totalProcessed++;
    if (result.analysis.relevant) relevantCount++;
  });

  // Done with Telegram
  await client.disconnect();

  // Final summary
  printSummary(totalProcessed, relevantCount);
  console.log(`Results saved to ${options.output}`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
