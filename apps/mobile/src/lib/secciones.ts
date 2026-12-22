import type { NavigationState } from '@react-navigation/native';
import { navigationRef } from './navigationRef';

export type Seccion = 'polizas' | 'siniestros' | 'reclamos';

const LISTA: Record<Seccion, string> = { polizas: 'PolizasList', siniestros: 'SiniestrosList', reclamos: 'ReclamosList' };
/** Pestaña de cada sección según el perfil: la propia, la del asegurado o el menú Más */
const PESTANIAS: Record<Seccion, string[]> = {
  polizas: ['Polizas', 'MisPolizas'],
  siniestros: ['Siniestros', 'MisSiniestros'],
  reclamos: ['Reclamos', 'MisReclamos', 'Mas'],
};

const DETALLE: Record<Seccion, { pantalla: string; parametro: string }> = {
  polizas: { pantalla: 'PolizaDetail', parametro: 'polizaId' },
  siniestros: { pantalla: 'SiniestroDetail', parametro: 'siniestroId' },
  reclamos: { pantalla: 'ReclamoDetail', parametro: 'reclamoId' },
};

/** Abre el listado de una sección en la pestaña que le corresponde al usuario */
export function irASeccion(seccion: Seccion, params?: { aseguradoId?: string }) {
  navegar(seccion, LISTA[seccion], params);
}

/** Abre un registro dado su detalle ('SiniestroDetail') e id, con el listado detrás para volver */
export function irADetalle(pantalla: string, id?: string) {
  const seccion = (Object.keys(DETALLE) as Seccion[]).find((s) => DETALLE[s].pantalla === pantalla);
  if (!seccion) return;
  if (!id) irASeccion(seccion);
  else navegar(seccion, pantalla, { [DETALLE[seccion].parametro]: id }, false);
}

function navegar(seccion: Seccion, screen: string, params?: object, inicial = true) {
  if (!navigationRef.isReady()) return;
  const rutas = (navigationRef.getRootState() as NavigationState | undefined)?.routeNames ?? [];
  const pestania = PESTANIAS[seccion].find((p) => rutas.includes(p));
  if (!pestania) return;
  // @ts-expect-error: los navegadores no declaran los tipos de sus rutas
  navigationRef.navigate(pestania, { screen, params, pop: true, initial: inicial && pestania !== 'Mas' });
}
