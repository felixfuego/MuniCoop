import type { Rol } from "@/generated/prisma/client";

export interface Tema {
  id: string;
  titulo: string;
  /** Explicación antes de los pasos */
  intro?: string;
  pasos?: string[];
  tabla?: { columnas: string[]; filas: string[][] };
  /** Aclaraciones después de los pasos */
  notas?: string[];
  /** Lo que no se debe pasar por alto */
  aviso?: string;
  /** Quién lo ve. Sin lista: todo el personal. */
  roles?: Rol[];
}

export interface Capitulo {
  slug: string;
  titulo: string;
  resumen: string;
  roles?: Rol[];
  temas: Tema[];
}
