import { describe, expect, it } from "vitest";
import { visibleParaUsuario, vistaDeEjemplo, vistaInicial } from "@/components/shell/catalogo";
import { ideas } from "@/mocks/ideas";
import { radarEjemplo } from "@/mocks/radar";
import { ordenarIdeas } from "./ideas";

describe("vista de partida y «Convertir en idea»", () => {
  it("un radar nuevo viene con «Convertir en idea» apagada e Ideas prendida", () => {
    const v = vistaInicial("Cliente");
    expect(visibleParaUsuario(v, "ideas:convertir")).toBe(false);
    expect(visibleParaUsuario(v, "/ideas")).toBe(true);
  });

  it("los radares de ejemplo la siguen teniendo prendida", () => {
    expect(visibleParaUsuario(vistaDeEjemplo(), "ideas:convertir")).toBe(true);
    expect(visibleParaUsuario(radarEjemplo.vista, "ideas:convertir")).toBe(true);
  });
});

describe("ordenarIdeas", () => {
  it("pone primero la más nueva y, sin fecha, ordena por título", () => {
    const nueva = { ...ideas[0], id: "nueva", titulo: "Zeta", creada: "2026-12-15T10:00:00Z" };
    const orden = ordenarIdeas([...ideas, nueva]);
    expect(orden[0].id).toBe("nueva");
    const resto = orden.slice(1).map((i) => i.titulo);
    expect(resto).toEqual([...resto].sort((a, b) => a.localeCompare(b, "es")));
  });
});
