-- CreateEnum
CREATE TYPE "EstadoTarea" AS ENUM ('EN_CURSO', 'COMPLETADA', 'FALLIDA', 'OMITIDA');

-- CreateTable
CREATE TABLE "ejecuciones_tarea" (
    "id" TEXT NOT NULL,
    "tarea" TEXT NOT NULL,
    "periodo" TEXT NOT NULL,
    "estado" "EstadoTarea" NOT NULL DEFAULT 'EN_CURSO',
    "intentos" INTEGER NOT NULL DEFAULT 1,
    "iniciadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "terminadaEn" TIMESTAMP(3),
    "error" TEXT,

    CONSTRAINT "ejecuciones_tarea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ejecuciones_tarea_tarea_periodo_key" ON "ejecuciones_tarea"("tarea", "periodo");
