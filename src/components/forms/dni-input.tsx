"use client";

import { Input } from "@/components/ui/input";
import { formatearDni } from "@/lib/validaciones/dni";

export function DniInput({
  name,
  value,
  onChange,
  required,
}: {
  name: string;
  value: string;
  onChange: (valor: string) => void;
  required?: boolean;
}) {
  return (
    <Input
      id={name}
      name={name}
      inputMode="numeric"
      placeholder="0000-0000-00000"
      value={value}
      onChange={(e) => onChange(formatearDni(e.target.value))}
      maxLength={15}
      required={required}
    />
  );
}
