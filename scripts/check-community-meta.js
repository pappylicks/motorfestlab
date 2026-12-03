// Daily community-source watcher. It records changed source evidence for review;
// it intentionally does NOT overwrite the live meta list automatically.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = path.join(__dirname, "..");
const REVIEW_FILE = path.join(ROOT, "data", "community-meta-review.json");
const SOURCES = [
  {
    id: "gamescout-season-meta",
    name: "Game Scout Season 11 community comparison",
    url: "https://game-scout.app/articles/game-tips/the-crew-motorfest/best-cars"
  },
  {
    id: "steam-season-meta",
    name: "Steam Community player meta guide",
    url: "https://steamcommunity.com/sharedfiles/filedetails/?id=3720150033"
  },
  {
    id: "oghub-meta-database",
    name: "OGHub community meta settings database",
    url: "https://www.oghub.fr/en/game/the-crew/motorfest/pro-settings/metas"
  },
  {
    id: "reddit-grand-race",
    name: "The Crew subreddit Grand Race meta discussions",
    url: "https://www.reddit.com/r/The_Crew/search.rss?q=grand%20race%20meta&restrict_sr=1&sort=new&t=month"
  }
];

function htmlToText(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function usefulExcerpt(text) {
  const words = text.split(/\s+/);
  return words.slice(0, 180).join(" ").slice(0, 1800);
}

async function fetchSource(source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "MotorfestBuildLabCommunityMetaWatcher/1.0 (daily public-page change monitor)",
        "Accept": "text/html,application/rss+xml,application/xml;q=0.9,*/*;q=0.8"
      }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.text();
    const text = htmlToText(body);
    if (text.length < 100) throw new Error("Source returned too little readable content");
    const hash = crypto.createHash("sha256").update(text).digest("hex");
    return {
      ok: true,
      id: source.id,
      name: source.name,
      url: source.url,
      hash,
      excerpt: usefulExcerpt(text)
    };
  } finally {
    clearTimeout(timeout);
  }
}

function loadReview() {
  try {
    return JSON.parse(fs.readFileSync(REVIEW_FILE, "utf8"));
  } catch {
    return { version: 1, sources: {}, pendingReviews: [] };
  }
}

async function main() {
  const review = loadReview();
  review.version = 1;
  review.sources ||= {};
  review.pendingReviews ||= [];
  const results = await Promise.all(SOURCES.map(async (source) => {
    try {
      return await fetchSource(source);
    } catch (error) {
      console.warn(`[watcher] ${source.name}: ${error.message}`);
      return { ok: false, id: source.id, name: source.name, url: source.url, error: error.message };
    }
  }));

  let changedCount = 0;
  for (const result of results) {
    if (!result.ok) continue;
    const previous = review.sources[result.id];
    if (!previous) {
      review.sources[result.id] = {
        name: result.name, url: result.url, hash: result.hash,
        firstSeenAt: new Date().toISOString(), lastChangedAt: new Date().toISOString()
      };
      review.pendingReviews.push({
        id: `${result.id}-${Date.now()}`,
        sourceId: result.id,
        sourceName: result.name,
        sourceUrl: result.url,
        status: "needs-review",
        detectedAt: new Date().toISOString(),
        reason: "First successful snapshot. Review the source and compare it with the published database.",
        excerpt: result.excerpt
      });
      changedCount++;
      continue;
    }

    if (previous.hash !== result.hash) {
      previous.hash = result.hash;
      previous.lastChangedAt = new Date().toISOString();
      review.pendingReviews.push({
        id: `${result.id}-${Date.now()}`,
        sourceId: result.id,
        sourceName: result.name,
        sourceUrl: result.url,
        status: "needs-review",
        detectedAt: new Date().toISOString(),
        reason: "Source content changed. This may indicate new cars, balance changes, a revised ranking or unrelated page edits.",
        excerpt: result.excerpt
      });
      changedCount++;
    }
  }

  // Keep the review queue manageable; preserve the newest 100 entries.
  review.pendingReviews = review.pendingReviews.slice(-100);
  review.lastSuccessfulCheckAt = new Date().toISOString();
  review.lastCheckSummary = {
    sourcesConfigured: SOURCES.length,
    sourcesFetched: results.filter((item) => item.ok).length,
    sourcesFailed: results.filter((item) => !item.ok).length,
    newOrChangedSources: changedCount
  };

  fs.mkdirSync(path.dirname(REVIEW_FILE), { recursive: true });
  fs.writeFileSync(REVIEW_FILE, JSON.stringify(review, null, 2) + "\n");
  console.log("[watcher] Daily source check finished:", review.lastCheckSummary);
}

main().catch((error) => {
  console.error("[watcher] Fatal error:", error);
  process.exitCode = 1;
});
