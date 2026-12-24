import { notFound } from "next/navigation";
import { TipoPrestamoForm } from "@/components/forms/tipo-prestamo-form";
import { requireStaff } from "@/lib/auth/session";
import { obtenerTipoPrestamo } from "@/server/services/tipoPrestamo.service";

export default async function EditarTipoPrestamoPage({
  params,
}: {
  params: Promise<{ tipoId: string }>;
}) {
  await requireStaff(["ADMIN"]);
  const { tipoId } = await params;
  const tipo = await obtenerTipoPrestamo(tipoId);
  if (!tipo) notFound();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{tipo.nombre}</h1>
      <TipoPrestamoForm
        id={tipo.id}
        valores={{
          nombre: tipo.nombre,
          metodoInteres: tipo.metodoInteres,
          tasaInteresMensual: tipo.tasaInteresMensual.times(100).toString(),
          plazoMaximoMeses: String(tipo.plazoMaximoMeses),
          montoMaximo: tipo.montoMaximo?.toString() ?? "",
          porcentajeGastosAdministrativos: tipo.porcentajeGastosAdministrativos
            .times(100)
            .toString(),
          comisionDesembolso: tipo.comisionDesembolso.toString(),
          tasaMoraMensual: tipo.tasaMoraMensual.times(100).toString(),
          diasGracia: String(tipo.diasGracia),
          avalesRequeridos: String(tipo.avalesRequeridos),
          activo: String(tipo.activo),
        }}
      />
    </div>
  );
}
