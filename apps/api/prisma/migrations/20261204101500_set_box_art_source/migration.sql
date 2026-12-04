-- Source URL of a set's box art. The API mirrors it on first request and serves its own copy.
ALTER TABLE "card_sets" ADD COLUMN "box_art_source" TEXT;
