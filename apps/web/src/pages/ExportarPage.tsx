import { useRef, useState } from 'react';
import api from '@/lib/api';
import { Encabezado } from '@/components/Pagina';
import { cn, cls } from '@/lib/cn';

/* ── Tipos ── */

interface ExportItem {
  key: string;
  label: string;
  description: string;
  filename: string;
}

interface ImportItem {
  key: string;
  order: number;
  label: string;
  description: string;
  endpoint: string;
}

interface ImportResult {
  inserted: number;
  skipped: number;
  errors: { row: number; message: string }[];
}

interface ImportState {
  file: File | null;
  loading: boolean;
  result: ImportResult | null;
  error: string;
}

/* ── Datos estáticos ── */

const EXPORTS: ExportItem[] = [
  {
    key: 'asegurados',
    label: 'Asegurados',
    description: 'Datos personales de todos los asegurados con el productor asignado.',
    filename: 'asegurados.csv',
  },
  {
    key: 'productores',
    label: 'Productores',
    description: 'Productores registrados en la organización con sus datos de contacto.',
    filename: 'productores.csv',
  },
  {
    key: 'companias',
    label: 'Compañías aseguradoras',
    description: 'Compañías con período de gracia, periodicidad y mecanismo de notificación.',
    filename: 'companias.csv',
  },
  {
    key: 'bienes',
    label: 'Bienes asegurados',
    description: 'Todos los bienes (automotores, hogar, vida, otros) con sus atributos completos.',
    filename: 'bienes.csv',
  },
  {
    key: 'polizas',
    label: 'Pólizas',
    description: 'Pólizas con vigencias, importe, estado y referencias al asegurado, bien, productor y compañía.',
    filename: 'polizas.csv',
  },
  {
    key: 'endosos',
    label: 'Endosos',
    description: 'Historial de endosos vinculados a su póliza de origen.',
    filename: 'endosos.csv',
  },
  {
    key: 'cuotas',
    label: 'Cuotas',
    description: 'Cuotas de cada póliza con estado de pago, vencimiento y medio de pago.',
    filename: 'cuotas.csv',
  },
  {
    key: 'siniestros',
    label: 'Siniestros',
    description: 'Siniestros con tipo, relato, estado y referencias al bien, asegurado y compañía.',
    filename: 'siniestros.csv',
  },
  {
    key: 'reclamos',
    label: 'Reclamos',
    description: 'Reclamos administrativos y de facturación con estado y fecha de apertura.',
    filename: 'reclamos.csv',
  },
];

// Orden de importación respeta dependencias entre entidades
const IMPORTS: ImportItem[] = [
  { key: 'companias',   order: 1, label: 'Compañías aseguradoras', description: 'No depende de otros datos: va primero.',                                        endpoint: 'companias'   },
  { key: 'productores', order: 2, label: 'Productores',            description: 'Requiere que el organizador exista (se toma del usuario autenticado).',        endpoint: 'productores' },
  { key: 'asegurados',  order: 3, label: 'Asegurados',             description: 'Requiere productores importados.',                                             endpoint: 'asegurados'  },
  { key: 'bienes',      order: 4, label: 'Bienes asegurados',      description: 'Requiere asegurados importados.',                                              endpoint: 'bienes'      },
  { key: 'polizas',     order: 5, label: 'Pólizas',                description: 'Requiere asegurados, bienes, productores y compañías.',                        endpoint: 'polizas'     },
  { key: 'endosos',     order: 6, label: 'Endosos',                description: 'Requiere pólizas importadas.',                                                 endpoint: 'endosos'     },
  { key: 'cuotas',      order: 7, label: 'Cuotas',                 description: 'Requiere pólizas importadas.',                                                 endpoint: 'cuotas'      },
  { key: 'siniestros',  order: 8, label: 'Siniestros',             description: 'Requiere asegurados, bienes, productores y compañías.',                        endpoint: 'siniestros'  },
  { key: 'reclamos',    order: 9, label: 'Reclamos',               description: 'Requiere asegurados, productores y compañías.',                                endpoint: 'reclamos'    },
];

/* ── Helpers ── */

