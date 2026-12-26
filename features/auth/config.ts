import { z } from "zod";

const configSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url().transform((value) => new URL(value)).refine((url) => {
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash
      && (url.protocol === "https:" || (loopback && url.protocol === "http:"));
  }),
  FORMA_ADMIN_MODE: z.enum(["standard", "read-only-demo"]).default("standard"),
  FORMA_AUTH_IP_HEADER: z.string().regex(/^[a-zA-Z0-9-]+$/).optional(),
});

export function readAuthConfig(source: Record<string, string | undefined> = process.env) {
  const result = configSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid admin configuration: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
  }

  return {
    secret: result.data.BETTER_AUTH_SECRET,
    origin: result.data.BETTER_AUTH_URL.origin,
    secure: result.data.BETTER_AUTH_URL.protocol === "https:",
    mode: result.data.FORMA_ADMIN_MODE,
    trustedIpHeader: result.data.FORMA_AUTH_IP_HEADER,
  };
}

export function assertAuthDatabase(config: ReturnType<typeof readAuthConfig>, databaseName: string) {
  if (config.mode === "read-only-demo" && !databaseName.endsWith("_demo")) {
    throw new Error("Read-only administration requires an isolated _demo database.");
  }
}
