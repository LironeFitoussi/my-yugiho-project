-- Every artwork passcode of a card. YGOPRODeck lists alternate arts under their own ids and its
-- endpoints disagree on which id is the main one, so re-imports match cards through any of them.
ALTER TABLE "cards" ADD COLUMN "art_passcodes" TEXT[] DEFAULT ARRAY[]::TEXT[];

CREATE INDEX "cards_art_passcodes_idx" ON "cards" USING GIN ("art_passcodes");
