/** Honduras: UTC-6 todo el año, sin horario de verano. */
const DESFASE_MS = 6 * 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;

/** Día calendario en Honduras, "AAAA-MM-DD". */
export function diaHonduras(fecha: Date): string {
  return new Date(fecha.getTime() - DESFASE_MS).toISOString().slice(0, 10);
}

/** Inicio (incluido) y fin (excluido) de un día de Honduras. */
export function rangoDia(dia: string): { desde: Date; hasta: Date } {
  const desde = new Date(Date.parse(`${dia}T00:00:00Z`) + DESFASE_MS);
  return { desde, hasta: new Date(desde.getTime() + DIA_MS) };
}

/** Rango de días de un reporte: por defecto hoy; si viene al revés, lo ordena. */
export function rangoReporte(params: { desde?: unknown; hasta?: unknown }, hoy = new Date()) {
  const [a, b] = [diaValido(params.desde, hoy), diaValido(params.hasta, hoy)];
  const [primero, ultimo] = a <= b ? [a, b] : [b, a];
  return { primero, ultimo, desde: rangoDia(primero).desde, hasta: rangoDia(ultimo).hasta };
}

/** El texto si es un día real; si no, hoy. */
export function diaValido(texto: unknown, hoy = new Date()): string {
  if (typeof texto === "string" && /^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    const fecha = new Date(`${texto}T00:00:00Z`);
    if (!Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto)) return texto;
  }
  return diaHonduras(hoy);
}
