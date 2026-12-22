import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useDarkMode } from '@/lib/useDarkMode';
import { UserRole } from '@gestion-pas/types';
import { motion, AnimatePresence } from 'framer-motion';
import GlobalSearch from './GlobalSearch';
import NotificationsPanel from './NotificationsPanel';
import { useNotificaciones } from '@/lib/useNotificaciones';
import LogoG from './ui/LogoG';
import {
  NavIcon,
  IconSun, IconMoon, IconBell, IconLogOut,
} from './ui/icons';

/* ── Swiss light-mode tokens (local shortcuts) ───────────── */
const SW = {
  bg:         '#ffffff',
  surface:    '#f7f8fa',
  border:     '#e5e7eb',
  textPri:    '#111827',
  textMuted:  '#374151',
  textFaint:  '#6b7280',
  greenDark:  '#1a3a2a',
  accentRed:  '#b91c1c',
};

interface NavItem { to: string; label: string; IconComponent: React.ComponentType<{ size?: number }> }

/* ── Nav items by role ───────────────────────────────────── */
function navItemsByRole(role: UserRole): NavItem[] {
  const shared: NavItem[] = [
    { to: '/dashboard',  label: 'Inicio',      IconComponent: NavIcon.dashboard  },
    { to: '/asegurados', label: 'Asegurados',   IconComponent: NavIcon.asegurados },
    { to: '/bienes',     label: 'Bienes',        IconComponent: NavIcon.bienes     },
    { to: '/polizas',    label: 'Pólizas',       IconComponent: NavIcon.polizas    },
    { to: '/siniestros', label: 'Siniestros',    IconComponent: NavIcon.siniestros },
    { to: '/reclamos',   label: 'Reclamos',      IconComponent: NavIcon.reclamos   },
    { to: '/documentos', label: 'Documentos',    IconComponent: NavIcon.documentos },
  ];
  if (role === UserRole.ORGANIZADOR) {
    return [
      ...shared,
      { to: '/productores', label: 'Productores', IconComponent: NavIcon.productores },
      { to: '/companias',   label: 'Compañías',   IconComponent: NavIcon.companias   },
      { to: '/reportes',    label: 'Reportes',    IconComponent: NavIcon.reportes    },
      { to: '/exportar',    label: 'Exportar / Importar',    IconComponent: NavIcon.exportar    },
    ];
  }
  if (role === UserRole.ASEGURADO) {
    return [
      { to: '/dashboard',  label: 'Inicio',         IconComponent: NavIcon.dashboard  },
      { to: '/bienes',     label: 'Mis bienes',      IconComponent: NavIcon.bienes     },
      { to: '/polizas',    label: 'Mis pólizas',     IconComponent: NavIcon.polizas    },
      { to: '/siniestros', label: 'Mis siniestros',  IconComponent: NavIcon.siniestros },
      { to: '/reclamos',   label: 'Mis reclamos',    IconComponent: NavIcon.reclamos   },
    ];
  }
  // PRODUCTOR: módulos compartidos + reportes de su propia cartera
  return [
    ...shared,
    { to: '/reportes', label: 'Reportes', IconComponent: NavIcon.reportes },
  ];
}

/* ── Role labels / colors ────────────────────────────────── */
const ROLE_LABEL: Record<UserRole, string> = {
  [UserRole.ORGANIZADOR]: 'Organizador',
  [UserRole.PRODUCTOR]:   'Productor Senior',
  [UserRole.ASEGURADO]:   'Asegurado',
};
const ROLE_COLOR: Record<UserRole, { bg: string; text: string }> = {
  [UserRole.ORGANIZADOR]: { bg: 'rgba(0,212,255,0.14)', text: '#00d4ff' },
  [UserRole.PRODUCTOR]:   { bg: 'rgba(16,201,122,0.14)', text: '#10c97a' },
  [UserRole.ASEGURADO]:   { bg: 'rgba(240,160,32,0.14)', text: '#f0a020' },
};

