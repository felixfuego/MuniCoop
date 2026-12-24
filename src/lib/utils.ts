import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatearLempiras(valor: unknown): string {
  return new Intl.NumberFormat("es-HN", {
    style: "currency",
    currency: "HNL",
    minimumFractionDigits: 2,
  }).format(Number(valor))
}

export function formatearFecha(valor: unknown): string {
  return new Intl.DateTimeFormat("es-HN", {
    dateStyle: "medium",
    timeZone: "America/Tegucigalpa",
  }).format(new Date(String(valor)))
}

export function formatearFechaHora(valor: Date): string {
  return new Intl.DateTimeFormat("es-HN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Tegucigalpa",
  }).format(valor)
}

/** 0.015 -> "1.5%" */
export function formatearPorcentaje(fraccion: unknown): string {
  return new Intl.NumberFormat("es-HN", { style: "percent", maximumFractionDigits: 2 }).format(
    Number(fraccion),
  )
}

/** contar(1, "pago") -> "1 pago"; contar(2, "pago") -> "2 pagos" */
export function contar(cantidad: number, singular: string, plural = `${singular}s`): string {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`
}
