import { useEffect, useRef, useState } from 'react';

interface ReviewComment {
  path: string;
  line: number;
  body: string;
  severity: 'bug' | 'security' | 'performance' | 'style' | 'suggestion';
}

interface ReviewResult {
  prNumber: number;
  repo: string;
  owner: string;
  summary: string;
  comments: ReviewComment[];
  score: number;
  postedAt: string;
}

type Status = { type: 'idle' } | { type: 'reviewing'; prNumber: number; repo: string };

const SEVERITY_COLOR: Record<string, string> = {
  bug: '#f85149',
  security: '#ff7b72',
  performance: '#ffa657',
  style: '#79c0ff',
  suggestion: '#a5d6ff'
};

const SCORE_COLOR = (s: number) =>
  s >= 80 ? '#3fb950' : s >= 60 ? '#ffa657' : '#f85149';

function ScoreBadge({ score }: { score: number }) {
  return (
    <span style={{
      fontWeight: 700,
      fontSize: 22,
      color: SCORE_COLOR(score)
    }}>
      {score}/100
    </span>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span style={{
      background: SEVERITY_COLOR[severity] + '22',
      color: SEVERITY_COLOR[severity],
      border: `1px solid ${SEVERITY_COLOR[severity]}44`,
      borderRadius: 4,
      padding: '2px 8px',
      fontSize: 11,
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: 1
    }}>
      {severity}
    </span>
  );
}

