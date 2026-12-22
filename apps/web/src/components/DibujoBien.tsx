import { useId } from 'react';
import { TipoBien } from '@gestion-pas/types';
import { cn } from '@/lib/cn';
import { ZONAS } from '@/lib/zonas';

/* Contornos vistos desde arriba, con el frente a la izquierda (viewBox 30 20 850 380) */
const AUTO = 'M70 210C70 140 95 106 170 97C260 85 620 83 740 92C812 98 838 132 840 210C838 288 812 322 740 328C620 337 260 335 170 323C95 314 70 280 70 210Z';
const CAMIONETA = 'M72 210C72 128 92 100 160 95C280 86 690 86 812 92C836 94 842 104 842 124V296C842 316 836 326 812 328C690 334 280 334 160 325C92 320 72 292 72 210Z';
const PARABRISAS = 'M288 128C258 164 258 256 288 292L358 270C344 236 344 184 358 150Z';
const LUNETA = 'M616 152C630 186 630 234 616 268L688 290C714 250 714 170 688 130Z';

const MODELOS_CAMIONETA = /ranger|hilux|amarok|s-?10|toro|frontier|strada|saveiro|maverick|oroch|alaskan|montana|l200|ram|f-?150|f-?100/i;

function esCamioneta(modelo?: string | null): boolean {
  return !!modelo && MODELOS_CAMIONETA.test(modelo);
}

/** Degradados y sombra que usan todos los dibujos. Se monta una sola vez, en AppLayout. */
export function DefinicionesDibujo() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="dib-chapa" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9bfc4" /><stop offset=".16" stopColor="#f4f5f6" /><stop offset=".5" stopColor="#fff" />
          <stop offset=".84" stopColor="#e6e9eb" /><stop offset="1" stopColor="#9ea6ac" />
        </linearGradient>
        <linearGradient id="dib-vidrio" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a555e" /><stop offset=".5" stopColor="#1d242a" /><stop offset="1" stopColor="#2f3940" />
        </linearGradient>
        <filter id="dib-sombra" x="-10%" y="-20%" width="120%" height="150%"><feGaussianBlur stdDeviation="14" /></filter>
      </defs>
    </svg>
  );
}

/* Ventanillas, espejo, faro y manijas de un costado; el otro es su reflejo */
function Costado({ camioneta }: { camioneta: boolean }) {
  return (
    <>
      <path fill="url(#dib-vidrio)" d={camioneta
        ? 'M306 122C380 114 440 113 512 116L500 140C450 138 410 139 362 143Z'
        : 'M306 122C410 111 560 111 676 125L612 143C530 139 440 139 362 143Z'} />
      <path stroke="#dfe3e6" strokeWidth="7" d={camioneta ? 'M470 112L474 141' : 'M470 112L474 141M590 116L578 142'} />
      <path fill="none" stroke="#8d959c" strokeWidth="1.6" d={camioneta
        ? 'M296 92C292 104 296 116 304 122M470 86V112M520 88V116'
        : 'M296 92C292 104 296 116 304 122M470 86V112M612 86C622 98 618 110 604 118'} />
      <path d={camioneta ? 'M398 99h26' : 'M398 99h26M536 99h26'} stroke="#8d959c" strokeWidth="4" strokeLinecap="round" />
      <path d="M318 92C312 72 326 60 344 62C352 64 350 78 342 90Z" fill="#eceef0" stroke="#8d959c" strokeWidth="1.5" />
      <path d="M84 156C92 126 112 110 146 104C140 122 118 140 84 156Z" fill="#fff" stroke="#9aa2a8" strokeWidth="1.5" />
      <path d="M96 146C104 130 118 118 134 112" stroke="#7f8a93" strokeWidth="3" fill="none" />
      <path fill="#a3262a" d={camioneta ? 'M842 100V126L830 124V98Z' : 'M836 160C830 128 812 110 778 104C784 124 806 144 836 160Z'} />
    </>
  );
}

function Vehiculo({ camioneta, sinDatos }: { camioneta: boolean; sinDatos: boolean }) {
  const contorno = camioneta ? CAMIONETA : AUTO;
  if (sinDatos) {
    return (
      <g fill="none" stroke="var(--mut)" strokeWidth="3" strokeDasharray="14 10">
        <path d={contorno} strokeWidth="4" /><path d={PARABRISAS} /><path d={LUNETA} />
      </g>
    );
  }
  return (
    <>
      <path d={contorno} transform="translate(8 26)" fill="#3f464c" opacity=".5" filter="url(#dib-sombra)" />
      <g fill="#1a1e21">
        {[[150, 84], [150, 316], [664, 80], [664, 320]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="92" height="20" rx="8" />)}
      </g>
      <path d={contorno} fill="url(#dib-chapa)" stroke="#8d959c" strokeWidth="1.5" />
      <path d="M118 152C170 138 230 134 284 136M118 268C170 282 230 286 284 284M100 176C94 198 94 222 100 244" fill="none" stroke="#aab1b7" strokeWidth="2" />
      <path d={PARABRISAS} fill="url(#dib-vidrio)" />
      <path d="M284 146C268 176 266 206 270 232L300 150Z" fill="#fff" opacity=".12" />
      {camioneta ? (
        <>
          <rect x="358" y="146" width="128" height="128" rx="14" fill="#f7f8f9" stroke="#b9c0c5" strokeWidth="1.5" />
          <path d="M486 152H514V268H486Z" fill="url(#dib-vidrio)" />
          <rect x="534" y="118" width="284" height="184" rx="8" fill="#2a3137" />
          <path d={Array.from({ length: 10 }, (_, i) => `M546 ${136 + i * 18}H806`).join('')} stroke="#46505a" strokeWidth="4" />
        </>
      ) : (
        <>
          <rect x="358" y="148" width="256" height="124" rx="22" fill="#f7f8f9" stroke="#b9c0c5" strokeWidth="1.5" />
          <path d="M392 176H590M392 244H590" stroke="#d3d8dc" strokeWidth="3" />
          <path d={LUNETA} fill="url(#dib-vidrio)" />
          <path d="M722 122C742 172 742 248 722 298" fill="none" stroke="#aab1b7" strokeWidth="2" />
        </>
      )}
      <Costado camioneta={camioneta} />
      <g transform="matrix(1 0 0 -1 0 420)"><Costado camioneta={camioneta} /></g>
    </>
  );
}

