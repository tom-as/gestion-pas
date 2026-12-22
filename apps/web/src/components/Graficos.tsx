import { useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { formatImporte, importeCorto } from '@/lib/format';

/* Gráficos de Reportes. Negro y grises para comparar; el rojo queda para lo que necesita atención.
   Cada uno lleva sus datos en una tabla, así nada depende del color ni de pasar el mouse. */

export type Tono = 'ink' | 'gris' | 'senal';
const FONDO: Record<Tono, string> = { ink: 'bg-ink', gris: 'bg-[var(--borde-campo)]', senal: 'bg-senal' };

export interface Serie { id: string; nombre: string; tono: Tono }
export interface Tabla { columnas: string[]; filas: (string | number)[][] }

/** Marcas de un eje desde cero, en números redondos */
function marcas(maximo: number, entero = false): number[] {
  const bruto = Math.max(maximo, 1) / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  let paso = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto) ?? bruto;
  if (entero) paso = Math.max(1, Math.ceil(paso));
  return Array.from({ length: Math.ceil(Math.max(maximo, 1) / paso) + 1 }, (_, i) => i * paso);
}

/* ── Marco: título, leyenda, gráfico y tabla ─────────────── */
export function Grafico({ titulo, bajada, series, tabla, vacio, children, className }: {
  titulo: string; bajada: string; series?: Serie[]; tabla?: Tabla; vacio?: string | false; children: React.ReactNode; className?: string;
}) {
  return (
    <figure className={cn('m-0 min-w-0', className)}>
      <figcaption>
        <h2 className="subtitulo">{titulo}</h2>
        <p className="mt-1 text-[15px] text-mut">{bajada}</p>
      </figcaption>
      {vacio ? <p className="mt-4 border-t border-linea py-4 text-mut">{vacio}</p> : (
        <>
          {series && (
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
              {series.map((s) => <li key={s.id} className="flex items-center gap-2"><span aria-hidden="true" className={cn('size-3 rounded-[3px]', FONDO[s.tono])} />{s.nombre}</li>)}
            </ul>
          )}
          <div className="mt-5">{children}</div>
          {tabla && (
            <details className="mt-3 text-[15px]">
              <summary className="enlace inline-flex min-h-11 cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden">Ver datos</summary>
              <div className="max-h-80 overflow-auto">
                <table className="w-full border-collapse">
                  <caption className="sr-only">{titulo}</caption>
                  <thead><tr>{tabla.columnas.map((c, i) => <th key={c} scope="col" className={cn('py-2 pr-4 font-medium text-mut last:pr-0', i ? 'text-right' : 'text-left')}>{c}</th>)}</tr></thead>
                  <tbody>{tabla.filas.map((f, i) => (
                    <tr key={i} className="border-t border-linea">{f.map((v, j) => <td key={j} className={cn('py-2 pr-4 last:pr-0', j ? 'text-right' : 'font-bold')}>{v}</td>)}</tr>
                  ))}</tbody>
                </table>
              </div>
            </details>
          )}
        </>
      )}
    </figure>
  );
}

/* ── Globo con el detalle, al pasar el mouse, tocar o llegar con el teclado ── */
interface Detalle { titulo: string; datos: { nombre: string; valor: string; tono?: Tono }[] }

function useGlobo() {
  const cajaRef = useRef<HTMLDivElement>(null);
  const [globo, setGlobo] = useState<(Detalle & { x: number; y: number; ancho: number }) | null>(null);

  const mostrar = (detalle: Detalle) => (e: PointerEvent | FocusEvent) => {
    const caja = cajaRef.current?.getBoundingClientRect();
    const marca = e.currentTarget.getBoundingClientRect();
    if (caja) setGlobo({ ...detalle, x: marca.left + marca.width / 2 - caja.left, y: marca.top - caja.top, ancho: caja.width });
  };
  const ocultar = () => setGlobo(null);
  const eventos = (detalle: Detalle) => ({
    onPointerEnter: mostrar(detalle), onFocus: mostrar(detalle), onPointerLeave: ocultar, onBlur: ocultar,
    'aria-label': `${detalle.titulo}: ${detalle.datos.map((d) => `${d.nombre} ${d.valor}`).join(', ')}`,
  });

  const vista = globo && (
    <div aria-hidden="true" className="pointer-events-none absolute z-10 w-max max-w-60 rounded-lg bg-ink px-3.5 py-2.5 text-[15px] text-[var(--sobre-ink)]"
      style={{ left: Math.min(Math.max(globo.x, 105), globo.ancho - 105), top: globo.y - 8, transform: 'translate(-50%, -100%)' }}>
      <p className="mb-1">{globo.titulo}</p>
      {globo.datos.map((d) => (
        <p key={d.nombre} className="flex items-center gap-2">
          {d.tono && <span className={cn('h-[3px] w-3 shrink-0 rounded-full', d.tono === 'ink' ? 'bg-[var(--sobre-ink)]' : FONDO[d.tono])} />}
          <strong>{d.valor}</strong><span>{d.nombre}</span>
        </p>
      ))}
    </div>
  );
  return { cajaRef, eventos, vista };
}

