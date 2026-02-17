import { TelegramClient } from "telegram";
import input from "input";
import fs from "fs";
import path from "path";

export async function ensureAuthorized(client: TelegramClient): Promise<void> {
  await client.start({
    phoneNumber: async () => await input.text("Phone number: "),
    password: async () => await input.text("2FA password: "),
    phoneCode: async () => await input.text("Code from Telegram: "),
    onError: (err) => console.error("Auth error:", err),
  });

  const sessionString = client.session.save() as unknown as string;
  saveSessionToEnv(sessionString);
  console.log("Session saved to .env");
}

function saveSessionToEnv(session: string): void {
  const envPath = path.resolve(process.cwd(), ".env");
  let content = "";

  if (fs.existsSync(envPath)) {
    content = fs.readFileSync(envPath, "utf-8");
  }

  if (content.includes("TG_SESSION=")) {
    content = content.replace(/TG_SESSION=.*/, `TG_SESSION=${session}`);
  } else {
    content += `\nTG_SESSION=${session}`;
  }

  fs.writeFileSync(envPath, content.trim() + "\n");
}
