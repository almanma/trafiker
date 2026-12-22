import { APIConnectionError, AuthenticationError, CredentialsError } from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { COMO_CONECTAR, revisarIA } from "./credenciales";

const cliente = (error?: Error) => ({
  models: {
    list: async () => {
      if (error) throw error;
      return { data: [] };
    },
  },
});

describe("Revisar la conexión con la IA", () => {
  it("con credenciales, la IA está conectada", async () => {
    expect(await revisarIA(cliente())).toEqual({ conectada: true });
  });

  it("sin credenciales, dice que falta conectar la IA", async () => {
    const estado = await revisarIA(cliente(new CredentialsError("Could not resolve authentication method.")));
    expect(estado).toEqual({ conectada: false, motivo: expect.stringMatching(/falta conectar la IA/) });
  });

  it("una clave inválida y una conexión caída tienen su propio motivo", async () => {
    const invalida = await revisarIA(cliente(new AuthenticationError(401, undefined, "invalid x-api-key", new Headers())));
    const caida = await revisarIA(cliente(new APIConnectionError({ message: "Connection error." })));
    expect(invalida).toMatchObject({ motivo: expect.stringMatching(/no es válida/) });
    expect(caida).toMatchObject({ motivo: expect.stringMatching(/no hay conexión/) });
  });

  it("los pasos para conectar dan primero el inicio de sesión y después la clave en .env.local, sin pedirla en el chat", () => {
    expect(COMO_CONECTAR.indexOf("ant auth login")).toBeLessThan(COMO_CONECTAR.indexOf("ANTHROPIC_API_KEY"));
    expect(COMO_CONECTAR).toContain("web/.env.local");
    expect(COMO_CONECTAR).toMatch(/nunca la pegues en el chat/);
  });
});
