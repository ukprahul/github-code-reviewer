import { Request, Response } from 'express';
import crypto from 'crypto';
import { PREvent } from '../types/index';

function verifySignature(secret: string, rawBody: Buffer, signature: string): boolean {
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export function createWebhookHandler(
  secret: string,
  onPREvent: (event: PREvent) => void
) {
  return (req: Request, res: Response) => {
    const sig = req.headers['x-hub-signature-256'] as string;
    const event = req.headers['x-github-event'] as string;

    if (!sig) {
      res.status(401).json({ error: 'Missing signature' });
      return;
    }

    const rawBody = req.body as Buffer;

    if (!verifySignature(secret, rawBody, sig)) {
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }

    let payload: PREvent;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as PREvent;
    } catch {
      res.status(400).json({ error: 'Invalid JSON' });
      return;
    }

    if (event !== 'pull_request') {
      res.status(200).json({ message: 'Ignored' });
      return;
    }

    const action = payload.action;

    if (['opened', 'synchronize', 'reopened'].includes(action)) {
      res.status(202).json({ message: 'Review queued' });
      onPREvent(payload);
    } else {
      res.status(200).json({ message: 'Action ignored' });
    }
  };
}
