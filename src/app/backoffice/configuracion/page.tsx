import { requireStaff } from "@/lib/auth/session";
import { ConfiguracionForm } from "@/components/forms/configuracion-form";
import { NivelesForm, TasaForm } from "@/components/forms/politicas-forms";
import { puedeFirmarNivel } from "@/lib/prestamos/aprobacion";
import { formatearFecha, formatearPorcentaje } from "@/lib/utils";
import { obtenerConfiguracion } from "@/server/services/configuracion.service";
import { listarTasas } from "@/server/services/interes.service";
import { obtenerNivelesVigentes } from "@/server/services/nivelesAprobacion.service";
import { resumenAvisos } from "@/server/services/avisos.service";
import { listarUsuarios } from "@/server/services/usuario.service";

const CUENTAS = [
  { tipoCuenta: "AHORRO", etiqueta: "Ahorros" },
  { tipoCuenta: "APORTACION", etiqueta: "Aportaciones" },
] as const;

export default async function ConfiguracionPage() {
  await requireStaff(["ADMIN"]);
  const [configuracion, tasas, niveles, usuarios, avisos] = await Promise.all([
    obtenerConfiguracion(),
    listarTasas(),
    obtenerNivelesVigentes(),
    listarUsuarios(),
    resumenAvisos(),
  ]);
  const vigente = (tipoCuenta: string) =>
    tasas.find((t) => t.tipoCuenta === tipoCuenta && t.vigenteHasta === null);
  const anteriores = tasas.filter((t) => t.vigenteHasta !== null).slice(0, 10);
  const firmantes = usuarios.filter((u) => u.activo && u.rol !== "ADMIN");

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Configuración</h1>
        <p className="text-muted-foreground">
          Las condiciones de los préstamos están en «Tipos de préstamo».
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Interés que gana el socio</h2>
        <p className="text-sm text-muted-foreground">
          Cada mes se paga con la tasa que esté vigente el último día de ese mes.
        </p>
        <div className="flex flex-wrap gap-6">
          {CUENTAS.map(({ tipoCuenta, etiqueta }) => {
            const tasa = vigente(tipoCuenta);
            return (
              <TasaForm
                key={`${tipoCuenta}-${tasa?.id}`}
                tipoCuenta={tipoCuenta}
                etiqueta={etiqueta}
                vigente={tasa ? tasa.tasaAnual.times(100).toString() : ""}
              />
            );
          })}
        </div>
        {anteriores.length > 0 && (
          <ul className="text-sm text-muted-foreground">
            {anteriores.map((t) => (
              <li key={t.id}>
                {CUENTAS.find((c) => c.tipoCuenta === t.tipoCuenta)?.etiqueta}:{" "}
                {formatearPorcentaje(t.tasaAnual)} del {formatearFecha(t.vigenteDesde)} al{" "}
                {formatearFecha(t.vigenteHasta)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Quién aprueba los préstamos</h2>
        <p className="text-sm text-muted-foreground">
          Un préstamo pasa por todos los niveles hasta el que cubre su monto, con una persona
          distinta en cada uno. Las solicitudes en trámite siguen con los niveles que había al
          presentarlas.
        </p>
        <NivelesForm
          key={niveles.map((n) => n.id).join()}
          iniciales={niveles.map((n) => ({
            rolRequerido: n.rolRequerido,
            montoMaximo: n.montoMaximo?.toString() ?? "",
            firmantes: firmantes.filter((u) => puedeFirmarNivel(u, n.nivel, n.rolRequerido)).length,
          }))}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Avisos a los socios</h2>
        <ul className="text-sm">
          {(["correo", "whatsapp"] as const).map((medio) => (
            <li key={medio}>
              {medio === "correo" ? "Correo" : "WhatsApp"}:{" "}
              {avisos[medio] ? "configurado" : "sin configurar en el servidor, no se envía"}
            </li>
          ))}
          <li>Por enviar: {avisos.pendientes}</li>
        </ul>
        {avisos.fallidos.length > 0 && (
          <div className="space-y-1 text-sm">
            <p className="font-medium">Últimos que no salieron</p>
            <ul className="text-muted-foreground">
              {avisos.fallidos.map((a) => (
                <li key={a.id}>
                  {formatearFecha(a.createdAt)} · {a.socio.nombres} {a.socio.apellidos} · {a.asunto} ·{" "}
                  {a.error}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Nombre y logo</h2>
        <ConfiguracionForm
          nombreAppActual={configuracion.nombreApp}
          tieneLogo={Boolean(configuracion.logoMimeType)}
          logoUrl={`/api/logo?v=${configuracion.actualizadoEn.getTime()}`}
        />
      </section>
    </div>
  );
}
