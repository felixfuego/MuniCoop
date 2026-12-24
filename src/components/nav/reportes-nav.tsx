"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const REPORTES = [
  { href: "/backoffice/reportes/cartera", label: "Cartera y mora" },
  { href: "/backoffice/reportes/cobros", label: "Cobros" },
  { href: "/backoffice/reportes/colocacion", label: "Préstamos entregados" },
];

export function ReportesNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Reportes" className="flex flex-wrap gap-4 border-b">
      {REPORTES.map((r) => (
        <Link
          key={r.href}
          href={r.href}
          aria-current={pathname === r.href ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 border-transparent pb-2 text-sm",
            pathname === r.href
              ? "border-primary font-medium"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {r.label}
        </Link>
      ))}
    </nav>
  );
}
