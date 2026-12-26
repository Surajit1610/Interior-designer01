import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createMongoClient } from "../lib/db/client";
import { databaseSchemaVersion, initializeDatabase } from "../lib/db/initialize";
import { assertDemoSeedTarget, seedDemo } from "../lib/db/seed";
import { readDatabaseEnvironment } from "../lib/env";

async function run() {
  const command = process.argv[2];
  if (command !== "init" && command !== "seed") throw new Error("Expected init or seed.");
  for (const file of [".env.local", ".env"]) {
    if (existsSync(file)) loadEnvFile(file);
  }
  const env = readDatabaseEnvironment();
  const seedEnabled = env.FORMA_DEMO_SEED === "true";
  if (command === "seed") assertDemoSeedTarget(env.MONGODB_DB_NAME, seedEnabled);

  const client = createMongoClient(env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db(env.MONGODB_DB_NAME);
    if (command === "init") {
      await initializeDatabase(db);
      console.log(`Initialized database schema v${databaseSchemaVersion} in ${db.databaseName}.`);
    } else {
      await seedDemo(client, db, seedEnabled);
      console.log(`Fictional demo content is ready in ${db.databaseName}.`);
    }
  } finally {
    await client.close();
  }
}

run().catch((error: unknown) => {
  const safeMessages = /^(Invalid database configuration:|Demo seeding requires|Expected init or seed)/;
  const message = error instanceof Error && safeMessages.test(error.message)
    ? error.message
    : "Database operation failed. Check MongoDB connectivity, privileges, and schema compatibility. Seeding requires a replica set.";
  console.error(message);
  process.exitCode = 1;
});
