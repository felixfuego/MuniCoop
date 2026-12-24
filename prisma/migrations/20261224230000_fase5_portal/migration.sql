-- CreateEnum
CREATE TYPE "CanalAviso" AS ENUM ('CORREO', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "EstadoAviso" AS ENUM ('PENDIENTE', 'ENVIANDO', 'ENVIADO', 'FALLIDO');

-- AlterTable
ALTER TABLE "socios" ADD COLUMN     "avisosCorreo" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "avisosWhatsapp" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "estadoDesde" TIMESTAMP(3),
ADD COLUMN     "motivoEstado" TEXT;

-- AlterTable
ALTER TABLE "tipos_prestamo" ADD COLUMN     "avalesRequeridos" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "prestamos" ADD COLUMN     "avalesRequeridos" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "destino" TEXT,
ADD COLUMN     "enLinea" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "solicitadoPorId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "beneficiarios" (
    "id" TEXT NOT NULL,
    "socioId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "dni" TEXT,
    "parentesco" TEXT NOT NULL,
    "telefono" TEXT,
    "porcentaje" DECIMAL(5,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "beneficiarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avales" (
    "id" TEXT NOT NULL,
    "prestamoId" TEXT NOT NULL,
    "socioId" TEXT,
    "nombre" TEXT NOT NULL,
    "dni" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avisos" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "socioId" TEXT NOT NULL,
    "canal" "CanalAviso" NOT NULL,
    "destino" TEXT NOT NULL,
    "asunto" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "estado" "EstadoAviso" NOT NULL DEFAULT 'PENDIENTE',
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "proximoIntento" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "error" TEXT,
    "enviadoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avisos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "beneficiarios_socioId_idx" ON "beneficiarios"("socioId");

-- CreateIndex
CREATE INDEX "avales_socioId_idx" ON "avales"("socioId");

-- CreateIndex
CREATE UNIQUE INDEX "avales_prestamoId_dni_key" ON "avales"("prestamoId", "dni");

-- CreateIndex
CREATE UNIQUE INDEX "avisos_clave_key" ON "avisos"("clave");

-- CreateIndex
CREATE INDEX "avisos_estado_proximoIntento_idx" ON "avisos"("estado", "proximoIntento");

-- AddForeignKey
ALTER TABLE "beneficiarios" ADD CONSTRAINT "beneficiarios_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avales" ADD CONSTRAINT "avales_prestamoId_fkey" FOREIGN KEY ("prestamoId") REFERENCES "prestamos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avales" ADD CONSTRAINT "avales_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Reglas que la base hace cumplir aunque el código fallara
ALTER TABLE "beneficiarios" ADD CONSTRAINT "beneficiarios_porcentaje_check" CHECK ("porcentaje" > 0 AND "porcentaje" <= 100);
ALTER TABLE "tipos_prestamo" ADD CONSTRAINT "tipos_prestamo_avales_check" CHECK ("avalesRequeridos" >= 0);
-- Solo una solicitud en línea sin revisar puede no tener quién la tramita
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_solicitante_check" CHECK (
  "solicitadoPorId" IS NOT NULL OR ("enLinea" AND "estado" IN ('SOLICITADO', 'RECHAZADO', 'CANCELADO'))
);
