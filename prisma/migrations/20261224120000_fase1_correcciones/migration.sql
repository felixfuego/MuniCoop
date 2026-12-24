-- Acceso: contraseña temporal obligatoria de cambiar, cierre de sesiones y límite de intentos
ALTER TABLE "usuarios" ADD COLUMN "debeCambiarPassword" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "sesionVersion" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "socios" ADD COLUMN "sesionVersion" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "intentos_acceso" (
    "clave" TEXT NOT NULL,
    "intentos" INTEGER NOT NULL,
    "desde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "intentos_acceso_pkey" PRIMARY KEY ("clave")
);

-- Interés: un solo pago por cuenta y mes
ALTER TABLE "movimientos_ahorro" ADD COLUMN "periodoInteres" TEXT;
ALTER TABLE "movimientos_aportacion" ADD COLUMN "periodoInteres" TEXT;

-- Los intereses ya pagados se toman como los del mes anterior a su fecha (hora de
-- Honduras). Si un mes se pagó dos veces, solo el primer pago lleva el periodo; los
-- demás se conservan sin él para que se puedan revisar.
UPDATE "movimientos_ahorro" m SET "periodoInteres" = p.periodo
FROM (
    SELECT id, periodo, row_number() OVER (PARTITION BY cuenta, periodo ORDER BY fecha, id) AS orden
    FROM (
        SELECT id, "cuentaAhorroId" AS cuenta, fecha,
            to_char(fecha - INTERVAL '6 hours' - INTERVAL '1 month', 'YYYY-MM') AS periodo
        FROM "movimientos_ahorro" WHERE tipo = 'INTERES'
    ) x
) p
WHERE p.id = m.id AND p.orden = 1;

UPDATE "movimientos_aportacion" m SET "periodoInteres" = p.periodo
FROM (
    SELECT id, periodo, row_number() OVER (PARTITION BY cuenta, periodo ORDER BY fecha, id) AS orden
    FROM (
        SELECT id, "cuentaAportacionId" AS cuenta, fecha,
            to_char(fecha - INTERVAL '6 hours' - INTERVAL '1 month', 'YYYY-MM') AS periodo
        FROM "movimientos_aportacion" WHERE tipo = 'INTERES'
    ) x
) p
WHERE p.id = m.id AND p.orden = 1;

CREATE UNIQUE INDEX "movimientos_ahorro_cuentaAhorroId_periodoInteres_key" ON "movimientos_ahorro"("cuentaAhorroId", "periodoInteres");
CREATE UNIQUE INDEX "movimientos_aportacion_cuentaAportacionId_periodoInteres_key" ON "movimientos_aportacion"("cuentaAportacionId", "periodoInteres");

-- Última barrera contra saldos negativos. NOT VALID: no revisa las filas que ya existen,
-- así la migración no falla si alguna quedó mal; sí rechaza toda escritura nueva.
ALTER TABLE "cuentas_ahorro" ADD CONSTRAINT "cuentas_ahorro_saldo_no_negativo" CHECK ("saldo" >= 0) NOT VALID;
ALTER TABLE "cuentas_aportacion" ADD CONSTRAINT "cuentas_aportacion_saldo_no_negativo" CHECK ("saldo" >= 0) NOT VALID;

-- Refinanciamiento: pasa por aprobación, y una solicitud rechazada permite presentar otra
ALTER TYPE "EstadoCuota" ADD VALUE 'REFINANCIADA';
DROP INDEX "prestamos_prestamoOrigenId_key";
ALTER TABLE "prestamos" ADD COLUMN "motivoRefinanciamiento" TEXT;
CREATE INDEX "prestamos_prestamoOrigenId_idx" ON "prestamos"("prestamoOrigenId");
