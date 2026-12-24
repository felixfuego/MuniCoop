/** Todo lo cobrado de una cuota, mora incluida. */
export function totalPagado(cuota: {
  capitalPagado: unknown;
  interesPagado: unknown;
  moraPagada: unknown;
}): number {
  return Number(cuota.capitalPagado) + Number(cuota.interesPagado) + Number(cuota.moraPagada);
}
