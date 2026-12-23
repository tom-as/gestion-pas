import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { UserRole } from '@gestion-pas/types';
import { useAuth } from '@/context/AuthContext';
import { useDarkMode } from '@/lib/useDarkMode';
import { useNotificaciones } from '@/lib/useNotificaciones';
import { cn } from '@/lib/cn';
import CambiarContrasena from './CambiarContrasena';
import { DefinicionesDibujo } from './DibujoBien';
import GlobalSearch from './GlobalSearch';
import NotificationsPanel from './NotificationsPanel';
import { IconBell, IconClose, IconKey, IconLogOut, IconMenu, IconMoon, IconSun } from './ui/icons';

interface NavItem { to: string; label: string }

const COMUNES: NavItem[] = [
  { to: '/dashboard',  label: 'Inicio' },
  { to: '/asegurados', label: 'Asegurados' },
  { to: '/bienes',     label: 'Bienes' },
  { to: '/polizas',    label: 'Pólizas' },
  { to: '/siniestros', label: 'Siniestros' },
  { to: '/reclamos',   label: 'Reclamos' },
  { to: '/documentos', label: 'Documentos' },
];

const NAV: Record<UserRole, NavItem[]> = {
  [UserRole.ORGANIZADOR]: [
    ...COMUNES,
    { to: '/productores', label: 'Productores' },
    { to: '/companias',   label: 'Compañías' },
    { to: '/reportes',    label: 'Reportes' },
    { to: '/exportar',    label: 'Datos' },
  ],
  [UserRole.PRODUCTOR]: [...COMUNES, { to: '/reportes', label: 'Reportes' }],
  [UserRole.ASEGURADO]: [
    { to: '/dashboard',  label: 'Inicio' },
    { to: '/bienes',     label: 'Mis bienes' },
    { to: '/polizas',    label: 'Mis pólizas' },
    { to: '/siniestros', label: 'Mis siniestros' },
    { to: '/reclamos',   label: 'Mis reclamos' },
  ],
};

const ROL: Record<UserRole, string> = {
  [UserRole.ORGANIZADOR]: 'Organizador',
  [UserRole.PRODUCTOR]:   'Productor',
  [UserRole.ASEGURADO]:   'Asegurado',
};

const BOTON_ICONO = 'relative flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-suave';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { dark, toggle } = useDarkMode();
  const { pathname } = useLocation();
  const { hasUnread, markAsRead } = useNotificaciones();
  const [avisos, setAvisos] = useState(false);
  const [menu, setMenu] = useState(false);
  const [cuenta, setCuenta] = useState(false);
  const [cambiarClave, setCambiarClave] = useState(false);
  const cuentaRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMenu(false); setCuenta(false); window.scrollTo(0, 0); }, [pathname]);

  useEffect(() => {
    if (!menu && !cuenta) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); setCuenta(false); } };
    const onClick = (e: MouseEvent) => {
      if (!cuentaRef.current?.contains(e.target as Node)) setCuenta(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    document.body.style.overflow = menu ? 'hidden' : '';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
      document.body.style.overflow = '';
    };
  }, [menu, cuenta]);

  if (!user) return null;

  const items = NAV[user.perfil];
  const nombre = user.nombre || ROL[user.perfil];
  const iniciales = nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();

  /* Los avisos se marcan como leídos al cerrar el panel, así siguen visibles mientras se leen */
  function cerrarAvisos() {
    setAvisos(false);
    markAsRead();
  }

  const opcionesCuenta = (
    <>
      <p className="px-4 pt-2 font-black leading-tight">{nombre}</p>
      <p className="px-4 pb-3 text-mut">{ROL[user.perfil]}</p>
      <button type="button" onClick={toggle} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-4 text-left hover:bg-suave">
        {dark ? <IconSun size={18} /> : <IconMoon size={18} />}
        {dark ? 'Usar tema claro' : 'Usar tema oscuro'}
      </button>
      <button type="button" onClick={() => { setMenu(false); setCuenta(false); setCambiarClave(true); }}
        className="flex min-h-12 w-full items-center gap-3 rounded-lg px-4 text-left hover:bg-suave">
        <IconKey size={18} />
        Cambiar contraseña
      </button>
      <button type="button" onClick={logout} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-4 text-left hover:bg-suave">
        <IconLogOut size={18} />
        Cerrar sesión
      </button>
    </>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-panel focus:px-4 focus:py-3">
        Ir al contenido
      </a>
      <DefinicionesDibujo />

      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 bg-[var(--fondo)] px-[var(--margen)] py-3 min-[1240px]:static min-[1240px]:py-4">
        <NavLink to="/dashboard" className="shrink-0 py-2 text-xl font-black leading-none">Gestión PAS</NavLink>

        <nav aria-label="Principal" className="hidden min-[1240px]:block">
          <ul className="flex gap-x-[clamp(12px,1.45vw,24px)] text-[15px]">
            {items.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to} className={({ isActive }) => cn(
                  'flex min-h-11 items-center whitespace-nowrap border-b-2 pt-0.5',
                  isActive ? 'border-ink font-bold text-ink' : 'border-transparent text-mut hover:text-ink',
                )}>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <GlobalSearch perfil={user.perfil} paginas={items} />
          <div className="relative">
            <button type="button" className={BOTON_ICONO} aria-expanded={avisos}
              aria-label={hasUnread ? 'Notificaciones, hay sin leer' : 'Notificaciones'}
              onClick={() => (avisos ? cerrarAvisos() : setAvisos(true))}>
              <IconBell size={21} />
              {hasUnread && <span className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-[var(--fondo)] bg-senal" />}
            </button>
            {avisos && <NotificationsPanel onClose={cerrarAvisos} />}
          </div>
          <div ref={cuentaRef} className="relative ml-1 hidden min-[1240px]:block">
            <button type="button" onClick={() => setCuenta((c) => !c)} aria-expanded={cuenta} aria-label={`Cuenta de ${nombre}`}
              className="flex size-11 items-center justify-center rounded-full bg-ink font-bold text-[var(--sobre-ink)]">
              {iniciales}
            </button>
            {cuenta && <div className="panel absolute right-0 top-[calc(100%+8px)] z-40 w-64 p-2">{opcionesCuenta}</div>}
          </div>
          <button type="button" className={cn(BOTON_ICONO, '-mr-2 min-[1240px]:hidden')} aria-label="Abrir menú" aria-expanded={menu} onClick={() => setMenu(true)}>
            <IconMenu size={24} />
          </button>
        </div>
      </header>

      {menu && (
        <div role="dialog" aria-modal="true" aria-label="Menú" className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-panel min-[1240px]:hidden">
          <div className="flex items-center justify-between px-[var(--margen)] py-3">
            <span className="text-xl font-black">Gestión PAS</span>
            <button type="button" autoFocus className={cn(BOTON_ICONO, '-mr-2')} aria-label="Cerrar menú" onClick={() => setMenu(false)}>
              <IconClose size={24} />
            </button>
          </div>
          <nav aria-label="Principal">
            <ul className="px-[var(--margen)]">
              {items.map(({ to, label }) => (
                <li key={to} className="border-b border-linea">
                  <NavLink to={to} onClick={() => setMenu(false)} className={({ isActive }) => cn('flex min-h-13 items-center text-[22px] font-black', !isActive && 'text-mut')}>
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="px-[calc(var(--margen)-16px)] py-6">{opcionesCuenta}</div>
        </div>
      )}

      {cambiarClave && <CambiarContrasena onClose={() => setCambiarClave(false)} />}

      <main id="contenido" className="pagina flex-1">{children}</main>
    </div>
  );
}
