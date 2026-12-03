
// Daily Motorfest community-source watcher.
// Records changed source evidence for human review.
// It NEVER automatically changes the published vehicle database.

"use strict";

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

function loadReview() {
  try {
    const parsed = JSON.parse(fs.readFileSync(REVIEW_FILE, "utf8"));

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Review file must contain a JSON object.");
    }

    parsed.sources ||= {};
    parsed.pendingReviews ||= [];

    return parsed;
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.warn("[watcher] Could not read review file:", error.message);
    }

    return {
      version: 1,
      sources: {},
      pendingReviews: []
    };
  }
}

async function fetchSource(source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "MotorfestBuildLabCommunityMetaWatcher/1.1 (daily public-page change monitor)",
        "Accept": "text/html,application/rss+xml,application/xml;q=0.9,*/*;q=0.8"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const body = await response.text();
    const text = htmlToText(body);

    if (text.length < 100) {
      throw new Error("Source returned too little readable content");
    }

    const hash = crypto
      .createHash("sha256")
      .update(text)
      .digest("hex");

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

async function main() {
  const review = loadReview();
  const now = new Date().toISOString();

  review.version = 1;
  review.sources ||= {};
  review.pendingReviews ||= [];

  // Record every attempt, including attempts where all sources fail.
  review.lastAttemptAt = now;

  const results = await Promise.all(
    SOURCES.map(async (source) => {
      try {
        return await fetchSource(source);
      } catch (error) {
        console.warn(`[watcher] ${source.name}: ${error.message}`);

        return {
          ok: false,
          id: source.id,
          name: source.name,
          url: source.url,
          error: error.message
        };
      }
    })
  );

  let changedCount = 0;

  for (const result of results) {
    const previous = review.sources[result.id] || {};

    // Record failed attempts without deleting the last known good hash.
    if (!result.ok) {
      review.sources[result.id] = {
        ...previous,
        name: result.name,
        url: result.url,
        lastCheckedAt: now,
        lastFetchStatus: "failed",
        lastError: result.error
      };

      continue;
    }

    const sourceRecord = {
      ...previous,
      name: result.name,
      url: result.url,
      hash: result.hash,
      lastCheckedAt: now,
      lastFetchStatus: "success",
      lastError: null
    };

    if (!previous.hash) {
      sourceRecord.firstSeenAt = now;
      sourceRecord.lastChangedAt = now;

      review.pendingReviews.push({
        id: `${result.id}-${Date.now()}`,
        sourceId: result.id,
        sourceName: result.name,
        sourceUrl: result.url,
        status: "needs-review",
        detectedAt: now,
        reason: "First successful snapshot. Review the source and compare it with the published database.",
        excerpt: result.excerpt
      });

      changedCount++;
    } else if (previous.hash !== result.hash) {
      sourceRecord.lastChangedAt = now;

      review.pendingReviews.push({
        id: `${result.id}-${Date.now()}`,
        sourceId: result.id,
        sourceName: result.name,
        sourceUrl: result.url,
        status: "needs-review",
        detectedAt: now,
        reason: "Source content changed. This may indicate new cars, balance changes, a revised ranking or unrelated page edits.",
        excerpt: result.excerpt
      });

      changedCount++;
    }

    review.sources[result.id] = sourceRecord;
  }

  const fetchedCount = results.filter((item) => item.ok).length;
  const failedCount = results.length - fetchedCount;

  let checkStatus = "success";

  if (fetchedCount === 0) {
    checkStatus = "failed";
  } else if (failedCount > 0) {
    checkStatus = "partial";
  }

  // Only update lastSuccessfulCheckAt when at least one source responds.
  // A total failure must never overwrite the last successful timestamp.
  if (fetchedCount > 0) {
    review.lastSuccessfulCheckAt = now;
  }

  review.lastCheckStatus = checkStatus;

  review.lastCheckSummary = {
    status: checkStatus,
    sourcesConfigured: SOURCES.length,
    sourcesFetched: fetchedCount,
    sourcesFailed: failedCount,
    newOrChangedSources: changedCount
  };

  // Keep the newest 100 review entries.
  review.pendingReviews = review.pendingReviews.slice(-100);

  fs.mkdirSync(path.dirname(REVIEW_FILE), { recursive: true });

  fs.writeFileSync(
    REVIEW_FILE,
    JSON.stringify(review, null, 2) + "\n"
  );

  console.log("[watcher] Daily source check finished:");
  console.log(JSON.stringify(review.lastCheckSummary, null, 2));

  if (checkStatus === "failed") {
    console.error(
      "[watcher] All community sources failed. Previous successful-check time was preserved."
    );

    // Mark the GitHub Actions run as failed, but the workflow will
    // still save the updated failure report.
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("[watcher] Fatal error:", error);
  process.exitCode = 1;
});
