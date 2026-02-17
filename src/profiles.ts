import { TelegramClient, Api } from "telegram";
import bigInt from "big-integer";
import { CollectedUser, UserProfile } from "./types.js";
import { delay, formatUsername } from "./utils.js";

export async function fetchProfiles(
  client: TelegramClient,
  users: Map<string, CollectedUser>,
  limit: number | undefined,
  onProfile: (profile: UserProfile) => Promise<void>
): Promise<void> {
  // Sort by message count descending
  const sorted = [...users.values()].sort(
    (a, b) => b.messageCount - a.messageCount
  );
  const toProcess = limit ? sorted.slice(0, limit) : sorted;

  console.log(`Fetching profiles for ${toProcess.length} users...`);

  for (let i = 0; i < toProcess.length; i++) {
    const user = toProcess[i];
    const tag = formatUsername(user.username, user.id);

    try {
      const inputUser = new Api.InputUser({
        userId: bigInt(user.id),
        accessHash: bigInt.zero,
      });

      // Try to get access hash from entity
      try {
        const entity = await client.getEntity(
          user.username || Number(user.id)
        );
        if (entity instanceof Api.User && entity.accessHash) {
          inputUser.accessHash = entity.accessHash;
        }
      } catch {
        // Will try with zero access hash
      }

      const result = await client.invoke(
        new Api.users.GetFullUser({ id: inputUser })
      );

      const fullUser = result.fullUser;
      const userObj = result.users[0] as Api.User;

      let personalChannelId = "";
      let personalChannelUsername = "";
      let personalChannelTitle = "";

      if (fullUser.personalChannelId) {
        personalChannelId = fullUser.personalChannelId.toString();
        const ch = result.chats.find(
          (c) =>
            "id" in c && c.id.equals(fullUser.personalChannelId!)
        );
        if (ch && "username" in ch) {
          personalChannelUsername = (ch as Api.Channel).username || "";
          personalChannelTitle = (ch as Api.Channel).title || "";
        }
      }

      // Fetch recent posts from personal channel
      const channelPosts: string[] = [];
      if (personalChannelUsername || personalChannelId) {
        try {
          const channelEntity = personalChannelUsername
            ? await client.getEntity(personalChannelUsername)
            : await client.getEntity(Number(personalChannelId));
          let count = 0;
          for await (const msg of client.iterMessages(channelEntity, {
            limit: 20,
          })) {
            if (msg.message && msg.message.trim()) {
              channelPosts.push(msg.message.slice(0, 500));
              count++;
              if (count >= 20) break;
            }
          }
        } catch {
          // Channel may be private or inaccessible
        }
        if (channelPosts.length > 0) {
          console.log(`    ${tag}: fetched ${channelPosts.length} channel posts`);
        }
        await delay(800);
      }

      const profile: UserProfile = {
        id: user.id,
        firstName: userObj.firstName || user.firstName,
        lastName: userObj.lastName || user.lastName,
        username: userObj.username || user.username,
        about: fullUser.about || "",
        personalChannelId,
        personalChannelUsername,
        personalChannelTitle,
        bot: !!userObj.bot,
        premium: !!userObj.premium,
        messageCount: user.messageCount,
        channelPosts,
      };

      await onProfile(profile);

      if ((i + 1) % 10 === 0) {
        console.log(`  ${i + 1}/${toProcess.length} profiles processed`);
      }
    } catch (err: unknown) {
      if (
        err &&
        typeof err === "object" &&
        "seconds" in err
      ) {
        const floodErr = err as { seconds: number };
        console.log(`  FloodWait: waiting ${floodErr.seconds}s...`);
        await delay(floodErr.seconds * 1000);
        i--; // Retry
        continue;
      }
      console.log(`  Failed to fetch profile for ${tag}: ${err}`);
      await delay(5000);
    }

    await delay(800);
  }

  console.log(`Done processing profiles`);
}
