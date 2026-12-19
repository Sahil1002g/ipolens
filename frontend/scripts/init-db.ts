import { ensureDbReady } from "../src/server/db";

async function main() {
  const client = await ensureDbReady();
  console.log(
    `Initialized IPOLens schema on ${client.isPostgres ? "PostgreSQL" : "SQLite"} and ensured glossary terms.`
  );
  await client.close();
}

main().catch((err) => {
  console.error("DB init failed:", err);
  process.exit(1);
});
