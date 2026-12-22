import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

const dia = (fecha: string) => fecha.slice(0, 10);

function enVigencia(poliza: any, siniestro: any) {
  const fecha = dia(siniestro.fechaOcurrencia);
  return siniestro.bien?.id === poliza.bien?.id && siniestro.compania?.id === poliza.compania?.id
    && dia(poliza.vigenciaInicio) <= fecha && fecha <= dia(poliza.vigenciaFin);
}

const usePolizas = () => useQuery<any[]>({ queryKey: ['polizas'], queryFn: () => api.get('/polizas').then((r) => r.data) });
const useSiniestros = () => useQuery<any[]>({ queryKey: ['siniestros'], queryFn: () => api.get('/siniestros').then((r) => r.data) });

/** Pólizas y siniestros de un bien. Quedan sin definir hasta que cargan. */
export function useTramitesDelBien(bienId: string) {
  return {
    polizas: usePolizas().data?.filter((p) => p.bien?.id === bienId),
    siniestros: useSiniestros().data?.filter((s) => s.bien?.id === bienId),
  };
}

/** Siniestros del bien ocurridos durante la vigencia de la póliza, en su compañía */
export function useSiniestrosDePoliza(poliza?: any) {
  return useSiniestros().data?.filter((s) => poliza && enVigencia(poliza, s));
}

/** Pólizas que cubrían el bien el día del siniestro (el siniestro se registra sobre el bien) */
export function usePolizasDelSiniestro(siniestro?: any) {
  return usePolizas().data?.filter((p) => siniestro && enVigencia(p, siniestro));
}
