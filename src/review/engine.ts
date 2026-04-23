import Groq from 'groq-sdk';
import { ReviewComment, ReviewResult } from '../types/index';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const SYSTEM_PROMPT = `You are an expert code reviewer at a FAANG company with deep expertise in software engineering.
Analyze the provided GitHub PR diff and return a JSON review with this exact structure:
{
  "summary": "2-3 sentence overall assessment",
  "score": <0-100 quality score>,
  "comments": [
    {
      "path": "path/to/file.ts",
      "line": <line number from the diff>,
      "severity": "bug|security|performance|style|suggestion",
      "body": "Clear explanation of the issue and how to fix it"
    }
  ]
}

Focus on:
- Bugs and logic errors (severity: bug)
- Security vulnerabilities like injection, XSS, exposed secrets (severity: security)
- Performance issues like N+1 queries, unnecessary re-renders (severity: performance)
- Code style and maintainability (severity: style)
- Improvements and best practices (severity: suggestion)

Only comment on lines that are part of the diff (added lines starting with +).
Return ONLY valid JSON, no markdown fences, no explanation.`;

export async function reviewPR(
  owner: string,
  repo: string,
  prNumber: number,
  diff: string
): Promise<ReviewResult> {
  const truncatedDiff = diff.length > 30000 ? diff.slice(0, 30000) + '\n... (diff truncated)' : diff;

  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Repository: ${owner}/${repo}\nPR #${prNumber}\n\nDiff:\n\`\`\`diff\n${truncatedDiff}\n\`\`\``
      }
    ],
    temperature: 0.2,
    max_tokens: 4096
  });

  const raw = completion.choices[0].message.content ?? '';
  const cleaned = raw.replace(/^```json\n?/, '').replace(/\n?```$/, '').trim();

  let parsed: { summary: string; score: number; comments: ReviewComment[] };
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    parsed = { summary: raw, score: 70, comments: [] };
  }

  return {
    prNumber,
    repo,
    owner,
    summary: parsed.summary,
    comments: parsed.comments ?? [],
    score: parsed.score ?? 70,
    postedAt: new Date().toISOString()
  };
}
