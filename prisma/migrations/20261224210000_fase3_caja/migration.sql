-- CreateEnum
CREATE TYPE "FormaDesembolso" AS ENUM ('EFECTIVO', 'TRANSFERENCIA', 'CHEQUE', 'CUENTA_AHORRO');

-- CreateEnum
CREATE TYPE "EstadoCaja" AS ENUM ('ABIERTA', 'CERRADA');

-- CreateEnum
CREATE TYPE "TipoMovimientoCaja" AS ENUM ('PAGO_PRESTAMO', 'DEPOSITO', 'RETIRO', 'DESEMBOLSO', 'INGRESO', 'EGRESO', 'ANULACION');

-- AlterEnum
ALTER TYPE "TipoMovimiento" ADD VALUE 'DESEMBOLSO';

-- AlterTable
ALTER TABLE "prestamos" ADD COLUMN     "formaDesembolso" "FormaDesembolso";

-- CreateTable
CREATE TABLE "cajas" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "cajeroId" TEXT NOT NULL,
    "abiertaPorId" TEXT,
    "estado" "EstadoCaja" NOT NULL DEFAULT 'ABIERTA',
    "fondoInicial" DECIMAL(12,2) NOT NULL,
    "abiertaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cerradaEn" TIMESTAMP(3),
    "cerradaPorId" TEXT,
    "efectivoEsperado" DECIMAL(12,2),
    "efectivoContado" DECIMAL(12,2),
    "diferencia" DECIMAL(12,2),
    "conteo" JSONB,
    "observacion" TEXT,
    "revisadaEn" TIMESTAMP(3),
    "revisadaPorId" TEXT,
    "notaRevision" TEXT,

    CONSTRAINT "cajas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_caja" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "cajaId" TEXT NOT NULL,
    "tipo" "TipoMovimientoCaja" NOT NULL,
    "metodoPago" "MetodoPago" NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "concepto" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registradoPorId" TEXT NOT NULL,
    "pagoId" TEXT,
    "movimientoAhorroId" TEXT,
    "movimientoAportacionId" TEXT,
    "prestamoId" TEXT,
    "reversaAId" TEXT,

    CONSTRAINT "movimientos_caja_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cajas_numero_key" ON "cajas"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "cajas_abiertaPorId_key" ON "cajas"("abiertaPorId");

-- CreateIndex
CREATE INDEX "cajas_abiertaEn_idx" ON "cajas"("abiertaEn");

-- CreateIndex
CREATE INDEX "cajas_cajeroId_idx" ON "cajas"("cajeroId");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_caja_numero_key" ON "movimientos_caja"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_caja_pagoId_key" ON "movimientos_caja"("pagoId");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_caja_movimientoAhorroId_key" ON "movimientos_caja"("movimientoAhorroId");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_caja_movimientoAportacionId_key" ON "movimientos_caja"("movimientoAportacionId");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_caja_prestamoId_key" ON "movimientos_caja"("prestamoId");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_caja_reversaAId_key" ON "movimientos_caja"("reversaAId");

-- CreateIndex
CREATE INDEX "movimientos_caja_cajaId_idx" ON "movimientos_caja"("cajaId");

-- AddForeignKey
ALTER TABLE "cajas" ADD CONSTRAINT "cajas_cajeroId_fkey" FOREIGN KEY ("cajeroId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cajas" ADD CONSTRAINT "cajas_cerradaPorId_fkey" FOREIGN KEY ("cerradaPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cajas" ADD CONSTRAINT "cajas_revisadaPorId_fkey" FOREIGN KEY ("revisadaPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_cajaId_fkey" FOREIGN KEY ("cajaId") REFERENCES "cajas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_pagoId_fkey" FOREIGN KEY ("pagoId") REFERENCES "pagos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_movimientoAhorroId_fkey" FOREIGN KEY ("movimientoAhorroId") REFERENCES "movimientos_ahorro"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_movimientoAportacionId_fkey" FOREIGN KEY ("movimientoAportacionId") REFERENCES "movimientos_aportacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_prestamoId_fkey" FOREIGN KEY ("prestamoId") REFERENCES "prestamos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_reversaAId_fkey" FOREIGN KEY ("reversaAId") REFERENCES "movimientos_caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Reglas que la base hace cumplir aunque el código fallara
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_monto_check" CHECK ("monto" <> 0);
ALTER TABLE "cajas" ADD CONSTRAINT "cajas_fondo_check" CHECK ("fondoInicial" >= 0);
ALTER TABLE "cajas" ADD CONSTRAINT "cajas_estado_check" CHECK (
  ("estado" = 'ABIERTA' AND "abiertaPorId" IS NOT NULL AND "cerradaEn" IS NULL)
  OR ("estado" = 'CERRADA' AND "abiertaPorId" IS NULL AND "cerradaEn" IS NOT NULL
      AND "diferencia" = "efectivoContado" - "efectivoEsperado")
);
