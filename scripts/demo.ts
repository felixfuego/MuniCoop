import { ahoraReal, moverA, volverAlPresente } from "./reloj";
import "dotenv/config";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { DENOMINACIONES, type Conteo } from "@/lib/caja/engine";
import { diaHonduras } from "@/lib/fechas";
import type { MetodoPago, Rol } from "@/generated/prisma/client";
import { agregarAval } from "@/server/services/aval.service";
import {
  abrirCaja,
  cerrarCaja,
  obtenerCierreDelDia,
  registrarMovimientoManual,
  revisarCaja,
} from "@/server/services/caja.service";
import {
  actualizarMora,
  obtenerDeuda,
  registrarCargosRefinanciamiento,
  registrarPago,
} from "@/server/services/cobro.service";
import { registrarMovimientoAhorro, reversarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import { registrarMovimientoAportacion } from "@/server/services/cuentaAportacion.service";
import { crearConfiguracionInicial } from "@/server/services/instalacion.service";
import { acumularInteresAhorros, acumularInteresAportaciones } from "@/server/services/interes.service";
import {
  crearSolicitudPrestamo,
  desembolsarPrestamo,
  registrarAbonoCapitalExtraordinario,
  registrarAprobacion,
} from "@/server/services/prestamo.service";
import { solicitarRefinanciamiento } from "@/server/services/refinanciamiento.service";
import { cambiarEstadoSocio, crearSocio, guardarBeneficiarios } from "@/server/services/socio.service";
import { solicitarEnLinea } from "@/server/services/solicitudes.service";

/**
 * Llena una base vacía con ocho meses de operación de una cooperativa inventada.
 * Todo pasa por los mismos servicios que usa la aplicación, moviendo el reloj:
 * los saldos, recibos, cajas y auditoría cuadran como los de verdad.
 */

const DIA = 86_400_000;
const DIAS = 240;

// Nada de lo que se crea aquí debe avisarle a nadie.
for (const v of ["SMTP_HOST", "WHATSAPP_API_URL"]) process.env[v] = "";

/** Azar repetible: dos demostraciones creadas el mismo día salen iguales. */
let semilla = 20261224;
function azar(min: number, max: number) {
  semilla = (semilla * 1103515245 + 12345) % 2147483648;
  return min + Math.floor((semilla / 2147483648) * (max - min + 1));
}

const SOCIOS = [
  ["María Elena", "Zelaya Rivas", "0801", "Comayagüela", "Francisco Morazán"],
  ["José Luis", "Mejía Paz", "0801", "Tegucigalpa", "Francisco Morazán"],
  ["Karla Patricia", "Banegas Soto", "0501", "San Pedro Sula", "Cortés"],
  ["Óscar Danilo", "Reyes Flores", "0801", "Tegucigalpa", "Francisco Morazán"],
  ["Gloria Isabel", "Cálix Andino", "0301", "Comayagua", "Comayagua"],
  ["Wilmer Antonio", "Pineda Cruz", "0801", "Tegucigalpa", "Francisco Morazán"],
  ["Sandra Yolanda", "Maradiaga Ortiz", "0601", "Choluteca", "Choluteca"],
  ["Héctor Manuel", "Euceda Lara", "0801", "Valle de Ángeles", "Francisco Morazán"],
  ["Dilcia Marina", "Portillo Vega", "0401", "Santa Rosa de Copán", "Copán"],
  ["Marlon Josué", "Aguilar Funes", "0801", "Tegucigalpa", "Francisco Morazán"],
  ["Reina Suyapa", "Godoy Matute", "0801", "Santa Lucía", "Francisco Morazán"],
  ["Edwin Rolando", "Castellanos Mena", "0101", "La Ceiba", "Atlántida"],
  ["Norma Leticia", "Barahona Discua", "0801", "Tegucigalpa", "Francisco Morazán"],
  ["Selvin Omar", "Turcios Rosales", "0701", "Danlí", "El Paraíso"],
  ["Iris Carolina", "Velásquez Amador", "0801", "Tegucigalpa", "Francisco Morazán"],
  ["Rigoberto", "Sandoval Núñez", "0801", "Ojojona", "Francisco Morazán"],
] as const;

type Conducta = "puntual" | "atrasado" | "moroso";
/** `dia` cuenta desde el inicio de la historia. */
const PRESTAMOS: { dia: number; socio: number; tipo: string; monto: number; meses: number; conducta: Conducta }[] = [
  { dia: 24, socio: 0, tipo: "Personal", monto: 25000, meses: 24, conducta: "puntual" },
  { dia: 31, socio: 1, tipo: "Emergencia", monto: 5000, meses: 6, conducta: "puntual" },
  { dia: 45, socio: 2, tipo: "Vivienda", monto: 180000, meses: 96, conducta: "puntual" },
  { dia: 52, socio: 3, tipo: "Personal", monto: 40000, meses: 36, conducta: "atrasado" },
  { dia: 66, socio: 4, tipo: "Emergencia", monto: 12000, meses: 12, conducta: "moroso" },
  { dia: 80, socio: 5, tipo: "Personal", monto: 15000, meses: 18, conducta: "puntual" },
  { dia: 101, socio: 7, tipo: "Personal", monto: 30000, meses: 24, conducta: "atrasado" },
  { dia: 122, socio: 8, tipo: "Emergencia", monto: 8000, meses: 10, conducta: "puntual" },
  { dia: 150, socio: 10, tipo: "Personal", monto: 45000, meses: 48, conducta: "puntual" },
  { dia: 171, socio: 11, tipo: "Emergencia", monto: 4500, meses: 6, conducta: "moroso" },
  { dia: 199, socio: 12, tipo: "Personal", monto: 20000, meses: 24, conducta: "puntual" },
  { dia: 218, socio: 13, tipo: "Emergencia", monto: 10000, meses: 12, conducta: "puntual" },
];

async function crearEquipo(passwordHash: string) {
  const crear = (nombre: string, apellido: string, cuenta: string, rol: Rol, nivelAprobacionMax: number | null) => {
    const datos = { nombre, apellido, rol, nivelAprobacionMax, passwordHash, debeCambiarPassword: false };
    const email = `${cuenta}@municoop.hn`;
    return db.usuario.upsert({ where: { email }, update: datos, create: { email, ...datos } });
  };
  return {
    admin: await crear("Laura", "Medina", "admin", "ADMIN", 3),
    cajera: await crear("Ana", "Murillo", "cajero", "CAJERO", null),
    analista: await crear("Carlos", "Irías", "analista", "ANALISTA_CREDITO", 1),
    analista2: await crear("Julia", "Bonilla", "analista2", "ANALISTA_CREDITO", 1),
    aprobador: await crear("Rosa", "Canales", "aprobador", "APROBADOR", 2),
    gerente: await crear("Manuel", "Ordóñez", "gerente", "GERENCIA", 3),
  };
}
type Equipo = Awaited<ReturnType<typeof crearEquipo>>;

/** El menor número de billetes y monedas que suma ese monto. */
function contar(monto: number): Conteo {
  let centavos = Math.round(monto * 100);
  const conteo: Conteo = {};
  for (const d of DENOMINACIONES) {
    const valor = Math.round(Number(d) * 100);
    if (centavos >= valor) conteo[d] = Math.floor(centavos / valor);
    centavos %= valor;
  }
  if (centavos !== 0) throw new Error(`La caja de la demostración no cuadra: ${monto}`);
  return conteo;
}

async function historia(e: Equipo) {
  // Medianoche de Honduras del primer día.
  const [a, m, d] = diaHonduras(new Date(ahoraReal())).split("-").map(Number);
  const inicio = Date.UTC(a, m - 1, d, 6) - DIAS * DIA;
  const socios: { id: string; ahorro: string; aportacion: string }[] = [];
  const activos: { id: string; conducta: Conducta; desde: number }[] = [];
  const tipos = Object.fromEntries((await db.tipoPrestamo.findMany()).map((t) => [t.nombre, t.id]));

  const mover = async (cuenta: "ahorro" | "aportacion", socio: number, tipo: "DEPOSITO" | "RETIRO", monto: number, metodoPago: MetodoPago = "EFECTIVO") => {
    const comunes = { tipo, monto, metodoPago, registradoPorId: e.cajera.id };
    return cuenta === "ahorro"
      ? registrarMovimientoAhorro({ cuentaAhorroId: socios[socio].ahorro, ...comunes })
      : registrarMovimientoAportacion({ cuentaAportacionId: socios[socio].aportacion, ...comunes });
  };

  const aprobar = async (prestamoId: string, solicitante: string) => {
    const firmas = [solicitante === e.analista.id ? e.analista2 : e.analista, e.aprobador, e.gerente];
    const { nivelAprobacionRequerido } = await db.prestamo.findUniqueOrThrow({ where: { id: prestamoId } });
    for (const { id: usuarioId } of firmas.slice(0, nivelAprobacionRequerido)) {
      await registrarAprobacion({ prestamoId, usuarioId, decision: "APROBADO" });
    }
  };

  const cobrar = async (p: (typeof activos)[number], dia: number) => {
    const deuda = await obtenerDeuda(p.id);
    if (!deuda) return;
    const vencidas = deuda.cuotasVencidas;
    const venceHoy = deuda.proxima && deuda.proxima.fechaVencimiento.getTime() <= Date.now();
    // El atrasado paga con unos 12 días de demora; el moroso solo pagó los dos primeros meses.
    if (p.conducta === "atrasado" ? deuda.diasAtraso < 12 : !venceHoy && vencidas === 0) return;
    if (p.conducta === "moroso" && dia - p.desde > 65) return;
    const monto = deuda.vencido.total.plus(venceHoy ? deuda.proxima!.total : 0);
    if (monto.isZero()) return;
    // En efectivo se paga en lempiras enteros; lo que sobra adelanta la cuota siguiente.
    const efectivo = p.conducta !== "puntual" || azar(0, 2) > 0;
    const redondo = monto.ceil();
    await registrarPago({
      prestamoId: p.id,
      monto: efectivo && redondo.lessThanOrEqualTo(deuda.total.total) ? redondo.toNumber() : monto.toNumber(),
      metodoPago: efectivo && redondo.lessThanOrEqualTo(deuda.total.total) ? "EFECTIVO" : "TRANSFERENCIA",
      referencia: efectivo ? undefined : `TRF-${azar(100000, 999999)}`,
      registradoPorId: e.cajera.id,
    });
  };

  // Lo que caía en domingo ocurre el siguiente día hábil, una sola vez.
  const hechos = new Set<unknown>();
  const toca = (evento: unknown, desde: number, dia: number) => {
    if (dia < desde || hechos.has(evento)) return false;
    hechos.add(evento);
    return true;
  };

  let cajaAnterior: string | null = null;
  for (let dia = 0; dia <= DIAS; dia++) {
    const esHoy = dia === DIAS;
    const medianoche = inicio + dia * DIA;
    const hora = (h: number, min = 0) => (esHoy ? volverAlPresente() : moverA(medianoche + (h * 60 + min) * 60_000));
    const fecha = new Date(medianoche + DIA / 2);

    hora(0, 5);
    if (fecha.getUTCDate() === 1) {
      await acumularInteresAhorros();
      await acumularInteresAportaciones();
    }
    await actualizarMora();
    // Domingo cerrado, salvo que la demostración se cree en domingo.
    if (fecha.getUTCDay() === 0 && !esHoy) continue;

    hora(8);
    const caja = await abrirCaja({ cajeroId: e.cajera.id, fondoInicial: 8000 });
    if (cajaAnterior) await revisarCaja({ cajaId: cajaAnterior, usuarioId: e.gerente.id });

    hora(9);
    while (socios.length < SOCIOS.length && dia >= socios.length * 5) {
      const n = socios.length;
      const [nombres, apellidos, codigo, ciudad, departamento] = SOCIOS[n];
      const socio = await crearSocio(
        {
          nombres,
          apellidos,
          dni: `${codigo}-${1968 + ((n * 7) % 32)}-${String(10234 + n * 317).slice(-5)}`,
          telefonoNumero: `9${String(4001100 + n * 13457).slice(-7)}`,
          direccion: {
            barrioColonia: ["Barrio El Centro", "Colonia Las Flores", "Barrio San José"][n % 3],
            ciudad,
            departamento,
            pais: "Honduras",
            calle: `${(n % 9) + 1}`,
            avenida: `${(n % 5) + 1}`,
            referencias: "Dirección inventada para la demostración",
          },
          referenciasPersonales: [
            { nombre: "Referencia Uno", telefono: "99990001", parentesco: "Familiar" },
            { nombre: "Referencia Dos", telefono: "99990002", parentesco: "Vecino" },
          ],
        },
        n % 2 ? e.cajera.id : e.analista.id,
      );
      const { cuentaAhorro, cuentaAportacion } = await db.socio.update({
        where: { id: socio.id },
        // Personas inventadas: que nunca les salga un correo.
        data: { avisosCorreo: false },
        include: { cuentaAhorro: true, cuentaAportacion: true },
      });
      socios.push({ id: socio.id, ahorro: cuentaAhorro!.id, aportacion: cuentaAportacion!.id });
      await mover("aportacion", n, "DEPOSITO", 500);
      await mover("ahorro", n, "DEPOSITO", azar(2, 12) * 250);
      if (n % 3 === 0) {
        const apellido = apellidos.split(" ")[0];
        const comunes = { dni: null, telefono: null };
        await guardarBeneficiarios(
          socio.id,
          [
            { nombre: `Daniela ${apellido}`, parentesco: "Hija", porcentaje: 60, ...comunes },
            { nombre: `Mateo ${apellido}`, parentesco: "Hijo", porcentaje: 40, ...comunes },
          ],
          e.cajera.id,
        );
      }
    }

    hora(10);
    for (let n = 0; n < socios.length; n++) {
      // Cada socio ahorra y aporta un día fijo del mes.
      if (fecha.getUTCDate() === ((n * 2) % 28) + 1 && n !== 15) {
        await mover("ahorro", n, "DEPOSITO", azar(1, 8) * 250, n % 4 === 0 ? "TRANSFERENCIA" : "EFECTIVO");
        await mover("aportacion", n, "DEPOSITO", 200);
      }
    }
    if (dia > 40 && dia % 17 === 9) await mover("ahorro", azar(0, 6), "RETIRO", 300);
    if (dia % 21 === 10) {
      await registrarMovimientoManual({
        usuarioId: e.cajera.id,
        tipo: "EGRESO",
        monto: azar(2, 9) * 50,
        concepto: ["Compra de papelería", "Agua y café de la oficina", "Mensajería"][azar(0, 2)],
      });
    }
    if (toca("depósito anulado", 140, dia)) {
      const error = await mover("ahorro", 6, "DEPOSITO", 5000);
      await reversarMovimientoAhorro({
        movimientoId: error.id,
        usuarioId: e.gerente.id,
        motivo: "Se depositó en la cuenta equivocada",
      });
    }

    hora(11);
    for (const p of PRESTAMOS.filter((x) => toca(x, x.dia, dia))) {
      const solicitante = p.socio % 2 ? e.analista.id : e.analista2.id;
      const { id } = await crearSolicitudPrestamo(
        { socioId: socios[p.socio].id, tipoPrestamoId: tipos[p.tipo], montoSolicitado: p.monto, mesesAPagar: p.meses },
        solicitante,
      );
      if (p.tipo === "Vivienda") {
        const aval = await db.socio.findUniqueOrThrow({ where: { id: socios[0].id } });
        await agregarAval({ prestamoId: id, dni: aval.dni, nombre: "", telefono: "" }, solicitante);
        await agregarAval(
          { prestamoId: id, dni: "0501-1975-04321", nombre: "Rubén Banegas Lobo", telefono: "9812-3344" },
          solicitante,
        );
      }
      await aprobar(id, solicitante);
      await desembolsarPrestamo({
        prestamoId: id,
        desembolsadoPorId: e.cajera.id,
        forma: p.monto <= 5000 ? "EFECTIVO" : p.monto >= 100000 ? "CHEQUE" : "CUENTA_AHORRO",
      });
      if (p.monto > 5000 && p.monto < 100000) {
        await mover("ahorro", p.socio, "RETIRO", p.monto * 0.9, "TRANSFERENCIA");
      }
      activos.push({ id, conducta: p.conducta, desde: dia });
    }

    hora(14);
    for (const p of activos) await cobrar(p, dia);
    if (toca("abono", 190, dia)) {
      await registrarAbonoCapitalExtraordinario({
        prestamoId: activos[5].id,
        monto: 3000,
        metodoPago: "EFECTIVO",
        registradoPorId: e.cajera.id,
      });
    }
    if (toca("refinanciamiento", 210, dia)) {
      const nuevo = await solicitarRefinanciamiento(
        {
          prestamoOrigenId: activos[3].id,
          tipoPrestamoId: tipos.Personal,
          mesesAPagar: 48,
          motivo: "Bajaron sus ingresos y pide una cuota menor",
        },
        e.analista.id,
      );
      await aprobar(nuevo.id, e.analista.id);
      await desembolsarPrestamo({ prestamoId: nuevo.id, desembolsadoPorId: e.cajera.id });
      await registrarCargosRefinanciamiento({
        prestamoId: nuevo.id,
        metodoPago: "TRANSFERENCIA",
        registradoPorId: e.cajera.id,
      });
      activos[3] = { id: nuevo.id, conducta: "puntual", desde: dia };
    }
    if (toca("rechazo", 205, dia)) {
      const { id } = await crearSolicitudPrestamo(
        { socioId: socios[14].id, tipoPrestamoId: tipos.Personal, montoSolicitado: 60000, mesesAPagar: 24 },
        e.analista.id,
      );
      await registrarAprobacion({
        prestamoId: id,
        usuarioId: e.analista2.id,
        decision: "RECHAZADO",
        comentario: "La cuota supera su capacidad de pago",
      });
    }
    if (toca("suspensión", 225, dia)) {
      await cambiarEstadoSocio({
        socioId: socios[15].id,
        estado: "SUSPENDIDO",
        motivo: "No actualizó sus documentos",
        usuarioId: e.gerente.id,
      });
    }
    if (esHoy) break; // La caja de hoy queda abierta.

    hora(16, 30);
    const { efectivoEsperado } = await cierreEsperado(caja.id, diaHonduras(new Date()));
    const falta = toca("faltante", 173, dia) ? 20 : 0;
    const { cerrada } = await cerrarCaja({
      cajaId: caja.id,
      usuario: { id: e.cajera.id, rol: "CAJERO" },
      conteo: contar(efectivoEsperado - falta),
      observacion: falta ? "Se entregó mal un cambio; la cajera repone el faltante" : undefined,
    });
    if (!cerrada) throw new Error(`No cerró la caja del día ${dia}`);
    cajaAnterior = caja.id;
  }

  // Lo que espera respuesta hoy.
  await crearSolicitudPrestamo(
    { socioId: socios[6].id, tipoPrestamoId: tipos.Personal, montoSolicitado: 18000, mesesAPagar: 24 },
    e.analista.id,
  );
  const enAprobacion = await crearSolicitudPrestamo(
    { socioId: socios[9].id, tipoPrestamoId: tipos.Personal, montoSolicitado: 35000, mesesAPagar: 36 },
    e.analista2.id,
  );
  await registrarAprobacion({ prestamoId: enAprobacion.id, usuarioId: e.analista.id, decision: "APROBADO" });
  await solicitarEnLinea({
    socioId: socios[14].id,
    tipoPrestamoId: tipos.Emergencia,
    montoSolicitado: 6000,
    mesesAPagar: 12,
    destino: "Reparar el techo de la casa",
  });
  return socios;
}

async function cierreEsperado(cajaId: string, dia: string) {
  const { cajas } = await obtenerCierreDelDia(dia);
  const caja = cajas.find((c) => c.id === cajaId)!;
  return { efectivoEsperado: Number(caja.esperado) };
}

async function main() {
  const password = process.env.DEMO_PASSWORD ?? (process.env.NODE_ENV === "production" ? "" : "Cambiar123!");
  if (password.length < 8) {
    throw new Error("Define DEMO_PASSWORD (mínimo 8 caracteres): la usarán todos los usuarios de demostración.");
  }
  if ((await db.socio.count()) > 0) {
    throw new Error("Esta base ya tiene socios. La demostración solo se crea en una base vacía.");
  }

  moverA(ahoraReal() - (DIAS + 5) * DIA);
  const passwordHash = await hashPassword(password);
  await db.configuracionApp.upsert({
    where: { id: "singleton" },
    update: { nombreApp: "Cooperativa Demostración" },
    create: { id: "singleton", nombreApp: "Cooperativa Demostración" },
  });
  // Las tasas y los niveles deben regir desde antes del primer movimiento.
  await db.configuracionInteres.deleteMany();
  await db.configuracionNivelesAprobacion.deleteMany();
  await db.$transaction((tx) => crearConfiguracionInicial(tx));
  await db.configuracionInteres.updateMany({ where: { tipoCuenta: "AHORRO" }, data: { tasaAnual: 0.04 } });
  await db.tipoPrestamo.upsert({
    where: { nombre: "Vivienda" },
    update: {},
    create: {
      nombre: "Vivienda",
      metodoInteres: "SOBRE_SALDO",
      tasaInteresMensual: 0.012,
      plazoMaximoMeses: 120,
      montoMaximo: 500000,
      porcentajeGastosAdministrativos: 0.02,
      comisionDesembolso: 500,
      tasaMoraMensual: 0.02,
      diasGracia: 5,
      avalesRequeridos: 2,
    },
  });

  const socios = await historia(await crearEquipo(passwordHash));
  for (const [n, emailPortal] of [[0, "socio@municoop.hn"], [14, "socio2@municoop.hn"]] as const) {
    await db.socio.update({ where: { id: socios[n].id }, data: { emailPortal, passwordHash } });
  }

  console.log(
    "Demostración creada. Personal: admin, cajero, analista, analista2, aprobador y gerente (@municoop.hn). Portal: socio@municoop.hn y socio2@municoop.hn.",
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
