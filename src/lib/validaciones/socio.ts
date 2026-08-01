import { z } from "zod";
import { dniSchema } from "@/lib/validaciones/dni";
import { telefonoNumeroSchema } from "@/lib/validaciones/telefono";
import { rtnSchema } from "@/lib/validaciones/rtn";

const requerido = (etiqueta: string) => z.string().trim().min(1, `${etiqueta} es requerido`);

export const datosSocioSchema = z.object({
  nombres: requerido("Los nombres"),
  apellidos: requerido("Los apellidos"),
  dni: dniSchema,
  rtn: rtnSchema,
  pasaporte: z.string().optional(),
  telefonoNumero: telefonoNumeroSchema,
  barrioColonia: requerido("El barrio/colonia"),
  ciudad: requerido("La ciudad"),
  departamento: requerido("El departamento"),
  pais: requerido("El país"),
  apartadoPostal: z.string().optional(),
  calle: requerido("La calle"),
  avenida: requerido("La avenida"),
  referenciasDireccion: requerido("Las referencias de la dirección"),
});

export const crearSocioSchema = datosSocioSchema.extend({
  ref1Nombre: requerido("El nombre de la referencia 1"),
  ref1Telefono: requerido("El teléfono de la referencia 1"),
  ref1Parentesco: requerido("El parentesco de la referencia 1"),
  ref2Nombre: requerido("El nombre de la referencia 2"),
  ref2Telefono: requerido("El teléfono de la referencia 2"),
  ref2Parentesco: requerido("El parentesco de la referencia 2"),
});
