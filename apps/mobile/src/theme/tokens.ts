// colores y medidas, iguales a la web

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
  alerta:      '#a92c0f',
  sobreAlerta: '#ffffff',
  velo:        'rgba(21, 24, 27, 0.55)',
} as const;

// cada peso es una fuente distinta, no usar fontWeight
export const fuente = {
  normal:  'RedHatDisplay_500Medium',
  negrita: 'RedHatDisplay_700Bold',
  black:   'RedHatDisplay_900Black',
} as const;

export const MARGEN = 20;
export const TOQUE = 48;
