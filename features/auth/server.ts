import "server-only";

import { getMongoClient } from "../../lib/db/client";
import { readDatabaseEnvironment } from "../../lib/env";
import { assertAuthDatabase, readAuthConfig } from "./config";
import { createAuth, type AdminAuth } from "./core";
import { createResetDelivery } from "./email";

let auth: Promise<AdminAuth> | undefined;

export function getAuth() {
  auth ??= (async () => {
    const config = readAuthConfig();
    const { MONGODB_DB_NAME } = readDatabaseEnvironment();
    assertAuthDatabase(config, MONGODB_DB_NAME);
    const client = await getMongoClient();
    const db = client.db(MONGODB_DB_NAME);
    return createAuth(client, db, config, createResetDelivery(config.origin));
  })().catch((error: unknown) => {
    auth = undefined;
    throw error;
  });

  return auth;
}
