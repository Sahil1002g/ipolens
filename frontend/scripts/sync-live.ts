import { ensureDbReady } from "../src/server/db";
import { syncLiveData } from "../src/server/services/liveSync";

async function main() {
  const client = await ensureDbReady();
  const summary = await syncLiveData(client, { maxDetails: 12, clearSample: true });
  console.log(JSON.stringify(summary, null, 2));
  await client.close();
}

main().catch((err) => {
  console.error("Live sync failed:", err);
  process.exit(1);
});
