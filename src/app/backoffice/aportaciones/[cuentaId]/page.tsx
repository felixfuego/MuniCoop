import { esDeCaja, puedeAnular } from "@/lib/auth/permisos";
import { requireStaff } from "@/lib/auth/session";
import { notFound } from "next/navigation";
import Link from "next/link";
import { MovimientoForm } from "@/components/forms/movimiento-form";
import { AvisoCaja } from "@/components/aviso-caja";
import { MovimientosTable } from "@/components/tables/movimientos-table";
import {
  registrarMovimientoAportacionAction,
  reversarMovimientoAportacionAction,
} from "@/server/actions/ahorros.actions";
import { obtenerCuentaAportacionConMovimientos } from "@/server/services/cuentaAportacion.service";
import { situacionCaja } from "@/server/services/caja.service";
import { formatearLempiras } from "@/lib/utils";

export default async function CuentaAportacionPage({
  params,
}: {
  params: Promise<{ cuentaId: string }>;
}) {
  const usuario = await requireStaff();
  const { cuentaId } = await params;
  const cuenta = await obtenerCuentaAportacionConMovimientos(cuentaId);

  if (!cuenta) {
    notFound();
  }
  const caja = await situacionCaja(usuario.id);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/backoffice/socios/${cuenta.socio.id}`}
          className="text-sm text-muted-foreground hover:underline"
        >
          ← {cuenta.socio.nombres} {cuenta.socio.apellidos} ({cuenta.socio.numeroSocio})
        </Link>
        <h1 className="text-2xl font-semibold">Cuenta de aportación {cuenta.numeroCuenta}</h1>
        <p className="text-3xl font-semibold tabular-nums">{formatearLempiras(cuenta.saldo)}</p>
        <p className="text-sm text-muted-foreground">
          Las aportaciones son capital social obligatorio; los retiros normalmente solo proceden
          al retiro del socio de la cooperativa.
        </p>
      </div>

      {esDeCaja(usuario.rol) &&
        (caja === "ABIERTA" ? (
          <MovimientoForm action={registrarMovimientoAportacionAction} cuentaId={cuenta.id} />
        ) : (
          <AvisoCaja situacion={caja} />
        ))}

      <MovimientosTable
        movimientos={cuenta.movimientos}
        anular={
          puedeAnular(usuario.rol)
            ? { usuarioId: usuario.id, action: reversarMovimientoAportacionAction }
            : undefined
        }
      />
    </div>
  );
}
