import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { obtenerSesionVigente } from "@/lib/auth/session";
import { CambiarClaveForm } from "./cambiar-clave-form";

export default async function CambiarClavePage() {
  const titular = await obtenerSesionVigente();
  if (!titular) redirect("/login");

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Cambiar contraseña</CardTitle>
        <CardDescription>
          {titular.debeCambiarPassword
            ? "Tu contraseña es temporal. Elige una propia para continuar."
            : "Al guardar se cerrarán todas tus sesiones y tendrás que ingresar de nuevo."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <CambiarClaveForm />
        {!titular.debeCambiarPassword && (
          <p className="text-center text-sm">
            <Link
              href={titular.tipo === "STAFF" ? "/backoffice/dashboard" : "/portal"}
              className="text-primary underline underline-offset-4"
            >
              Volver sin cambiarla
            </Link>
          </p>
        )}
      </CardContent>
    </Card>
  );
}
