import { db } from "../db.js";
import { seedGlossaryTerms } from "../services/liveSync.js";

async function main() {
  await db.initSchema();
  const count = await seedGlossaryTerms(db);
  console.log(`Seeded ${count} glossary terms on ${db.isPostgres ? "PostgreSQL" : "SQLite"}. Run npm run sync:live for live IPO data.`);
  await db.close();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
