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

/** Abre el listado de una sección en la pestaña que le corresponde al usuario */
export function irASeccion(seccion: Seccion, params?: { aseguradoId?: string }) {
  if (!navigationRef.isReady()) return;
  const rutas = (navigationRef.getRootState() as NavigationState | undefined)?.routeNames ?? [];
  const pestania = PESTANIAS[seccion].find((p) => rutas.includes(p));
  if (!pestania) return;
  // @ts-expect-error: los navegadores no declaran los tipos de sus rutas
  navigationRef.navigate(pestania, { screen: LISTA[seccion], params, pop: true, initial: pestania !== 'Mas' });
}
