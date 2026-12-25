import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { IconChevronLeft } from './ui/icons';

export function Encabezado({ titulo, bajada, children }: { titulo: string; bajada?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
      <div className="min-w-0">
        <h1 className="titulo">{titulo}</h1>
        {bajada && <p className="mt-3 text-lg">{bajada}</p>}
      </div>
      {children && <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">{children}</div>}
    </div>
  );
}

export function Volver({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 font-bold hover:underline">
      <IconChevronLeft size={20} />
      {children}
    </Link>
  );
}

export function Datos({ items, className }: { items: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-6 gap-y-5', className)}>
      {items.map(([rotulo, valor]) => (
        <div key={rotulo} className="min-w-0">
          <dt className="text-[15px] text-mut">{rotulo}</dt>
          <dd className="font-bold [overflow-wrap:anywhere]">{valor || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

// aviso de que la lista esta filtrada
export function Filtrado({ por, to, texto = 'Ver todos' }: { por: string; to: string; texto?: string }) {
  return <>Solo de {por}. <Link to={to} className="enlace">{texto}</Link></>;
}

export function Mensaje({ children }: { children: React.ReactNode }) {
  return <p className="py-10 text-mut">{children}</p>;
}
