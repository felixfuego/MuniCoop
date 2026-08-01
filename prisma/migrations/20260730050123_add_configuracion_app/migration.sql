-- CreateTable
CREATE TABLE "configuracion_app" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "nombreApp" TEXT NOT NULL DEFAULT 'MuniCoop',
    "logoContenido" BYTEA,
    "logoMimeType" TEXT,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracion_app_pkey" PRIMARY KEY ("id")
);
