import { Prisma } from "@/generated/prisma/client";

/** Interés mensual simple: saldo * (tasaAnual / 12), redondeado a 2 decimales. */
export function calcularInteresMensual(
  saldo: Prisma.Decimal,
  tasaAnual: Prisma.Decimal,
): Prisma.Decimal {
  return saldo.mul(tasaAnual).div(12).toDecimalPlaces(2);
}
