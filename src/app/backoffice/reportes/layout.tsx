import { ReportesNav } from "@/components/nav/reportes-nav";
import { requireStaff } from "@/lib/auth/session";

export default async function ReportesLayout({ children }: { children: React.ReactNode }) {
  await requireStaff(["ADMIN", "GERENCIA"]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Reportes</h1>
      <ReportesNav />
      {children}
    </div>
  );
}
