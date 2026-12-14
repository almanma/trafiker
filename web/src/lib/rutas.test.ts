import { describe, expect, it } from "vitest";
import { administracion, herramientas } from "@/components/shell/Navegacion";
import { esRutaAdmin, RUTAS_ADMIN } from "./rutas";

describe("rutas de administración", () => {
  it("cubren todo el menú de administración y herramientas, más el asistente", () => {
    const menu = [...administracion, ...herramientas].map((s) => s.href as string);
    expect(new Set(RUTAS_ADMIN)).toEqual(new Set([...menu, "/onboarding"]));
  });
  it("reconocen subrutas sin confundir prefijos", () => {
    expect(esRutaAdmin("/calibrar")).toBe(true);
    expect(esRutaAdmin("/admin/vista")).toBe(true);
    expect(esRutaAdmin("/administrar")).toBe(false);
    expect(esRutaAdmin("/hoy")).toBe(false);
  });
});
