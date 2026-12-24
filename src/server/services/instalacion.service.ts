import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";

const MIN_PASSWORD = 12;

/** Valores para empezar. Se cambian en «Configuración» y «Tipos de préstamo». */
export async function crearConfiguracionInicial(tx: Prisma.TransactionClient) {
  if ((await tx.configuracionInteres.count()) === 0) {
    await tx.configuracionInteres.createMany({
      data: [
        { tipoCuenta: "AHORRO", tasaAnual: 0.02 },
        { tipoCuenta: "APORTACION", tasaAnual: 0 },
      ],
    });
  }
  if ((await tx.configuracionNivelesAprobacion.count()) === 0) {
    await tx.configuracionNivelesAprobacion.createMany({
      data: [
        { nivel: 1, montoMinimo: 0, montoMaximo: 5000, rolRequerido: "ANALISTA_CREDITO" },
        { nivel: 2, montoMinimo: 5000.01, montoMaximo: 50000, rolRequerido: "APROBADOR" },
        { nivel: 3, montoMinimo: 50000.01, montoMaximo: null, rolRequerido: "GERENCIA" },
      ],
    });
  }
  if ((await tx.tipoPrestamo.count()) === 0) {
    const comunes = {
      tasaInteresMensual: 0.015,
      porcentajeGastosAdministrativos: 0.02,
      comisionDesembolso: 100,
      tasaMoraMensual: 0.02,
      diasGracia: 5,
    };
    await tx.tipoPrestamo.createMany({
      data: [
        { nombre: "Personal", metodoInteres: "SOBRE_SALDO", plazoMaximoMeses: 60, ...comunes },
        {
          nombre: "Emergencia",
          metodoInteres: "FIJO",
          plazoMaximoMeses: 24,
          montoMaximo: 20000,
          ...comunes,
        },
      ],
    });
  }
}

/**
 * Primer arranque: si no hay ningún usuario, crea el administrador con
 * ADMIN_EMAIL y ADMIN_PASSWORD, que deberá cambiar al entrar. Con usuarios ya
 * creados no hace nada, así que dejar esas variables puestas no reabre la puerta.
 */
export async function prepararInstalacion() {
  if ((await db.usuario.count()) > 0) return "YA_INSTALADO";

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || password.length < MIN_PASSWORD) {
    console.warn(
      `No hay usuarios. Define ADMIN_EMAIL y ADMIN_PASSWORD (mínimo ${MIN_PASSWORD} caracteres) para crear el primer administrador.`,
    );
    return "FALTA_ADMIN";
  }

  const passwordHash = await hashPassword(password);
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('municoop:instalacion'))`;
    if ((await tx.usuario.count()) > 0) return "YA_INSTALADO";
    await crearConfiguracionInicial(tx);
    await tx.usuario.create({
      data: {
        nombre: "Administrador",
        apellido: "General",
        email,
        passwordHash,
        rol: "ADMIN",
        nivelAprobacionMax: 3,
        debeCambiarPassword: true,
      },
    });
    console.log(`Se creó el administrador ${email}. Debe cambiar su contraseña al entrar.`);
    return "INSTALADO";
  });
}
