import { NextResponse } from "next/server";
import { coincideConSecretoDeJob } from "@/lib/jobs/verificarSecreto";
import { avisarCuotas } from "@/server/services/avisos.service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = request.headers.get("x-job-secret");
  if (!secret || !coincideConSecretoDeJob(secret, process.env.JOB_SECRET)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const resultado = await avisarCuotas();

  return NextResponse.json(resultado);
}
