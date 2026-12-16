// Fetches real GitHub numbers for the profile cards.
// Needs GITHUB_TOKEN. With no token it prints a message and exits 0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN set. Cards will use sample data where real numbers are needed.');
  process.exit(0);
}

const now = new Date();
const from = new Date(now.getTime() - 364 * 86400000).toISOString().slice(0, 10);
const query = `
query($login: String!, $from: DateTime!) {
  user(login: $login) {
    login
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 20, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
    contributionsCollection(from: $from) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoryContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays { date contributionCount }
        }
      }
    }
    pullRequests(first: 1) { totalCount }
    issues(first: 1) { totalCount }
  }
}`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'profile-cards'
  },
  body: JSON.stringify({
    query,
    variables: { login: config.username, from: `${from}T00:00:00Z` }
  })
});

if (!res.ok) {
  console.error(`GitHub API error: ${res.status} ${res.statusText}`);
  process.exit(1);
}

const json = await res.json();
if (json.errors) {
  console.error('GitHub GraphQL errors:', JSON.stringify(json.errors));
  process.exit(1);
}

const u = json.data.user;
const repos = u.repositories.nodes || [];
const langSizes = {};
const langColors = {};
for (const r of repos) {
  for (const e of r.languages?.edges || []) {
    const n = e.node.name;
    langSizes[n] = (langSizes[n] || 0) + e.size;
    langColors[n] = e.node.color || '#E1141A';
  }
}
const langTotal = Object.values(langSizes).reduce((a, b) => a + b, 0) || 1;
const languages = Object.entries(langSizes)
  .map(([name, size]) => ({ name, percent: (size / langTotal) * 100, color: langColors[name] }))
  .sort((a, b) => b.percent - a.percent)
  .slice(0, 7);

const days = [];
for (const w of u.contributionsCollection.contributionCalendar.weeks || []) {
  for (const d of w.contributionDays || []) {
    days.push({ date: d.date, count: d.contributionCount });
  }
}

let best = { len: 0, start: null, end: null };
let cur = { len: 0, start: null, end: null };
for (let i = 0; i < days.length; i++) {
  const d = days[i];
  const prev = i > 0 ? new Date(days[i - 1].date) : null;
  const isNext = prev && new Date(d.date) - prev === 86400000;
  if (d.count > 0) {
    if (cur.len > 0 && isNext) {
      cur.len++;
      cur.end = d.date;
    } else {
      cur = { len: 1, start: d.date, end: d.date };
    }
    if (cur.len > best.len) best = { ...cur };
  } else {
    cur = { len: 0, start: null, end: null };
  }
}

let current = 0;
for (let i = days.length - 1; i >= 0; i--) {
  if (days[i].count > 0) current++;
  else break;
}

const data = {
  fetchedAt: new Date().toISOString(),
  profile: {
    followers: u.followers.totalCount,
    repositories: u.repositories.totalCount
  },
  stats: {
    commits: u.contributionsCollection.totalCommitContributions,
    prs: u.pullRequests.totalCount,
    issues: u.issues.totalCount,
    stars: repos.reduce((a, r) => a + (r.stargazerCount || 0), 0),
    repos: u.repositories.totalCount
  },
  languages,
  calendar: {
    total: u.contributionsCollection.contributionCalendar.totalContributions,
    days
  },
  streak: {
    current,
    longest: { length: best.len, start: best.start, end: best.end }
  }
};

fs.mkdirSync(path.join(dir, 'data'), { recursive: true });
fs.writeFileSync(path.join(dir, 'data', 'github.json'), JSON.stringify(data, null, 2));
console.log(`Saved profile/data/github.json (${data.stats.commits} commits, ${data.calendar.total} contributions)`);
