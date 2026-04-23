import { Octokit } from '@octokit/rest';
import { ReviewComment } from '../types/index';

export class GitHubClient {
  private octokit: Octokit;

  constructor(token: string) {
    this.octokit = new Octokit({ auth: token });
  }

  async getPRDiff(owner: string, repo: string, pull_number: number): Promise<string> {
    const { data } = await this.octokit.pulls.get({
      owner, repo, pull_number,
      mediaType: { format: 'diff' }
    });
    return data as unknown as string;
  }

  async getPRFiles(owner: string, repo: string, pull_number: number) {
    const { data } = await this.octokit.pulls.listFiles({
      owner, repo, pull_number, per_page: 100
    });
    return data;
  }

  async postReviewComments(
    owner: string,
    repo: string,
    pull_number: number,
    commitSha: string,
    summary: string,
    comments: ReviewComment[]
  ) {
    const validComments = comments.map(c => ({
      path: c.path,
      line: c.line,
      body: `**[${c.severity.toUpperCase()}]** ${c.body}`
    }));

    await this.octokit.pulls.createReview({
      owner,
      repo,
      pull_number,
      commit_id: commitSha,
      body: `## AI Code Review\n\n${summary}`,
      event: 'COMMENT',
      comments: validComments.length > 0 ? validComments : undefined
    });
  }
}
