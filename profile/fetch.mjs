// Reads public data from the GitHub GraphQL API and saves it to profile/data/github.json.
// With no GITHUB_TOKEN it prints a message and exits without an error.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('fetch: GITHUB_TOKEN is not set, so nothing was fetched. The cards will use sample data.');
  process.exit(0);
}

const config = JSON.parse(await readFile(path.join(root, 'profile/config.json'), 'utf8'));
let login = config.username;
if (!login || login === 'YOUR_USERNAME') login = process.env.GITHUB_REPOSITORY_OWNER || process.env.GITHUB_ACTOR;
if (!login) {
  console.log('fetch: no GitHub username found in config.json or the environment. Nothing fetched.');
  process.exit(0);
}

async function gql(query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
  return json.data;
}

try {
  // 1. Profile, counts, contribution calendar for the past year.
  const base = await gql(
    `query($login:String!){
      user(login:$login){
        login name createdAt
        followers{ totalCount }
        pullRequests{ totalCount }
        issues{ totalCount }
        repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC){ totalCount }
        contributionsCollection{
          totalCommitContributions
          contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount weekday } } }
        }
        pinnedItems(first:6, types:REPOSITORY){
          nodes{ ... on Repository {
            name description url pushedAt stargazerCount isFork
            primaryLanguage{ name }
            repositoryTopics(first:4){ nodes{ topic{ name } } }
            languages(first:6, orderBy:{field:SIZE, direction:DESC}){ edges{ node{ name } } }
          } }
        }
      }
    }`,
    { login },
  );
  const user = base.user;

  // 2. All public, non-fork repos: stars and language sizes (paginated).
  let stars = 0;
  const langs = {};
  const repoStars = {};
  const repoList = [];
  let cursor = null;
  for (;;) {
    const page = await gql(
      `query($login:String!,$cursor:String){
        user(login:$login){
          repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100, after:$cursor){
            pageInfo{ hasNextPage endCursor }
            nodes{
              name description url pushedAt stargazerCount
              primaryLanguage{ name }
              repositoryTopics(first:4){ nodes{ topic{ name } } }
              languages(first:12, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name color } } }
            }
          }
        }
      }`,
      { login, cursor },
    );
    const repos = page.user.repositories;
    for (const r of repos.nodes) {
      stars += r.stargazerCount;
      repoStars[r.name] = r.stargazerCount;
      repoList.push({
        name: r.name,
        description: r.description || '',
        url: r.url,
        pushedAt: r.pushedAt,
        stars: r.stargazerCount,
        language: r.primaryLanguage?.name || '',
        topics: r.repositoryTopics.nodes.map((n) => n.topic.name),
        otherLanguages: r.languages.edges.map((e) => e.node.name).filter((n) => n !== r.primaryLanguage?.name),
      });
      for (const e of r.languages.edges) {
        langs[e.node.name] ??= { name: e.node.name, color: e.node.color, size: 0 };
        langs[e.node.name].size += e.size;
      }
    }
    if (!repos.pageInfo.hasNextPage) break;
    cursor = repos.pageInfo.endCursor;
  }

  // 3. Lifetime commits: one contributionsCollection per calendar year since the account was created.
  const startYear = new Date(user.createdAt).getUTCFullYear();
  const thisYear = new Date().getUTCFullYear();
  const aliases = [];
  for (let y = startYear; y <= thisYear; y++) {
    aliases.push(`y${y}: contributionsCollection(from:"${y}-01-01T00:00:00Z", to:"${y}-12-31T23:59:59Z"){ totalCommitContributions restrictedContributionsCount }`);
  }
  const years = await gql(`query($login:String!){ user(login:$login){ ${aliases.join('\n')} } }`, { login });
  let commits = 0;
  for (const v of Object.values(years.user)) commits += v.totalCommitContributions + v.restrictedContributionsCount;

  const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, weekday: d.weekday })),
  );

  // The project cards: the repos pushed to most recently. Forks are already excluded by the
  // query, and the profile repo itself is skipped so it doesn't list itself as a project.
  const projects = repoList
    .filter((r) => r.name.toLowerCase() !== user.login.toLowerCase())
    .sort((a, b) => new Date(b.pushedAt) - new Date(a.pushedAt))
    .slice(0, 6)
    .map((r) => ({
      name: r.name,
      url: r.url,
      description: r.description,
      language: r.language,
      stars: r.stars,
      // Real tags only: the repo's own topics, or the other languages it actually contains.
      tags: (r.topics.length ? r.topics : r.otherLanguages).slice(0, 3).map((t) => t.toLowerCase()),
    }));

  const shape = (r) => ({
    name: r.name,
    url: r.url,
    description: r.description || '',
    language: r.primaryLanguage?.name || '',
    stars: r.stargazerCount,
    // Real tags only: the repo's own topics, or the other languages it actually contains.
    tags: (r.repositoryTopics.nodes.length
      ? r.repositoryTopics.nodes.map((n) => n.topic.name)
      : (r.languages?.edges || r.otherLangEdges || []).map((e) => e.node.name).filter((n) => n !== r.primaryLanguage?.name)
    ).slice(0, 3).map((t) => t.toLowerCase()),
  });
  const pinned = (user.pinnedItems?.nodes || []).filter(Boolean).map(shape);

  const out = {
    fetchedAt: new Date().toISOString(),
    login: user.login,
    name: user.name,
    followers: user.followers.totalCount,
    commits,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos: user.repositories.totalCount,
    repoStars,
    projects,
    pinned,
    totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
    days,
    languages: Object.values(langs).sort((a, b) => b.size - a.size),
  };

  await mkdir(path.join(root, 'profile/data'), { recursive: true });
  await writeFile(path.join(root, 'profile/data/github.json'), JSON.stringify(out, null, 2));
  console.log(`fetch: saved data for ${login} (${days.length} days, ${out.languages.length} languages, ${projects.length} recent projects, ${pinned.length} pinned).`);
} catch (err) {
  // Keep the last good data (or sample data) instead of failing the workflow.
  console.log(`fetch: could not read GitHub data (${err.message}). Keeping what is already there.`);
}
