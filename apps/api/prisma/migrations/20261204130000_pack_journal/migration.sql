-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('USD', 'EUR', 'ILS');

-- CreateTable
CREATE TABLE "purchases" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "set_id" TEXT,
    "pack_count" INTEGER NOT NULL,
    "total_minor" INTEGER,
    "currency" "Currency",
    "purchased_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pack_openings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "set_id" TEXT NOT NULL,
    "opened_on" DATE NOT NULL,
    "purchase_id" UUID,
    "pack_index" INTEGER,
    "cost_minor" INTEGER,
    "currency" "Currency",
    "card_count" INTEGER NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pack_openings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pack_opening_cards" (
    "opening_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "printing_id" TEXT NOT NULL,
    "edition" "Edition" NOT NULL,
    "condition" "Condition" NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "pack_opening_cards_pkey" PRIMARY KEY ("opening_id","printing_id","edition","condition")
);

-- CreateIndex
CREATE INDEX "purchases_user_id_purchased_on_idx" ON "purchases"("user_id", "purchased_on");

-- CreateIndex
CREATE INDEX "pack_openings_user_id_opened_on_idx" ON "pack_openings"("user_id", "opened_on");

-- CreateIndex
CREATE UNIQUE INDEX "pack_openings_user_id_idempotency_key_key" ON "pack_openings"("user_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "pack_openings_purchase_id_pack_index_key" ON "pack_openings"("purchase_id", "pack_index");

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "card_sets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pack_openings" ADD CONSTRAINT "pack_openings_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "card_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pack_openings" ADD CONSTRAINT "pack_openings_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pack_opening_cards" ADD CONSTRAINT "pack_opening_cards_opening_id_fkey" FOREIGN KEY ("opening_id") REFERENCES "pack_openings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pack_opening_cards" ADD CONSTRAINT "pack_opening_cards_printing_id_fkey" FOREIGN KEY ("printing_id") REFERENCES "printings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Integrity.
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_pack_count_positive" CHECK ("pack_count" > 0);
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_price_complete"
  CHECK (("total_minor" IS NULL) = ("currency" IS NULL) AND ("total_minor" IS NULL OR "total_minor" >= 0));
ALTER TABLE "pack_openings" ADD CONSTRAINT "pack_openings_card_count_positive" CHECK ("card_count" > 0);
ALTER TABLE "pack_openings" ADD CONSTRAINT "pack_openings_cost_complete"
  CHECK (("cost_minor" IS NULL) = ("currency" IS NULL) AND ("cost_minor" IS NULL OR "cost_minor" >= 0));
ALTER TABLE "pack_openings" ADD CONSTRAINT "pack_openings_purchase_index"
  CHECK (("purchase_id" IS NULL) = ("pack_index" IS NULL) AND ("pack_index" IS NULL OR "pack_index" >= 0));
ALTER TABLE "pack_opening_cards" ADD CONSTRAINT "pack_opening_cards_quantity_positive" CHECK ("quantity" > 0);

-- Private, per user: the same row-level security as the other private tables.
GRANT SELECT, INSERT, UPDATE, DELETE ON "purchases", "pack_openings", "pack_opening_cards" TO app_user;
ALTER TABLE "purchases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pack_openings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pack_opening_cards" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own_rows" ON "purchases" FOR ALL TO app_user
  USING ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid);
CREATE POLICY "own_rows" ON "pack_openings" FOR ALL TO app_user
  USING ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid);
CREATE POLICY "own_rows" ON "pack_opening_cards" FOR ALL TO app_user
  USING ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK ("user_id" = nullif(current_setting('app.user_id', true), '')::uuid);
