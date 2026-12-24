import { NextResponse } from "next/server";
import { obtenerLogo } from "@/server/services/configuracion.service";

export const runtime = "nodejs";

/** Endpoint público (sin auth): se usa en las pantallas de login antes de iniciar sesión. */
export async function GET() {
  const configuracion = await obtenerLogo();

  if (!configuracion?.logoContenido || !configuracion.logoMimeType) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  return new NextResponse(configuracion.logoContenido, {
    headers: {
      "Content-Type": configuracion.logoMimeType,
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      // Un SVG puede traer código: abierto directamente, que no se ejecute.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
