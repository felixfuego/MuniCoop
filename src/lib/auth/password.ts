import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

const ALFABETO_PASSWORD_TEMPORAL = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

/** Contraseña temporal legible (sin caracteres ambiguos) para activar el acceso al portal. */
export function generarPasswordTemporal(longitud = 10): string {
  let resultado = "";
  for (let i = 0; i < longitud; i++) {
    resultado += ALFABETO_PASSWORD_TEMPORAL[randomInt(ALFABETO_PASSWORD_TEMPORAL.length)];
  }
  return resultado;
}
