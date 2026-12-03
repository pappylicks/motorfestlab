// Mount this router BEFORE the old /api/grand-race-meta route in server.js.
const express = require("express");
const fs = require("node:fs");
const path = require("node:path");

const router = express.Router();
const DATA_FILE = path.join(__dirname, "data", "community-meta.json");

function readMeta() {
  const raw = fs.readFileSync(DATA_FILE, "utf8");
  const parsed = JSON.parse(raw);
  if (!parsed || !parsed.categories || typeof parsed.categories !== "object") {
    throw new Error("community-meta.json has an invalid structure");
  }
  return parsed;
}

// Keep the existing frontend contract: this endpoint returns the category object.
router.get("/api/grand-race-meta", (_req, res) => {
  try {
    return res.json(readMeta().categories);
  } catch (error) {
    console.error("[community-meta] Could not read database:", error.message);
    return res.status(500).json({ error: "Community meta database is unavailable." });
  }
});

router.get("/api/community-meta/status", (_req, res) => {
  try {
    const data = readMeta();
    return res.json({
      success: true,
      season: data.season || null,
      lastUpdated: data.lastUpdated || null,
      updatePolicy: data.updatePolicy || null,
      sources: Array.isArray(data.sources) ? data.sources : []
    });
  } catch (error) {
    console.error("[community-meta] Status error:", error.message);
    return res.status(500).json({ success: false, error: "Community meta status is unavailable." });
  }
});

module.exports = router;
