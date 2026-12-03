# Motorfest Build Lab — daily community meta updater

## Files in this package

- `community-meta.js` — Express router that serves the published vehicle database.
- `data/community-meta.json` — published recommendations used by the website.
- `scripts/check-community-meta.js` — daily watcher for public community sources.
- `.github/workflows/daily-community-meta-check.yml` — GitHub Actions daily schedule.

## 1. Copy files into your existing repository

Keep your current `server.js` and `public/index.html`. Copy the folders/files in this package into the root of your GitHub repository:

```text
your-project/
  server.js
  community-meta.js
  data/
    community-meta.json
    community-meta-review.json   (created on first run)
  scripts/
    check-community-meta.js
  .github/
    workflows/
      daily-community-meta-check.yml
  public/
    index.html
```

## 2. Connect the new router to Express

In `server.js`, find the line where Express is initialized:

```js
const app = express();
```

Immediately AFTER your existing `app.use(express.json())` / static middleware (and BEFORE your old `app.get("/api/grand-race-meta", ...)` route), add:

```js
app.use(require("./community-meta"));
```

Do not delete your `/api/pro-settings` route. The new router handles `/api/grand-race-meta` first and keeps the existing frontend response format (raw category object).

If your old `/api/grand-race-meta` route is registered before this new `app.use`, move the new `app.use(require("./community-meta"))` above that old route.

## 3. Enable GitHub Actions

Commit and push the files. In GitHub, open the repository's **Actions** tab and ensure workflows are enabled. The workflow runs daily at 06:17 UTC and can also be started manually with **Run workflow**.

GitHub Actions will need write permission to repository contents. The workflow declares `contents: write`; if repository settings restrict it, enable:
**Settings → Actions → General → Workflow permissions → Read and write permissions**.

## 4. What the daily checker does

It checks public community pages (Game Scout, a Steam Community guide, OGHub's meta database and a Reddit search feed). It compares page-content hashes with the previous successful check. If a source changes, it adds an entry to `data/community-meta-review.json` with the source link and an excerpt.

**It does not automatically promote a changed page to the live meta list.** Page edits can be unrelated to car rankings, and a single post is not proof that a car is meta. Review the evidence, then edit `data/community-meta.json` to publish confirmed changes. Commit and push; Render will redeploy the updated database with your normal GitHub auto-deploy.

## 5. Test endpoints after deployment

- `https://YOUR-RENDER-URL/api/grand-race-meta` — published categories (existing frontend endpoint).
- `https://YOUR-RENDER-URL/api/community-meta/status` — season label, source list and last published update date.
- `https://YOUR-RENDER-URL/api/health` — your existing health endpoint.

## Important notes

- The initial `community-meta.json` is a Season 11 community snapshot dated 3 December 2026, not a claim that every listed car is best on every route.
- Community sources may block automated requests, change page structure, or be unavailable. The workflow logs failed sources and continues checking the others.
- The watcher monitors source changes; it does not scrape or infer lap times and does not train a machine-learning model.
- GitHub Actions daily monitoring is separate from Render. No Render cron job or paid database is required for this file-based setup.
