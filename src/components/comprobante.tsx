import { obtenerNombreApp } from "@/components/app-brand";
import { ImprimirButton } from "@/components/imprimir-button";
import { formatearFechaHora } from "@/lib/utils";

/** Papel de 80 mm de ancho: sirve para impresora térmica y para hoja carta. */
export async function Comprobante({
  titulo,
  fecha,
  children,
  pie,
}: {
  titulo: string;
  fecha: Date;
  children: React.ReactNode;
  pie: React.ReactNode;
}) {
  const nombreApp = await obtenerNombreApp();
  return (
    <main className="mx-auto w-[80mm] space-y-3 p-4 text-sm print:p-2 print:text-black">
      <header className="text-center">
        <p className="text-base font-semibold">{nombreApp}</p>
        <h1>{titulo}</h1>
        <p>{formatearFechaHora(fecha)}</p>
      </header>
      {children}
      <footer className="border-t border-dashed pt-2 text-center text-xs">{pie}</footer>
      <ImprimirButton />
    </main>
  );
}

export function Linea({
  etiqueta,
  valor,
  fuerte,
}: {
  etiqueta: string;
  valor: string;
  fuerte?: boolean;
}) {
  return (
    <div className={`flex justify-between gap-2 ${fuerte ? "text-base font-semibold" : ""}`}>
      <dt>{etiqueta}</dt>
      <dd>{valor}</dd>
    </div>
  );
}

export function SelloAnulado({
  fecha,
  persona,
  motivo,
}: {
  fecha: Date;
  persona: { nombre: string; apellido: string } | null;
  motivo: string | null;
}) {
  return (
    <div className="border-2 border-current p-2 text-center">
      <p className="text-lg font-bold">ANULADO</p>
      <p>
        {formatearFechaHora(fecha)}
        {persona && ` · ${persona.nombre} ${persona.apellido}`}
      </p>
      {motivo && <p>{motivo}</p>}
    </div>
  );
}

export function Firma({ etiqueta }: { etiqueta: string }) {
  return <p className="mt-12 border-t border-current pt-1 text-center text-xs">{etiqueta}</p>;
}
