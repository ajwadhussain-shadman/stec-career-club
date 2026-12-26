import { betterAuth } from "better-auth/minimal";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import {
  env,
  getSeedAdminEmail,
  isAuthSecretUsable,
  isMongoUriUsable,
  isProductionRuntime,
  trustedOrigins,
} from "../config/env.js";
import { AUDIT, writeAuditLog } from "./audit.js";
import { sendPasswordResetEmail } from "./mailer.js";
import { mongoClient, mongoDb } from "./mongo.js";

/**
 * Better Auth server instance (ESM only - Better Auth does not support
 * CommonJS; this package is "type": "module").
 *
 * MongoDB needs no `auth migrate` step: the Better Auth CLI migrate command is
 * only for Kysely/SQL databases. The MongoDB adapter creates indexes itself.
 */

// Only used so the local scaffold can boot while .env is still a template.
// Production refuses to start without a real 32+ character secret.
const DEV_ONLY_AUTH_SECRET =
  "ccs-local-development-only-insecure-auth-secret-do-not-use-in-production";

function resolveAuthSecret(): string {
  if (isAuthSecretUsable()) return env.BETTER_AUTH_SECRET.trim();

  if (isProductionRuntime()) {
    throw new Error(
      "BETTER_AUTH_SECRET must be set to a 32+ character high-entropy value in production. Generate one with `openssl rand -base64 32`.",
    );
  }

  return DEV_ONLY_AUTH_SECRET;
}

/** Lower-cased verified email that may be promoted to ADMIN (null = disabled). */
const seedAdminEmail = getSeedAdminEmail();

function isVerifiedSeedAdmin(user: {
  email?: string | null;
  emailVerified?: boolean | null;
}): boolean {
  if (!seedAdminEmail || !user.email || !user.emailVerified) return false;
  return user.email.trim().toLowerCase() === seedAdminEmail;
}

/**
 * Whether it is safe to construct Better Auth yet. Constructing the MongoDB
 * adapter immediately starts building indexes (which opens a connection), so
 * the instance is only created once MONGODB_URI is a real connection string.
 */
export function isAuthConfigured(): boolean {
  return isMongoUriUsable();
}

