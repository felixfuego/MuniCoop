import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PortalLoginForm } from "./login-form";

export default function PortalLoginPage() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Portal de Socios</CardTitle>
        <CardDescription>Consulta tus ahorros y préstamos</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <PortalLoginForm />
        <p className="text-center text-sm text-muted-foreground">
          ¿Eres personal de la cooperativa?{" "}
          <Link href="/login" className="text-primary underline underline-offset-4">
            Ingresa aquí
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
