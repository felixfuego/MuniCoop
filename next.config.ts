import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js 16 bloquea por defecto las peticiones al dev server (HMR, Server
  // Actions) que no vengan de localhost. Si accedés desde otro dispositivo
  // en la misma red (o desde una IP de LAN en vez de localhost), agregá esa
  // IP acá o los formularios fallarán silenciosamente y la página recargará
  // perdiendo lo que hayas escrito.
  allowedDevOrigins: ["192.168.18.223"],
};

export default nextConfig;
