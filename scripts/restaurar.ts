import { execFileSync, spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { entornoPostgres } from "@/lib/respaldos/conexion";
import { crearRespaldo } from "@/server/services/respaldo.service";

/**
 * Reemplaza TODA la base por un respaldo:
 *   node dist/restaurar.mjs                                → lista los respaldos
 *   node dist/restaurar.mjs <archivo> --reemplazar <base>  → restaura
 * Hay que escribir el nombre de la base: así nadie restaura sobre la equivocada.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL.");
  const pg = entornoPostgres(url);
  const env = { ...process.env, ...pg };
  const carpeta = process.env.RESPALDOS_DIR ?? "";
  const [archivo, bandera, base] = process.argv.slice(2);

  if (!archivo) {
    const lista = existsSync(carpeta) ? readdirSync(carpeta).filter((n) => n.endsWith(".dump")) : [];
    console.log(lista.sort().join("\n") || "No hay respaldos en RESPALDOS_DIR.");
    return;
  }
  const ruta = existsSync(archivo) ? archivo : path.join(carpeta, archivo);
  if (!existsSync(ruta)) throw new Error(`No existe el respaldo ${archivo}.`);
  if (bandera !== "--reemplazar" || base !== pg.PGDATABASE) {
    throw new Error(
      `Se borrará todo lo que hay en «${pg.PGDATABASE}» (${pg.PGHOST}). Para confirmar agrega: --reemplazar ${pg.PGDATABASE}`,
    );
  }
  // Que se pueda leer entero antes de tocar nada.
  execFileSync("pg_restore", ["--file=/dev/null", ruta], { env });

  if (carpeta) {
    // Sin límite de copias: guardar esta no debe borrar la que se va a restaurar.
    process.env.RESPALDOS_CONSERVAR = String(Number.MAX_SAFE_INTEGER);
    console.log(`Estado actual guardado en ${await crearRespaldo()}.`);
  }

  // Todo en una transacción: si algo falla, la base queda como estaba.
  const leer = spawn("pg_restore", ["--no-owner", "--no-privileges", "--file=-", ruta], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  const escribir = spawn(
    "psql",
    [
      "--quiet",
      "--no-psqlrc",
      "--single-transaction",
      "--set=ON_ERROR_STOP=1",
      "--output=/dev/null",
      "--command=SET lock_timeout = '30s'; DROP SCHEMA public CASCADE;",
      "--file=-",
    ],
    { env: { ...env, PGOPTIONS: "-c client_min_messages=warning" }, stdio: ["pipe", "ignore", "inherit"] },
  );
  const fin = (p: ReturnType<typeof spawn>) =>
    new Promise<number | null>((ok, mal) => p.once("error", mal).once("close", ok));
  const codigos = Promise.all([fin(leer), fin(escribir)]);
  await pipeline(leer.stdout, escribir.stdin).catch(() => {}); // El código de salida dice qué pasó.
  const [codigoLeer, codigoEscribir] = await codigos;
  if (codigoLeer !== 0 || codigoEscribir !== 0) {
    throw new Error("No se pudo restaurar. La base quedó como estaba.");
  }
  console.log("Restaurado. Reinicia la aplicación para aplicar las migraciones que falten.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
