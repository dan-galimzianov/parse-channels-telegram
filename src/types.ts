export interface CollectedUser {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  messageCount: number;
}

export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  about: string;
  personalChannelId: string;
  personalChannelUsername: string;
  personalChannelTitle: string;
  bot: boolean;
  premium: boolean;
  messageCount: number;
  channelPosts: string[];
}

export interface AnalysisResult {
  score: number;
  relevant: boolean;
  reasoning: string;
  matchedAspects: string[];
}

export interface AnalyzedUser extends UserProfile {
  analysis: AnalysisResult;
}

export interface CLIOptions {
  channel: string;
  days: number;
  query: string;
  output?: string;
  limit?: number;
  concurrency: number;
}
