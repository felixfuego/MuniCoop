import { requireSocio } from "@/lib/auth/session";
import { MovimientosTable } from "@/components/tables/movimientos-table";
import {
  obtenerCuentaAhorroDelSocio,
  obtenerCuentaAportacionDelSocio,
} from "@/server/services/portal.service";
import { formatearLempiras } from "@/lib/utils";

export default async function PortalAhorrosPage() {
  const socio = await requireSocio();
  const [cuentaAhorro, cuentaAportacion] = await Promise.all([
    obtenerCuentaAhorroDelSocio(socio.socioId!),
    obtenerCuentaAportacionDelSocio(socio.socioId!),
  ]);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Ahorros y aportación</h1>
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-medium">Ahorro</h2>
          <p className="text-xl font-semibold tabular-nums">
            {formatearLempiras(cuentaAhorro?.saldo ?? 0)}
          </p>
        </div>
        <MovimientosTable movimientos={cuentaAhorro?.movimientos ?? []} paraSocio />
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-medium">Aportación</h2>
          <p className="text-xl font-semibold tabular-nums">
            {formatearLempiras(cuentaAportacion?.saldo ?? 0)}
          </p>
        </div>
        <MovimientosTable movimientos={cuentaAportacion?.movimientos ?? []} paraSocio />
      </section>
    </div>
  );
}
