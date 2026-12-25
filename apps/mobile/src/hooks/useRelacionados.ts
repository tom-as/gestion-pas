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

export function useTramitesDelBien(bienId: string) {
  return {
    polizas: usePolizas().data?.filter((p) => p.bien?.id === bienId),
    siniestros: useSiniestros().data?.filter((s) => s.bien?.id === bienId),
  };
}

// siniestros del bien mientras estaba vigente la poliza
export function useSiniestrosDePoliza(poliza?: any) {
  return useSiniestros().data?.filter((s) => poliza && enVigencia(poliza, s));
}

// polizas que cubrian el bien ese dia
export function usePolizasDelSiniestro(siniestro?: any) {
  return usePolizas().data?.filter((p) => siniestro && enVigencia(p, siniestro));
}