/* ── Columnas por mes: apiladas o una al lado de la otra ─── */
export interface Columna { id: string; rotulo: string; titulo: string; destacada?: boolean; valores: Record<string, number> }

export function Columnas({ columnas, series, apiladas = false, formato = String, formatoEje = formato, entero }: {
  columnas: Columna[]; series: Serie[]; apiladas?: boolean; formato?: (n: number) => string; formatoEje?: (n: number) => string; entero?: boolean;
}) {
  const { cajaRef, eventos, vista } = useGlobo();
  const valores = (c: Columna) => series.map((s) => c.valores[s.id]);
  const maximo = Math.max(...columnas.map((c) => (apiladas ? valores(c).reduce((a, b) => a + b, 0) : Math.max(...valores(c)))));
  const eje = marcas(maximo, entero);
  const tope = eje[eje.length - 1];

  return (
    <div ref={cajaRef} className="relative flex gap-2.5 pt-3">
      <div aria-hidden="true" className="flex h-56 flex-col-reverse justify-between text-right text-[13px] leading-none text-mut">
        {eje.map((m) => <span key={m} className="-my-[6.5px] whitespace-nowrap">{formatoEje(m)}</span>)}
      </div>
      <div className="relative min-w-0 flex-1">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 flex h-56 flex-col-reverse justify-between">
          {eje.map((m) => <span key={m} className={cn('-my-[.5px] h-px', m === 0 ? 'bg-[var(--borde-campo)]' : 'bg-suave')} />)}
        </div>
        <ul className="relative flex">
          {columnas.map((c, i) => {
            const conValor = series.filter((s) => c.valores[s.id] > 0);
            return (
              <li key={c.id} className="min-w-0 flex-1">
                <div role="img" tabIndex={0} className="group flex h-56 items-end justify-center px-[2px] hover:bg-suave/60"
                  {...eventos({ titulo: c.titulo, datos: series.map((s) => ({ nombre: s.nombre.toLowerCase(), valor: formato(c.valores[s.id]), tono: s.tono })) })}>
                  <div className={cn('flex h-full w-full max-w-6 gap-[2px]', apiladas ? 'flex-col-reverse' : 'items-end')}>
                    {(apiladas ? conValor : series).map((s, j, todas) => (
                      <span key={s.id} className={cn(FONDO[s.tono], apiladas ? 'w-full' : 'min-w-0 flex-1', (!apiladas || j === todas.length - 1) && 'rounded-t-[4px]')}
                        style={{ height: `${(c.valores[s.id] / tope) * 100}%` }} />
                    ))}
                  </div>
                </div>
                <span aria-hidden="true" className={cn('mt-2 block text-center text-[13px] leading-none', c.destacada ? 'font-black' : 'text-mut', i % 2 !== columnas.findIndex((x) => x.destacada) % 2 && 'max-sm:invisible')}>{c.rotulo}</span>
              </li>
            );
          })}
        </ul>
      </div>
      {vista}
    </div>
  );
}

/* ── Barras: varias series por fila, o las partes de un total ── */
export interface FilaBarras { id: string; nombre: string; to?: string; valores: Record<string, number> }

