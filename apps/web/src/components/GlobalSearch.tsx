import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { UserRole } from '@gestion-pas/types';
import api from '@/lib/api';
import { cn } from '@/lib/cn';
import type { BienCompleto } from '@/lib/bienes';
import { descripcionBien, etiqueta } from '@/lib/etiquetas';
import { IconSearch } from './ui/icons';

/* ── Tipos ──────────────────────────────────────────────── */
interface SearchResult {
  id:       string;
  label:    string;
  sub:      string;
  href:     string;
  category: string;
}

/* ── Debounce hook ──────────────────────────────────────── */
function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/* ── Normalizar texto para comparación ─────────────────── */
function norm(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/* ── Agrupar resultados por categoría ───────────────────── */
function groupBy(results: SearchResult[]): { category: string; items: SearchResult[] }[] {
  const map = new Map<string, SearchResult[]>();
  for (const r of results) {
    if (!map.has(r.category)) map.set(r.category, []);
    map.get(r.category)!.push(r);
  }
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
}

interface Props {
  perfil: UserRole;
  /** Secciones del menú del usuario, que también se pueden buscar */
  paginas: { to: string; label: string }[];
}

/* ════════════════════════════════════════════════════════════
   GlobalSearch
════════════════════════════════════════════════════════════ */
export default function GlobalSearch({ perfil, paginas }: Props) {
  const navigate  = useNavigate();
  const inputRef  = useRef<HTMLInputElement>(null);

  const [open,        setOpen]        = useState(false);
  const [query,       setQuery]       = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const debouncedQuery = useDebounce(query, 300);

  /* Abrir con "/" · cerrar con Escape ─────────────────── */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      } else if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* Focus input cuando se abre ─────────────────────────── */
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  /* Búsqueda de asegurados via API ─────────────────────── */
  const { data: aseguradosData, isFetching: fetchingAsegurados } = useQuery<{ id: string; nombre: string; dniCuil: string }[]>({
    queryKey: ['global-search', 'asegurados', debouncedQuery],
    queryFn:  () => api.get(`/asegurados?search=${encodeURIComponent(debouncedQuery)}`).then((r) => r.data),
    enabled:  debouncedQuery.length >= 2 && perfil !== UserRole.ASEGURADO,
    staleTime: 30_000,
  });

  /* Pólizas, bienes y siniestros: se filtran acá, sobre las mismas listas que usan sus páginas */
  const conTexto = { enabled: open && debouncedQuery.length >= 2 };
  const { data: polizasCache } = useQuery<{ id: string; numeroPoliza: string; asegurado: { nombre: string } }[]>({ queryKey: ['polizas'], queryFn: () => api.get('/polizas').then((r) => r.data), ...conTexto });
  const { data: siniestrosCache } = useQuery<{ id: string; tipo: string; asegurado: { nombre: string } }[]>({ queryKey: ['siniestros'], queryFn: () => api.get('/siniestros').then((r) => r.data), ...conTexto });
  const { data: bienes } = useQuery<BienCompleto[]>({ queryKey: ['bienes'], queryFn: () => api.get('/bienes').then((r) => r.data), ...conTexto });

  /* Construir resultados ───────────────────────────────── */
  const results: SearchResult[] = [];
  const secciones = paginas.map((p): SearchResult => ({ id: p.to, label: p.label, sub: '', href: p.to, category: 'Secciones' }));

  if (debouncedQuery.length >= 2) {
    const q = norm(debouncedQuery);

    /* Asegurados */
    for (const a of aseguradosData ?? []) {
      if (results.filter((r) => r.category === 'Asegurados').length >= 4) break;
      results.push({ id: `a-${a.id}`, label: a.nombre, sub: a.dniCuil, href: `/asegurados/${a.id}`, category: 'Asegurados' });
    }

    /* Pólizas — client-side */
    for (const p of polizasCache ?? []) {
      if (results.filter((r) => r.category === 'Pólizas').length >= 3) break;
      if (norm(p.numeroPoliza).includes(q) || norm(p.asegurado?.nombre ?? '').includes(q)) {
        results.push({ id: `p-${p.id}`, label: p.numeroPoliza, sub: p.asegurado?.nombre ?? '—', href: `/polizas/${p.id}`, category: 'Pólizas' });
      }
    }

    /* Bienes: por patente, marca, modelo o asegurado */
    for (const b of bienes ?? []) {
      if (results.filter((r) => r.category === 'Bienes').length >= 3) break;
      if (norm(`${descripcionBien(b)} ${b.asegurado?.nombre ?? ''}`).includes(q)) {
        results.push({ id: `b-${b.id}`, label: descripcionBien(b), sub: b.asegurado?.nombre ?? '—', href: `/bienes/${b.id}`, category: 'Bienes' });
      }
    }

    /* Siniestros — client-side */
    for (const s of siniestrosCache ?? []) {
      if (results.filter((r) => r.category === 'Siniestros').length >= 3) break;
      if (norm(etiqueta(s.tipo)).includes(q) || norm(s.asegurado?.nombre ?? '').includes(q)) {
        results.push({ id: `s-${s.id}`, label: etiqueta(s.tipo), sub: s.asegurado?.nombre ?? '—', href: `/siniestros/${s.id}`, category: 'Siniestros' });
      }
    }

    /* Páginas */
    results.push(...secciones.filter((p) => norm(p.label).includes(q)));
  } else if (open) {
    /* Sin texto: se sugieren las secciones */
    results.push(...secciones);
  }

  const groups   = groupBy(results);
  const flatList = groups.flatMap((g) => g.items);

  /* Navegación por teclado ─────────────────────────────── */
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, flatList.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && flatList[activeIndex]) {
      navigate(flatList[activeIndex].href);
      close();
    } else if (e.key === 'Escape') {
      close();
    }
  }

  const close = useCallback(() => setOpen(false), []);

  /* Reset activeIndex al cambiar query */
  useEffect(() => { setActiveIndex(0); }, [debouncedQuery]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Buscar" title="Buscar (tecla /)"
        className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-suave">
        <IconSearch size={21} />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-center bg-[var(--velo)] sm:px-4 sm:pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div role="dialog" aria-modal="true" aria-label="Buscar" className="flex h-dvh w-full max-w-xl flex-col bg-panel sm:h-fit sm:max-h-[70vh] sm:rounded-2xl">
            <div className="flex items-center gap-3 border-b border-linea px-5 py-3">
              <input ref={inputRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
                aria-label="Buscar asegurados, pólizas, bienes y siniestros" placeholder={perfil === UserRole.ASEGURADO ? 'Póliza, bien o siniestro' : 'Asegurado, póliza, bien o siniestro'}
                className="min-h-12 min-w-0 flex-1 bg-transparent text-xl font-bold outline-none placeholder:font-medium placeholder:text-mut" />
              <button type="button" onClick={close} className="min-h-11 shrink-0 rounded-lg px-3 font-bold hover:bg-suave">Cerrar</button>
            </div>

            <div className="overflow-y-auto p-2" aria-live="polite">
              {groups.length === 0 && (
                <p className="px-4 py-8 text-mut">{fetchingAsegurados ? 'Buscando…' : `Sin resultados para «${debouncedQuery}».`}</p>
              )}
              {groups.map(({ category, items }) => (
                <section key={category} className="pb-2">
                  <h3 className="px-4 pb-1 pt-3 text-[14px] text-mut">{category}</h3>
                  {items.map((item) => {
                    const idx = flatList.indexOf(item);
                    return (
                      <button key={item.id} type="button" onClick={() => { navigate(item.href); close(); }} onMouseEnter={() => setActiveIndex(idx)}
                        className={cn('flex min-h-12 w-full flex-wrap items-baseline justify-between gap-x-4 rounded-lg px-4 py-2.5 text-left', idx === activeIndex && 'bg-suave')}>
                        <span className="font-bold">{item.label}</span>
                        {item.sub && <span className="text-mut">{item.sub}</span>}
                      </button>
                    );
                  })}
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
