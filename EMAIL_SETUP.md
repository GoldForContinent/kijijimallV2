# Email setup

PataKaribu sends Supabase Auth verification email through Resend SMTP.

## What is already configured

- Resend sending domain: `patakaribu.co.ke` (region: Ireland / eu-west-1).
- Resend API key: `patakaribu-supabase`, sending access only.
- Supabase Auth SMTP: enabled.
  - Host: `smtp.resend.com`
  - Port: `465`
  - Username: `resend`
  - Sender: `PataKaribu <no-reply@patakaribu.co.ke>`
- Supabase Auth email confirmation: enabled.
- Supabase site URL: `https://patakaribu.co.ke`.
- Supabase redirect allowlist includes `https://patakaribu.co.ke/**`, `https://www.patakaribu.co.ke/**`, `https://*.vercel.app/**`, and localhost.
- App signup now sends a verification link. The link opens `/auth/callback`, creates the session, and returns the shopper to checkout when they came from checkout.
- Vercel project `kijijimall-v2-yogg` has `patakaribu.co.ke` connected to Production and `www.patakaribu.co.ke` set as a 308 redirect to the apex domain.
- Vercel Production environment variable `NEXT_PUBLIC_SITE_URL=https://patakaribu.co.ke` keeps auth links on the canonical domain even if someone opens the old Vercel hostname.

No API key, SMTP password, or token is stored in this repository or shown in the app.

## Domain status

`patakaribu.co.ke` is active and verified:

- Truehost DNS has the apex `A` record and `www` CNAME required by Vercel.
- Resend shows `patakaribu.co.ke` as **Verified / Forge Ready**.
- DKIM, `send`, `rsend`, and DMARC records are in place.
- Vercel Production domains have Valid Configuration: the apex returns `200` and `www` returns `308 https://patakaribu.co.ke/`.

The records below are kept as the reference set. If Truehost asks for a full name, use the values in the first column. If it accepts short names, use the part before the domain.

| Type  | Name                                   | Content                                                                                                                                                                                                                                                                                  |
| ----- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TXT   | `resend._domainkey.patakaribu.co.ke`   | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCX/MFzqLfeRWobS9h9dt/4OdrsytOOt1vIQ72EM8pLewI4r6vMMejg6pkXnLe8yQGgLV9mMcQv+1JoK5BWtTumAmRXi4GjEZuB/Zgi8oJnY941SzR9iO3g8yC7atMaKmxj0+8+D2gAElJCswd4U4K67Psul6JqPCm+1uSXUomTgwIDAQAB` |
| CNAME | `rsend.patakaribu.co.ke`               | `rsend-euw1.forge.rmta.net`                                                                                                                                                                                                                                                              |
| CNAME | `send.patakaribu.co.ke`                | `send.forge.rmta.net`                                                                                                                                                                                                                                                                    |
| TXT   | `_dmarc.patakaribu.co.ke`              | `v=DMARC1; p=none;`                                                                                                                                                                                                                                                                      |

Use automatic TTL if offered. Otherwise use 3600 seconds.

Resend → Domains → `patakaribu.co.ke` shows the domain as verified. If DNS is ever changed, recheck it there.

## Abuse limits

Verification email is capped in the app so abuse cannot finish the Resend allowance:

- Signup: 10 accounts per IP per hour and 5 attempts per email/phone/username per hour.
- Resend verification: 3 per email per hour and 5 requests per IP per hour.
- Signup plus resend share a budget of 30 emails per hour and 80 per day.
- Both endpoints have a same-origin CSRF guard.
- Attempts are counted in `auth_events`, which is shared across Vercel serverless instances.

For a large launch, raise the shared caps after moving to a paid sending plan. For determined automated abuse, add Vercel WAF rules or Supabase Auth CAPTCHA (Turnstile/hCaptcha).

## Local Supabase CLI

The local config uses `pass = "env(RESEND_API_KEY)"`. Put `RESEND_API_KEY` in `.env.local` for local Supabase work. `.env.local` is gitignored and must never be committed.

## Vercel configuration

Email needs no Vercel environment variable. Supabase holds the SMTP credential.

The custom app domain is already configured in Vercel:

- `patakaribu.co.ke` is connected to Production.
- `www.patakaribu.co.ke` is a 308 permanent redirect to `patakaribu.co.ke`.
- Supabase Auth site URL and redirect allowlist are updated to match.

Add these Vercel DNS records in Truehost as well. They are separate from the Resend records above.

| Type  | Name | Value                                        |
| ----- | ---- | -------------------------------------------- |
| A     | `@`  | `216.198.79.1`                               |
| CNAME | `www`| `6c6aa0da9d75a3c9.vercel-dns-017.com.`       |

## Test after DNS is verified

1. Sign up with a real inbox and a safe `next=/checkout` path.
2. Open the verification email.
3. Confirm that the link opens the app, signs the user in, and returns to checkout.
4. Sign out and sign in again with the same password.
5. Check Resend → Logs and Supabase → Authentication → Logs if an email does not arrive.
