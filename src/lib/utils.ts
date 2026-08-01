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
  return new Intl.DateTimeFormat("es-HN", { dateStyle: "medium" }).format(new Date(String(valor)))
}
