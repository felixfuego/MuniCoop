// Configuración mínima para aplicar migraciones dentro de la imagen.
const config = {
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL },
};

export default config;
