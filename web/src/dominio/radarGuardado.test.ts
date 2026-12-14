import { describe, expect, it } from "vitest";
import { catalogo } from "@/components/shell/catalogo";
import { radarEjemplo } from "@/mocks/radar";
import { TERRITORIO_NACIONAL } from "./criterio";
import { radarParaGuardar, validarRadar } from "./radarGuardado";
import { departamentos } from "./territorios";

const ID = "00000000-0000-4000-8000-00000000d00a";

describe("radar para guardar en la base", () => {
  it("el radar de ejemplo pasa la revisión", () => {
    const r = validarRadar(radarParaGuardar({ ...radarEjemplo, id: ID }));
    expect(r.ok).toBe(true);
  });

  it("convierte cada parte del radar a lo que guarda la base", () => {
    const g = radarParaGuardar({ ...radarEjemplo, id: ID, briefs: "Brief mañana, Brief noche", mediosPropios: [{ nombre: "Blog", url: "https://blog.example", formato: "redes", alcance: "local" }] });
    expect(g.id).toBe(ID);
    expect(g.ediciones).toEqual(["manana", "noche"]);
    expect(g.medios).toEqual([
      { slug: "el-tiempo", canal: "prensa" },
      { slug: "la-silla-vacia", canal: "prensa" },
      { slug: "noticias-uno", canal: "youtube" },
    ]);
    expect(g.medios_propios).toEqual([{ nombre: "Blog", url: "https://blog.example", canal: "redes", alcance: "local" }]);
    expect(g.actores.find((a) => a.nombre === "Concejo de Bogotá")?.relacion).toBe("entidad");
    expect(g.actores.find((a) => a.nombre === "Ministerio de Salud")?.relacion).toBeNull();
    expect(g.nombre_cliente).toBe(radarEjemplo.vista.cliente);
  });

  it("la vista lleva cada sección, función y bloque de Hoy, con lo apagado y su orden", () => {
    const g = radarParaGuardar(radarEjemplo);
    const total = catalogo.reduce((n, s) => n + 1 + s.funciones.length, 0);
    expect(g.secciones).toHaveLength(total);
    expect(g.secciones.find((s) => s.elemento === "/matriz")?.visible).toBe(false);
    expect(g.secciones.find((s) => s.elemento === "/hoy")).toEqual({ elemento: "/hoy", visible: true, orden: 1 });
  });

  it("un radar nuevo (id «r-…») va sin id y con su cliente", () => {
    const g = radarParaGuardar({ ...radarEjemplo, id: "r-123" }, "00000000-0000-4000-8000-00000000c00a");
    expect(g.id).toBeUndefined();
    expect(g.client_id).toBe("00000000-0000-4000-8000-00000000c00a");
  });

  it("«Todo el territorio nacional» se guarda como todos los departamentos", () => {
    const g = radarParaGuardar({ ...radarEjemplo, territorio: TERRITORIO_NACIONAL, territorioIds: [] });
    expect(g.territorios).toHaveLength(departamentos.length);
  });

  it("una postura de 501 caracteres no pasa", () => {
    const r = validarRadar(radarParaGuardar({ ...radarEjemplo, postura: "x".repeat(501) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores).toContain("La postura puede tener como máximo 500 caracteres.");
  });

  it("un tema que no está en el catálogo no pasa", () => {
    const r = validarRadar(radarParaGuardar({ ...radarEjemplo, temas: ["Seguridad", "Astronomía"] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores).toContain("El tema «Astronomía» no está en el catálogo.");
  });

  it("los temas de cualquier grupo del asistente sí pasan", () => {
    expect(validarRadar(radarParaGuardar({ ...radarEjemplo, temas: ["Justicia", "Deportes", "Investigación"] })).ok).toBe(true);
  });

  it("un radar sin nombre o con un medio propio sin enlace no pasa", () => {
    expect(validarRadar(radarParaGuardar({ ...radarEjemplo, nombre: "  " })).ok).toBe(false);
    expect(validarRadar(radarParaGuardar({ ...radarEjemplo, mediosPropios: [{ nombre: "Blog", url: "blog", formato: "redes", alcance: "local" }] })).ok).toBe(false);
  });
});