function createAuth() {
  return betterAuth({
    appName: "Career Club STEC (CCS)",
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    secret: resolveAuthSecret(),
    trustedOrigins,

    // The MongoDB adapter receives both the Db and the MongoClient. Passing
    // the client enables transactions on Atlas replica sets / sharded
    // clusters.
    database: mongodbAdapter(mongoDb, { client: mongoClient }),

    // Google Sign-In stays available alongside email + password auth.
    // Club approval (status === "APPROVED") still gates all portal/CR/admin
    // routes, so email/password accounts start as PENDING students.
    emailAndPassword: {
      enabled: true,
      disableSignUp: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      // Email delivery is optional in local/dev; once a sender is configured
      // and verified, this can be turned on together with
      // emailVerification.sendVerificationEmail.
      requireEmailVerification: false,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        try {
          await sendPasswordResetEmail({
            to: user.email,
            name: user.name,
            resetUrl: url,
          });
        } catch (error) {
          // Never let mail failures crash the request or change the generic
          // "if an account exists" response. Keep production logs free of
          // tokens, reset URLs, and passwords.
          console.error(
            "[auth] Failed to send password reset email:",
            error instanceof Error ? error.message : "unknown error",
          );
        }
      },
      onPasswordReset: async ({ user }) => {
        const rawRole = (user as { role?: unknown }).role;
        const role = typeof rawRole === "string" && rawRole.trim() ? rawRole : "STUDENT";
        await writeAuditLog({
          actor: { id: user.id, role },
          action: AUDIT.PASSWORD_RESET,
          targetEntity: "User",
          targetId: user.id,
          summary: "Password reset completed using an email reset link.",
        });
      },
    },
    rateLimit: {
      // Better Auth defaults to enabled only in production; keep local dev
      // friction-free and set explicit production limits for auth endpoints.
      enabled: isProductionRuntime(),
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 300, max: 5 },
        "/reset-password": { window: 300, max: 5 },
        "/change-password": { window: 300, max: 10 },
      },
    },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        // Always let the user pick which Google account to use.
        prompt: "select_account",
        // Deliberately NO `hd` restriction: students use personal Gmail.
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
      },
    },

    user: {
      additionalFields: {
        // All additional fields use `input: false`: Better Auth strips/rejects
        // them from client sign-up and update payloads (and ignores them in
        // OAuth profiles), so nobody can self-assign a role, approval status,
        // cohort, student ID, phone, batch or club membership.
        role: {
          type: "string",
          required: false,
          defaultValue: "STUDENT",
          input: false,
          index: true,
        },
        status: {
          type: "string",
          required: false,
          defaultValue: "PENDING",
          input: false,
          index: true,
        },
        cohortId: {
          type: "string",
          required: false,
          input: false,
          index: true,
        },
        studentId: {
          type: "string",
          required: false,
          input: false,
        },
        department: {
          type: "string",
          required: false,
          input: false,
        },
        batchLabel: {
          type: "string",
          required: false,
          input: false,
        },
        phone: {
          type: "string",
          required: false,
          input: false,
        },
        // Kept for backward compatibility. Approved accounts are always
        // members automatically; no separate application or fee is needed.
        isClubMember: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
          index: true,
        },
        pendingChangeSummary: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },

    databaseHooks: {
      user: {
        create: {
          // Bootstrap the first admin: when the exact email configured in
          // SEED_ADMIN_EMAIL signs in with a verified email (Google sets
          // emailVerified from the ID token), create the user as
          // ADMIN/APPROVED. No public endpoint can request these values.
          before: async (user) => {
            if (!isVerifiedSeedAdmin(user)) return;

            console.info(
              "[auth] Bootstrapping ADMIN account for the email configured in SEED_ADMIN_EMAIL.",
            );

            return {
              data: {
                ...user,
                role: "ADMIN",
                status: "APPROVED",
                isClubMember: true,
              },
            };
          },
        },
      },
      session: {
        create: {
          // Fallback for a seed admin who already existed before
          // SEED_ADMIN_EMAIL was configured: promote them on their next
          // sign-in, under the same exact + verified email check.
          before: async (session, context) => {
            if (!seedAdminEmail || !context) return;

            const internalAdapter = context.context.internalAdapter;
            const existingUser = await internalAdapter.findUserById(
              session.userId,
            );

            if (!existingUser || !isVerifiedSeedAdmin(existingUser)) return;

            // The base `User` type here does not know about additionalFields.
            const user = existingUser as typeof existingUser & {
              role?: string;
              status?: string;
              isClubMember?: boolean;
            };

            if (
              user.role === "ADMIN" &&
              user.status === "APPROVED" &&
              user.isClubMember === true
            ) {
              return;
            }

            await internalAdapter.updateUser(session.userId, {
              role: "ADMIN",
              status: "APPROVED",
              isClubMember: true,
            });
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

let authInstance: Auth | undefined;

/** Builds (once) and returns the real Better Auth instance. */
export function getAuth(): Auth {
  if (!authInstance) {
    authInstance = createAuth();
  }
  return authInstance;
}

/**
 * Named Better Auth export used by the Express app and routes.
 *
 * It is a thin lazy proxy: importing this module while MONGODB_URI is still a
 * placeholder must not construct the MongoDB adapter (which would immediately
 * try to connect in order to build indexes). The real instance is created on
 * first actual use, after the app has confirmed a database URI is configured.
 */
export const auth: Auth = new Proxy({} as Auth, {
  get(_target, property) {
    const target = getAuth();
    const value = Reflect.get(target, property, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
  set(_target, property, value) {
    return Reflect.set(getAuth(), property, value);
  },
  has(_target, property) {
    return property in getAuth();
  },
  ownKeys() {
    return Reflect.ownKeys(getAuth());
  },
  getOwnPropertyDescriptor(_target, property) {
    return Reflect.getOwnPropertyDescriptor(getAuth(), property);
  },
});
