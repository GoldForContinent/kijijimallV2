/* Admin MFA recovery codes.

   Each row is a single-use backup code. Only the SHA-256 hash is stored so a
   database read cannot reveal a usable code. A row is marked used the moment
   it unlocks the account. */

CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mfa_recovery_codes_user_idx
  ON mfa_recovery_codes (user_id);
