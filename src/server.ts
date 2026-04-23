import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import { createWebhookHandler } from './webhook/handler';
import { GitHubClient } from './github/client';
import { reviewPR } from './review/engine';
import { ReviewWSServer } from './presentation/wsServer';
import { PREvent } from './types/index';

const {
  GITHUB_TOKEN,
  WEBHOOK_SECRET,
  GROQ_API_KEY,
  PORT = '3000'
} = process.env;

if (!GITHUB_TOKEN || !WEBHOOK_SECRET || !GROQ_API_KEY) {
  console.error('Missing required env vars: GITHUB_TOKEN, WEBHOOK_SECRET, GROQ_API_KEY');
  process.exit(1);
}

const app = express();
const server = http.createServer(app);
const wsServer = new ReviewWSServer(server);
const github = new GitHubClient(GITHUB_TOKEN);

app.use(cors());

// capture raw body for webhook signature verification, parse JSON for everything else
app.use('/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());

async function handlePREvent(event: PREvent) {
  const { number, repository, pull_request } = event;
  const owner = repository.owner.login;
  const repo = repository.name;

  wsServer.broadcast({ type: 'review_started', prNumber: number, repo: `${owner}/${repo}` });
  console.log(`[review] Starting PR #${number} on ${owner}/${repo}`);

  try {
    const diff = await github.getPRDiff(owner, repo, number);
    const result = await reviewPR(owner, repo, number, diff);

    await github.postReviewComments(
      owner, repo, number,
      pull_request.head.sha,
      result.summary,
      result.comments
    );

    wsServer.broadcast({ type: 'review_complete', result });
    console.log(`[review] PR #${number} done — score: ${result.score}, comments: ${result.comments.length}`);
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(`[review] PR #${number} failed:`, error);
    wsServer.broadcast({ type: 'review_error', prNumber: number, error });
  }
}

app.post('/webhook', createWebhookHandler(WEBHOOK_SECRET, handlePREvent));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(__dirname, 'client');
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

server.listen(Number(PORT), () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/webhook`);
});
