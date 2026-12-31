import type { CSSProperties, ReactNode } from 'react';
import type { MythId } from '../engine/mythPractice';

// The engraved ornament behind each name is built from separate moving parts.
// Geometry is in the local square, so a paired reveal can shrink with the card.
const spin = (n: number, item: (i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i} transform={'rotate(' + 360 * i / n + ')'}>{item(i)}</g>);
const wait = (i: number) => ({ '--i': i } as CSSProperties);
const star = 'M0 -10 L2 -2 L9 0 L2 2 L0 10 L-2 2 L-9 0 L-2 -2 Z';
const feather = 'M0 0 Q-8 -17 -31 -18 Q-23 -25 -19 -26 L-35 -27 Q-46 -34 -47 -63 Q-26 -61 -18 -48 L-15 -35 L-11 -43 Q2 -25 0 0Z';

function Engraving({ hero }: { hero: MythId }) {
  switch (hero) {
    case 'shen_diaochan':
      return <>
        <g className="turn-back">{spin(8, i => <g transform="translate(0 -74)">
          <circle r="10" /><path className="foil" d={'M0 -8 A8 8 0 1 0 0 8 Q' + (i - 4) * 4 + ' 0 0 -8Z'} />
        </g>)}</g>
        <circle className="moonrise" r="47" strokeWidth="2.8" />
        <path className="foil" d="M22 -41 A47 47 0 1 0 44 16 A42 42 0 0 1 22 -41" />
        <path d={star} transform="translate(9 -12) scale(2)" className="spark-white" />
      </>;
    case 'mo_diaochan':
      return <>
        <g className="shards">{spin(8, i => <path className="split" style={wait(i)} fill="currentColor" fillOpacity=".14"
          d={i % 2 ? 'M0 -5 -19 -16 -28 -73 11 -78 30 -69 7 -37Z' : 'M4 -6 -28 -66 12 -77 27 -71 15 -45 26 -37Z'} />)}</g>
        <path className="foil" d="M0 -45 C-5 -25 -29 -8 -29 11 A29 29 0 0 0 29 11 C29 -6 5 -28 0 -45 Z" />
        <path d="M-20 5Q-19 28 0 31" stroke="white" strokeWidth="3" />
      </>;
    case 'shen_zhaoyun':
      return <>
        {spin(7, i => <g className="plunge" style={wait(i)}>
          <path className="foil" d="M0 -100 -9 -59 0 -64 9 -59Z M-10 -52 0 -58 10 -52 0 -49Z" />
          <path d="M0 -52V-12 M0 -58Q-18 -40 -11 -27 M0 -57Q22 -50 27 -72" strokeWidth="2.5" />
        </g>)}
        <path className="spark-white" d="M22 -47 -22 5 -4 4 -19 46 27 -9 8 -6Z" />
      </>;
    case 'mo_zhaoyun':
      return <>
        {[-1, 1].map(sign => <g key={sign} transform={'scale(' + sign + ' 1)'}>
          <path className="maw" d="M0 -35 Q25 -66 24 -97 L40 -70 61 -81 39 -43 72 -58 49 -20 61 -11 46 12 62 34 24 23 10 56 8 24 0 17Z" />
          <path className="foil" d="M9 4 19 -18 53 -25 32 -9Z M24 33 38 28 21 74Z M13 33 18 43 8 60Z" />
          <path d="M9 -20 28 -32 19 -34 40 -62" strokeWidth="3" />
        </g>)}
        <path className="spark-white" d={star} transform="translate(0 -26) scale(.9 1.9)" />
      </>;
    case 'shen_lubu':
      return <>
        {spin(6, i => <g className="plunge" style={wait(i)}>
          <path className="foil" d="M0 -99 -7 -70 -3 -47 -3 -20 3 -20 3 -47 7 -70Z" />
          <path d="M0 -67 Q-17 -52 -24 -86 Q-30 -53 -3 -55 M0 -67 Q17 -52 24 -86 Q30 -53 3 -55" strokeWidth="3.4" />
        </g>)}
        <circle r="24" strokeWidth="4" /><circle r="14" className="spark-white" />
      </>;
    case 'mo_lubu':
      return <>
        <g className="turn-back">{spin(9, i => <path className="burn" style={wait(i)}
          d="M-5 -17 Q-30 -47 0 -96 C-2 -51 35 -61 8 -27 L4 -65 Q-9 -42 -5 -17Z" />)}</g>
        <path className="foil" d="M0 58Q-59 43 -32 -19L-19 5Q12 -33 -1 -62Q28 -48 25 -1L38 -27Q58 49 0 58Z" />
        <path d="M-2 58Q-24 47 8 -12 Q40 39 -2 58Z" className="spark-white" />
      </>;
    case 'shen_zhugeliang': {
      const stars = [[-70, -16], [-44, -37], [-21, -32], [4, -11], [36, -19], [64, 8], [30, 30]];
      return <>
        <g className="turn-back">{spin(8, i => [-68, -74, -80].map((y, k) =>
          <path key={y} d={'M-16 ' + y + (i & (1 << k) ? 'h13m6 0h13' : 'h32')} strokeWidth="3.8" />))}</g>
        <path className="draw-stars" d="M-70 -16 -44 -37 -21 -32 4 -11 36 -19 64 8 30 30 4 -11" strokeWidth="2" />
        {stars.map(([x, y], i) => <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
          <path d={star} className="spark-white shine" style={wait(i)} /></g>)}
      </>;
    }
    case 'mo_zhugeliang':
      return <>
        {[-2, -1, 0, 1, 2].map((n, i) => <g key={i} transform={'translate(' + n * 28 + ' 0)'}>
          <g className="thread" style={wait((i * 3) % 5)}>
            <path d={'M' + -n * 7 + ' -104 L0 ' + (n % 2 ? 18 : 2) + ' l-5 8 5 8 5 -8 -5 -8'} strokeWidth="2" />
            <path d={star} className="spark-white" transform={'translate(0 ' + (n % 2 ? -37 : -68) + ')'} />
          </g>
        </g>)}
        <path className="foil" d="M-55 9Q-30 52 -6 36L0 53 6 36Q30 52 55 9Q42 75 0 88Q-42 75 -55 9Z" />
        <path d="M-38 37 0 69 38 37" stroke="#140520" strokeWidth="3" />
      </>;
    case 'shen_zhenji':
      return <>
        <g className="turn-forward">{spin(3, () => <path className="ripple"
          d="M-67 34 C-101 -54 6 -107 43 -41 Q-5 -68 -8 -32 Q15 -50 26 -19 Q-29 -46 -30 3 Q-48 -37 -67 34Z" />)}</g>
        <path d="M0 -30 Q-44 31 0 31 Q44 31 0 -30" className="foil" />
      </>;
    case 'mo_zhenji':
      return <>
        <g className="turn-back">{spin(8, i => <path className="ripple" style={wait(i)}
          d="M-42 -89 C89 -83 66 50 -11 40 Q50 29 39 -20 Q42 -52 -42 -89Z" />)}</g>
        <circle r="34" fill="#150721" /><path className="foil" d="M15 -24A28 28 0 1 0 22 17 A22 22 0 0 1 15 -24Z" />
        <path className="spark-white" d={star} transform="translate(11 -4)" />
      </>;
    case 'shen_xiaoqiao':
      return <>
        {[-1, 1].map(sign => <g key={sign} transform={'scale(' + sign + ' 1)'}>
          <g className="wing">{[0, 1, 2, 3, 4].map(i => <path key={i} d={feather} className="ripple"
            transform={'translate(-4 8) rotate(' + (-i * 19 + 10) + ') scale(' + (1.37 - i * .115) + ')'} />)}</g>
          <path className="foil" d="M0 22 C-12 45 -57 40 -24 84 Q-31 56 0 58Z" />
        </g>)}
        <path className="spark-white" d="M0 87 C-4 28 -27 -12 -5 -36 L-8 -58 2 -45 18 -39 4 -35 C-8 -29 21 5 0 87Z" />
      </>;
    case 'mo_xiaoqiao':
      return <>
        {[-1, 1].map(sign => <g key={sign} transform={'scale(' + sign + ' 1)'}>
          <g className="butterfly">
            <path className="ripple" d="M-4 -5 Q-18 -67 -91 -69 C-77 -35 -86 -8 -38 0 Q-84 20 -49 47 L-58 86 Q-23 72 -22 48 Q-6 54 -4 -5Z" />
            <path className="foil" d="M-7 -3 Q-39 -39 -69 -49 Q-58 -14 -7 -3Z M-6 9 Q-63 18 -37 36 Q-20 40 -6 9Z" />
            <path d="M-2 -9 Q-3 -57 -26 -50 M-80 -60 -6 -1 -44 60" strokeWidth="1.9" />
          </g>
        </g>)}
        <path d={star} className="spark-white" transform="scale(.7 3.2)" />
      </>;
  }
}

export function MythCrest({ hero }: { hero: MythId }) {
  return <svg className="myth-crest" aria-hidden="true" viewBox="-110 -110 220 220"
    fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6">
    <g className="crest-rim">
      <circle r="94" strokeWidth=".9" />
      <circle r="88" strokeWidth="2.2" strokeDasharray="1 6.68" />
      <circle r="58" strokeOpacity=".43" />
      {spin(12, i => <path className={i % 3 ? 'foil' : 'spark-white'} transform="translate(0 -94)" d={star} />)}
    </g>
    <Engraving hero={hero} />
  </svg>;
}