export function BarrasSeries({ filas, series }: { filas: FilaBarras[]; series: Serie[] }) {
  const maximo = Math.max(1, ...filas.flatMap((f) => series.map((s) => f.valores[s.id])));
  return (
    <ul>
      {filas.map((f) => (
        <li key={f.id} className="border-t border-linea py-3">
          <p className="mb-1.5">{f.to ? <Link to={f.to} className="enlace">{f.nombre}</Link> : f.nombre}</p>
          {series.map((s) => (
            <div key={s.id} className="mt-[2px] flex items-center gap-2 text-[15px]">
              <span className="sr-only">{s.nombre}</span>
              <span aria-hidden="true" className={cn('h-3.5 rounded-r-[4px]', FONDO[s.tono])} style={{ width: `${(f.valores[s.id] / maximo) * 88}%` }} />
              <strong className="leading-none">{f.valores[s.id]}</strong>
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}

export function BarrasPartes({ filas, series }: { filas: FilaBarras[]; series: Serie[] }) {
  const { cajaRef, eventos, vista } = useGlobo();
  return (
    <div ref={cajaRef} className="relative">
      <ul>
        {filas.map((f) => {
          const total = series.reduce((n, s) => n + f.valores[s.id], 0);
          const parte = (s: Serie) => (f.valores[s.id] / total) * 100;
          return (
            <li key={f.id} className="border-t border-linea py-3.5">
              <p className="flex justify-between gap-4"><span>{f.nombre}</span><strong>{Math.round(parte(series[0]))}%</strong></p>
              <div role="img" tabIndex={0} className="flex gap-[2px] py-2"
                {...eventos({ titulo: f.nombre, datos: series.map((s) => ({ nombre: s.nombre.toLowerCase(), valor: String(f.valores[s.id]), tono: s.tono })) })}>
                {series.filter((s) => f.valores[s.id] > 0).map((s) => <span key={s.id} className={cn('h-3 rounded-[3px]', FONDO[s.tono])} style={{ width: `${parte(s)}%` }} />)}
              </div>
            </li>
          );
        })}
      </ul>
      {vista}
    </div>
  );
}

/* ── Matriz: cuanto más oscura la celda, mayor el importe ── */
const NIVELES = [10, 28, 70, 100];

export function Matriz({ titulo, columnas, filas }: { titulo: string; columnas: string[]; filas: { nombre: string; importes: number[] }[] }) {
  const maximo = Math.max(1, ...filas.flatMap((f) => f.importes));
  return (
    <table className="w-full table-fixed border-separate border-spacing-[2px] text-[13px] sm:text-[15px]">
      <caption className="sr-only">{titulo}</caption>
      <thead><tr>
        <td className="w-[23%]" />
        {columnas.map((c) => <th key={c} scope="col" className="px-0.5 pb-2 align-bottom text-[12px] font-medium leading-tight text-mut hyphens-auto sm:text-[14px]" lang="es">{c}</th>)}
      </tr></thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.nombre}>
            <th scope="row" className="pr-2 text-left leading-tight">{f.nombre}</th>
            {f.importes.map((n, i) => {
              const nivel = n ? Math.min(3, Math.floor((n / maximo) * 4)) : -1;
              return (
                <td key={columnas[i]} title={`${f.nombre}, ${columnas[i]}: ${formatImporte(n)}`}
                  className={cn('h-14 rounded-[4px] text-center font-bold leading-tight', nivel < 0 && 'bg-suave/50 font-medium text-mut', nivel >= 2 && 'text-[var(--sobre-ink)]')}
                  style={nivel < 0 ? undefined : { background: `color-mix(in srgb, var(--ink) ${NIVELES[nivel]}%, var(--panel))` }}>
                  {n ? importeCorto(n) : '—'}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ── Dispersión: cada punto abre su registro ─────────────── */
export interface Punto { id: string; to: string; x: number; y: number; tono: Tono; detalle: Detalle }

export function Dispersion({ puntos, ejeX, ejeY }: { puntos: Punto[]; ejeX: string; ejeY: string }) {
  const { cajaRef, eventos, vista } = useGlobo();
  const marcasX = marcas(Math.max(...puntos.map((p) => p.x)));
  const marcasY = marcas(Math.max(...puntos.map((p) => p.y)));
  const [topeX, topeY] = [marcasX[marcasX.length - 1], marcasY[marcasY.length - 1]];
  return (
    <div ref={cajaRef} className="relative">
      <p aria-hidden="true" className="mb-3 text-[13px] text-mut">{ejeY}</p>
      <div className="flex gap-2.5">
        <div aria-hidden="true" className="flex h-64 flex-col-reverse justify-between text-right text-[13px] leading-none text-mut">
          {marcasY.map((m) => <span key={m} className="-my-[6.5px] whitespace-nowrap">{importeCorto(m)}</span>)}
        </div>
        <div className="mr-4 min-w-0 flex-1">
          <div className="relative h-64">
            {marcasY.map((m) => <span key={m} aria-hidden="true" className={cn('absolute inset-x-0 h-px', m === 0 ? 'bg-[var(--borde-campo)]' : 'bg-suave')} style={{ bottom: `${(m / topeY) * 100}%` }} />)}
            {puntos.map((p) => (
              <Link key={p.id} to={p.to} {...eventos(p.detalle)} className="group absolute flex size-7 -translate-x-1/2 translate-y-1/2 items-center justify-center rounded-full hover:z-[1]"
                style={{ left: `${(p.x / topeX) * 100}%`, bottom: `${(p.y / topeY) * 100}%` }}>
                <span className={cn('size-3.5 rounded-full ring-2 ring-panel transition-transform group-hover:scale-125', FONDO[p.tono])} />
              </Link>
            ))}
          </div>
          <div aria-hidden="true" className="relative mt-2 h-4 text-[13px] leading-none text-mut">
            {marcasX.map((m, i) => <span key={m} className={cn('absolute -translate-x-1/2 whitespace-nowrap', i % 2 === 1 && 'max-sm:hidden')} style={{ left: `${(m / topeX) * 100}%` }}>{importeCorto(m)}</span>)}
          </div>
          <p aria-hidden="true" className="mt-1 text-right text-[13px] text-mut">{ejeX}</p>
        </div>
      </div>
      {vista}
    </div>
  );
}
