import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createMongoClient } from "../lib/db/client";
import { assertAuthDatabase, readAuthConfig } from "../features/auth/config";
import { createAuth } from "../features/auth/core";

const origin = "http://localhost:3062";
const secret = "local-test-secret-only-not-for-deployment";

test("admin configuration permits HTTP only on loopback and derives secure cookies from HTTPS", () => {
  assert.equal(readAuthConfig({ BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: origin }).secure, false);
  assert.equal(readAuthConfig({ BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: "https://admin.example.test" }).secure, true);
  assert.throws(() => readAuthConfig({ BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: "http://admin.example.test" }));
  assert.throws(() => readAuthConfig({ BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: "https://admin.example.test/path" }));
});

test("read-only administration refuses a non-demo database", () => {
  const demo = readAuthConfig({ BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: origin, FORMA_ADMIN_MODE: "read-only-demo" });
  assert.throws(() => assertAuthDatabase(demo, "forma_production"), /isolated/);
  assert.doesNotThrow(() => assertAuthDatabase(demo, "forma_demo"));
});

const uri = process.env.FORMA_TEST_MONGODB_URI;
test("Better Auth provisions roles, rejects public registration, and resets and revokes credentials", {
  skip: uri ? false : "Set FORMA_TEST_MONGODB_URI to a disposable replica set.",
}, async () => {
  if (!uri) return;
  const client = createMongoClient(uri);
  const db = client.db(`forma_auth_${randomUUID().replaceAll("-", "")}_test`);
  try {
    await client.connect();
    const config = readAuthConfig({ BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: origin });
    const delivered: { email: string; token: string }[] = [];
    const auth = createAuth(client, db, config, async (email, token) => { delivered.push({ email, token }); });
    const password = "Temporary-test-password-one";
    const updated = "Temporary-test-password-two";
    const email = "owner@example.test";
    const call = (endpoint: string, body: object, ip = "127.0.0.2") =>
      auth.handler(new Request(`${origin}/api/auth/${endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin, "x-forma-auth-ip": ip },
        body: JSON.stringify(body),
      }));
    await auth.api.createUser({ body: { email, name: "Test admin", password, role: "admin" } });
    await auth.api.createUser({ body: { email: "staff@example.test", name: "Test staff", password, role: "user" } });
    assert.equal((await call("sign-up/email", { email: "guest@example.test", password, name: "Guest" })).ok, false);
    assert.equal((await call("sign-in/email", { email, password: "invalid" })).ok, false);

    const signIn = await call("sign-in/email", { email, password });
    assert.equal(signIn.status, 200);
    const cookie = signIn.headers.getSetCookie().find((value) => value.includes("session_token"));
    assert.ok(cookie);
    assert.match(cookie, /HttpOnly/i);
    const headers = new Headers({ cookie: cookie.split(";")[0] });
    assert.equal((await auth.api.getSession({ headers }))?.user.role, "admin");

    assert.equal((await call("request-password-reset", { email: "staff@example.test" })).status, 200);
    assert.equal(delivered.length, 0);
    assert.equal((await call("request-password-reset", { email })).status, 200);
    assert.equal(delivered.length, 1);
    assert.equal(delivered[0].email, email);
    const { token } = delivered[0];
    assert.equal((await call("reset-password", { token, newPassword: updated })).status, 200);
    assert.equal(await auth.api.getSession({ headers }), null);
    assert.equal((await call("reset-password", { token, newPassword: updated })).ok, false);
    assert.equal((await call("sign-in/email", { email, password })).ok, false);
    const changed = "Temporary-test-password-three";
    const sessionCookie = async (password: string) => {
      const response = await call("sign-in/email", { email, password });
      assert.equal(response.status, 200);
      const value = response.headers.getSetCookie().find((entry) => entry.includes("session_token"));
      assert.ok(value);
      return value.split(";")[0];
    };
    const active = await sessionCookie(updated);
    const other = await sessionCookie(updated);
    const change = (currentPassword: string) => auth.handler(new Request(`${origin}/api/auth/change-password`, {
      method: "POST", headers: { "content-type": "application/json", origin, cookie: active, "x-forma-auth-ip": "127.0.0.2" },
      body: JSON.stringify({ currentPassword, newPassword: changed, revokeOtherSessions: true }),
    }));
    assert.equal((await change(password)).ok, false);
    const passwordChange = await change(updated);
    assert.equal(passwordChange.status, 200);
    const current = passwordChange.headers.getSetCookie().find((entry) => entry.includes("session_token"));
    assert.ok(current);
    assert.equal((await auth.api.getSession({ headers: new Headers({ cookie: current.split(";")[0] }) }))?.user.role, "admin");
    assert.equal(await auth.api.getSession({ headers: new Headers({ cookie: other }) }), null);
    await sessionCookie(changed);
  } finally {
    try {
      await db.dropDatabase();
    } finally {
      await client.close();
    }
  }
});
