import Link from "next/link";
import { notFound } from "next/navigation";
import { ManualTema } from "@/components/manual-tema";
import { requireStaff } from "@/lib/auth/session";
import { manualPara } from "@/lib/manual/personal";

export default async function CapituloPage({ params }: { params: Promise<{ capitulo: string }> }) {
  const usuario = await requireStaff();
  const { capitulo: slug } = await params;
  const capitulos = manualPara(usuario.rol);
  const i = capitulos.findIndex((c) => c.slug === slug);
  if (i === -1) notFound();
  const capitulo = capitulos[i];
  const siguiente = capitulos[i + 1];

  return (
    <div className="space-y-8">
      <div>
        <Link href="/backoffice/manual" className="text-sm text-muted-foreground hover:underline">
          ← Manual
        </Link>
        <h1 className="text-2xl font-semibold">{capitulo.titulo}</h1>
        <p className="text-muted-foreground">{capitulo.resumen}</p>
      </div>
      {capitulo.temas.map((t) => (
        <ManualTema key={t.id} tema={t} />
      ))}
      {siguiente && (
        <p className="text-sm">
          Sigue:{" "}
          <Link href={`/backoffice/manual/${siguiente.slug}`} className="underline underline-offset-4">
            {siguiente.titulo}
          </Link>
        </p>
      )}
    </div>
  );
}
