import { requireStaff } from "@/lib/auth/session";
import Link from "next/link";
import {
  Banknote,
  Clock,
  PiggyBank,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { StaggerGrid, StaggerItem } from "@/components/motion/stagger-grid";
import { contarTareasFallidas } from "@/server/services/tareas.service";
import { obtenerResumenDashboard } from "@/server/services/dashboard.service";
import { cn, formatearLempiras } from "@/lib/utils";

const TONOS = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/20 text-warning-foreground",
} as const;

function TarjetaKpi({
  titulo,
  valor,
  icon: Icon,
  tono,
}: {
  titulo: string;
  valor: string;
  icon: LucideIcon;
  tono: keyof typeof TONOS;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", TONOS[tono])}>
          <Icon className="size-5" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{titulo}</p>
          <p className="text-2xl font-semibold tabular-nums">{valor}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const usuario = await requireStaff();
  const [resumen, tareasFallidas] = await Promise.all([
    obtenerResumenDashboard(),
    usuario.rol === "ADMIN" ? contarTareasFallidas() : 0,
  ]);

  const tarjetas = [
    { titulo: "Socios activos", valor: resumen.totalSocios.toString(), icon: Users, tono: "primary" as const },
    {
      titulo: "Préstamos activos",
      valor: resumen.prestamosActivos.toString(),
      icon: Banknote,
      tono: "primary" as const,
    },
    {
      titulo: "Cartera activa (capital por cobrar)",
      valor: formatearLempiras(resumen.carteraActiva),
      icon: TrendingUp,
      tono: "success" as const,
    },
    {
      titulo: "Ahorros captados",
      valor: formatearLempiras(resumen.totalAhorros),
      icon: PiggyBank,
      tono: "success" as const,
    },
    {
      titulo: "Aportaciones",
      valor: formatearLempiras(resumen.totalAportaciones),
      icon: Wallet,
      tono: "success" as const,
    },
  ];

  const pendientes = [
    { titulo: "Pendientes de aprobación", cantidad: resumen.prestamosEnAprobacion, href: "/backoffice/prestamos" },
    { titulo: "Solicitudes en línea por revisar", cantidad: resumen.solicitudesEnLinea, href: "/backoffice/prestamos" },
    { titulo: "Tareas automáticas con error", cantidad: tareasFallidas, href: "/backoffice/configuracion" },
  ].filter((t) => t.cantidad > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Panel</h1>
        <p className="text-muted-foreground">Resumen general de la cooperativa</p>
      </div>

      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tarjetas.map((t) => (
          <StaggerItem key={t.titulo}>
            <TarjetaKpi titulo={t.titulo} valor={t.valor} icon={t.icon} tono={t.tono} />
          </StaggerItem>
        ))}

        {pendientes.map((t) => (
          <StaggerItem key={t.titulo}>
            <Link href={t.href}>
              <Card className="border-warning/40 transition-colors hover:bg-warning/5">
                <CardContent className="flex items-center gap-4">
                  <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", TONOS.warning)}>
                    <Clock className="size-5" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t.titulo}</p>
                    <p className="text-2xl font-semibold tabular-nums">
                      {t.cantidad}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </div>
  );
}
