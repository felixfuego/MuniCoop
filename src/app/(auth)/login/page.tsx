import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Acceso de personal</CardTitle>
        <CardDescription>Ingresa con tu correo institucional</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <LoginForm />
        <p className="text-center text-sm text-muted-foreground">
          ¿Eres socio?{" "}
          <Link href="/portal-login" className="text-primary underline underline-offset-4">
            Ingresa al portal de socios
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
