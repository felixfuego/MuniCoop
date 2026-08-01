import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ENV_KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"] as const;
const envOriginal: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    envOriginal[key] = process.env[key];
    delete process.env[key];
  }
  vi.resetModules();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (envOriginal[key] === undefined) delete process.env[key];
    else process.env[key] = envOriginal[key];
  }
});

describe("enviarEmail", () => {
  it("rechaza si no hay SMTP_HOST/SMTP_PORT configurados", async () => {
    const { enviarEmail } = await import("./mailer");
    await expect(enviarEmail({ to: "socio@example.com", subject: "Asunto", html: "<p>Hola</p>" })).rejects.toThrow(
      /SMTP no configurado/,
    );
  });
});
