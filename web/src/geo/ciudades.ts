/**
 * Grandes ciudades fijas del paso 1.1 y su división interna oficial.
 * - Bogotá: 20 localidades.
 * - Medellín: 16 comunas y 5 corregimientos.
 * - Cali: 22 comunas (se identifican por número).
 * - Barranquilla: 5 localidades.
 * `departamento` es el id del hexágono del mapa al que pertenece la ciudad.
 */
export type GranCiudad = { id: string; nombre: string; departamento: string; unidad: string; zonas: string[] };

export const grandesCiudades: GranCiudad[] = [
  {
    id: "bogota",
    nombre: "Bogotá",
    departamento: "bogota",
    unidad: "localidades",
    zonas: [
      "Usaquén", "Chapinero", "Santa Fe", "San Cristóbal", "Usme", "Tunjuelito", "Bosa", "Kennedy", "Fontibón", "Engativá",
      "Suba", "Barrios Unidos", "Teusaquillo", "Los Mártires", "Antonio Nariño", "Puente Aranda", "La Candelaria",
      "Rafael Uribe Uribe", "Ciudad Bolívar", "Sumapaz",
    ],
  },
  {
    id: "medellin",
    nombre: "Medellín",
    departamento: "antioquia",
    unidad: "comunas y corregimientos",
    zonas: [
      "Popular", "Santa Cruz", "Manrique", "Aranjuez", "Castilla", "Doce de Octubre", "Robledo", "Villa Hermosa", "Buenos Aires",
      "La Candelaria", "Laureles-Estadio", "La América", "San Javier", "El Poblado", "Guayabal", "Belén",
      "San Sebastián de Palmitas", "San Cristóbal", "Altavista", "San Antonio de Prado", "Santa Elena",
    ],
  },
  {
    id: "cali",
    nombre: "Cali",
    departamento: "valle",
    unidad: "comunas",
    zonas: Array.from({ length: 22 }, (_, i) => `Comuna ${i + 1}`),
  },
  {
    id: "barranquilla",
    nombre: "Barranquilla",
    departamento: "atlantico",
    unidad: "localidades",
    zonas: ["Riomar", "Norte-Centro Histórico", "Suroccidente", "Suroriente", "Metropolitana"],
  },
];
