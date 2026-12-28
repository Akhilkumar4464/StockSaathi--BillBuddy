import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import { isOriginAllowed } from "../src/app.js";
import { env } from "../src/config/env.js";
import { requireRole } from "../src/middleware/authorize.js";
import { validate } from "../src/middleware/validate.js";
import {
  createUserSchema,
  demoLoginSchema,
  loginSchema,
  registerSchema,
  setupOwnerSchema,
} from "../src/validators/auth.schema.js";

test("demoLoginSchema allows owner and cashier roles only", () => {
  assert.equal(demoLoginSchema.parse({}).role, "owner");
  assert.equal(demoLoginSchema.safeParse({ role: "cashier" }).success, true);
  assert.equal(demoLoginSchema.safeParse({ role: "admin" }).success, false);
});

test("registerSchema allows owner and cashier roles and rejects other roles", () => {
  const owner = registerSchema.safeParse({
    name: "Asha",
    email: "asha@shop.in",
    password: "password123",
    role: "owner",
  });
  assert.equal(owner.success, true);

  const cashier = registerSchema.safeParse({
    name: "Ravi",
    email: "ravi@shop.in",
    password: "password123",
    role: "cashier",
  });
  assert.equal(cashier.success, true);

  const badRole = registerSchema.safeParse({
    name: "Admin",
    email: "admin@shop.in",
    password: "password123",
    role: "superadmin",
  });
  assert.equal(badRole.success, false);
});

test("loginSchema validates email and password", () => {
  const valid = loginSchema.safeParse({ email: "Owner@Shop.in", password: "secret" });
  assert.equal(valid.success, true);
  assert.equal(valid.data.email, "owner@shop.in");

  const invalid = loginSchema.safeParse({ email: "not-an-email", password: "" });
  assert.equal(invalid.success, false);
});

test("setupOwnerSchema validates GSTIN format when provided", () => {
  const valid = setupOwnerSchema.safeParse({
    name: "Ramesh Gupta",
    email: "ramesh@kirana.in",
    password: "password123",
    gstin: "27AABCU9603R1ZM",
  });
  assert.equal(valid.success, true);

  const invalid = setupOwnerSchema.safeParse({
    name: "Ramesh Gupta",
    email: "ramesh@kirana.in",
    password: "password123",
    gstin: "INVALID123",
  });
  assert.equal(invalid.success, false);
});

test("createUserSchema defaults role to cashier", () => {
  const parsed = createUserSchema.parse({
    name: "Suresh",
    email: "suresh@kirana.in",
    password: "password123",
  });
  assert.equal(parsed.role, "cashier");
});

test("requireRole blocks cashier from owner routes and allows owner", () => {
  const guard = requireRole("owner");

  let cashierErr = null;
  guard({ user: { role: "cashier" } }, {}, (err) => {
    cashierErr = err;
  });
  assert.equal(cashierErr.statusCode, 403);
  assert.equal(cashierErr.code, "FORBIDDEN");

  let ownerErr = "unset";
  guard({ user: { role: "owner" } }, {}, (err) => {
    ownerErr = err;
  });
  assert.equal(ownerErr, undefined);
});

test("validate middleware rejects malformed body with 400", () => {
  const mw = validate(loginSchema);
  let capturedErr = null;
  mw({ body: { email: "bad", password: "" } }, {}, (err) => {
    capturedErr = err;
  });
  assert.equal(capturedErr.statusCode, 400);
  assert.equal(capturedErr.code, "VALIDATION_ERROR");
  assert.ok(Array.isArray(capturedErr.details));
});

test("JWT signs and verifies subject and role", () => {
  const token = jwt.sign({ sub: "user123", role: "owner" }, env.jwtSecret, { expiresIn: "1h" });
  const decoded = jwt.verify(token, env.jwtSecret);
  assert.equal(decoded.sub, "user123");
  assert.equal(decoded.role, "owner");
});

test("isOriginAllowed normalizes trailing slashes and supports Vercel preview wildcards", () => {
  const raw = "https://stocksaathi-billbuddy-frontend*.vercel.app/,http://localhost:5173";
  assert.equal(
    isOriginAllowed("https://stocksaathi-billbuddy-frontend-fgehx1fkv.vercel.app", raw),
    true
  );
  assert.equal(isOriginAllowed("https://stocksaathi-billbuddy-frontend.vercel.app", raw), true);
  assert.equal(isOriginAllowed("http://localhost:5173", raw), true);
  assert.equal(isOriginAllowed("https://evil-site.vercel.app", raw), false);
});
