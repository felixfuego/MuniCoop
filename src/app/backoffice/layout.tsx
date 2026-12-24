import Link from "next/link";
import { KeyRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { requireStaff } from "@/lib/auth/session";
import { SignOutButton } from "@/components/sign-out-button";
import { PageTransition } from "@/components/motion/page-transition";
import { BackofficeNav } from "@/components/nav/backoffice-nav";
import { AppBrand } from "@/components/app-brand";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

export default async function BackofficeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const usuario = await requireStaff();

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-1.5">
            <AppBrand
              iconClassName="size-5 shrink-0 text-primary"
              textClassName="truncate text-sm font-semibold group-data-[collapsible=icon]:hidden"
            />
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Navegación</SidebarGroupLabel>
            <SidebarGroupContent>
              <BackofficeNav rol={usuario.rol} />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <div className="space-y-2 px-2 py-1.5 group-data-[collapsible=icon]:hidden">
            <div className="text-sm">
              <p className="truncate font-medium">{usuario.name}</p>
              <p className="truncate text-xs text-muted-foreground">{usuario.rol}</p>
            </div>
            <Link
              href="/cambiar-clave"
              className={cn(buttonVariants({ variant: "ghost" }), "w-full justify-start gap-2")}
            >
              <KeyRound className="size-4" />
              Cambiar contraseña
            </Link>
            <SignOutButton redirectTo="/login" />
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex items-center gap-2 border-b px-4 py-3">
          <SidebarTrigger />
        </header>
        <main className="flex-1 p-6">
          <PageTransition>{children}</PageTransition>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
