import { describe, expect, it } from "vitest";
import { ordenarArticulos } from "./hoy";

const art = (medioId: string, hora: string, url = `https://${medioId}.test/${hora}`) => ({ medioId, hora, url });

describe("ordenarArticulos", () => {
  it("pone primero lo que se publicó antes y desempata por medio y enlace", () => {
    const lista = [art("semana", "20:00"), art("caracol", "19:00"), art("el-tiempo", "20:00", "https://b.test"), art("el-tiempo", "20:00", "https://a.test")];
    expect(ordenarArticulos(lista, (a) => a.hora).map((a) => `${a.medioId} ${a.url}`)).toEqual([
      "caracol https://caracol.test/19:00",
      "el-tiempo https://a.test",
      "el-tiempo https://b.test",
      "semana https://semana.test/20:00",
    ]);
  });

  it("no cambia la lista que recibe", () => {
    const lista = [art("semana", "20:00"), art("caracol", "19:00")];
    ordenarArticulos(lista, (a) => a.hora);
    expect(lista.map((a) => a.medioId)).toEqual(["semana", "caracol"]);
  });
});
