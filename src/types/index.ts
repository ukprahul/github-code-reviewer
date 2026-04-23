export interface ReviewComment {
  path: string;
  line: number;
  body: string;
  severity: 'bug' | 'security' | 'performance' | 'style' | 'suggestion';
}

export interface ReviewResult {
  prNumber: number;
  repo: string;
  owner: string;
  summary: string;
  comments: ReviewComment[];
  score: number; // 0-100
  postedAt: string;
}

export interface PREvent {
  action: 'opened' | 'synchronize' | 'reopened';
  number: number;
  repository: { name: string; owner: { login: string } };
  pull_request: {
    title: string;
    head: { sha: string };
    base: { sha: string };
  };
}

export type WsMessage =
  | { type: 'review_started'; prNumber: number; repo: string }
  | { type: 'review_complete'; result: ReviewResult }
  | { type: 'review_error'; prNumber: number; error: string }
  | { type: 'history'; reviews: ReviewResult[] };
