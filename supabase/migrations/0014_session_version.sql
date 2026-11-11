-- Session versioning.
--
-- The session cookie is stateless ("km_user=<id>.<hmac>"), so changing a
-- password or banning an account could not sign the person out of the device
-- they were already using. `session_version` is stamped into the cookie and
-- compared with the row on every request: bump it and every existing cookie
-- for that account stops working.

begin;

alter table users
  add column if not exists session_version integer not null default 0;

commit;
