-- Run with psql as the database owner after verifying the account out of band.
-- Bind both uid and email with psql -v. Never accept these from a public route.
\set ON_ERROR_STOP on
BEGIN;
UPDATE users SET role = 'admin'
 WHERE id = :'uid'::uuid AND email = :'email'
 RETURNING id AS verified_id \gset
COMMIT;
\echo SUPER_ADMIN_ID=:verified_id
