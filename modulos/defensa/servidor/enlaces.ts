// ESQUELETO. Evita que el servidor abra direcciones internas (ataque SSRF).

/**
 * Solo http/https hacia direcciones públicas. Resuelve el nombre y conecta a esa misma dirección, para que
 * no cambie entre la revisión y la descarga. Se repite en cada redirección. Ante la duda: false.
 */
export async function enlacePermitido(_url: string): Promise<boolean> {
  throw new Error("Esqueleto: sin implementar");
}
