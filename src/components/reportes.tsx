import Link from "next/link";
import { Download } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { diaHonduras, rangoReporte } from "@/lib/fechas";
import { cn } from "@/lib/utils";

type Rango = Pick<ReturnType<typeof rangoReporte>, "primero" | "ultimo">;

export function RangoCampos({ primero, ultimo }: Rango) {
  const hoy = diaHonduras(new Date());
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="desde">Desde</Label>
        <Input key={primero} id="desde" name="desde" type="date" defaultValue={primero} max={hoy} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="hasta">Hasta</Label>
        <Input key={ultimo} id="hasta" name="hasta" type="date" defaultValue={ultimo} max={hoy} />
      </div>
    </>
  );
}

/** Hoy, este mes y el mes pasado, en días de Honduras. */
function atajos(hoy: string) {
  const [anio, mes] = hoy.split("-").map(Number);
  const dia = (fecha: number) => new Date(fecha).toISOString().slice(0, 10);
  return [
    { etiqueta: "Hoy", desde: hoy, hasta: hoy },
    { etiqueta: "Este mes", desde: `${hoy.slice(0, 7)}-01`, hasta: hoy },
    {
      etiqueta: "Mes pasado",
      desde: dia(Date.UTC(anio, mes - 2, 1)),
      hasta: dia(Date.UTC(anio, mes - 1, 0)),
    },
  ];
}

export function FiltroRango({ ruta, primero, ultimo }: Rango & { ruta: string }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <form action={ruta} className="flex flex-wrap items-end gap-3">
        <RangoCampos primero={primero} ultimo={ultimo} />
        <Button type="submit" variant="outline">
          Ver
        </Button>
      </form>
      <div className="flex gap-1">
        {atajos(diaHonduras(new Date())).map((a) => (
          <Link
            key={a.etiqueta}
            href={`${ruta}?desde=${a.desde}&hasta=${a.hasta}`}
            className={buttonVariants({
              variant: a.desde === primero && a.hasta === ultimo ? "secondary" : "ghost",
            })}
          >
            {a.etiqueta}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function BotonExcel({ href }: { href: string }) {
  return (
    // Enlace normal: es una descarga, no una página que el navegador deba precargar.
    <a href={href} download className={cn(buttonVariants({ variant: "outline" }), "gap-1.5")}>
      <Download className="size-4" />
      Excel
    </a>
  );
}

export function Cifras({
  cifras,
}: {
  cifras: { etiqueta: string; valor: string; nota?: string }[];
}) {
  return (
    <dl className="grid gap-4 rounded-lg border p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
      {cifras.map((c) => (
        <div key={c.etiqueta}>
          <dt className="text-muted-foreground">{c.etiqueta}</dt>
          <dd className="text-xl font-semibold tabular-nums">{c.valor}</dd>
          {c.nota && <dd className="text-muted-foreground">{c.nota}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Filas que se muestran en pantalla; el Excel las trae todas. */
export const MAXIMO_EN_PANTALLA = 200;

export function AvisoRecorte({ total }: { total: number }) {
  if (total <= MAXIMO_EN_PANTALLA) return null;
  return (
    <p className="text-sm text-muted-foreground">
      Se muestran las primeras {MAXIMO_EN_PANTALLA} de {total}. Los totales incluyen todas y el Excel
      las trae completas.
    </p>
  );
}
