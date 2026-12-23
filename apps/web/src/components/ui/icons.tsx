/**
 * icons.tsx — Capa de iconos semánticos para Gestión PAS
 *
 * Todos los SVGs están inline (sin dependencia externa).
 * Las variantes de tamaño se controlan con `size` (por defecto 16).
 * Usar ESTOS nombres semánticos en lugar de formas genéricas (ej: users, alertTri).
 */

interface IconProps {
  size?: number;
  className?: string;
  'aria-hidden'?: boolean;
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24' as const,
  fill: 'none' as const,
  stroke: 'currentColor' as const,
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

/* ── Entidades principales ─────────────────────────────── */

export function IconSearch({ size = 16, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden={ariaHidden}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

export function IconBell({ size = 16, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden={ariaHidden}>
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

export function IconSun({ size = 14, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden={ariaHidden}>
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

export function IconMoon({ size = 14, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden={ariaHidden}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export function IconLogOut({ size = 14, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden={ariaHidden}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function IconChevronRight({ size = 14, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden={ariaHidden}>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

export function IconMenu({ size = 14, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden={ariaHidden}>
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}

export function IconChevronLeft({ size = 14, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden={ariaHidden}>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

export function IconClose({ size = 14, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden={ariaHidden} strokeWidth={2.5}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export function IconKey({ size = 14, className, 'aria-hidden': ariaHidden = true }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden={ariaHidden}>
      <circle cx="8" cy="16" r="5" />
      <path d="M11.5 12.5L21 3M16 8l3 3" />
    </svg>
  );
}
