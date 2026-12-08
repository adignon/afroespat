-- Types d'entraide définis par les admins : l'énumération `HelpType` devient une
-- table `help_types`. Les colonnes passent en texte par transtypage, sans perte.

CREATE TABLE "help_types" (
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "requestable" BOOLEAN NOT NULL DEFAULT true,
    "profile_selectable" BOOLEAN NOT NULL DEFAULT true,
    "matches" TEXT[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "help_types_pkey" PRIMARY KEY ("code")
);

INSERT INTO "help_types" ("code","label","sort_order","active","requestable","profile_selectable","matches") VALUES
  ('PAPERWORK','Démarches',10,true,true,true,ARRAY['PAPERWORK']),
  ('SERVICE','Service',20,true,true,true,ARRAY['SERVICE']),
  ('RIDE','Trajet',30,true,true,true,ARRAY['RIDE']),
  ('MATERIAL','Matériel',40,true,true,true,ARRAY['MATERIAL']),
  ('JOB','Relecture CV',50,true,false,true,ARRAY[]::TEXT[]),
  ('HOUSING','Logement',60,true,false,true,ARRAY[]::TEXT[]),
  ('WELCOME','Accueil',70,true,false,true,ARRAY['SERVICE','RIDE','MATERIAL']),
  ('OTHER','Autre',80,true,true,true,ARRAY['OTHER']);

ALTER TABLE "help_requests" ALTER COLUMN "type" TYPE TEXT USING "type"::text;
ALTER TABLE "user_profiles" ALTER COLUMN "help_types" TYPE TEXT[] USING "help_types"::text[];

DROP TYPE "HelpType";
