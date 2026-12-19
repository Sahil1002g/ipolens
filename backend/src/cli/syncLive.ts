import { db } from "../db.js";
import { syncLiveData } from "../services/liveSync.js";

async function main() {
  await db.initSchema();
  const summary = await syncLiveData(db, { maxDetails: 12, clearSample: true });
  console.log(JSON.stringify(summary, null, 2));
  await db.close();
}

main().catch((err) => {
  console.error("Live sync failed:", err);
  process.exit(1);
});
