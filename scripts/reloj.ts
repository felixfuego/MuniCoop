/**
 * Reloj que se puede mover, para crear meses de historia con las reglas reales
 * de la aplicación. Se importa antes que nada y solo en el script de demostración.
 */
const Real = globalThis.Date;
let desfase = 0;

class FechaMovida extends Real {
  constructor(...args: unknown[]) {
    if (args.length === 0) super(Real.now() + desfase);
    else super(...(args as [number]));
  }
  static now() {
    return Real.now() + desfase;
  }
  static [Symbol.hasInstance](valor: unknown) {
    return Object.prototype.toString.call(valor) === "[object Date]";
  }
}
globalThis.Date = FechaMovida as DateConstructor;

/** El momento real, sin mover. */
export const ahoraReal = () => Real.now();
export function moverA(ms: number) {
  desfase = ms - Real.now();
}
export function volverAlPresente() {
  desfase = 0;
}
