import Link from "next/link";
import type { SituacionCaja } from "@/server/services/caja.service";

/** Ocupa el lugar del formulario cuando la persona no puede mover dinero. */
export function AvisoCaja({ situacion }: { situacion: Exclude<SituacionCaja, "ABIERTA"> }) {
  return (
    <p className="rounded-lg bg-muted p-3 text-sm">
      {situacion === "SIN_CAJA"
        ? "Para registrar dinero necesitas una caja abierta."
        : "Tu caja abierta es de otro día. Ciérrala y abre la de hoy."}{" "}
      <Link href="/backoffice/caja" className="font-medium underline underline-offset-4">
        Ir a mi caja
      </Link>
    </p>
  );
}
