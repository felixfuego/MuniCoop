import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
