/** Zonas de daño de un vehículo. Los id se guardan en la base: no cambiarlos. */
export interface ZonaDano {
  id: string;
  nombre: string;
  /* Rectángulo sobre el dibujo del vehículo (ver DibujoBien) */
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export const ZONAS: ZonaDano[] = [
  { id: 'paragolpes_delantero', nombre: 'Paragolpes delantero',            x: 60,  y: 80,  ancho: 40,  alto: 260 },
  { id: 'frente',               nombre: 'Frente',                          x: 100, y: 80,  ancho: 38,  alto: 260 },
  { id: 'capo',                 nombre: 'Capó',                            x: 138, y: 138, ancho: 148, alto: 144 },
  { id: 'techo',                nombre: 'Techo',                           x: 286, y: 146, ancho: 404, alto: 128 },
  { id: 'baul',                 nombre: 'Baúl',                            x: 690, y: 136, ancho: 82,  alto: 148 },
  { id: 'paragolpes_trasero',   nombre: 'Paragolpes trasero',              x: 772, y: 80,  ancho: 74,  alto: 260 },
  { id: 'guardabarro_del_der',  nombre: 'Guardabarro delantero derecho',   x: 138, y: 82,  ancho: 160, alto: 56 },
  { id: 'puerta_delantera_der', nombre: 'Puerta delantera derecha',        x: 298, y: 82,  ancho: 174, alto: 64 },
  { id: 'puerta_trasera_der',   nombre: 'Puerta trasera derecha',          x: 472, y: 82,  ancho: 134, alto: 64 },
  { id: 'guardabarro_tra_der',  nombre: 'Guardabarro trasero derecho',     x: 606, y: 82,  ancho: 166, alto: 54 },
  { id: 'guardabarro_del_izq',  nombre: 'Guardabarro delantero izquierdo', x: 138, y: 282, ancho: 160, alto: 56 },
  { id: 'puerta_delantera_izq', nombre: 'Puerta delantera izquierda',      x: 298, y: 274, ancho: 174, alto: 64 },
  { id: 'puerta_trasera_izq',   nombre: 'Puerta trasera izquierda',        x: 472, y: 274, ancho: 134, alto: 64 },
  { id: 'guardabarro_tra_izq',  nombre: 'Guardabarro trasero izquierdo',   x: 606, y: 284, ancho: 166, alto: 54 },
];

export function nombreZona(id: string): string {
  return ZONAS.find((z) => z.id === id)?.nombre ?? id;
}
