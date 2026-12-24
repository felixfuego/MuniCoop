import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireStaff } from "@/lib/auth/session";
import { buscarEnManual } from "@/lib/manual/buscar";
import { manualPara } from "@/lib/manual/personal";

export default async function ManualPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const usuario = await requireStaff();
  const { q } = await searchParams;
  const consulta = (typeof q === "string" ? q : "").trim().slice(0, 80);
  const capitulos = manualPara(usuario.rol);
  const hallados = buscarEnManual(capitulos, consulta);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Manual</h1>
        <p className="text-muted-foreground">Cómo hacer cada tarea. Muestra lo que tu rol puede hacer.</p>
      </div>

      <form className="flex max-w-md gap-2">
        <Input
          type="search"
          name="q"
          aria-label="Buscar en el manual"
          placeholder="¿Qué necesitas hacer?"
          defaultValue={consulta}
        />
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>

      {consulta ? (
        <div className="max-w-2xl space-y-4">
          {hallados.length === 0 ? (
            <p className="text-muted-foreground">
              Nada en el manual contiene «{consulta}». Prueba con otra palabra.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {hallados.map(({ capitulo, tema }) => (
                <li key={`${capitulo.slug}-${tema.id}`}>
                  <Link
                    href={`/backoffice/manual/${capitulo.slug}#${tema.id}`}
                    className="block px-4 py-3 hover:bg-muted/50"
                  >
                    <span className="font-medium">{tema.titulo}</span>
                    <span className="block text-sm text-muted-foreground">{capitulo.titulo}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/backoffice/manual" className="text-sm underline underline-offset-4">
            Ver todo el manual
          </Link>
        </div>
      ) : (
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
          {capitulos.map((c) => (
            <section key={c.slug} className="space-y-2">
              <h2 className="text-lg font-medium">
                <Link href={`/backoffice/manual/${c.slug}`} className="hover:underline">
                  {c.titulo}
                </Link>
              </h2>
              <p className="text-sm text-muted-foreground">{c.resumen}</p>
              <ul className="space-y-1.5 text-sm">
                {c.temas.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={`/backoffice/manual/${c.slug}#${t.id}`}
                      className="text-primary hover:underline"
                    >
                      {t.titulo}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
