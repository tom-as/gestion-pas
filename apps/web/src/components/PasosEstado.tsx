import { EstadoReclamo, EstadoSiniestro } from '@gestion-pas/types';
import { cn } from '@/lib/cn';
import { etiqueta } from '@/lib/etiquetas';

const PASOS: string[] = [EstadoSiniestro.ABIERTO, EstadoSiniestro.EN_GESTION, EstadoSiniestro.RESUELTO];

interface Props {
  estado: EstadoSiniestro | EstadoReclamo;
  /** Muestra el nombre de los tres pasos en lugar del estado actual */
  detalle?: boolean;
}

/** Avance del trámite: abierto, en gestión, resuelto. Naranja mientras nadie lo tomó. */
export default function PasosEstado({ estado, detalle }: Props) {
  const actual = PASOS.indexOf(estado);
  const abierto = estado === EstadoSiniestro.ABIERTO;

  if (detalle) {
    if (actual < 0) return <p className="text-xl font-black text-alerta">{etiqueta(estado)}</p>;
    return (
      <ol className="grid grid-cols-3 gap-1.5">
        {PASOS.map((paso, i) => (
          <li key={paso} aria-current={i === actual ? 'step' : undefined}
            className={cn('text-[15px]', i === actual ? 'font-bold' : 'text-mut')}>
            <span aria-hidden="true" className="mb-2 block h-1.5 rounded-full"
              style={{ background: i > actual ? 'var(--barra-vacia)' : i === actual && estado !== EstadoSiniestro.RESUELTO ? 'var(--senal)' : 'var(--ink)' }} />
            {etiqueta(paso)}
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className="w-full">
      <span className={cn('font-bold', abierto ? 'text-alerta' : 'text-ink')}>{etiqueta(estado)}</span>
      {actual >= 0 && (
        <span aria-hidden="true" className="mt-1.5 grid grid-cols-3 gap-1">
          {PASOS.map((paso, i) => (
            <span key={paso} className="h-1.5 rounded-full"
              style={{ background: i > actual ? 'var(--barra-vacia)' : abierto ? 'var(--senal)' : 'var(--ink)' }} />
          ))}
        </span>
      )}
    </div>
  );
}