function Casa() {
  return (
    <>
      <path d="M190 80H740V360H190Z" fill="#3f464c" opacity=".45" transform="translate(8 22)" filter="url(#dib-sombra)" />
      <path d="M180 70H730L600 210H310Z" fill="#c9ced2" />
      <path d="M180 350H730L600 210H310Z" fill="#f7f8f9" />
      <path d="M180 70V350L310 210Z" fill="#e9ecee" />
      <path d="M730 70V350L600 210Z" fill="#aab1b7" />
      <g stroke="#8d959c" strokeWidth="1.5" fill="none">
        <path d="M180 70H730V350H180ZM180 70L310 210L180 350M730 70L600 210L730 350M310 210H600" />
        <path d="M200 330H710M219 310H690M238 290H672M256 270H655M275 250H637M293 230H619" opacity=".45" />
      </g>
      <rect x="400" y="262" width="70" height="46" fill="url(#dib-vidrio)" />
      <rect x="500" y="120" width="44" height="44" fill="#f7f8f9" stroke="#8d959c" />
      <rect x="511" y="131" width="22" height="22" fill="#1d242a" />
    </>
  );
}

const GAJOS_PARAGUAS: [string, string][] = [
  ['L607 273Q555 310 518 362Z', '#aab1b7'], ['L518 362Q455 352 392 362Z', '#b9bfc4'],
  ['L392 362Q355 310 303 273Z', '#dfe3e6'], ['L303 273Q313 210 303 147Z', '#f7f8f9'],
  ['L303 147Q355 110 392 58Z', '#ffffff'], ['L392 58Q455 68 518 58Z', '#f4f5f6'],
  ['L518 58Q555 110 607 147Z', '#d5dadd'], ['L607 147Q597 210 607 273Z', '#bcc3c8'],
];

function Paraguas() {
  return (
    <>
      <circle cx="463" cy="232" r="150" fill="#3f464c" opacity=".45" filter="url(#dib-sombra)" />
      {GAJOS_PARAGUAS.map(([d, color]) => <path key={d} d={`M455 210${d}`} fill={color} stroke="#8d959c" strokeWidth="1.5" />)}
      <circle cx="455" cy="210" r="9" fill="#1d242a" />
    </>
  );
}

function Caja() {
  return (
    <>
      <rect x="308" y="92" width="310" height="260" fill="#3f464c" opacity=".45" filter="url(#dib-sombra)" />
      <rect x="300" y="75" width="310" height="135" fill="#e6e9eb" stroke="#8d959c" strokeWidth="1.5" />
      <rect x="300" y="210" width="310" height="135" fill="#fff" stroke="#8d959c" strokeWidth="1.5" />
      <rect x="300" y="190" width="310" height="40" fill="#c5cbd0" />
      <rect x="520" y="265" width="66" height="54" fill="#1d242a" />
    </>
  );
}

interface Props {
  tipo: TipoBien;
  modelo?: string | null;
  /** Vehículo sin marca ni modelo: solo el contorno punteado */
  sinDatos?: boolean;
  /** Zonas dañadas a marcar sobre el vehículo */
  zonas?: string[];
  /** Si está, las zonas se pueden tocar para marcarlas o desmarcarlas */
  onZona?: (id: string) => void;
  className?: string;
}

/** Bien asegurado visto desde arriba. Es decorativo: el nombre siempre va escrito al lado. */
export default function DibujoBien({ tipo, modelo, sinDatos = false, zonas = [], onZona, className }: Props) {
  const idRecorte = useId();
  const camioneta = esCamioneta(modelo);
  const esVehiculo = tipo === TipoBien.AUTOMOTOR;
  const zonasVisibles = esVehiculo ? ZONAS.filter((z) => onZona || zonas.includes(z.id)) : [];

  return (
    <svg aria-hidden="true" viewBox="30 20 850 380" className={cn('block h-auto w-full', className)}>
      {esVehiculo && <Vehiculo camioneta={camioneta} sinDatos={sinDatos} />}
      {tipo === TipoBien.HOGAR && <Casa />}
      {tipo === TipoBien.VIDA && <Paraguas />}
      {tipo === TipoBien.OTRO && <Caja />}
      {zonasVisibles.length > 0 && (
        <>
          <clipPath id={idRecorte}><path d={camioneta ? CAMIONETA : AUTO} /></clipPath>
          <g clipPath={`url(#${idRecorte})`}>
            {zonasVisibles.map((z) => {
              const marcada = zonas.includes(z.id);
              return (
                <rect key={z.id} x={z.x} y={z.y} width={z.ancho} height={z.alto}
                  onClick={onZona && (() => onZona(z.id))}
                  className={onZona && cn('cursor-pointer', !marcada && 'hover:[fill-opacity:.25]')}
                  fill="#e5401a" fillOpacity={marcada ? .72 : 0}
                  stroke="#50575e" strokeOpacity={onZona ? .6 : 0} strokeWidth="1.5" strokeDasharray="5 5">
                  <title>{z.nombre}</title>
                </rect>
              );
            })}
          </g>
        </>
      )}
    </svg>
  );
}
