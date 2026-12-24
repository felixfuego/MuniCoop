import { requireStaff } from "@/lib/auth/session";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Banknote, Download, FileText, PiggyBank, Plus, UserRound, Wallet } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { SocioForm } from "@/components/forms/socio-form";
import { ActivarPortalForm } from "@/components/forms/activar-portal-form";
import { DocumentUpload } from "@/components/documentos/document-upload";
import { TIPOS_DOCUMENTO } from "@/lib/documentos/constants";
import { obtenerSocioPorId } from "@/server/services/socio.service";
import { listarPrestamos } from "@/server/services/prestamo.service";
import { cn, formatearFecha, formatearLempiras } from "@/lib/utils";
import { infoEstadoPrestamo } from "@/lib/estados";

export default async function SocioDetallePage({
  params,
}: {
  params: Promise<{ socioId: string }>;
}) {
  await requireStaff();
  const { socioId } = await params;
  const socio = await obtenerSocioPorId(socioId);

  if (!socio) {
    notFound();
  }

  const prestamos = await listarPrestamos({ socioId: socio.id });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Socio {socio.numeroSocio}</p>
          <h1 className="text-2xl font-semibold">
            {socio.nombres} {socio.apellidos}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <p className="w-full text-xs text-muted-foreground">Estado de cuenta</p>
          {(["csv", "xlsx", "pdf"] as const).map((formato) => (
            <a
              key={formato}
              href={`/api/reportes/estado-cuenta/${socio.id}?formato=${formato}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5 uppercase")}
            >
              <Download className="size-3.5" />
              {formato}
            </a>
          ))}
        </div>
      </div>

      <Tabs defaultValue="datos">
        <TabsList>
          <TabsTrigger value="datos">
            <UserRound /> Datos
          </TabsTrigger>
          <TabsTrigger value="documentos">
            <FileText /> Documentos
          </TabsTrigger>
          <TabsTrigger value="ahorros">
            <PiggyBank /> Ahorros
          </TabsTrigger>
          <TabsTrigger value="prestamos">
            <Banknote /> Préstamos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="datos" className="space-y-6 pt-6">
          <SocioForm
            socio={{
              id: socio.id,
              nombres: socio.nombres,
              apellidos: socio.apellidos,
              dni: socio.dni,
              rtn: socio.rtn,
              pasaporte: socio.pasaporte,
              telefonoNumero: socio.telefonoNumero,
              direccion: socio.direccion,
            }}
          />
          <ActivarPortalForm socioId={socio.id} emailPortalActual={socio.emailPortal} />
        </TabsContent>

        <TabsContent value="documentos" className="pt-6">
          <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
            {TIPOS_DOCUMENTO.map(({ tipo, etiqueta }) => (
              <DocumentUpload
                key={tipo}
                socioId={socio.id}
                tipo={tipo}
                etiqueta={etiqueta}
                documento={socio.documentos.find((d) => d.tipo === tipo) ?? null}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="ahorros" className="pt-6">
          <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
            {socio.cuentaAhorro && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <PiggyBank className="size-4 text-primary" />
                    Ahorro · {socio.cuentaAhorro.numeroCuenta}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-2xl font-semibold tabular-nums">
                    {formatearLempiras(socio.cuentaAhorro.saldo)}
                  </p>
                  <Link
                    href={`/backoffice/ahorros/${socio.cuentaAhorro.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Ver movimientos
                  </Link>
                </CardContent>
              </Card>
            )}
            {socio.cuentaAportacion && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Wallet className="size-4 text-primary" />
                    Aportación · {socio.cuentaAportacion.numeroCuenta}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-2xl font-semibold tabular-nums">
                    {formatearLempiras(socio.cuentaAportacion.saldo)}
                  </p>
                  <Link
                    href={`/backoffice/aportaciones/${socio.cuentaAportacion.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Ver movimientos
                  </Link>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="prestamos" className="space-y-4 pt-6">
          <Link
            href={`/backoffice/prestamos/nuevo?socioId=${socio.id}`}
            className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}
          >
            <Plus className="size-4" />
            Solicitar préstamo
          </Link>
          <div className="space-y-2">
            {prestamos.map((p) => {
              const info = infoEstadoPrestamo(p.estado);
              return (
                <Link
                  key={p.id}
                  href={`/backoffice/prestamos/${p.id}`}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm hover:bg-muted"
                >
                  <span>{formatearLempiras(p.montoSolicitado)}</span>
                  <span className="text-muted-foreground">{formatearFecha(p.fechaSolicitud)}</span>
                  <Badge variant={info.variante}>{info.etiqueta}</Badge>
                </Link>
              );
            })}
            {prestamos.length === 0 && (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
                <Wallet className="size-8 text-muted-foreground/50" />
                Sin préstamos registrados.
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
