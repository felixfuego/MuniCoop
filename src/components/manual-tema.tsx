import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Tema } from "@/lib/manual/tipos";

export function ManualTema({ tema }: { tema: Tema }) {
  return (
    <section id={tema.id} className="max-w-2xl scroll-mt-6 space-y-3">
      <h2 className="text-lg font-medium">{tema.titulo}</h2>
      {tema.intro && <p>{tema.intro}</p>}
      {tema.pasos && (
        <ol className="list-decimal space-y-1.5 pl-5 marker:text-muted-foreground">
          {tema.pasos.map((p) => (
            <li key={p} className="pl-1">
              {p}
            </li>
          ))}
        </ol>
      )}
      {tema.tabla && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                {tema.tabla.columnas.map((c) => (
                  <TableHead key={c}>{c}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tema.tabla.filas.map((fila) => (
                <TableRow key={fila[0]}>
                  {fila.map((celda, i) => (
                    <TableCell key={i} className={i === 0 ? "align-top font-medium" : "whitespace-normal"}>
                      {celda}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {tema.notas && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {tema.notas.map((n) => (
            <li key={n} className="pl-1">
              {n}
            </li>
          ))}
        </ul>
      )}
      {tema.aviso && <p className="rounded-lg bg-warning/15 p-3 text-sm">{tema.aviso}</p>}
    </section>
  );
}
