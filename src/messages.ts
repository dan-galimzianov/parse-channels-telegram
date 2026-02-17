import { TelegramClient, Api } from "telegram";
import { CollectedUser } from "./types.js";
import { cutoffTimestamp } from "./utils.js";

export async function collectUsers(
  client: TelegramClient,
  entity: Api.Channel,
  days: number
): Promise<Map<string, CollectedUser>> {
  const users = new Map<string, CollectedUser>();
  const cutoff = cutoffTimestamp(days);
  let count = 0;

  console.log(`Collecting messages from the last ${days} days...`);

  for await (const message of client.iterMessages(entity, {
    waitTime: 1,
  })) {
    if (message.date < cutoff) {
      break;
    }

    count++;
    if (count % 500 === 0) {
      console.log(`  processed ${count} messages, found ${users.size} unique users`);
    }

    // Skip service messages
    if (message instanceof Api.MessageService) {
      continue;
    }

    // Skip messages from the channel itself (PeerChannel)
    if (message.fromId instanceof Api.PeerChannel) {
      continue;
    }

    if (!(message.fromId instanceof Api.PeerUser)) {
      continue;
    }

    const userId = message.fromId.userId.toString();

    const existing = users.get(userId);
    if (existing) {
      existing.messageCount++;
      continue;
    }

    // Extract basic info from message sender
    let firstName = "";
    let lastName = "";
    let username = "";

    if (message.sender && "firstName" in message.sender) {
      const sender = message.sender as Api.User;
      firstName = sender.firstName || "";
      lastName = sender.lastName || "";
      username = sender.username || "";
    }

    users.set(userId, {
      id: userId,
      firstName,
      lastName,
      username,
      messageCount: 1,
    });
  }

  console.log(
    `Done: ${count} messages, ${users.size} unique users`
  );

  return users;
}
