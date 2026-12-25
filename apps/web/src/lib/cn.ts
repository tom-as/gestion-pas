// clases que se repiten en toda la web
import { EstadoPoliza, EstadoSiniestro, EstadoReclamo } from '@gestion-pas/types';

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}

export const cls = {
  btn:        'inline-flex items-center justify-center gap-2 rounded-[10px] font-bold select-none disabled:opacity-45',
  btnSm:      'min-h-11 px-4 text-[15px]',
  btnMd:      'min-h-[52px] px-6',
  btnPrimary: 'bg-ink text-[var(--sobre-ink)] enabled:hover:opacity-85',
  btnSecond:  'border-[1.5px] border-ink text-ink enabled:hover:bg-suave',
  btnDanger:  'border-[1.5px] border-alerta text-alerta enabled:hover:bg-alerta enabled:hover:text-[var(--sobre-alerta)]',

  input:      'campo',
  inputError: 'campo-error',
  select:     'campo cursor-pointer',
  textarea:   'campo resize-y',
  label:      'block text-[14px] font-bold mb-1',
  error:      'text-[14px] font-bold text-alerta',
  aviso:      'rounded-lg border-[1.5px] border-alerta px-4 py-3 font-bold text-alerta',

  table:      'tabla',
  th:         '',
  td:         '',
  trHover:    'fila-activa',

  badge:       'font-bold whitespace-nowrap',
  badgeNormal: 'text-ink',
  badgeAlerta: 'text-alerta',
  badgeGris:   'text-mut',

  pageTitle:    'titulo',
  sectionTitle: 'subtitulo',

  overlay:  'fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[var(--velo)]',
  modal:    'bg-panel w-full max-h-[94dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl',
  modalMd:  'max-w-xl',
  modalLg:  'max-w-3xl',
};

export const estadoPolicaBadge: Record<EstadoPoliza, string> = {
  [EstadoPoliza.ACTIVA]:     cls.badgeNormal,
  [EstadoPoliza.SUSPENDIDA]: cls.badgeAlerta,
  [EstadoPoliza.ANULADA]:    cls.badgeGris,
};

export const estadoSiniestroBadge: Record<EstadoSiniestro, string> = {
  [EstadoSiniestro.ABIERTO]:    cls.badgeAlerta,
  [EstadoSiniestro.EN_GESTION]: cls.badgeNormal,
  [EstadoSiniestro.RESUELTO]:   cls.badgeGris,
  [EstadoSiniestro.RECHAZADO]:  cls.badgeGris,
};

export const estadoReclamoBadge: Record<EstadoReclamo, string> = {
  [EstadoReclamo.ABIERTO]:    cls.badgeAlerta,
  [EstadoReclamo.EN_GESTION]: cls.badgeNormal,
  [EstadoReclamo.RESUELTO]:   cls.badgeGris,
};
