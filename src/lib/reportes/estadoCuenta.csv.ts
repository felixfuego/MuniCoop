import type { EstadoCuentaSocio } from "@/server/services/estadoCuenta.service";
import { infoEstadoCuota, infoEstadoPrestamo, infoTipoMovimiento } from "@/lib/estados";
import { totalPagado } from "@/lib/reportes/totalPagado";
import { formatearFecha, formatearLempiras } from "@/lib/utils";

function celda(valor: unknown): string {
  const texto = String(valor ?? "");
  return /[",\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

function fila(valores: unknown[]): string {
  return valores.map(celda).join(",");
}

export function generarEstadoCuentaCsv(socio: EstadoCuentaSocio): string {
  const lineas: string[] = [];

  lineas.push(fila(["Estado de cuenta", `${socio.nombres} ${socio.apellidos}`]));
  lineas.push(fila(["Número de socio", socio.numeroSocio]));
  lineas.push(fila(["DNI", socio.dni]));
  lineas.push(fila(["Generado", formatearFecha(new Date())]));
  lineas.push("");

  if (socio.cuentaAhorro) {
    lineas.push(fila([`Cuenta de ahorro ${socio.cuentaAhorro.numeroCuenta}`]));
    lineas.push(fila(["Saldo actual", formatearLempiras(socio.cuentaAhorro.saldo)]));
    lineas.push(fila(["Fecha", "Tipo", "Monto", "Saldo resultante", "Descripción"]));
    for (const m of socio.cuentaAhorro.movimientos) {
      lineas.push(
        fila([formatearFecha(m.fecha), infoTipoMovimiento(m.tipo).etiqueta, formatearLempiras(m.monto), formatearLempiras(m.saldoResultante), m.descripcion ?? ""]),
      );
    }
    lineas.push("");
  }

  if (socio.cuentaAportacion) {
    lineas.push(fila([`Cuenta de aportación ${socio.cuentaAportacion.numeroCuenta}`]));
    lineas.push(fila(["Saldo actual", formatearLempiras(socio.cuentaAportacion.saldo)]));
    lineas.push(fila(["Fecha", "Tipo", "Monto", "Saldo resultante", "Descripción"]));
    for (const m of socio.cuentaAportacion.movimientos) {
      lineas.push(
        fila([formatearFecha(m.fecha), infoTipoMovimiento(m.tipo).etiqueta, formatearLempiras(m.monto), formatearLempiras(m.saldoResultante), m.descripcion ?? ""]),
      );
    }
    lineas.push("");
  }

  for (const prestamo of socio.prestamos) {
    lineas.push(
      fila([
        `Préstamo ${formatearLempiras(prestamo.montoSolicitado)}`,
        `Estado: ${infoEstadoPrestamo(prestamo.estado).etiqueta}`,
        `Solicitado: ${formatearFecha(prestamo.fechaSolicitud)}`,
      ]),
    );
    lineas.push(fila(["Cuota #", "Vencimiento", "Abono capital", "Abono interés", "Cuota", "Pagado", "Saldo pendiente", "Estado"]));
    for (const cuota of prestamo.cuotas) {
      lineas.push(
        fila([
          cuota.numeroCuota,
          formatearFecha(cuota.fechaVencimiento),
          formatearLempiras(cuota.abonoCapital),
          formatearLempiras(cuota.abonoInteres),
          formatearLempiras(cuota.cuota),
          formatearLempiras(totalPagado(cuota)),
          formatearLempiras(cuota.saldoPendiente),
          infoEstadoCuota(cuota.estado).etiqueta,
        ]),
      );
    }
    lineas.push("");
  }

  return lineas.join("\n");
}
