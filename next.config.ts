import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La imagen Docker solo lleva lo necesario para correr.
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Que otra página no pueda mostrar esta dentro de un marco para robar clics.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  // Next.js 16 bloquea por defecto las peticiones al dev server (HMR, Server
  // Actions) que no vengan de localhost. Si accedés desde otro dispositivo
  // en la misma red (o desde una IP de LAN en vez de localhost), agregá esa
  // IP acá o los formularios fallarán silenciosamente y la página recargará
  // perdiendo lo que hayas escrito.
  experimental: {
    // Los documentos admiten hasta 8 MB; el límite por defecto de Next es 1 MB.
    serverActions: { bodySizeLimit: "9mb" },
  },
  allowedDevOrigins: ["192.168.18.223"],
};

export default nextConfig;
