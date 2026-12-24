"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, LayoutDashboard, Percent, Settings, UserCog, Users } from "lucide-react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { Rol } from "@/generated/prisma/client";

const NAV_BASE = [
  { href: "/backoffice/dashboard", label: "Panel", icon: LayoutDashboard },
  { href: "/backoffice/socios", label: "Socios", icon: Users },
  { href: "/backoffice/prestamos", label: "Préstamos", icon: Banknote },
];

const NAV_ADMIN = [
  { href: "/backoffice/tipos-prestamo", label: "Tipos de préstamo", icon: Percent },
  { href: "/backoffice/usuarios", label: "Usuarios", icon: UserCog },
  { href: "/backoffice/configuracion", label: "Configuración", icon: Settings },
];

export function BackofficeNav({ rol }: { rol?: Rol }) {
  const pathname = usePathname();
  const items = rol === "ADMIN" ? [...NAV_BASE, ...NAV_ADMIN] : NAV_BASE;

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
