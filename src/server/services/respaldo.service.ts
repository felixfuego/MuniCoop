import { execFile } from "node:child_process";
import { chmod, link, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { entornoPostgres } from "@/lib/respaldos/conexion";

const ejecutar = promisify(execFile);
const ARCHIVO = /^cooperativa-\d{8}-\d{9}\.dump$/;
const DIAS_POR_DEFECTO = 14;

/** Carpeta de respaldos, o null si el servidor no la tiene configurada. */
export function carpetaRespaldos(): string | null {
  return process.env.RESPALDOS_DIR || null;
}

/** Del más nuevo al más viejo. */
export async function listarRespaldos() {
  const carpeta = carpetaRespaldos();
  if (!carpeta) return [];
  const nombres = await readdir(/* turbopackIgnore: true */ carpeta).catch(() => []);
  const archivos = await Promise.all(
    nombres
      .filter((n) => ARCHIVO.test(n))
      .map(async (nombre) => {
        const { size, mtime } = await stat(path.join(/* turbopackIgnore: true */ carpeta, nombre));
        return { nombre, tamanio: size, fecha: mtime };
      }),
  );
  return archivos.sort((a, b) => b.nombre.localeCompare(a.nombre));
}

/**
 * Copia completa de la base, con los documentos de los socios incluidos. Se
 * escribe con otro nombre y solo toma el definitivo cuando se pudo leer entera:
 * un respaldo cortado no debe parecer bueno ni borrar los anteriores.
 */
export async function crearRespaldo(ahora = new Date()) {
  const carpeta = carpetaRespaldos();
  if (!carpeta) throw new Error("Falta RESPALDOS_DIR.");
  await mkdir(/* turbopackIgnore: true */ carpeta, { recursive: true });

  const marca = new Date(ahora.getTime() - 6 * 60 * 60 * 1000).toISOString().replace(/[-:.]/g, "");
  const nombre = `cooperativa-${marca.slice(0, 8)}-${marca.slice(9, 18)}.dump`;
  const destino = path.join(/* turbopackIgnore: true */ carpeta, nombre);
  const parcial = `${destino}.parcial`;
  const env = { ...process.env, ...entornoPostgres(process.env.DATABASE_URL!) };

  try {
    await ejecutar(
      "pg_dump",
      ["--format=custom", "--no-owner", "--no-privileges", "--schema=public", `--file=${parcial}`],
      { env, timeout: 30 * 60_000 },
    );
    await ejecutar("pg_restore", ["--file=/dev/null", parcial], { env, timeout: 30 * 60_000 });
    await chmod(parcial, 0o600);
    // A diferencia de renombrar, enlazar falla si el archivo ya existe: nunca pisa otro respaldo.
    await link(parcial, destino);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error("El servidor no tiene pg_dump instalado.");
    }
    const detalle = (error as { stderr?: string }).stderr?.trim();
    throw detalle ? new Error(detalle) : error;
  } finally {
    await rm(parcial, { force: true });
  }

  const conservar = Math.max(1, Number(process.env.RESPALDOS_CONSERVAR) || DIAS_POR_DEFECTO);
  for (const viejo of (await listarRespaldos()).slice(conservar)) {
    await rm(path.join(/* turbopackIgnore: true */ carpeta, viejo.nombre), { force: true });
  }
  return nombre;
}
