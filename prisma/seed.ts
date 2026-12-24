import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await hashPassword("Cambiar123!");

  await db.usuario.upsert({
    where: { email: "admin@municoop.hn" },
    update: {},
    create: {
      nombre: "Administrador",
      apellido: "MuniCoop",
      email: "admin@municoop.hn",
      passwordHash,
      rol: "ADMIN",
      nivelAprobacionMax: 3,
    },
  });

  const usuariosAdicionales = [
    { nombre: "Ana", apellido: "Cajera", email: "cajero@municoop.hn", rol: "CAJERO" as const, nivelAprobacionMax: null },
    { nombre: "Carlos", apellido: "Analista", email: "analista@municoop.hn", rol: "ANALISTA_CREDITO" as const, nivelAprobacionMax: 1 },
    { nombre: "Rosa", apellido: "Aprobadora", email: "aprobador@municoop.hn", rol: "APROBADOR" as const, nivelAprobacionMax: 2 },
    { nombre: "Manuel", apellido: "Gerente", email: "gerente@municoop.hn", rol: "GERENCIA" as const, nivelAprobacionMax: 3 },
  ];

  for (const u of usuariosAdicionales) {
    await db.usuario.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash },
    });
  }

  if ((await db.configuracionInteres.count()) === 0) {
    await db.configuracionInteres.createMany({
      data: [
        { tipoCuenta: "AHORRO", tasaAnual: 0.02 },
        { tipoCuenta: "APORTACION", tasaAnual: 0 },
      ],
    });
  }

  const nivelesExistentes = await db.configuracionNivelesAprobacion.count();
  if (nivelesExistentes === 0) {
    await db.configuracionNivelesAprobacion.createMany({
      data: [
        { nivel: 1, montoMinimo: 0, montoMaximo: 5000, rolRequerido: "ANALISTA_CREDITO" },
        { nivel: 2, montoMinimo: 5000.01, montoMaximo: 50000, rolRequerido: "APROBADOR" },
        { nivel: 3, montoMinimo: 50000.01, montoMaximo: null, rolRequerido: "GERENCIA" },
      ],
    });
  }

  const mora = { tasaMoraMensual: 0.02, diasGracia: 5 };
  await db.tipoPrestamo.createMany({
    data: [
      {
        nombre: "Personal",
        metodoInteres: "SOBRE_SALDO",
        tasaInteresMensual: 0.015,
        plazoMaximoMeses: 60,
        porcentajeGastosAdministrativos: 0.02,
        comisionDesembolso: 100,
        ...mora,
      },
      {
        nombre: "Emergencia",
        metodoInteres: "FIJO",
        tasaInteresMensual: 0.015,
        plazoMaximoMeses: 24,
        montoMaximo: 20000,
        porcentajeGastosAdministrativos: 0.02,
        comisionDesembolso: 100,
        ...mora,
      },
    ],
    skipDuplicates: true,
  });

  await db.configuracionApp.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton" },
  });

  console.log(
    "Seed completado. Usuarios (todos con clave Cambiar123!): admin@municoop.hn, cajero@municoop.hn, analista@municoop.hn, aprobador@municoop.hn, gerente@municoop.hn",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
