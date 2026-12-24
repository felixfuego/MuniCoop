/**
 * Datos de conexión para las herramientas de PostgreSQL. Van en variables de
 * entorno: como argumento, la contraseña se vería en la lista de procesos.
 */
export function entornoPostgres(url: string): Record<string, string> {
  const u = new URL(url);
  const sslmode = u.searchParams.get("sslmode");
  return {
    PGHOST: u.hostname,
    PGPORT: u.port || "5432",
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGDATABASE: decodeURIComponent(u.pathname.slice(1)),
    ...(sslmode && { PGSSLMODE: sslmode }),
  };
}
