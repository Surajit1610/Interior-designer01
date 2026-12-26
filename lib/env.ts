import { z } from "zod";

const databaseEnvironment = z.object({
  MONGODB_URI: z.string().trim().regex(/^mongodb(?:\+srv)?:\/\/[^\s/]+/),
  MONGODB_DB_NAME: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,63}$/)
    .refine((name) => !["admin", "config", "local"].includes(name.toLowerCase())),
  FORMA_DEMO_SEED: z.enum(["true", "false"]).default("false"),
});

export function readDatabaseEnvironment(source: Record<string, string | undefined> = process.env) {
  const result = databaseEnvironment.safeParse(source);
  if (!result.success) {
    const keys = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Invalid database configuration: ${keys.join(", ")}`);
  }
  return result.data;
}