function ReviewCard({ review, expanded, onToggle }: {
  review: ReviewResult;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div style={{
      background: '#161b22',
      border: '1px solid #30363d',
      borderRadius: 8,
      marginBottom: 16,
      overflow: 'hidden'
    }}>
      <div
        onClick={onToggle}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 20px',
          cursor: 'pointer',
          userSelect: 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: '#8b949e', fontSize: 13 }}>
            {review.owner}/{review.repo}
          </span>
          <span style={{
            background: '#388bfd22',
            color: '#58a6ff',
            border: '1px solid #388bfd44',
            borderRadius: 4,
            padding: '2px 8px',
            fontSize: 12,
            fontWeight: 600
          }}>
            PR #{review.prNumber}
          </span>
          <span style={{ color: '#8b949e', fontSize: 12 }}>
            {review.comments.length} comment{review.comments.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <ScoreBadge score={review.score} />
          <span style={{ color: '#8b949e' }}>{expanded ? '▲' : '▼'}</span>
        </div>
      </div>

      {expanded && (
        <div style={{ borderTop: '1px solid #21262d', padding: '16px 20px' }}>
          <p style={{ color: '#c9d1d9', lineHeight: 1.6, marginBottom: 16 }}>
            {review.summary}
          </p>
          {review.comments.length === 0 ? (
            <p style={{ color: '#3fb950', fontStyle: 'italic' }}>No issues found.</p>
          ) : (
            review.comments.map((c, i) => (
              <div key={i} style={{
                background: '#0d1117',
                border: '1px solid #21262d',
                borderRadius: 6,
                padding: '12px 16px',
                marginBottom: 10
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <SeverityBadge severity={c.severity} />
                  <code style={{ color: '#58a6ff', fontSize: 12 }}>
                    {c.path}:{c.line}
                  </code>
                </div>
                <p style={{ color: '#c9d1d9', fontSize: 14, lineHeight: 1.5 }}>{c.body}</p>
              </div>
            ))
          )}
          <p style={{ color: '#6e7681', fontSize: 12, marginTop: 12 }}>
            Reviewed {new Date(review.postedAt).toLocaleString()}
          </p>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [reviews, setReviews] = useState<ReviewResult[]>([]);
  const [status, setStatus] = useState<Status>({ type: 'idle' });
  const [connected, setConnected] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    function connect() {
      const ws = new WebSocket(`ws://${location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        setTimeout(connect, 3000);
      };

      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'history') {
          setReviews(msg.reviews);
        } else if (msg.type === 'review_started') {
          setStatus({ type: 'reviewing', prNumber: msg.prNumber, repo: msg.repo });
        } else if (msg.type === 'review_complete') {
          setReviews(prev => [msg.result, ...prev.slice(0, 49)]);
          setStatus({ type: 'idle' });
          setExpandedId(msg.result.prNumber);
        } else if (msg.type === 'review_error') {
          setStatus({ type: 'idle' });
        }
      };
    }

    connect();
    return () => wsRef.current?.close();
  }, []);

  const bugs = reviews.flatMap(r => r.comments).filter(c => c.severity === 'bug').length;
  const secIssues = reviews.flatMap(r => r.comments).filter(c => c.severity === 'security').length;
  const avgScore = reviews.length
    ? Math.round(reviews.reduce((s, r) => s + r.score, 0) / reviews.length)
    : 0;

  return (
    <div style={{ minHeight: '100vh', background: '#0d1117' }}>
      <header style={{
        borderBottom: '1px solid #21262d',
        padding: '20px 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#e6edf3' }}>
            AI Code Reviewer
          </h1>
          <p style={{ color: '#8b949e', fontSize: 13, marginTop: 2 }}>
            Powered by Claude — reviewing PRs in real-time
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%',
            background: connected ? '#3fb950' : '#f85149'
          }} />
          <span style={{ color: '#8b949e', fontSize: 13 }}>
            {connected ? 'Connected' : 'Reconnecting...'}
          </span>
        </div>
      </header>

      <main style={{ maxWidth: 900, margin: '0 auto', padding: '32px 24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 32 }}>
          {[
            { label: 'PRs Reviewed', value: reviews.length, color: '#58a6ff' },
            { label: 'Avg Score', value: reviews.length ? `${avgScore}/100` : '—', color: SCORE_COLOR(avgScore) },
            { label: 'Bugs Found', value: bugs, color: '#f85149' },
          ].map(stat => (
            <div key={stat.label} style={{
              background: '#161b22',
              border: '1px solid #30363d',
              borderRadius: 8,
              padding: '20px 24px'
            }}>
              <p style={{ color: '#8b949e', fontSize: 13, marginBottom: 6 }}>{stat.label}</p>
              <p style={{ color: stat.color, fontSize: 28, fontWeight: 700 }}>{stat.value}</p>
            </div>
          ))}
        </div>

        {secIssues > 0 && (
          <div style={{
            background: '#f8514915',
            border: '1px solid #f8514940',
            borderRadius: 8,
            padding: '12px 20px',
            marginBottom: 24,
            color: '#ff7b72',
            fontSize: 14
          }}>
            ⚠️ {secIssues} security issue{secIssues !== 1 ? 's' : ''} found across reviewed PRs
          </div>
        )}

        {status.type === 'reviewing' && (
          <div style={{
            background: '#388bfd15',
            border: '1px solid #388bfd40',
            borderRadius: 8,
            padding: '14px 20px',
            marginBottom: 24,
            color: '#58a6ff',
            display: 'flex',
            alignItems: 'center',
            gap: 12
          }}>
            <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⟳</span>
            Reviewing PR #{status.prNumber} on {status.repo}...
          </div>
        )}

        <h2 style={{ color: '#e6edf3', fontSize: 16, fontWeight: 600, marginBottom: 16 }}>
          Review History
        </h2>

        {reviews.length === 0 ? (
          <div style={{
            background: '#161b22',
            border: '1px dashed #30363d',
            borderRadius: 8,
            padding: '48px 24px',
            textAlign: 'center',
            color: '#8b949e'
          }}>
            <p style={{ fontSize: 32, marginBottom: 12 }}>🤖</p>
            <p style={{ fontSize: 15 }}>Waiting for pull requests...</p>
            <p style={{ fontSize: 13, marginTop: 6 }}>
              Open or update a PR in a connected repo to trigger a review
            </p>
          </div>
        ) : (
          reviews.map(review => (
            <ReviewCard
              key={`${review.owner}/${review.repo}/${review.prNumber}`}
              review={review}
              expanded={expandedId === review.prNumber}
              onToggle={() => setExpandedId(prev => prev === review.prNumber ? null : review.prNumber)}
            />
          ))
        )}
      </main>
    </div>
  );
}
