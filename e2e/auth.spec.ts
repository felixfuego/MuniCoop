import { expect, test } from "@playwright/test";

const ADMIN_EMAIL = "admin@municoop.hn";
const ADMIN_PASSWORD = "Cambiar123!";

test.describe("Acceso de personal (backoffice)", () => {
  test("redirige a /login si no hay sesión", async ({ page }) => {
    await page.goto("/backoffice/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("muestra el formulario de acceso de personal", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Acceso de personal" })).toBeVisible();
    await expect(page.getByLabel("Correo")).toBeVisible();
    await expect(page.getByLabel("Contraseña")).toBeVisible();
  });

  test("muestra un error con credenciales inválidas", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Correo").fill(ADMIN_EMAIL);
    await page.getByLabel("Contraseña").fill("clave-incorrecta");
    await page.getByRole("button", { name: "Ingresar" }).click();

    await expect(page.getByText("Correo o contraseña incorrectos.")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("inicia sesión como ADMIN sembrado y llega al dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Correo").fill(ADMIN_EMAIL);
    await page.getByLabel("Contraseña").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Ingresar" }).click();

    await expect(page).toHaveURL(/\/backoffice\/dashboard$/);
  });
});

test.describe("Portal de socios", () => {
  test("redirige a /portal-login si no hay sesión", async ({ page }) => {
    await page.goto("/portal");
    await expect(page).toHaveURL(/\/portal-login$/);
  });

  test("muestra el formulario de acceso del portal", async ({ page }) => {
    await page.goto("/portal-login");
    await expect(page.getByLabel("Correo")).toBeVisible();
    await expect(page.getByLabel("Contraseña")).toBeVisible();
  });
});
