-- CreateEnum
CREATE TYPE "MetodoInteres" AS ENUM ('FIJO', 'SOBRE_SALDO');

-- AlterEnum
ALTER TYPE "EstadoCuota" ADD VALUE 'ELIMINADA';

-- AlterEnum
ALTER TYPE "TipoMovimiento" ADD VALUE 'REVERSO';

-- AlterEnum
ALTER TYPE "TipoPago" ADD VALUE 'CARGOS_REFINANCIAMIENTO';

-- AlterTable
ALTER TABLE "cuotas_amortizacion" ADD COLUMN     "capitalPagado" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "diasMoraCalculados" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "interesPagado" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "moraGenerada" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "moraPagada" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "movimientos_ahorro" ADD COLUMN     "reversaAId" TEXT;

-- AlterTable
ALTER TABLE "movimientos_aportacion" ADD COLUMN     "reversaAId" TEXT;

-- AlterTable
ALTER TABLE "pagos" ADD COLUMN     "anuladoEn" TIMESTAMP(3),
ADD COLUMN     "anuladoPorId" TEXT,
ADD COLUMN     "capital" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "interes" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "mora" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "motivoAnulacion" TEXT,
ADD COLUMN     "numeroRecibo" INTEGER,
ADD COLUMN     "respaldo" JSONB;

-- Los pagos que ya existen son abonos a capital: se numeran en el orden en que se hicieron
UPDATE "pagos" p SET "numeroRecibo" = x.numero, "capital" = p."monto"
FROM (SELECT id, row_number() OVER (ORDER BY "createdAt", id) AS numero FROM "pagos") x
WHERE x.id = p.id;
ALTER TABLE "pagos" ALTER COLUMN "numeroRecibo" SET NOT NULL;

-- AlterTable
ALTER TABLE "prestamos" ADD COLUMN     "diasGracia" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "metodoInteres" "MetodoInteres" NOT NULL DEFAULT 'FIJO',
ADD COLUMN     "tasaMoraMensual" DECIMAL(6,4) NOT NULL DEFAULT 0,
ADD COLUMN     "tipoPrestamoId" TEXT;

-- AlterTable
ALTER TABLE "refinanciamientos" ADD COLUMN     "saldoMoraPendiente" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "tipos_prestamo" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "metodoInteres" "MetodoInteres" NOT NULL,
    "tasaInteresMensual" DECIMAL(6,4) NOT NULL,
    "plazoMaximoMeses" INTEGER NOT NULL,
    "montoMaximo" DECIMAL(12,2),
    "porcentajeGastosAdministrativos" DECIMAL(6,4) NOT NULL,
    "comisionDesembolso" DECIMAL(12,2) NOT NULL,
    "tasaMoraMensual" DECIMAL(6,4) NOT NULL,
    "diasGracia" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tipos_prestamo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aplicaciones_pago" (
    "id" TEXT NOT NULL,
    "pagoId" TEXT NOT NULL,
    "cuotaId" TEXT NOT NULL,
    "mora" DECIMAL(12,2) NOT NULL,
    "interes" DECIMAL(12,2) NOT NULL,
    "capital" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "aplicaciones_pago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tipos_prestamo_nombre_key" ON "tipos_prestamo"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "aplicaciones_pago_pagoId_cuotaId_key" ON "aplicaciones_pago"("pagoId", "cuotaId");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_ahorro_reversaAId_key" ON "movimientos_ahorro"("reversaAId");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_aportacion_reversaAId_key" ON "movimientos_aportacion"("reversaAId");

-- CreateIndex
CREATE UNIQUE INDEX "pagos_numeroRecibo_key" ON "pagos"("numeroRecibo");

-- CreateIndex
CREATE INDEX "pagos_prestamoId_idx" ON "pagos"("prestamoId");

-- AddForeignKey
ALTER TABLE "movimientos_ahorro" ADD CONSTRAINT "movimientos_ahorro_reversaAId_fkey" FOREIGN KEY ("reversaAId") REFERENCES "movimientos_ahorro"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_aportacion" ADD CONSTRAINT "movimientos_aportacion_reversaAId_fkey" FOREIGN KEY ("reversaAId") REFERENCES "movimientos_aportacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_tipoPrestamoId_fkey" FOREIGN KEY ("tipoPrestamoId") REFERENCES "tipos_prestamo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_anuladoPorId_fkey" FOREIGN KEY ("anuladoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aplicaciones_pago" ADD CONSTRAINT "aplicaciones_pago_pagoId_fkey" FOREIGN KEY ("pagoId") REFERENCES "pagos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aplicaciones_pago" ADD CONSTRAINT "aplicaciones_pago_cuotaId_fkey" FOREIGN KEY ("cuotaId") REFERENCES "cuotas_amortizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ninguna cuota puede quedar cobrada de más
ALTER TABLE "cuotas_amortizacion" ADD CONSTRAINT "cuotas_amortizacion_pagado_valido" CHECK (
    "capitalPagado" BETWEEN 0 AND "abonoCapital"
    AND "interesPagado" BETWEEN 0 AND "abonoInteres"
    AND "moraPagada" BETWEEN 0 AND "moraGenerada"
);