async function downloadCsv(filename: string): Promise<void> {
  const response = await api.get(`/export/${filename}`, { responseType: 'blob' });
  const url = URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function uploadCsv(endpoint: string, file: File): Promise<ImportResult> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post<ImportResult>(`/import/${endpoint}`, formData);
  return response.data;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/* ── Resultado de una importación ────────────────────────── */
function ResultadoImportacion({ result }: { result: ImportResult }) {
  return (
    <div role="status" className="mt-2">
      <p className="font-bold">
        {plural(result.inserted, 'registro agregado', 'registros agregados')}
        {result.skipped > 0 && `, ${plural(result.skipped, 'omitido porque ya existía', 'omitidos porque ya existían')}`}
      </p>
      {result.errors.length > 0 && (
        <details>
          <summary className="cursor-pointer py-2 font-bold text-alerta">{plural(result.errors.length, 'fila con error', 'filas con error')}</summary>
          <ul className="max-h-40 overflow-y-auto">
            {result.errors.map((e, i) => <li key={i}>Fila {e.row}: {e.message}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

/* ── Página ──────────────────────────────────────────────── */
export default function ExportarPage() {
  // ── Export state ──────────────────────────────────────────────────────────
  const [exportLoading, setExportLoading] = useState<Record<string, boolean>>({});
  const [exportError, setExportError] = useState<Record<string, string>>({});

  // ── Import state ──────────────────────────────────────────────────────────
  const [importStates, setImportStates] = useState<Record<string, ImportState>>(() =>
    Object.fromEntries(
      IMPORTS.map((item) => [item.key, { file: null, loading: false, result: null, error: '' }]),
    ),
  );
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // ── Export handlers ───────────────────────────────────────────────────────

  async function handleDownload(item: ExportItem) {
    setExportLoading((prev) => ({ ...prev, [item.key]: true }));
    setExportError((prev) => ({ ...prev, [item.key]: '' }));
    try {
      await downloadCsv(item.filename);
    } catch {
      setExportError((prev) => ({ ...prev, [item.key]: 'Error al descargar. Intentá de nuevo.' }));
    } finally {
      setExportLoading((prev) => ({ ...prev, [item.key]: false }));
    }
  }

  // ── Import handlers ───────────────────────────────────────────────────────

  function handleFileChange(key: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setImportStates((prev) => ({
      ...prev,
      [key]: { ...prev[key], file, result: null, error: '' },
    }));
  }

  async function handleUpload(item: ImportItem) {
    const state = importStates[item.key];
    if (!state.file) return;
    setImportStates((prev) => ({
      ...prev,
      [item.key]: { ...prev[item.key], loading: true, result: null, error: '' },
    }));
    try {
      const result = await uploadCsv(item.endpoint, state.file);
      setImportStates((prev) => ({
        ...prev,
        [item.key]: { ...prev[item.key], loading: false, result },
      }));
      // Reset file input visually
      const ref = fileInputRefs.current[item.key];
      if (ref) ref.value = '';
      setImportStates((prev) => ({
        ...prev,
        [item.key]: { ...prev[item.key], file: null },
      }));
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Error al importar. Revisá el archivo y volvé a intentar.';
      setImportStates((prev) => ({
        ...prev,
        [item.key]: { ...prev[item.key], loading: false, error: msg },
      }));
    }
  }

  return (
    <div>
      <Encabezado titulo="Datos" bajada="Descargá o cargá datos en archivos .csv." />

      <div className="flex flex-wrap gap-x-14 gap-y-10">
        <section className="min-w-0 flex-[1_1_380px]">
          <h2 className="subtitulo mb-4">Exportar</h2>
          <ul className="surface px-5 sm:px-7">
            {EXPORTS.map((item) => (
              <li key={item.key} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-linea py-4 first:border-t-0">
                <div className="min-w-0 flex-[1_1_220px]">
                  <h3 className="text-lg font-black leading-tight">{item.label}</h3>
                  <p className="text-mut">{item.description}</p>
                  {exportError[item.key] && <p role="alert" className={cls.error}>{exportError[item.key]}</p>}
                </div>
                <button type="button" onClick={() => handleDownload(item)} disabled={exportLoading[item.key]} aria-label={`Descargar ${item.label}`}
                  className={cn(cls.btn, cls.btnSm, cls.btnSecond)}>
                  {exportLoading[item.key] ? 'Descargando…' : 'Descargar'}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="min-w-0 flex-[1_1_380px]">
          <h2 className="subtitulo mb-4">Importar</h2>
          <p className="mb-4 max-w-[60ch]">
            Respetá el orden: cada archivo usa datos de los anteriores. Las filas que ya existen se omiten, las que tienen
            referencias que no se encuentran se informan como error, y nunca se borra lo que ya está cargado.
          </p>
          <ol className="surface px-5 sm:px-7">
            {IMPORTS.map((item) => {
              const state = importStates[item.key];
              return (
                <li key={item.key} className="flex gap-4 border-t border-linea py-4 first:border-t-0">
                  <span aria-hidden="true" className="w-6 shrink-0 text-lg font-black leading-tight">{item.order}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-black leading-tight">{item.label}</h3>
                    <p className="text-mut">{item.description}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <label className={cn(cls.btn, cls.btnSm, 'min-w-0 cursor-pointer border-[1.5px] border-[var(--borde-campo)] hover:bg-suave has-focus-visible:outline-3 has-focus-visible:outline-senal')}>
                        <input ref={(el) => { fileInputRefs.current[item.key] = el; }} type="file" accept=".csv" className="sr-only"
                          aria-label={`Archivo de ${item.label}`} onChange={(e) => handleFileChange(item.key, e)} />
                        <span className="max-w-52 truncate">{state.file ? state.file.name : 'Elegir archivo'}</span>
                      </label>
                      <button type="button" onClick={() => handleUpload(item)} disabled={!state.file || state.loading} aria-label={`Importar ${item.label}`}
                        className={cn(cls.btn, cls.btnSm, cls.btnPrimary)}>
                        {state.loading ? 'Importando…' : 'Importar'}
                      </button>
                    </div>
                    {state.result && <ResultadoImportacion result={state.result} />}
                    {state.error && <p role="alert" className={cn(cls.error, 'mt-2')}>{state.error}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
