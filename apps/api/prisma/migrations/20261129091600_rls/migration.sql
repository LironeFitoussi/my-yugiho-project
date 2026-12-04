-- Integrity: a lot always holds at least one copy.
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_quantity_positive" CHECK ("quantity" > 0);

-- Row-level security, as a second layer behind the per-user filters in the application.
--
-- The API runs every private query inside a transaction that does
--   SET LOCAL ROLE app_user;
--   SELECT set_config('app.user_id', '<uid from the verified JWT>', true);
-- app_user cannot bypass RLS, so a query without app.user_id sees no private rows.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN NOBYPASSRLS;
  END IF;
END
$$;

-- The role that runs the API (the migration owner) must be able to switch to app_user.
DO $$
BEGIN
  EXECUTE format('GRANT app_user TO %I', current_user);
END
$$;

GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT ON "cards", "card_sets", "printings" TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON "profiles", "tracked_sets", "inventory_lots" TO app_user;

-- Catalog: readable by everyone; written only by the owner (imports and migrations).
ALTER TABLE "cards" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "card_sets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "printings" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "catalog_read" ON "cards" FOR SELECT TO app_user USING (true);
CREATE POLICY "catalog_read" ON "card_sets" FOR SELECT TO app_user USING (true);
CREATE POLICY "catalog_read" ON "printings" FOR SELECT TO app_user USING (true);

-- Private tables: each user sees and changes only their own rows.
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tracked_sets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_lots" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own_rows" ON "profiles" FOR ALL TO app_user
  USING ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid);
CREATE POLICY "own_rows" ON "tracked_sets" FOR ALL TO app_user
  USING ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid);
CREATE POLICY "own_rows" ON "inventory_lots" FOR ALL TO app_user
  USING ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid);
