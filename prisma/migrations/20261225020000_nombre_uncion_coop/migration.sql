-- El sistema se llama Uncion Coop. Solo cambia a quien conserva el nombre por defecto.
ALTER TABLE "configuracion_app" ALTER COLUMN "nombreApp" SET DEFAULT 'Uncion Coop';
UPDATE "configuracion_app" SET "nombreApp" = 'Uncion Coop' WHERE "nombreApp" = 'MuniCoop';
