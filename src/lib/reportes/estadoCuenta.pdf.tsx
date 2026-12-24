import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { EstadoCuentaSocio } from "@/server/services/estadoCuenta.service";
import { infoEstadoPrestamo, infoTipoMovimiento } from "@/lib/estados";
import { totalPagado } from "@/lib/reportes/totalPagado";
import { formatearFecha, formatearLempiras } from "@/lib/utils";

const estilos = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: "Helvetica" },
  titulo: { fontSize: 16, marginBottom: 4 },
  subtitulo: { fontSize: 10, color: "#555", marginBottom: 16 },
  seccion: { marginTop: 16, marginBottom: 6 },
  seccionTitulo: { fontSize: 12, marginBottom: 6, fontFamily: "Helvetica-Bold" },
  fila: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#e5e5e5", paddingVertical: 3 },
  filaEncabezado: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#333", paddingVertical: 3 },
  celda: { flex: 1 },
  celdaEncabezado: { flex: 1, fontFamily: "Helvetica-Bold" },
});

interface MovimientoCuenta {
  id: string;
  fecha: Date;
  tipo: string;
  monto: unknown;
  saldoResultante: unknown;
}

function TablaMovimientos({ movimientos }: { movimientos: MovimientoCuenta[] }) {
  return (
    <View>
      <View style={estilos.filaEncabezado}>
        <Text style={estilos.celdaEncabezado}>Fecha</Text>
        <Text style={estilos.celdaEncabezado}>Tipo</Text>
        <Text style={estilos.celdaEncabezado}>Monto</Text>
        <Text style={estilos.celdaEncabezado}>Saldo</Text>
      </View>
      {movimientos.map((m) => (
        <View key={m.id} style={estilos.fila} wrap={false}>
          <Text style={estilos.celda}>{formatearFecha(m.fecha)}</Text>
          <Text style={estilos.celda}>{infoTipoMovimiento(m.tipo).etiqueta}</Text>
          <Text style={estilos.celda}>{formatearLempiras(m.monto)}</Text>
          <Text style={estilos.celda}>{formatearLempiras(m.saldoResultante)}</Text>
        </View>
      ))}
    </View>
  );
}

function EstadoCuentaDocumento({ socio }: { socio: EstadoCuentaSocio }) {
  return (
    <Document>
      <Page size="LETTER" style={estilos.page}>
        <Text style={estilos.titulo}>Estado de cuenta</Text>
        <Text style={estilos.subtitulo}>
          {socio.nombres} {socio.apellidos} · Socio {socio.numeroSocio} · DNI {socio.dni} · Generado{" "}
          {formatearFecha(new Date())}
        </Text>

        {socio.cuentaAhorro && (
          <View style={estilos.seccion}>
            <Text style={estilos.seccionTitulo}>
              Ahorro {socio.cuentaAhorro.numeroCuenta} — Saldo {formatearLempiras(socio.cuentaAhorro.saldo)}
            </Text>
            <TablaMovimientos movimientos={socio.cuentaAhorro.movimientos} />
          </View>
        )}

        {socio.cuentaAportacion && (
          <View style={estilos.seccion}>
            <Text style={estilos.seccionTitulo}>
              Aportación {socio.cuentaAportacion.numeroCuenta} — Saldo{" "}
              {formatearLempiras(socio.cuentaAportacion.saldo)}
            </Text>
            <TablaMovimientos movimientos={socio.cuentaAportacion.movimientos} />
          </View>
        )}

        {socio.prestamos.map((prestamo) => (
          <View key={prestamo.id} style={estilos.seccion}>
            <Text style={estilos.seccionTitulo}>
              Préstamo {formatearLempiras(prestamo.montoSolicitado)} — {infoEstadoPrestamo(prestamo.estado).etiqueta} — Solicitado{" "}
              {formatearFecha(prestamo.fechaSolicitud)}
            </Text>
            <View style={estilos.filaEncabezado}>
              <Text style={estilos.celdaEncabezado}>Cuota #</Text>
              <Text style={estilos.celdaEncabezado}>Vencimiento</Text>
              <Text style={estilos.celdaEncabezado}>Capital</Text>
              <Text style={estilos.celdaEncabezado}>Interés</Text>
              <Text style={estilos.celdaEncabezado}>Cuota</Text>
              <Text style={estilos.celdaEncabezado}>Pagado</Text>
              <Text style={estilos.celdaEncabezado}>Saldo</Text>
            </View>
            {prestamo.cuotas.map((cuota) => (
              <View key={cuota.id} style={estilos.fila} wrap={false}>
                <Text style={estilos.celda}>{cuota.numeroCuota}</Text>
                <Text style={estilos.celda}>{formatearFecha(cuota.fechaVencimiento)}</Text>
                <Text style={estilos.celda}>{formatearLempiras(cuota.abonoCapital)}</Text>
                <Text style={estilos.celda}>{formatearLempiras(cuota.abonoInteres)}</Text>
                <Text style={estilos.celda}>{formatearLempiras(cuota.cuota)}</Text>
                <Text style={estilos.celda}>{formatearLempiras(totalPagado(cuota))}</Text>
                <Text style={estilos.celda}>{formatearLempiras(cuota.saldoPendiente)}</Text>
              </View>
            ))}
          </View>
        ))}
      </Page>
    </Document>
  );
}

// Se devuelve Uint8Array (no Buffer): el `Buffer` de @types/node no es
// compatible con BodyInit de NextResponse en esta versión de TypeScript.
// El valor en runtime sigue siendo un Buffer real.
export async function generarEstadoCuentaPdf(socio: EstadoCuentaSocio): Promise<Uint8Array> {
  return renderToBuffer(<EstadoCuentaDocumento socio={socio} />);
}
