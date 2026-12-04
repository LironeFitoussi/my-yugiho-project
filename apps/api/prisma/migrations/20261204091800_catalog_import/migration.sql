-- Phase 3: prepare the catalog for the YGOPRODeck import (decisions in PRD section 21).

-- Card kinds the source has besides monster, spell and trap.
ALTER TYPE "CardKind" ADD VALUE 'skill';
ALTER TYPE "CardKind" ADD VALUE 'token';

ALTER TABLE "cards" ADD COLUMN "link_rating" INTEGER,
ADD COLUMN "pendulum_scale" INTEGER;

-- Sets: several products share a code prefix, so the code is no longer unique. Re-imports match
-- on the source name instead.
DROP INDEX "card_sets_code_key";
ALTER TABLE "card_sets" ADD COLUMN "expected_printings" INTEGER,
ADD COLUMN "source_name" TEXT;
UPDATE "card_sets" SET "source_name" = "name";
ALTER TABLE "card_sets" ALTER COLUMN "source_name" SET NOT NULL;
CREATE UNIQUE INDEX "card_sets_source_name_key" ON "card_sets"("source_name");
CREATE INDEX "card_sets_code_idx" ON "card_sets"("code");

-- Printings: rarity becomes a text slug (existing values are already valid slugs), and edition
-- moves to the inventory lot because the source does not provide it.
DROP INDEX "printings_set_id_set_code_rarity_edition_language_key";
ALTER TABLE "printings" ALTER COLUMN "rarity" TYPE TEXT USING "rarity"::text;
DROP TYPE "Rarity";
ALTER TABLE "printings" DROP COLUMN "edition";
CREATE UNIQUE INDEX "printings_set_id_set_code_rarity_language_key" ON "printings"("set_id", "set_code", "rarity", "language");

-- Edition, now only used by lots, gains "unknown". The type is recreated rather than altered so
-- the new value can be used as a default inside this same migration.
ALTER TYPE "Edition" RENAME TO "Edition_old";
CREATE TYPE "Edition" AS ENUM ('first', 'unlimited', 'limited', 'unknown');
DROP TYPE "Edition_old";

DROP INDEX "inventory_lots_user_id_printing_id_condition_key";
ALTER TABLE "inventory_lots" ADD COLUMN "edition" "Edition" NOT NULL DEFAULT 'unknown';
CREATE UNIQUE INDEX "inventory_lots_user_id_printing_id_edition_condition_key" ON "inventory_lots"("user_id", "printing_id", "edition", "condition");

-- Import runs: written by the migration owner only.
CREATE TYPE "SyncStatus" AS ENUM ('running', 'succeeded', 'skipped', 'failed');

CREATE TABLE "catalog_sync_runs" (
    "id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "source_version" TEXT,
    "scope" TEXT,
    "dry_run" BOOLEAN NOT NULL DEFAULT false,
    "status" "SyncStatus" NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),
    "report" JSONB,
    "error" TEXT,

    CONSTRAINT "catalog_sync_runs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "catalog_sync_runs_source_started_at_idx" ON "catalog_sync_runs"("source", "started_at");

-- No grant and no policy: app_user can neither see nor change import runs.
ALTER TABLE "catalog_sync_runs" ENABLE ROW LEVEL SECURITY;
