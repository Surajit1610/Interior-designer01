import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import type { Db, MongoClient } from "mongodb";
import type { readAuthConfig } from "./config";

export type ResetDelivery = (email: string, token: string) => Promise<void>;

export function createAuth(
  client: MongoClient,
  db: Db,
  config: ReturnType<typeof readAuthConfig>,
  sendReset: ResetDelivery,
) {
  return betterAuth({
    database: mongodbAdapter(db, { client }),
    secret: config.secret,
    baseURL: config.origin,
    trustedOrigins: [config.origin],
    advanced: { useSecureCookies: config.secure, ipAddress: { ipAddressHeaders: ["x-forma-auth-ip"] } },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 1800,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        if (config.mode !== "standard") return;
        const account = await db.collection<{ role?: string; banned?: boolean }>("user").findOne(
          { email: user.email }, { projection: { role: 1, banned: 1 } },
        );
        if (account?.role !== "admin" || account.banned) return;
        await sendReset(user.email, token);
      },
    },
    session: { cookieCache: { enabled: false } },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/sign-in/email": { window: 60, max: 8 },
        "/request-password-reset": { window: 60, max: 4 },
        "/reset-password": { window: 60, max: 8 },
        "/change-password": { window: 60, max: 8 },
      },
    },
    plugins: [admin({ defaultRole: "user", adminRoles: ["admin"] })],
    logger: {
      log(level) {
        if (level === "error" || level === "warn") console.error("Admin authentication reported an internal issue.");
      },
    },
  });
}

export type AdminAuth = ReturnType<typeof createAuth>;
