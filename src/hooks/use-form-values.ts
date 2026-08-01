"use client";

import { useCallback, useState } from "react";

type FormValues = Record<string, string>;

/**
 * Estado de formulario centralizado y controlado por el cliente, independiente
 * del ciclo de vida de cualquier Server Action. Evita que los valores
 * tecleados se pierdan cuando una acción retorna un estado de error: como el
 * valor vive en este estado (no en `defaultValue` ni en el DOM), sobrevive a
 * cualquier re-render que la acción dispare.
 */
export function useFormValues<T extends FormValues>(inicial: T) {
  const [values, setValues] = useState<T>(inicial);

  const setValue = useCallback((nombre: keyof T, valor: string) => {
    setValues((prev) => ({ ...prev, [nombre]: valor }));
  }, []);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { name, value } = e.target;
      setValues((prev) => ({ ...prev, [name]: value }));
    },
    [],
  );

  return { values, setValue, handleChange, setValues };
}
