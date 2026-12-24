import { expect, it } from "vitest";
import { entornoPostgres } from "./conexion";

it("separa la dirección y descifra la contraseña", () => {
  expect(
    entornoPostgres("postgres://coop:cl%40ve%2F1@db:6543/muni?sslmode=disable&connection_limit=5"),
  ).toEqual({
    PGHOST: "db",
    PGPORT: "6543",
    PGUSER: "coop",
    PGPASSWORD: "cl@ve/1",
    PGDATABASE: "muni",
    PGSSLMODE: "disable",
  });
  expect(entornoPostgres("postgres://a:b@host/base").PGPORT).toBe("5432");
});
