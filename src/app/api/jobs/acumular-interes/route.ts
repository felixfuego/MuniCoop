import { NextResponse } from "next/server";
import { coincideConSecretoDeJob } from "@/lib/jobs/verificarSecreto";
import { acumularInteresAhorros, acumularInteresAportaciones } from "@/server/services/interes.service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = request.headers.get("x-job-secret");
  if (!secret || !coincideConSecretoDeJob(secret, process.env.JOB_SECRET)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const ahorros = await acumularInteresAhorros();
  const aportaciones = await acumularInteresAportaciones();

  return NextResponse.json({ ahorros, aportaciones });
}
