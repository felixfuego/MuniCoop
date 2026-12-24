"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, CircleHelp, LayoutDashboard, PiggyBank, UserRound } from "lucide-react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

const NAV_ITEMS = [
  { href: "/portal", label: "Resumen", icon: LayoutDashboard },
  { href: "/portal/ahorros", label: "Ahorros", icon: PiggyBank },
  { href: "/portal/prestamos", label: "Préstamos", icon: Banknote },
  { href: "/portal/perfil", label: "Perfil", icon: UserRound },
  { href: "/portal/ayuda", label: "Ayuda", icon: CircleHelp },
];

export function PortalNav() {
  const pathname = usePathname();

  return (
    <SidebarMenu>
      {NAV_ITEMS.map((item) => {
        // «Resumen» es la raíz del portal: con startsWith quedaría marcado siempre.
        const activo =
          pathname === item.href ||
          (item.href !== "/portal" && pathname.startsWith(`${item.href}/`));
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
