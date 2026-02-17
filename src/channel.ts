import { TelegramClient, Api } from "telegram";
import type { Entity } from "telegram/define.js";

export function normalizeChannelInput(raw: string): string {
  let s = raw.trim();
  // https://t.me/name or https://t.me/+invite
  s = s.replace(/^https?:\/\/t\.me\//, "");
  // @name → name
  s = s.replace(/^@/, "");
  return s;
}

export async function resolveChannel(
  client: TelegramClient,
  input: string
): Promise<Api.Channel> {
  const normalized = normalizeChannelInput(input);

  let entity: Entity;
  if (normalized.startsWith("+")) {
    const result = await client.invoke(
      new Api.messages.CheckChatInvite({ hash: normalized.slice(1) })
    );
    if ("chat" in result && result.chat) {
      entity = result.chat as Api.Channel;
    } else {
      throw new Error("Invite link does not point to an accessible channel");
    }
  } else {
    entity = (await client.getEntity(normalized)) as Api.Channel;
  }

  if (!(entity instanceof Api.Channel)) {
    throw new Error(`"${input}" is not a channel or supergroup`);
  }

  return entity;
}

export async function getDiscussionGroup(
  client: TelegramClient,
  channel: Api.Channel
): Promise<Api.Channel | null> {
  const full = await client.invoke(
    new Api.channels.GetFullChannel({ channel })
  );

  const fullChat = full.fullChat as Api.ChannelFull;
  const linkedId = fullChat.linkedChatId;

  if (!linkedId) {
    return null;
  }

  const linkedEntity = full.chats.find(
    (c) => "id" in c && c.id.equals(linkedId)
  );

  if (linkedEntity && linkedEntity instanceof Api.Channel) {
    return linkedEntity;
  }

  // Fallback: fetch by ID
  const resolved = await client.getEntity(linkedId);
  if (resolved instanceof Api.Channel) {
    return resolved;
  }

  return null;
}
