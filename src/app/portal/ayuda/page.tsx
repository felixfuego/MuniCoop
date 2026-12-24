import { ManualTema } from "@/components/manual-tema";
import { requireSocio } from "@/lib/auth/session";
import { AYUDA_SOCIO } from "@/lib/manual/socio";

export default async function AyudaPage() {
  await requireSocio();
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Ayuda</h1>
      {AYUDA_SOCIO.map((t) => (
        <ManualTema key={t.id} tema={t} />
      ))}
    </div>
  );
}
