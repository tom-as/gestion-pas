/** Colores, tipografía y medidas de la app. Son los mismos valores que usa la web. */

export const colors = {
  fondo:       '#dfe1e3',
  panel:       '#ffffff',
  suave:       '#eceef0',
  ink:         '#15181b',
  sobreInk:    '#ffffff',
  mut:         '#50575e',
  linea:       '#c5c9cd',
  lineaFondo:  '#b3b9be',
  barraVacia:  '#b4babf',
  bordeCampo:  '#7f8890',
  senal:       '#e5401a',
  /** Rojo para texto y fondos que necesitan atención */
  alerta:      '#a92c0f',
  sobreAlerta: '#ffffff',
  velo:        'rgba(21, 24, 27, 0.55)',
} as const;

/** Cada peso de Red Hat Display es una familia propia: en React Native no se usa fontWeight */
export const fuente = {
  normal:  'RedHatDisplay_500Medium',
  negrita: 'RedHatDisplay_700Bold',
  black:   'RedHatDisplay_900Black',
} as const;

/** Margen lateral de todas las pantallas */
export const MARGEN = 20;
/** Alto mínimo de todo lo que se toca */
export const TOQUE = 48;
