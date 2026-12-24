import type { Capitulo, Tema } from "./tipos";

/** Sin tildes ni mayúsculas: «préstamo», «Prestamo» y «PRÉSTAMO» son lo mismo. */
const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const textoDe = (t: Tema) =>
  [
    t.titulo,
    t.intro,
    t.aviso,
    ...(t.pasos ?? []),
    ...(t.notas ?? []),
    ...(t.tabla?.columnas ?? []),
    ...(t.tabla?.filas.flat() ?? []),
  ].join(" ");

/** Temas que contienen todas las palabras; primero los que las tienen en el título. */
export function buscarEnManual(capitulos: Capitulo[], consulta: string) {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  const contiene = (texto: string) => {
    const t = normalizar(texto);
    return palabras.every((p) => t.includes(p));
  };
  const hallados = capitulos.flatMap((capitulo) =>
    capitulo.temas.filter((t) => contiene(textoDe(t))).map((tema) => ({ capitulo, tema })),
  );
  return [
    ...hallados.filter(({ tema }) => contiene(tema.titulo)),
    ...hallados.filter(({ tema }) => !contiene(tema.titulo)),
  ];
}
