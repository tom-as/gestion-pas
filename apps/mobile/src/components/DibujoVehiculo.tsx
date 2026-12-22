import React, { useId } from 'react';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ZONAS } from '../lib/zonas';
import { colors } from '../theme/tokens';

/* Mismos contornos que la web (DibujoBien.tsx), con el frente hacia arriba */
const AUTO = 'M70 210C70 140 95 106 170 97C260 85 620 83 740 92C812 98 838 132 840 210C838 288 812 322 740 328C620 337 260 335 170 323C95 314 70 280 70 210Z';
const CAMIONETA = 'M72 210C72 128 92 100 160 95C280 86 690 86 812 92C836 94 842 104 842 124V296C842 316 836 326 812 328C690 334 280 334 160 325C92 320 72 292 72 210Z';
const PARABRISAS = 'M288 128C258 164 258 256 288 292L358 270C344 236 344 184 358 150Z';
const LUNETA = 'M616 152C630 186 630 234 616 268L688 290C714 250 714 170 688 130Z';
const MODELOS_CAMIONETA = /ranger|hilux|amarok|s-?10|toro|frontier|strada|saveiro|maverick|oroch|alaskan|montana|l200|ram|f-?150|f-?100/i;

function Costado({ camioneta, vidrio }: { camioneta: boolean; vidrio: string }) {
  return (
    <>
      <Path fill={vidrio} d={camioneta
        ? 'M306 122C380 114 440 113 512 116L500 140C450 138 410 139 362 143Z'
        : 'M306 122C410 111 560 111 676 125L612 143C530 139 440 139 362 143Z'} />
      <Path stroke="#dfe3e6" strokeWidth={7} d={camioneta ? 'M470 112L474 141' : 'M470 112L474 141M590 116L578 142'} />
      <Path fill="none" stroke="#8d959c" strokeWidth={1.6} d={camioneta
        ? 'M296 92C292 104 296 116 304 122M470 86V112M520 88V116'
        : 'M296 92C292 104 296 116 304 122M470 86V112M612 86C622 98 618 110 604 118'} />
      <Path d={camioneta ? 'M398 99h26' : 'M398 99h26M536 99h26'} stroke="#8d959c" strokeWidth={4} strokeLinecap="round" />
      <Path d="M318 92C312 72 326 60 344 62C352 64 350 78 342 90Z" fill="#eceef0" stroke="#8d959c" strokeWidth={1.5} />
      <Path d="M84 156C92 126 112 110 146 104C140 122 118 140 84 156Z" fill="#fff" stroke="#9aa2a8" strokeWidth={1.5} />
      <Path d="M96 146C104 130 118 118 134 112" stroke="#7f8a93" strokeWidth={3} fill="none" />
      <Path fill="#a3262a" d={camioneta ? 'M842 100V126L830 124V98Z' : 'M836 160C830 128 812 110 778 104C784 124 806 144 836 160Z'} />
    </>
  );
}

interface Props {
  modelo?: string | null;
  /** Vehículo sin marca ni modelo: solo el contorno punteado */
  sinDatos?: boolean;
  zonas?: string[];
  ancho: number;
}

/** Vehículo asegurado visto desde arriba con las zonas dañadas. Es decorativo: las zonas van escritas al lado. */
export default function DibujoVehiculo({ modelo, sinDatos = false, zonas = [], ancho }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const camioneta = !!modelo && MODELOS_CAMIONETA.test(modelo);
  const contorno = camioneta ? CAMIONETA : AUTO;
  const chapa = `url(#chapa${id})`;
  const vidrio = `url(#vidrio${id})`;

  return (
    <Svg width={ancho} height={(ancho * 840) / 340} viewBox="55 40 340 840" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={`chapa${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#b9bfc4" /><Stop offset="0.16" stopColor="#f4f5f6" /><Stop offset="0.5" stopColor="#ffffff" />
          <Stop offset="0.84" stopColor="#e6e9eb" /><Stop offset="1" stopColor="#9ea6ac" />
        </LinearGradient>
        <LinearGradient id={`vidrio${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#4a555e" /><Stop offset="0.5" stopColor="#1d242a" /><Stop offset="1" stopColor="#2f3940" />
        </LinearGradient>
        <ClipPath id={`borde${id}`}><Path d={contorno} /></ClipPath>
      </Defs>
      <G transform="matrix(0 1 1 0 15 0)">
        {sinDatos ? (
          <G fill="none" stroke={colors.mut} strokeWidth={3} strokeDasharray="14 10">
            <Path d={contorno} strokeWidth={4} /><Path d={PARABRISAS} /><Path d={LUNETA} />
          </G>
        ) : (
          <>
            {[[150, 84], [150, 316], [664, 80], [664, 320]].map(([x, y]) => (
              <Rect key={`${x}-${y}`} x={x} y={y} width={92} height={20} rx={8} fill="#1a1e21" />
            ))}
            <Path d={contorno} fill={chapa} stroke="#8d959c" strokeWidth={1.5} />
            <Path d="M118 152C170 138 230 134 284 136M118 268C170 282 230 286 284 284M100 176C94 198 94 222 100 244" fill="none" stroke="#aab1b7" strokeWidth={2} />
            <Path d={PARABRISAS} fill={vidrio} />
            {camioneta ? (
              <>
                <Rect x={358} y={146} width={128} height={128} rx={14} fill="#f7f8f9" stroke="#b9c0c5" strokeWidth={1.5} />
                <Path d="M486 152H514V268H486Z" fill={vidrio} />
                <Rect x={534} y={118} width={284} height={184} rx={8} fill="#2a3137" />
                <Path d={Array.from({ length: 10 }, (_, i) => `M546 ${136 + i * 18}H806`).join('')} stroke="#46505a" strokeWidth={4} />
              </>
            ) : (
              <>
                <Rect x={358} y={148} width={256} height={124} rx={22} fill="#f7f8f9" stroke="#b9c0c5" strokeWidth={1.5} />
                <Path d="M392 176H590M392 244H590" stroke="#d3d8dc" strokeWidth={3} />
                <Path d={LUNETA} fill={vidrio} />
                <Path d="M722 122C742 172 742 248 722 298" fill="none" stroke="#aab1b7" strokeWidth={2} />
              </>
            )}
            <Costado camioneta={camioneta} vidrio={vidrio} />
            <G transform="matrix(1 0 0 -1 0 420)"><Costado camioneta={camioneta} vidrio={vidrio} /></G>
          </>
        )}
        <G clipPath={`url(#borde${id})`}>
          {ZONAS.filter((z) => zonas.includes(z.id)).map((z) => (
            <Rect key={z.id} x={z.x} y={z.y} width={z.ancho} height={z.alto} fill={colors.senal} fillOpacity={0.72} />
          ))}
        </G>
      </G>
    </Svg>
  );
}
