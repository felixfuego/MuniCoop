import { PageTransition } from "@/components/motion/page-transition";
import { AppBrand, obtenerNombreApp } from "@/components/app-brand";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const nombreApp = await obtenerNombreApp();

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-primary to-primary/75 p-10 text-primary-foreground lg:flex">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <AppBrand iconClassName="size-6" />
        </div>
        <div className="max-w-md space-y-3">
          <p className="text-3xl leading-tight font-semibold text-balance">
            Ahorro y crédito al servicio de tu comunidad.
          </p>
          <p className="text-primary-foreground/80">
            Sistema de gestión para cooperativas de ahorro y préstamo municipales.
          </p>
        </div>
        <p className="text-sm text-primary-foreground/60">
          © {new Date().getFullYear()} {nombreApp}
        </p>
        <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 size-72 rounded-full bg-white/10 blur-3xl" />
      </div>
      <div className="flex flex-col items-center justify-center gap-6 p-6">
        <div className="flex items-center gap-2 text-lg font-semibold text-primary lg:hidden">
          <AppBrand iconClassName="size-6" />
        </div>
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  );
}
