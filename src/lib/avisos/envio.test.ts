import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { enviarAviso, ErrorEnvio } from "./envio";
import { redactar } from "./textos";

const aviso = {
  id: "aviso-1",
  canal: "WHATSAPP" as const,
  destino: "50499998888",
  asunto: "Asunto",
  texto: "Hola",
};
let servidor: Server;
let recibido: { url?: string; headers?: Record<string, unknown>; cuerpo?: unknown };
let respuesta: { status: number; cuerpo: string };

beforeEach(async () => {
  recibido = {};
  respuesta = { status: 201, cuerpo: "{}" };
  servidor = createServer((req, res) => {
    let cuerpo = "";
    req.on("data", (d) => (cuerpo += d));
    req.on("end", () => {
      recibido = { url: req.url, headers: req.headers, cuerpo: JSON.parse(cuerpo) };
      res.writeHead(respuesta.status).end(respuesta.cuerpo);
    });
  });
  await new Promise<void>((listo) => servidor.listen(0, "127.0.0.1", listo));
  vi.stubEnv("WHATSAPP_API_URL", `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/`);
  vi.stubEnv("WHATSAPP_API_KEY", "clave");
  vi.stubEnv("WHATSAPP_SESSION", "sesion");
});
afterEach(() => {
  servidor.close();
  vi.unstubAllEnvs();
});

const fallo = async () => {
  const error = await enviarAviso(aviso).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ErrorEnvio);
  return (error as ErrorEnvio).reintentable;
};

it("cumple el contrato del gateway", async () => {
  await enviarAviso(aviso);
  expect(recibido.url).toBe("/api/sessions/sesion/messages/send-text");
  expect(recibido.headers).toMatchObject({ "x-api-key": "clave", "idempotency-key": "aviso-1" });
  expect(recibido.cuerpo).toEqual({ chatId: "50499998888@c.us", text: "Hola" });
});

it("solo reintenta lo que puede arreglarse solo", async () => {
  for (const [status, reintenta] of [[500, true], [429, true], [409, true], [400, false], [401, false], [404, false]] as const) {
    respuesta = { status, cuerpo: "" };
    expect(await fallo(), String(status)).toBe(reintenta);
  }
  respuesta = { status: 409, cuerpo: '{"code":"IDEMPOTENCY_OUTCOME_UNKNOWN"}' };
  expect(await fallo()).toBe(false);
  servidor.close();
  servidor.closeAllConnections();
  expect(await fallo()).toBe(true);
});

it("sin configurar no intenta enviar", async () => {
  vi.stubEnv("WHATSAPP_API_KEY", "");
  expect(await fallo()).toBe(false);
});

it("redacta con espacios normales", () => {
  const { asunto, texto } = redactar(
    { tipo: "PAGO_RECIBIDO", monto: "1500.5", recibo: 7 },
    { nombres: "Ana", nombreApp: "Mi Coop" },
  );
  expect(asunto).toBe("Recibimos tu pago (recibo 7)");
  expect(texto).toBe("Hola Ana:\n\nRecibimos tu pago de L 1,500.50. Recibo N.º 7.\n\nMi Coop");
});
