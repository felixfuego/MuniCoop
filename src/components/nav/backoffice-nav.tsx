"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  BookOpen,
  ChartColumn,
  ClipboardCheck,
  LayoutDashboard,
  Percent,
  ScrollText,
  Settings,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { esDeCaja, puedeSupervisarCaja, puedeVerReportes } from "@/lib/auth/permisos";
import type { Rol } from "@/generated/prisma/client";

const NAV_BASE = [
  { href: "/backoffice/dashboard", label: "Panel", icon: LayoutDashboard },
  { href: "/backoffice/socios", label: "Socios", icon: Users },
  { href: "/backoffice/prestamos", label: "Préstamos", icon: Banknote },
];

const NAV_CAJA = [{ href: "/backoffice/caja", label: "Mi caja", icon: Wallet }];

const NAV_SUPERVISION = [
  { href: "/backoffice/cajas", label: "Cierre del día", icon: ClipboardCheck },
];

const NAV_REPORTES = [
  { href: "/backoffice/reportes", label: "Reportes", icon: ChartColumn },
  { href: "/backoffice/auditoria", label: "Auditoría", icon: ScrollText },
];

const NAV_ADMIN = [
  { href: "/backoffice/tipos-prestamo", label: "Tipos de préstamo", icon: Percent },
  { href: "/backoffice/usuarios", label: "Usuarios", icon: UserCog },
  { href: "/backoffice/configuracion", label: "Configuración", icon: Settings },
];

const NAV_AYUDA = [{ href: "/backoffice/manual", label: "Manual", icon: BookOpen }];

export function BackofficeNav({ rol }: { rol?: Rol }) {
  const pathname = usePathname();
  const items = [
    ...NAV_BASE,
    ...(esDeCaja(rol) ? NAV_CAJA : []),
    ...(puedeSupervisarCaja(rol) ? NAV_SUPERVISION : []),
    ...(puedeVerReportes(rol) ? NAV_REPORTES : []),
    ...(rol === "ADMIN" ? NAV_ADMIN : []),
    ...NAV_AYUDA,
  ];

  return (
    <SidebarMenu>
      {items.map((item) => {
        const activo = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton render={<Link href={item.href} />} isActive={activo}>
              <item.icon />
              <span>{item.label}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}