/* ════════════════════════════════════════════════════════════
   AppLayout — sidebar layout
════════════════════════════════════════════════════════════ */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { dark, toggle } = useDarkMode();
  const location = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);
  const { hasUnread, markAsRead } = useNotificaciones();

  if (!user) return null;

  const navItems = navItemsByRole(user.perfil);
  const initials = (user as any).nombre
    ? (user as any).nombre.split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()
    : ROLE_LABEL[user.perfil].slice(0, 2).toUpperCase();

  function handleNotifOpen() {
    setNotifOpen(true);
  }

  /* Los avisos se marcan como leídos al cerrar el panel, así siguen visibles
     (con su punto azul) mientras el usuario los lee */
  function handleNotifClose() {
    setNotifOpen(false);
    markAsRead();
  }

  /* ── Swiss light-mode styles ─── */
  const swSidebar = {
    bg:           SW.bg,
    border:       SW.border,
    navActive:    SW.greenDark,
    navInactive:  SW.textMuted,
    navHoverBg:   SW.surface,
  };

  if (!dark) {
    /* ════════════════════════════════════════════════════
       SWISS LIGHT LAYOUT
    ════════════════════════════════════════════════════ */
    return (
      <div className="min-h-screen flex" style={{ background: SW.surface }}>

        {/* Sidebar — white, clean */}
        <aside
          className="group flex-shrink-0 flex flex-col min-h-screen sticky top-0 z-30 overflow-hidden"
          style={{
            width: 52,
            background: SW.bg,
            borderRight: `1px solid ${SW.border}`,
            transition: 'width 200ms cubic-bezier(0.16,1,0.3,1)',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.width = '220px')}
          onMouseLeave={(e) => (e.currentTarget.style.width = '52px')}
        >
          {/* Brand */}
          <div style={{
            display: 'flex', alignItems: 'center', height: 56, flexShrink: 0,
            paddingLeft: 12, paddingRight: 12, gap: 10,
            borderBottom: `1px solid ${SW.border}`,
            overflow: 'hidden',
          }}>
            {/* Logo square */}
            <div style={{
              width: 28, height: 28, borderRadius: 0, flexShrink: 0,
              background: SW.greenDark,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontSize: 13, fontWeight: 800, letterSpacing: '-0.02em',
            }}>
              G
            </div>
            {/* Brand text */}
            <div
              style={{ opacity: 0, transform: 'translateX(-6px)', transition: 'opacity 160ms ease, transform 160ms ease', whiteSpace: 'nowrap' }}
              ref={(el) => {
                if (!el) return;
                const aside = el.closest('aside')!;
                const show = () => { el.style.opacity = '1'; el.style.transform = 'translateX(0)'; };
                const hide = () => { el.style.opacity = '0'; el.style.transform = 'translateX(-6px)'; };
                aside.addEventListener('mouseenter', show);
                aside.addEventListener('mouseleave', hide);
              }}
            >
              <p style={{ fontSize: 13, fontWeight: 700, color: SW.textPri, lineHeight: 1.2 }}>Gestión PAS</p>
              <p style={{ fontSize: 9, fontWeight: 600, color: SW.textFaint, letterSpacing: '0.1em', textTransform: 'uppercase', marginTop: 1 }}>Swiss Edition</p>
            </div>
          </div>

          {/* Nav */}
          <nav className="flex-1 overflow-y-auto overflow-x-hidden" style={{ padding: '8px 6px' }} aria-label="Navegación principal">
            <div className="space-y-0.5">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/dashboard'}
                  aria-label={item.label}
                  style={({ isActive }) => ({
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '7px 10px',
                    borderRadius: 0,
                    borderLeft: isActive ? `2px solid ${SW.greenDark}` : '2px solid transparent',
                    paddingLeft: isActive ? 8 : 10,
                    background: isActive ? `${SW.greenDark}0d` : 'transparent',
                    color: isActive ? SW.greenDark : SW.textMuted,
                    fontWeight: isActive ? 600 : 400,
                    fontSize: 13,
                    textDecoration: 'none',
                    overflow: 'hidden', whiteSpace: 'nowrap',
                    transition: 'background 0.1s, color 0.1s',
                  })}
                  onMouseEnter={(e) => {
                    const el = e.currentTarget as HTMLAnchorElement;
                    if (!el.getAttribute('aria-current')) el.style.background = SW.surface;
                  }}
                  onMouseLeave={(e) => {
                    const el = e.currentTarget as HTMLAnchorElement;
                    if (!el.getAttribute('aria-current')) el.style.background = 'transparent';
                  }}
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex-shrink-0" style={{ color: isActive ? SW.greenDark : SW.textFaint }}>
                        <item.IconComponent size={15} />
                      </span>
                      <span
                        style={{ opacity: 0, transition: 'opacity 140ms ease', whiteSpace: 'nowrap' }}
                        ref={(el) => {
                          if (!el) return;
                          const aside = el.closest('aside')!;
                          const show = () => { el.style.opacity = '1'; };
                          const hide = () => { el.style.opacity = '0'; };
                          aside.addEventListener('mouseenter', show);
                          aside.addEventListener('mouseleave', hide);
                        }}
                      >
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </nav>

          {/* Bottom status */}
          <div style={{ borderTop: `1px solid ${SW.border}`, padding: '10px 12px', overflow: 'hidden', flexShrink: 0 }}>
            <div
              style={{ opacity: 0, transition: 'opacity 140ms ease', whiteSpace: 'nowrap' }}
              ref={(el) => {
                if (!el) return;
                const aside = el.closest('aside')!;
                const show = () => { el.style.opacity = '1'; };
                const hide = () => { el.style.opacity = '0'; };
                aside.addEventListener('mouseenter', show);
                aside.addEventListener('mouseleave', hide);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: SW.greenDark, display: 'inline-block', flexShrink: 0 }} />
                <p style={{ fontSize: 10, fontWeight: 600, color: SW.textPri, letterSpacing: '0.04em' }}>Terminal Seguro Activo</p>
                <p style={{ fontSize: 10, color: SW.textFaint, marginLeft: 'auto' }}>v2.4</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Right side */}
        <div className="flex-1 min-w-0 flex flex-col">

          {/* Topbar — white, minimal */}
          <header
            className="sticky top-0 z-20 flex-shrink-0 flex items-center justify-between px-6"
            style={{
              height: 56, background: SW.bg,
              borderBottom: `1px solid ${SW.border}`,
            }}
          >
            <GlobalSearch />
            <div className="flex items-center gap-2">
              {/* Dark mode toggle */}
              <button
                onClick={toggle}
                title="Modo oscuro"
                aria-label="Cambiar a modo oscuro"
                className="w-8 h-8 flex items-center justify-center transition-colors"
                style={{ color: SW.textFaint, borderRadius: 0 }}
                onMouseEnter={e => (e.currentTarget.style.background = SW.surface)}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <IconMoon />
              </button>

              {/* Bell */}
              <div className="relative">
                <button
                  onClick={handleNotifOpen}
                  aria-label="Notificaciones"
                  aria-expanded={notifOpen}
                  className="relative w-8 h-8 flex items-center justify-center transition-colors"
                  style={{ color: SW.textFaint, borderRadius: 0 }}
                  onMouseEnter={e => (e.currentTarget.style.background = SW.surface)}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <IconBell />
                  {hasUnread && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
                      style={{ background: SW.accentRed, boxShadow: `0 0 0 2px ${SW.bg}` }}
                      aria-hidden="true"
                    />
                  )}
                </button>
                <AnimatePresence>
                  {notifOpen && <NotificationsPanel onClose={handleNotifClose} />}
                </AnimatePresence>
              </div>

              {/* Divider */}
              <div className="w-px h-4 mx-1" style={{ background: SW.border }} aria-hidden="true" />

              {/* User */}
              <div className="flex items-center gap-2">
                <div className="text-right hidden sm:block">
                  <p style={{ fontSize: 12, fontWeight: 700, color: SW.textPri, lineHeight: 1.2 }}>
                    {(user as any).nombre ?? ROLE_LABEL[user.perfil]}
                  </p>
                  <p style={{ fontSize: 10, fontWeight: 600, color: SW.textFaint, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                    {ROLE_LABEL[user.perfil]}
                  </p>
                </div>
                <div style={{
                  width: 28, height: 28, borderRadius: 0, flexShrink: 0,
                  background: SW.greenDark, color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700,
                }}>
                  {initials}
                </div>
                <button
                  onClick={logout}
                  className="w-8 h-8 flex items-center justify-center transition-colors"
                  style={{ color: SW.textFaint, borderRadius: 0 }}
                  onMouseEnter={e => (e.currentTarget.style.background = SW.surface)}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                >
                  <IconLogOut />
                </button>
              </div>
            </div>
          </header>

          {/* Main — no page-canvas wrapper, flat */}
          <main className="flex-1 overflow-y-auto" style={{ background: SW.surface }}>
            <div style={{ maxWidth: 1280, margin: '0 auto', padding: '28px 32px' }}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </div>
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════
     ORIGINAL DARK LAYOUT — unchanged
  ════════════════════════════════════════════════════════ */
  const roleColor = ROLE_COLOR[user.perfil];

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--surface-app)' }}>

      {/* ── Sidebar M3 ─────────────────────────────────────── */}
      <aside
        className="flex-shrink-0 flex flex-col min-h-screen sticky top-0 z-30"
        style={{
          width: 256,
          background: 'var(--surface-panel)',
          borderRight: '1px solid var(--border-subtle)',
        }}
      >
        {/* Brand */}
        <div style={{
          height: 64, display: 'flex', alignItems: 'center',
          paddingLeft: 24, paddingRight: 24, gap: 12,
          marginBottom: 16,
        }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: 'var(--accent-primary)', opacity: 0.9,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--surface-app)', fontSize: 14, fontWeight: 800,
          }}>G</div>
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
            Gestión PAS
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto" style={{ padding: '0 16px' }} aria-label="Navegación principal">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/dashboard'}
                aria-label={item.label}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 16px',
                  borderRadius: 'var(--radius-xl)',
                  background: isActive ? 'var(--surface-elevated)' : 'transparent',
                  color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontWeight: isActive ? 600 : 400,
                  fontSize: 14,
                  textDecoration: 'none',
                  transition: 'background 0.12s, color 0.12s',
                })}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLAnchorElement;
                  if (!el.getAttribute('aria-current')) el.style.background = 'var(--surface-record)';
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLAnchorElement;
                  if (!el.getAttribute('aria-current')) el.style.background = 'transparent';
                }}
              >
                {({ isActive }) => (
                  <>
                    <span style={{ color: isActive ? 'var(--accent-primary)' : 'var(--text-muted)', flexShrink: 0 }}>
                      <item.IconComponent size={18} />
                    </span>
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        {/* Bottom: role */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', padding: '16px 24px' }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {ROLE_LABEL[user.perfil]}
          </p>
        </div>
      </aside>

      {/* RIGHT SIDE */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header
          className="sticky top-0 z-20 flex-shrink-0 flex items-center justify-between px-8 h-16"
          style={{
            background: 'var(--topbar-bg)',
            backdropFilter: 'blur(20px) saturate(1.6)',
            WebkitBackdropFilter: 'blur(20px) saturate(1.6)',
            borderBottom: '1px solid var(--topbar-border)',
          }}
        >
          <GlobalSearch />
          <div className="flex items-center gap-2">
            <button onClick={toggle} title="Modo claro" aria-label="Cambiar a modo claro"
              className="w-10 h-10 flex items-center justify-center transition-colors"
              style={{ color: 'var(--text-muted)', borderRadius: 'var(--radius-xl)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-record)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
              <IconSun />
            </button>
            <div className="relative">
              <button onClick={handleNotifOpen} aria-label="Notificaciones" aria-expanded={notifOpen}
                className="relative w-10 h-10 flex items-center justify-center transition-colors"
                style={{ color: notifOpen ? 'var(--text-primary)' : 'var(--text-muted)', borderRadius: 'var(--radius-xl)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-record)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                <IconBell />
                {hasUnread && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full"
                    style={{ background: 'var(--sla-breached-text)', boxShadow: '0 0 0 2px var(--topbar-bg)' }}
                    aria-hidden="true" />
                )}
              </button>
              <AnimatePresence>
                {notifOpen && <NotificationsPanel onClose={handleNotifClose} />}
              </AnimatePresence>
            </div>
            <div className="w-px h-6 mx-2" style={{ background: 'var(--border-subtle)' }} aria-hidden="true" />
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                  {(user as any).nombre ?? ROLE_LABEL[user.perfil]}
                </p>
                <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {ROLE_LABEL[user.perfil]}
                </p>
              </div>
              <div style={{
                width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                background: 'var(--accent-primary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12, fontWeight: 700, color: 'var(--surface-app)',
                border: '2px solid var(--surface-app)',
                boxShadow: '0 0 0 2px var(--accent-primary)',
              }}>
                {initials}
              </div>
              <button onClick={logout}
                className="w-10 h-10 flex items-center justify-center transition-colors"
                style={{ color: 'var(--text-muted)', borderRadius: 'var(--radius-xl)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-record)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                title="Cerrar sesión" aria-label="Cerrar sesión">
                <IconLogOut />
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto content-area" style={{ background: 'var(--surface-app)' }}>
          <div className="max-w-7xl mx-auto px-8 py-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="page-canvas p-8"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
