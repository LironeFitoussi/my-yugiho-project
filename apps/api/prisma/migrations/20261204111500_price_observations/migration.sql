-- CreateTable
CREATE TABLE "price_observations" (
    "id" UUID NOT NULL,
    "printing_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "observed_at" TIMESTAMP(3) NOT NULL,
    "confirmed_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "price_observations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_observations_printing_id_source_observed_at_idx" ON "price_observations"("printing_id", "source", "observed_at");

-- AddForeignKey
ALTER TABLE "price_observations" ADD CONSTRAINT "price_observations_printing_id_fkey" FOREIGN KEY ("printing_id") REFERENCES "printings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A price can never be negative.
ALTER TABLE "price_observations" ADD CONSTRAINT "price_observations_amount_positive" CHECK ("amount_minor" > 0);

-- Prices are catalog data: readable by everyone, written only by the owner (price sync).
GRANT SELECT ON "price_observations" TO app_user;
ALTER TABLE "price_observations" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "catalog_read" ON "price_observations" FOR SELECT TO app_user USING (true);
