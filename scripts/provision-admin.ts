import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createMongoClient } from "../lib/db/client";
import { readDatabaseEnvironment } from "../lib/env";
import { assertAuthDatabase, readAuthConfig } from "../features/auth/config";
import { createAuth } from "../features/auth/core";
import { provisionInput } from "../features/auth/validation";

async function run() {
  for (const file of [".env.local", ".env"]) {
    if (existsSync(file)) loadEnvFile(file);
  }
  const env = readDatabaseEnvironment();
  const config = readAuthConfig();
  const body = provisionInput.safeParse({
    name: process.env.FORMA_ADMIN_NAME, email: process.env.FORMA_ADMIN_EMAIL, password: process.env.FORMA_ADMIN_PASSWORD,
  });
  if (!body.success) throw new Error("Set FORMA_ADMIN_NAME, FORMA_ADMIN_EMAIL and a 12–128 character FORMA_ADMIN_PASSWORD.");
  assertAuthDatabase(config, env.MONGODB_DB_NAME);

  const client = createMongoClient(env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db(env.MONGODB_DB_NAME);
    await db.collection("verification").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

    const existing = await db.collection<{ role?: string }>("user").findOne({ email: body.data.email });
    if (existing) {
      if (existing.role !== "admin") throw new Error("The requested email belongs to an existing non-admin account.");
      console.log("The requested admin account already exists. Its credentials were preserved.");
      return;
    }
    const auth = createAuth(client, db, config, async () => undefined);
    await auth.api.createUser({ body: { ...body.data, role: "admin" } });
    console.log("Admin account provisioned.");
  } finally {
    await client.close();
  }
}

run().catch((error: unknown) => {
  const safe = /^(Invalid (admin|database) configuration:|Set FORMA_ADMIN_NAME|Read-only demo provisioning|The requested email)/;
  console.error(error instanceof Error && safe.test(error.message) ? error.message : "Admin provisioning failed. Check MongoDB connectivity and permissions.");
  process.exitCode = 1;
});
