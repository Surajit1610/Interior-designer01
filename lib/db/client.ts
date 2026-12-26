import { MongoClient, type Db } from "mongodb";
import { readDatabaseEnvironment } from "../env";

export function createMongoClient(uri: string) {
  return new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000 });
}

const shared = globalThis as typeof globalThis & {
  formaMongo?: Promise<MongoClient>;
};

export function getMongoClient(): Promise<MongoClient> {
  const env = readDatabaseEnvironment();
  if (!shared.formaMongo) {
    const client = createMongoClient(env.MONGODB_URI);
    shared.formaMongo = client.connect().catch(async (error: unknown) => {
      await client.close().catch(() => undefined);
      delete shared.formaMongo;
      throw error;
    });
  }
  return shared.formaMongo;
}

export async function getDatabase(): Promise<Db> {
  return (await getMongoClient()).db(readDatabaseEnvironment().MONGODB_DB_NAME);
}
