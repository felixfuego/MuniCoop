import "dotenv/config";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { crearConfiguracionInicial } from "@/server/services/instalacion.service";

/** Usuarios de prueba, todos con la misma contraseña conocida: solo para desarrollo. */
async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("El seed es solo para desarrollo. En producción usa ADMIN_EMAIL y ADMIN_PASSWORD.");
  }
  const passwordHash = await hashPassword("Cambiar123!");
  const usuarios = [
    { nombre: "Administrador", apellido: "Uncion Coop", email: "admin@municoop.hn", rol: "ADMIN" as const, nivelAprobacionMax: 3 },
    { nombre: "Ana", apellido: "Cajera", email: "cajero@municoop.hn", rol: "CAJERO" as const, nivelAprobacionMax: null },
    { nombre: "Carlos", apellido: "Analista", email: "analista@municoop.hn", rol: "ANALISTA_CREDITO" as const, nivelAprobacionMax: 1 },
    { nombre: "Rosa", apellido: "Aprobadora", email: "aprobador@municoop.hn", rol: "APROBADOR" as const, nivelAprobacionMax: 2 },
    { nombre: "Manuel", apellido: "Gerente", email: "gerente@municoop.hn", rol: "GERENCIA" as const, nivelAprobacionMax: 3 },
  ];
  for (const u of usuarios) {
    await db.usuario.upsert({ where: { email: u.email }, update: {}, create: { ...u, passwordHash } });
  }
  await db.$transaction((tx) => crearConfiguracionInicial(tx));

  console.log(
    `Seed completado. Usuarios (todos con clave Cambiar123!): ${usuarios.map((u) => u.email).join(", ")}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
