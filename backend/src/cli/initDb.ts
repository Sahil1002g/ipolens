import { db } from "../db.js";
import { seedGlossaryTerms } from "../services/liveSync.js";

async function main() {
  await db.initSchema();
  const glossaryCount = await seedGlossaryTerms(db);
  console.log(
    `Initialized schema on ${db.isPostgres ? "PostgreSQL" : "SQLite"} and ensured ${glossaryCount} glossary terms.`
  );
  await db.close();
}

main().catch((err) => {
  console.error("DB init failed:", err);
  process.exit(1);
});
