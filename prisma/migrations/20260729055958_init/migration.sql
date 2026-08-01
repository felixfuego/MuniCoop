-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'CAJERO', 'ANALISTA_CREDITO', 'APROBADOR', 'GERENCIA');

-- CreateEnum
CREATE TYPE "EstadoSocio" AS ENUM ('ACTIVO', 'INACTIVO', 'SUSPENDIDO');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('DNI_FRENTE', 'DNI_REVERSO', 'RECIBO_LUZ', 'RTN', 'CONSTANCIA_TRABAJO');

-- CreateEnum
CREATE TYPE "TipoMovimiento" AS ENUM ('DEPOSITO', 'RETIRO', 'INTERES');

-- CreateEnum
CREATE TYPE "TipoCuentaInteres" AS ENUM ('AHORRO', 'APORTACION');

-- CreateEnum
CREATE TYPE "EstadoPrestamo" AS ENUM ('SOLICITADO', 'EN_APROBACION', 'APROBADO', 'ACTIVO', 'PAGADO', 'REFINANCIADO', 'EN_MORA', 'RECHAZADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "DecisionAprobacion" AS ENUM ('APROBADO', 'RECHAZADO');

-- CreateEnum
CREATE TYPE "EstadoCuota" AS ENUM ('PENDIENTE', 'PAGADA', 'VENCIDA');

-- CreateEnum
CREATE TYPE "TipoPago" AS ENUM ('CUOTA_NORMAL', 'ABONO_CAPITAL_EXTRAORDINARIO', 'PAGO_INICIAL');

-- CreateEnum
CREATE TYPE "MetodoPago" AS ENUM ('EFECTIVO', 'TRANSFERENCIA', 'CHEQUE', 'DEDUCCION_PLANILLA');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "apellido" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "nivelAprobacionMax" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "socios" (
    "id" TEXT NOT NULL,
    "numeroSocio" TEXT NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "dni" TEXT NOT NULL,
    "rtn" TEXT,
    "pasaporte" TEXT,
    "telefonoCodigoPais" TEXT NOT NULL DEFAULT '504',
    "telefonoNumero" TEXT NOT NULL,
    "emailPortal" TEXT,
    "passwordHash" TEXT,
    "debeCambiarPassword" BOOLEAN NOT NULL DEFAULT false,
    "estado" "EstadoSocio" NOT NULL DEFAULT 'ACTIVO',
    "fechaIngreso" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registradoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "socios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direcciones" (
    "id" TEXT NOT NULL,
    "socioId" TEXT NOT NULL,
    "barrioColonia" TEXT NOT NULL,
    "ciudad" TEXT NOT NULL,
    "departamento" TEXT NOT NULL,
    "pais" TEXT NOT NULL DEFAULT 'Honduras',
    "apartadoPostal" TEXT,
    "calle" TEXT NOT NULL,
    "avenida" TEXT NOT NULL,
    "referencias" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "direcciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referencias_personales" (
    "id" TEXT NOT NULL,
    "socioId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "parentesco" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referencias_personales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documentos" (
    "id" TEXT NOT NULL,
    "socioId" TEXT NOT NULL,
    "tipo" "TipoDocumento" NOT NULL,
    "nombreArchivo" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "tamanioBytes" INTEGER NOT NULL,
    "contenido" BYTEA NOT NULL,
    "subidoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuentas_ahorro" (
    "id" TEXT NOT NULL,
    "socioId" TEXT NOT NULL,
    "numeroCuenta" TEXT NOT NULL,
    "saldo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estado" "EstadoSocio" NOT NULL DEFAULT 'ACTIVO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cuentas_ahorro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_ahorro" (
    "id" TEXT NOT NULL,
    "cuentaAhorroId" TEXT NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "saldoResultante" DECIMAL(12,2) NOT NULL,
    "descripcion" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registradoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimientos_ahorro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuentas_aportacion" (
    "id" TEXT NOT NULL,
    "socioId" TEXT NOT NULL,
    "numeroCuenta" TEXT NOT NULL,
    "saldo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estado" "EstadoSocio" NOT NULL DEFAULT 'ACTIVO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cuentas_aportacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_aportacion" (
    "id" TEXT NOT NULL,
    "cuentaAportacionId" TEXT NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "saldoResultante" DECIMAL(12,2) NOT NULL,
    "descripcion" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registradoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimientos_aportacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuraciones_interes" (
    "id" TEXT NOT NULL,
    "tipoCuenta" "TipoCuentaInteres" NOT NULL,
    "tasaAnual" DECIMAL(6,4) NOT NULL,
    "vigenteDesde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vigenteHasta" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "configuraciones_interes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prestamos" (
    "id" TEXT NOT NULL,
    "socioId" TEXT NOT NULL,
    "solicitadoPorId" TEXT NOT NULL,
    "aprobadoPorId" TEXT,
    "desembolsadoPorId" TEXT,
    "prestamoOrigenId" TEXT,
    "fechaSolicitud" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaAprobado" TIMESTAMP(3),
    "fechaDesembolso" TIMESTAMP(3),
    "montoSolicitado" DECIMAL(12,2) NOT NULL,
    "plazoAnios" INTEGER NOT NULL,
    "mesesAPagar" INTEGER NOT NULL,
    "tasaInteresMensual" DECIMAL(6,4) NOT NULL,
    "tasaInteresAnual" DECIMAL(6,4) NOT NULL,
    "porcentajeGastosAdministrativos" DECIMAL(6,4) NOT NULL DEFAULT 0.02,
    "gastosAdministrativos" DECIMAL(12,2),
    "comisionDesembolso" DECIMAL(12,2) NOT NULL,
    "montoADepositar" DECIMAL(12,2),
    "nivelAprobacionRequerido" INTEGER NOT NULL DEFAULT 1,
    "nivelAprobacionActual" INTEGER NOT NULL DEFAULT 1,
    "estado" "EstadoPrestamo" NOT NULL DEFAULT 'SOLICITADO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prestamos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuraciones_niveles_aprobacion" (
    "id" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL,
    "montoMinimo" DECIMAL(12,2) NOT NULL,
    "montoMaximo" DECIMAL(12,2),
    "rolRequerido" "Rol" NOT NULL,
    "vigenteDesde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vigenteHasta" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "configuraciones_niveles_aprobacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aprobaciones_prestamo" (
    "id" TEXT NOT NULL,
    "prestamoId" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "decision" "DecisionAprobacion" NOT NULL,
    "comentario" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aprobaciones_prestamo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuotas_amortizacion" (
    "id" TEXT NOT NULL,
    "prestamoId" TEXT NOT NULL,
    "numeroCuota" INTEGER NOT NULL,
    "fechaVencimiento" TIMESTAMP(3) NOT NULL,
    "abonoCapital" DECIMAL(12,2) NOT NULL,
    "abonoInteres" DECIMAL(12,2) NOT NULL,
    "cuota" DECIMAL(12,2) NOT NULL,
    "saldoPendiente" DECIMAL(12,2) NOT NULL,
    "estado" "EstadoCuota" NOT NULL DEFAULT 'PENDIENTE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cuotas_amortizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagos" (
    "id" TEXT NOT NULL,
    "prestamoId" TEXT NOT NULL,
    "cuotaAmortizacionId" TEXT,
    "monto" DECIMAL(12,2) NOT NULL,
    "tipo" "TipoPago" NOT NULL,
    "metodoPago" "MetodoPago" NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "referencia" TEXT,
    "registradoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "abonos_capital" (
    "id" TEXT NOT NULL,
    "prestamoId" TEXT NOT NULL,
    "pagoId" TEXT NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "saldoAntes" DECIMAL(12,2) NOT NULL,
    "saldoDespues" DECIMAL(12,2) NOT NULL,
    "mesesReducidos" INTEGER NOT NULL,
    "registradoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "abonos_capital_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refinanciamientos" (
    "id" TEXT NOT NULL,
    "prestamoOrigenId" TEXT NOT NULL,
    "prestamoNuevoId" TEXT NOT NULL,
    "saldoCapitalPendiente" DECIMAL(12,2) NOT NULL,
    "saldoInteresPendiente" DECIMAL(12,2) NOT NULL,
    "montoTotalRefinanciado" DECIMAL(12,2) NOT NULL,
    "motivo" TEXT,
    "aprobadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refinanciamientos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT NOT NULL,
    "detalle" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "socios_numeroSocio_key" ON "socios"("numeroSocio");

-- CreateIndex
CREATE UNIQUE INDEX "socios_dni_key" ON "socios"("dni");

-- CreateIndex
CREATE UNIQUE INDEX "socios_rtn_key" ON "socios"("rtn");

-- CreateIndex
CREATE UNIQUE INDEX "socios_emailPortal_key" ON "socios"("emailPortal");

-- CreateIndex
CREATE UNIQUE INDEX "direcciones_socioId_key" ON "direcciones"("socioId");

-- CreateIndex
CREATE UNIQUE INDEX "documentos_socioId_tipo_key" ON "documentos"("socioId", "tipo");

-- CreateIndex
CREATE UNIQUE INDEX "cuentas_ahorro_socioId_key" ON "cuentas_ahorro"("socioId");

-- CreateIndex
CREATE UNIQUE INDEX "cuentas_ahorro_numeroCuenta_key" ON "cuentas_ahorro"("numeroCuenta");

-- CreateIndex
CREATE UNIQUE INDEX "cuentas_aportacion_socioId_key" ON "cuentas_aportacion"("socioId");

-- CreateIndex
CREATE UNIQUE INDEX "cuentas_aportacion_numeroCuenta_key" ON "cuentas_aportacion"("numeroCuenta");

-- CreateIndex
CREATE UNIQUE INDEX "prestamos_prestamoOrigenId_key" ON "prestamos"("prestamoOrigenId");

-- CreateIndex
CREATE UNIQUE INDEX "aprobaciones_prestamo_prestamoId_nivel_key" ON "aprobaciones_prestamo"("prestamoId", "nivel");

-- CreateIndex
CREATE UNIQUE INDEX "cuotas_amortizacion_prestamoId_numeroCuota_key" ON "cuotas_amortizacion"("prestamoId", "numeroCuota");

-- CreateIndex
CREATE UNIQUE INDEX "abonos_capital_pagoId_key" ON "abonos_capital"("pagoId");

-- CreateIndex
CREATE UNIQUE INDEX "refinanciamientos_prestamoOrigenId_key" ON "refinanciamientos"("prestamoOrigenId");

-- CreateIndex
CREATE UNIQUE INDEX "refinanciamientos_prestamoNuevoId_key" ON "refinanciamientos"("prestamoNuevoId");

-- AddForeignKey
ALTER TABLE "socios" ADD CONSTRAINT "socios_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direcciones" ADD CONSTRAINT "direcciones_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referencias_personales" ADD CONSTRAINT "referencias_personales_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_subidoPorId_fkey" FOREIGN KEY ("subidoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas_ahorro" ADD CONSTRAINT "cuentas_ahorro_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_ahorro" ADD CONSTRAINT "movimientos_ahorro_cuentaAhorroId_fkey" FOREIGN KEY ("cuentaAhorroId") REFERENCES "cuentas_ahorro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_ahorro" ADD CONSTRAINT "movimientos_ahorro_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas_aportacion" ADD CONSTRAINT "cuentas_aportacion_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_aportacion" ADD CONSTRAINT "movimientos_aportacion_cuentaAportacionId_fkey" FOREIGN KEY ("cuentaAportacionId") REFERENCES "cuentas_aportacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_aportacion" ADD CONSTRAINT "movimientos_aportacion_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "socios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_solicitadoPorId_fkey" FOREIGN KEY ("solicitadoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_aprobadoPorId_fkey" FOREIGN KEY ("aprobadoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_desembolsadoPorId_fkey" FOREIGN KEY ("desembolsadoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_prestamoOrigenId_fkey" FOREIGN KEY ("prestamoOrigenId") REFERENCES "prestamos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aprobaciones_prestamo" ADD CONSTRAINT "aprobaciones_prestamo_prestamoId_fkey" FOREIGN KEY ("prestamoId") REFERENCES "prestamos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aprobaciones_prestamo" ADD CONSTRAINT "aprobaciones_prestamo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuotas_amortizacion" ADD CONSTRAINT "cuotas_amortizacion_prestamoId_fkey" FOREIGN KEY ("prestamoId") REFERENCES "prestamos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_prestamoId_fkey" FOREIGN KEY ("prestamoId") REFERENCES "prestamos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_cuotaAmortizacionId_fkey" FOREIGN KEY ("cuotaAmortizacionId") REFERENCES "cuotas_amortizacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonos_capital" ADD CONSTRAINT "abonos_capital_prestamoId_fkey" FOREIGN KEY ("prestamoId") REFERENCES "prestamos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonos_capital" ADD CONSTRAINT "abonos_capital_pagoId_fkey" FOREIGN KEY ("pagoId") REFERENCES "pagos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonos_capital" ADD CONSTRAINT "abonos_capital_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refinanciamientos" ADD CONSTRAINT "refinanciamientos_prestamoOrigenId_fkey" FOREIGN KEY ("prestamoOrigenId") REFERENCES "prestamos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refinanciamientos" ADD CONSTRAINT "refinanciamientos_prestamoNuevoId_fkey" FOREIGN KEY ("prestamoNuevoId") REFERENCES "prestamos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refinanciamientos" ADD CONSTRAINT "refinanciamientos_aprobadoPorId_fkey" FOREIGN KEY ("aprobadoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
