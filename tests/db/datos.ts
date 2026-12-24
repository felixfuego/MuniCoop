import { db } from "@/lib/db";
import type { Rol } from "@/generated/prisma/client";
import { abrirCaja } from "@/server/services/caja.service";
import { crearSocio } from "@/server/services/socio.service";
import {
  crearSolicitudPrestamo,
  desembolsarPrestamo,
  registrarAprobacion,
} from "@/server/services/prestamo.service";

export async function limpiar() {
  await db.$executeRaw`TRUNCATE usuarios, socios, prestamos, audit_logs, intentos_acceso,
    configuraciones_interes, configuraciones_niveles_aprobacion, tipos_prestamo, cajas CASCADE`;
  const condiciones = {
    tasaInteresMensual: 0.015,
    plazoMaximoMeses: 60,
    montoMaximo: 100000,
    porcentajeGastosAdministrativos: 0.02,
    comisionDesembolso: 100,
    tasaMoraMensual: 0.03,
    diasGracia: 5,
  };
  await db.tipoPrestamo.createMany({
    data: [
      { id: "tipo-fijo", nombre: "Fijo", metodoInteres: "FIJO", ...condiciones },
      { id: "tipo-saldo", nombre: "Sobre saldo", metodoInteres: "SOBRE_SALDO", ...condiciones },
    ],
  });
  await db.configuracionInteres.createMany({
    data: [
      { tipoCuenta: "AHORRO", tasaAnual: 0.02, vigenteDesde: new Date(2020, 0, 1) },
      { tipoCuenta: "APORTACION", tasaAnual: 0.01, vigenteDesde: new Date(2020, 0, 1) },
    ],
  });
  await db.configuracionNivelesAprobacion.createMany({
    data: [
      { nivel: 1, montoMinimo: 0, montoMaximo: 5000, rolRequerido: "ANALISTA_CREDITO" },
      { nivel: 2, montoMinimo: 5000.01, montoMaximo: 50000, rolRequerido: "APROBADOR" },
      { nivel: 3, montoMinimo: 50000.01, montoMaximo: null, rolRequerido: "GERENCIA" },
    ],
  });
}

export async function usuario(rol: Rol, nivelAprobacionMax: number | null = null) {
  return db.usuario.create({
    data: {
      nombre: rol,
      apellido: "Prueba",
      email: `${crypto.randomUUID()}@prueba.hn`,
      passwordHash: "x",
      rol,
      nivelAprobacionMax,
    },
  });
}

/** El cajero ya tiene su caja abierta, con efectivo de sobra. */
export async function equipo() {
  const e = {
    solicita: await usuario("ANALISTA_CREDITO", 1),
    analista: await usuario("ANALISTA_CREDITO", 1),
    aprobador: await usuario("APROBADOR", 2),
    cajero: await usuario("CAJERO"),
    admin: await usuario("ADMIN", 3),
  };
  await abrirCaja({ cajeroId: e.cajero.id, fondoInicial: 500_000 });
  return e;
}

let numero = 0;
export async function socio(registradoPorId: string) {
  const ref = { nombre: "Ref", telefono: "99999999", parentesco: "Amigo" };
  const creado = await crearSocio(
    {
      nombres: "Socio",
      apellidos: "Prueba",
      dni: `0801-1990-${String(++numero).padStart(5, "0")}`,
      telefonoNumero: "99999999",
      direccion: {
        barrioColonia: "Centro",
        ciudad: "Tegucigalpa",
        departamento: "FM",
        pais: "Honduras",
        calle: "1",
        avenida: "2",
        referencias: "Parque",
      },
      referenciasPersonales: [ref, ref],
    },
    registradoPorId,
  );
  return db.socio.findUniqueOrThrow({
    where: { id: creado.id },
    include: { cuentaAhorro: true, cuentaAportacion: true },
  });
}

/** `limpiar` crea estos dos tipos: 1.5 % mensual, 3 % de mora y 5 días de gracia. */
export const FIJO = { tipoPrestamoId: "tipo-fijo", mesesAPagar: 24 };
export const SOBRE_SALDO = { tipoPrestamoId: "tipo-saldo", mesesAPagar: 24 };

export type Equipo = Awaited<ReturnType<typeof equipo>>;

export async function aprobarTodo(prestamoId: string, e: Equipo) {
  await registrarAprobacion({ prestamoId, usuarioId: e.analista.id, decision: "APROBADO" });
  return registrarAprobacion({ prestamoId, usuarioId: e.aprobador.id, decision: "APROBADO" });
}

/** Préstamo activo de 10,000 a 24 meses y 1.5 % mensual (dos niveles). */
export async function prestamoActivo(e: Equipo, socioId: string, condiciones = FIJO) {
  const solicitud = await crearSolicitudPrestamo(
    { socioId, montoSolicitado: 10000, ...condiciones },
    e.solicita.id,
  );
  await aprobarTodo(solicitud.id, e);
  return desembolsarPrestamo({ prestamoId: solicitud.id, desembolsadoPorId: e.cajero.id, forma: "EFECTIVO" });
}

/** Abre las conexiones de antemano: con ellas frías las operaciones no llegan a coincidir. */
export async function calentarConexiones() {
  await Promise.all(Array.from({ length: 10 }, () => db.$queryRaw`SELECT pg_sleep(0.2)::text`));
}

export const aceptadas = (r: PromiseSettledResult<unknown>[]) =>
  r.filter((x) => x.status === "fulfilled").length;

/** Adelanta el calendario: resta días a los vencimientos, como si hubiera pasado el tiempo. */
export async function pasanDias(prestamoId: string, dias: number) {
  await db.$executeRaw`UPDATE cuotas_amortizacion
    SET "fechaVencimiento" = "fechaVencimiento" - make_interval(days => ${dias}::int)
    WHERE "prestamoId" = ${prestamoId}`;
}

/** Deja la primera cuota con exactamente estos días de atraso. */
export async function atrasar(prestamoId: string, dias: number) {
  const { fechaVencimiento } = await db.cuotaAmortizacion.findUniqueOrThrow({
    where: { prestamoId_numeroCuota: { prestamoId, numeroCuota: 1 } },
  });
  const faltan = Math.ceil((fechaVencimiento.getTime() - Date.now()) / 86_400_000);
  await pasanDias(prestamoId, faltan + dias);
}
