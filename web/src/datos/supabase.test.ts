import { describe, expect, it } from "vitest";
import { temas } from "@/mocks/tendencias";
import { resumirSerie } from "@/dominio/temas";
import { horaBogota } from "./supabase";

describe("resumirSerie", () => {
  it("lee igual que los mocks si un tema sube, baja o está estable", () => {
    for (const t of temas) expect(resumirSerie(t.d7).tendencia, t.tema).toBe(t.tendencia);
  });
  it("sin día anterior no divide por cero", () => {
    expect(resumirSerie([0, 0])).toEqual({ delta: 0, tendencia: "estable" });
    expect(resumirSerie([0, 4]).tendencia).toBe("sube");
  });
});

describe("horaBogota", () => {
  it("convierte a hora de Colombia", () => {
    expect(horaBogota("2026-11-24T03:14:00Z")).toBe("22:14");
  });
});
