import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";

export function createClient(
  apiId: number,
  apiHash: string,
  session: string
): TelegramClient {
  const stringSession = new StringSession(session);
  return new TelegramClient(stringSession, apiId, apiHash, {
    connectionRetries: 5,
  });
}
