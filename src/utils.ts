export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatUsername(username: string, id: string): string {
  return username ? `@${username}` : `id:${id}`;
}

export function bigIntToString(_key: string, value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }
  return value;
}

export function cutoffTimestamp(days: number): number {
  return Math.floor(Date.now() / 1000) - days * 86400;
}
