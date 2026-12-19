import cron from "node-cron";
import { buildApp } from "./app.js";
import { config } from "./config.js";
import { db } from "./db.js";
import { seedGlossaryTerms, syncLiveData } from "./services/liveSync.js";

async function main() {
  await db.initSchema();
  await seedGlossaryTerms(db);

  const app = await buildApp(db);

  if (config.enableCron) {
    // Every 30 min: sync live IPO calendar & subscriptions respectfully
    cron.schedule("*/30 * * * *", async () => {
      try {
        const res = await syncLiveData(db, { maxDetails: 10, clearSample: true });
        console.log("[cron] live sync ok:", res);
      } catch (err) {
        console.error("[cron] live sync failed:", err instanceof Error ? err.message : err);
      }
    });
    console.log("Scheduled in-process cron (*/30 * * * *) enabled.");
  }

  await app.listen({ port: config.port, host: config.host });
  console.log(
    `IPOLens Node.js API listening on http://${config.host}:${config.port} (db: ${
      db.isPostgres ? "postgresql" : "sqlite"
    }, ssl: ${config.databaseSsl})`
  );
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
