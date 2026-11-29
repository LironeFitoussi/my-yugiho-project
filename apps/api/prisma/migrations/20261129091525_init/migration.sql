-- CreateEnum
CREATE TYPE "CardKind" AS ENUM ('monster', 'spell', 'trap');

-- CreateEnum
CREATE TYPE "Rarity" AS ENUM ('common', 'rare', 'super_rare', 'ultra_rare', 'secret_rare', 'ultimate_rare', 'ghost_rare', 'starlight_rare');

-- CreateEnum
CREATE TYPE "Edition" AS ENUM ('first', 'unlimited', 'limited');

-- CreateEnum
CREATE TYPE "Language" AS ENUM ('en', 'ja', 'de', 'fr', 'it', 'es', 'pt', 'ko');

-- CreateEnum
CREATE TYPE "Condition" AS ENUM ('mint', 'near_mint', 'excellent', 'good', 'light_played', 'played', 'poor');

-- CreateEnum
CREATE TYPE "CardView" AS ENUM ('grid', 'table', 'binder');

-- CreateTable
CREATE TABLE "cards" (
    "id" UUID NOT NULL,
    "passcode" TEXT,
    "name" TEXT NOT NULL,
    "kind" "CardKind" NOT NULL,
    "subtype" TEXT,
    "attribute" TEXT,
    "race" TEXT,
    "level" INTEGER,
    "atk" INTEGER,
    "def" INTEGER,
    "text" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "source_updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "card_sets" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "release_date" DATE,
    "box_art_key" TEXT,
    "list_complete" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL,

    CONSTRAINT "card_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "printings" (
    "id" TEXT NOT NULL,
    "card_id" UUID NOT NULL,
    "set_id" TEXT NOT NULL,
    "set_code" TEXT NOT NULL,
    "rarity" "Rarity" NOT NULL,
    "edition" "Edition",
    "language" "Language" NOT NULL,
    "thumb_key" TEXT,
    "full_key" TEXT,

    CONSTRAINT "printings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profiles" (
    "user_id" UUID NOT NULL,
    "display_name" TEXT,
    "preferred_view" "CardView" NOT NULL DEFAULT 'grid',
    "preferred_currency" TEXT NOT NULL DEFAULT 'USD',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "tracked_sets" (
    "user_id" UUID NOT NULL,
    "set_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tracked_sets_pkey" PRIMARY KEY ("user_id","set_id")
);

-- CreateTable
CREATE TABLE "inventory_lots" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "printing_id" TEXT NOT NULL,
    "condition" "Condition" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_lots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cards_passcode_key" ON "cards"("passcode");

-- CreateIndex
CREATE INDEX "cards_name_idx" ON "cards"("name");

-- CreateIndex
CREATE UNIQUE INDEX "card_sets_code_key" ON "card_sets"("code");

-- CreateIndex
CREATE INDEX "printings_set_id_idx" ON "printings"("set_id");

-- CreateIndex
CREATE INDEX "printings_card_id_idx" ON "printings"("card_id");

-- CreateIndex
CREATE UNIQUE INDEX "printings_set_id_set_code_rarity_edition_language_key" ON "printings"("set_id", "set_code", "rarity", "edition", "language");

-- CreateIndex
CREATE INDEX "inventory_lots_user_id_printing_id_idx" ON "inventory_lots"("user_id", "printing_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_lots_user_id_printing_id_condition_key" ON "inventory_lots"("user_id", "printing_id", "condition");

-- AddForeignKey
ALTER TABLE "printings" ADD CONSTRAINT "printings_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "printings" ADD CONSTRAINT "printings_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "card_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tracked_sets" ADD CONSTRAINT "tracked_sets_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "card_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_printing_id_fkey" FOREIGN KEY ("printing_id") REFERENCES "printings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
