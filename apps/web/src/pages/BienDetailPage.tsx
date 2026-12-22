import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { EntidadDocumento, TipoBien } from '@gestion-pas/types';
import api from '@/lib/api';
import { camposFaltantes, textoFaltantes, type BienCompleto } from '@/lib/bienes';
import { cn, cls } from '@/lib/cn';
import { etiqueta, nombreBien } from '@/lib/etiquetas';
import { formatImporte } from '@/lib/format';
import DibujoBien from '@/components/DibujoBien';
import { Datos, Mensaje, Volver } from '@/components/Pagina';
import { DocumentosDe, PolizasDelBien, SiniestrosDelBien } from '@/components/Relacionados';

export default function BienDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { data: bien, isLoading } = useQuery<BienCompleto & { asegurado: { id: string; nombre: string } }>({
    queryKey: ['bien', id],
    queryFn: () => api.get(`/bienes/${id}`).then((r) => r.data),
  });

  if (isLoading) return <Mensaje>Cargando…</Mensaje>;
  if (!bien) return <><Volver to="/bienes">Bienes</Volver><Mensaje>Bien no encontrado.</Mensaje></>;

  const esAuto = bien.tipo === TipoBien.AUTOMOTOR;
  const faltan = camposFaltantes(bien);
  const datos: [string, React.ReactNode][] = [
    ['Asegurado', <Link key="a" to={`/asegurados/${bien.asegurado.id}`} className="enlace">{bien.asegurado.nombre}</Link>],
    ['Suma asegurada', bien.sumaAsegurada !== null && formatImporte(bien.sumaAsegurada)],
  ];
  if (esAuto) {
    datos.push(
      ['Patente', bien.patente],
      ['Versión', bien.version],
      ['Año', bien.anioFabricacion],
      ['Uso', bien.uso && etiqueta(bien.uso)],
      ['GNC', bien.tieneGnc === null ? null : bien.tieneGnc ? 'Sí' : 'No'],
      ['Accesorios', bien.accesoriosDeclarados],
    );
  }

  return (
    <div>
      <Volver to="/bienes">Bienes</Volver>
      <div className="flex flex-wrap gap-x-12 gap-y-8 pb-10">
        <section className="min-w-0 flex-[999_1_560px]">
          <h1 className="titulo">{nombreBien(bien)}</h1>
          <p className="mb-4 mt-3 text-lg">{esAuto ? bien.patente ?? 'Sin patente' : 'Bien asegurado'}, de {bien.asegurado.nombre}</p>
          <DibujoBien tipo={bien.tipo} modelo={bien.modelo} sinDatos={esAuto && !bien.marca && !bien.modelo} className={esAuto ? undefined : 'max-w-xl'} />
          {faltan.length > 0 && <p className="mt-4 font-bold text-alerta">{textoFaltantes(faltan)}</p>}
        </section>
        <aside className="panel flex min-w-0 flex-[1_1_350px] flex-col justify-between gap-8 self-start p-6 sm:p-[30px]">
          <Datos items={datos} />
          <Link to={`/siniestros/nuevo?${new URLSearchParams({ asegurado: bien.asegurado.id, bien: bien.id })}`} className={cn(cls.btn, cls.btnMd, cls.btnPrimary)}>Nuevo siniestro</Link>
        </aside>
      </div>
      <div className="banda banda-final flex flex-wrap gap-x-16 gap-y-11">
        <PolizasDelBien bienId={bien.id} />
        <SiniestrosDelBien bienId={bien.id} />
        <DocumentosDe entidad={EntidadDocumento.BIEN} id={bien.id} />
      </div>
    </div>
  );
}
