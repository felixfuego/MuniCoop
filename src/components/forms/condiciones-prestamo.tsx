"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MetodoInteres } from "@/generated/prisma/client";
import { generarTablaAmortizacion } from "@/lib/amortizacion/engine";
import { METODOS_INTERES } from "@/lib/estados";
import { formatearLempiras, formatearPorcentaje } from "@/lib/utils";

export interface OpcionTipo {
  id: string;
  nombre: string;
  metodoInteres: MetodoInteres;
  tasaInteresMensual: number;
  plazoMaximoMeses: number;
  tasaMoraMensual: number;
  diasGracia: number;
  avalesRequeridos: number;
}

/** Tipo de préstamo y plazo, con la cuota estimada para el monto dado. */
export function CondicionesPrestamo({
  tipos,
  tipoId,
  meses,
  monto,
  onTipo,
  onMeses,
}: {
  tipos: OpcionTipo[];
  tipoId: string;
  meses: string;
  monto: number;
  onTipo: (id: string) => void;
  onMeses: (meses: string) => void;
}) {
  const tipo = tipos.find((t) => t.id === tipoId);
  const plazo = Number(meses);
  const estimable =
    tipo && monto > 0 && Number.isInteger(plazo) && plazo > 0 && plazo <= tipo.plazoMaximoMeses;
  const tabla = estimable
    ? generarTablaAmortizacion({
        monto,
        meses: plazo,
        tasaMensual: tipo.tasaInteresMensual,
        metodo: tipo.metodoInteres,
      })
    : null;

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="tipoPrestamoId">Tipo de préstamo</Label>
        <Select
          name="tipoPrestamoId"
          items={Object.fromEntries(tipos.map((t) => [t.id, t.nombre]))}
          value={tipoId}
          onValueChange={(v) => onTipo(v ?? "")}
        >
          <SelectTrigger id="tipoPrestamoId" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {tipos.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="mesesAPagar">Meses a pagar</Label>
        <Input
          id="mesesAPagar"
          name="mesesAPagar"
          type="number"
          step="1"
          min="1"
          max={tipo?.plazoMaximoMeses}
          value={meses}
          onChange={(e) => onMeses(e.target.value)}
          required
        />
      </div>
      {tipo && (
        <div className="rounded-lg bg-muted p-3 text-sm sm:col-span-2">
          <p>
            Interés {formatearPorcentaje(tipo.tasaInteresMensual)} mensual,{" "}
            {METODOS_INTERES[tipo.metodoInteres].toLowerCase()} · Mora{" "}
            {formatearPorcentaje(tipo.tasaMoraMensual)} mensual después de {tipo.diasGracia} días
          </p>
          {tipo.avalesRequeridos > 0 && (
            <p>Necesita {tipo.avalesRequeridos === 1 ? "1 aval" : `${tipo.avalesRequeridos} avales`}.</p>
          )}
          {tabla && (
            <p>
              Cuota mensual aproximada:{" "}
              <strong>{formatearLempiras(tabla.cuotas[0].cuota.toFixed(2))}</strong> · Interés total:{" "}
              {formatearLempiras(tabla.totales.interes.toFixed(2))}
            </p>
          )}
        </div>
      )}
    </>
  );
}
