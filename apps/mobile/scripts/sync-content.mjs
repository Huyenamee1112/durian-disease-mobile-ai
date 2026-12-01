// Copy the curated care guides and article list from the web app so the Android app
// shows the same content offline. Run after editing apps/recognition_app content:
//   node scripts/sync-content.mjs
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import vm from "node:vm";
const web = new URL("../../recognition_app/", import.meta.url);
const out = new URL("../src/content/", import.meta.url);
copyFileSync(new URL("knowledge_base/care_guides.json", web), new URL("care_guides.json", out));
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL("static/articles.js", web), "utf8"), sandbox);
writeFileSync(new URL("articles.json", out), JSON.stringify(sandbox.window.DURIAN_ARTICLES, null, 2) + "\n");
console.log(`Synced care guides and ${sandbox.window.DURIAN_ARTICLES.length} articles.`);
