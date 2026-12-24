"use client";

import { Input } from "@/components/ui/input";
import { formatearTelefono } from "@/lib/validaciones/telefono";

export function TelefonoInput({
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
    <div className="flex items-center gap-2">
      <span className="flex h-8 items-center rounded-lg border bg-muted px-3 text-sm text-muted-foreground">
        +504
      </span>
      <Input
        id={name}
        name={name}
        inputMode="numeric"
        placeholder="0000-0000"
        value={value}
        onChange={(e) => onChange(formatearTelefono(e.target.value))}
        maxLength={9}
        required={required}
      />
    </div>
  );
}
