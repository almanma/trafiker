import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { ErrorDeIA, type EntradaClasificador } from "./clasificador";
import { armarPeticion, crearClasificadorClaude, MODELO_CLAUDE } from "./clasificador-claude";
import { costoEstimado } from "./precios";

const entrada: EntradaClasificador = {
  notas: [{ id: "n1", medio: "El Tiempo", titular: "El Concejo aplaza el cupo", extracto: "El cupo es de 2,3 billones.", fecha: "2026-12-16" }],
  hechos: [{ id: "h1", titular: "Paro camionero en la vía al Llano", tema: "Movilidad" }],
  temas: ["Hacienda", "Movilidad"],
  territorios: ["Bogotá D. C.", "Antioquia"],
};

const propuesta = {
  hechos: [{ ref: "nuevo-1", tema: "Hacienda", territorio: "Bogotá D. C.", actores: ["Concejo"], datos: ["El cupo es de 2,3 billones"] }],
  notas: [{ nota: "n1", hecho: "nuevo-1", tono: "neutral" }],
};

/** Una respuesta del SDK simulada: no se llama a la IA de verdad. */
function respuesta(parcial: Partial<Anthropic.Message> & { texto?: string }): Anthropic.Message {
  const { texto = JSON.stringify(propuesta), ...resto } = parcial;
  return {
    id: "msg_prueba",
    type: "message",
    role: "assistant",
    model: MODELO_CLAUDE,
    content: [{ type: "text", text: texto, citations: null }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 1200, output_tokens: 300, cache_read_input_tokens: 800, cache_creation_input_tokens: 0 },
    ...resto,
  } as unknown as Anthropic.Message;
}

function clienteSimulado(r: Anthropic.Message | Error) {
  const peticiones: Anthropic.MessageCreateParamsNonStreaming[] = [];
  return {
    peticiones,
    messages: {
      create: async (p: Anthropic.MessageCreateParamsNonStreaming) => {
        peticiones.push(p);
        if (r instanceof Error) throw r;
        return r;
      },
    },
  };
}

describe("Clasificador con Claude Haiku 5.5", () => {
  it("arma el resultado y el uso de tokens con una respuesta simulada", async () => {
    const cliente = clienteSimulado(respuesta({}));
    const r = await crearClasificadorClaude(cliente).clasificar(entrada);
    expect(r.propuesta).toEqual(propuesta);
    expect(r.uso).toEqual({ entrada: 1200, salida: 300, cacheLectura: 800, cacheEscritura: 0 });
  });

  it("pide Haiku 5.5 con esfuerzo bajo, salida estructurada y las instrucciones fijas en caché", () => {
    const p = armarPeticion(entrada);
    expect(p.model).toBe("claude-haiku-5-5");
    expect(p.output_config?.effort).toBe("low");
    expect(p.output_config?.format?.type).toBe("json_schema");
    const sistema = p.system as Anthropic.TextBlockParam[];
    expect(sistema.at(-1)!.cache_control).toEqual({ type: "ephemeral" });
    expect(sistema.at(-1)!.text).toContain("Bogotá D. C.");
    expect(JSON.stringify(p.messages)).not.toContain("Temas:");
  });

  it("solo envía notas, hechos recientes y catálogos", () => {
    const enviado = JSON.parse((armarPeticion(entrada).messages[0].content as string)) as Record<string, unknown>;
    expect(Object.keys(enviado).sort()).toEqual(["hechos", "notas"]);
  });

  it("un rechazo deja el lote pendiente, con el uso para el registro", async () => {
    const cliente = clienteSimulado(respuesta({ stop_reason: "refusal", texto: "" }));
    const error = await crearClasificadorClaude(cliente).clasificar(entrada).catch((e) => e);
    expect(error).toBeInstanceOf(ErrorDeIA);
    expect(error.message).toMatch(/rechazó/);
    expect(error.uso.entrada).toBe(1200);
  });

  it("una respuesta cortada por max_tokens también deja el lote pendiente", async () => {
    const cliente = clienteSimulado(respuesta({ stop_reason: "max_tokens", texto: '{"hechos": [' }));
    await expect(crearClasificadorClaude(cliente).clasificar(entrada)).rejects.toThrow(/cortada/);
  });

  it("una respuesta con otra forma o una conexión caída son ErrorDeIA", async () => {
    await expect(crearClasificadorClaude(clienteSimulado(respuesta({ texto: '{"hechos": 3}' }))).clasificar(entrada)).rejects.toThrow(/forma pedida/);
    await expect(crearClasificadorClaude(clienteSimulado(new Error("Connection error."))).clasificar(entrada)).rejects.toThrow(/no se pudo hablar con la IA/);
  });

  it("el costo estimado usa los precios de Haiku 5.5", () => {
    // 1.000.000 de entrada a USD 0,10 y 1.000.000 de salida a USD 0,50.
    expect(costoEstimado("claude-haiku-5-5", { entrada: 1_000_000, salida: 1_000_000, cacheLectura: 0, cacheEscritura: 0 })).toBeCloseTo(0.6);
    expect(costoEstimado("clasificador-de-prueba", { entrada: 5, salida: 5, cacheLectura: 0, cacheEscritura: 0 })).toBe(0);
  });
});
