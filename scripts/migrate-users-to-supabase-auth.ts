/**
 * One-time, idempotent migration from the legacy scrypt accounts in
 * public.users to Supabase Auth identities.
 *
 *   npm run db:migrate-auth
 *
 * Accounts with a password get an auth.users identity and a random temporary
 * password (printed once — hand it to the user out of band). On first login
 * the app forces a password change. Accounts without a password are disabled,
 * as agreed, rather than being given a shared/default credential.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { rootCertificates } from "node:tls";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_POOLER_CA } from "../src/db/supabaseCa";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set in .env`);
  return value;
}

async function main() {
  const pool = new pg.Pool({
    connectionString: required("DIRECT_URL"),
    ssl: {
      ca: [...rootCertificates, SUPABASE_POOLER_CA],
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
    },
    max: 1,
  });

  const admin = createClient(
    required("NEXT_PUBLIC_SUPABASE_URL"),
    required("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  try {
    const { rows: users } = await pool.query<{
      id: number;
      email: string | null;
      name: string;
      password_hash: string | null;
      auth_user_id: string | null;
    }>(
      `select id, email, name, password_hash, auth_user_id from public.users order by id`
    );

    const { data: listed, error: listError } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listError) throw listError;
    const byEmail = new Map(
      (listed?.users ?? []).filter((u) => u.email).map((u) => [u.email!.toLowerCase(), u])
    );

    let linked = 0;
    let disabled = 0;
    let skipped = 0;

    for (const user of users) {
      if (user.auth_user_id) {
        skipped++;
        continue;
      }
      if (!user.email) {
        console.log(`[skip] user ${user.id} has no email`);
        skipped++;
        continue;
      }

      if (!user.password_hash) {
        await pool.query(
          `update public.users
              set status = 'suspended',
                  status_reason = 'Disabled during Supabase Auth migration: no password on file',
                  status_changed_at = now(),
                  session_version = session_version + 1
            where id = $1`,
          [user.id]
        );
        disabled++;
        console.log(`[disabled] ${user.email} — no password on file`);
        continue;
      }

      let authUser = byEmail.get(user.email.toLowerCase());
      if (!authUser) {
        const tempPassword = randomBytes(18).toString("base64url");
        const { data, error } = await admin.auth.admin.createUser({
          email: user.email,
          password: tempPassword,
          email_confirm: true, // no email is sent — keeps migration cost at zero
          user_metadata: { name: user.name, patakaribu_user_id: user.id },
        });
        if (error) throw new Error(`auth create failed for ${user.email}: ${error.message}`);
        authUser = data.user;
        console.log(
          `[temp-password] ${user.email} => ${tempPassword}  (give to the user privately; force a change on first login)`
        );
      }

      await pool.query(
        `update public.users
            set auth_user_id = $2,
                password_hash = null,
                must_change_password = true,
                session_version = session_version + 1
          where id = $1`,
        [user.id, authUser!.id]
      );
      linked++;
    }

    console.log(
      `\nDone. linked=${linked} disabled=${disabled} skipped=${skipped}. ` +
        `Apply 0018_auth_user_link.sql first, then deploy the app with the new auth code.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
