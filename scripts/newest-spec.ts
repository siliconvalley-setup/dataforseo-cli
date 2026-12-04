// The newest master vendor spec, for the network scripts spec:check and spec:snapshot.
// The runtime daily check has its own fetch (src/catalog.ts).
import { parse } from 'yaml';
import { COMMITS_URL, newestCommit, rawUrl } from '../src/catalog.ts';
import type { Io } from '../src/run.ts';

// GitHub's rate limit answers 403 or 429 with remaining 0; reset is in UTC epoch seconds.
const LIMIT_HEADERS = ['x-ratelimit-remaining', 'x-ratelimit-reset'];

async function get(io: Pick<Io, 'fetch'>, url: string, headers: Record<string, string>) {
  const res = await io.fetch(url, { headers: { 'user-agent': 'dfs-scripts', ...headers } });
  if (res.ok) return res;
  const limit = LIMIT_HEADERS.filter((h) => res.headers.has(h)).map(
    (h) => `${h} ${res.headers.get(h)}`,
  );
  throw new Error(`${url}: HTTP ${res.status}${limit.length ? ` (${limit.join(', ')})` : ''}`);
}

// Anonymous GitHub API calls share 60 per hour per IP, and hosted runners share IPs (#67):
// the commits call sends GH_TOKEN, else GITHUB_TOKEN (gh's order). The raw file needs none.
export async function newestSpec(io: Pick<Io, 'env' | 'fetch'>) {
  const token = io.env.GH_TOKEN || io.env.GITHUB_TOKEN;
  const commits = await get(io, COMMITS_URL, {
    accept: 'application/vnd.github+json',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  });
  const { sha, date } = newestCommit(await commits.json());
  const spec: unknown = parse(await (await get(io, rawUrl(sha), { accept: '*/*' })).text());
  return { sha, date, spec };
}
