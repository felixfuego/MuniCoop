import { requireSocio } from "@/lib/auth/session";
import { obtenerSocioPorId } from "@/server/services/socio.service";

export default async function PortalPerfilPage() {
  const socio = await requireSocio();
  const datos = await obtenerSocioPorId(socio.socioId!);

  if (!datos) return null;

  const campos = [
    ["Nombres", datos.nombres],
    ["Apellidos", datos.apellidos],
    ["D.N.I.", datos.dni],
    ["RTN", datos.rtn ?? "—"],
    ["Teléfono", `+${datos.telefonoCodigoPais} ${datos.telefonoNumero}`],
    ["Barrio/Colonia", datos.direccion?.barrioColonia ?? "—"],
    ["Ciudad", datos.direccion?.ciudad ?? "—"],
    ["Departamento", datos.direccion?.departamento ?? "—"],
    ["País", datos.direccion?.pais ?? "—"],
  ] as const;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Mi perfil</h1>
      <dl className="max-w-md divide-y rounded-lg border">
        {campos.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="flex justify-between px-4 py-3 text-sm">
            <dt className="text-muted-foreground">{etiqueta}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">
        Para actualizar tus datos, visita cualquier agencia de la cooperativa.
      </p>
    </div>
  );
}
