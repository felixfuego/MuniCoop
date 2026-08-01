import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { acumularInteresAhorros, acumularInteresAportaciones } from "@/server/services/interes.service";

export const runtime = "nodejs";

function coincideConSecretoDeJob(secretRecibido: string): boolean {
  const esperado = process.env.JOB_SECRET;
  if (!esperado) return false;

  const bufferRecibido = Buffer.from(secretRecibido);
  const bufferEsperado = Buffer.from(esperado);
  if (bufferRecibido.length !== bufferEsperado.length) return false;

  return timingSafeEqual(bufferRecibido, bufferEsperado);
}

export async function POST(request: Request) {
  const secret = request.headers.get("x-job-secret");
  if (!secret || !coincideConSecretoDeJob(secret)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const ahorros = await acumularInteresAhorros();
  const aportaciones = await acumularInteresAportaciones();

  return NextResponse.json({ ahorros, aportaciones });
}
