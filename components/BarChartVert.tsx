import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { C } from '../lib/theme';

export type Bar = { label: string; value: number; highlight?: boolean };

const H = 164;
const PAD_T = 26;
const PAD_B = 26;
const PAD_H = 2;
const GAP = 5;

function fmt(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
  return String(Math.round(v));
}

export default function BarChartVert({ bars }: { bars: Bar[] }) {
  const [w, setW] = useState(0);
  if (bars.length === 0) return null;

  const maxV = Math.max(...bars.map(b => b.value), 1);
  const iw = Math.max(w - PAD_H * 2, 1);
  const barW = Math.max((iw - GAP * (bars.length - 1)) / bars.length, 1);
  const ih = H - PAD_T - PAD_B;

  const bx = (i: number) => PAD_H + i * (barW + GAP);
  const bh = (v: number) => Math.max((v / maxV) * ih, v > 0 ? 3 : 1);
  const by = (v: number) => PAD_T + ih - bh(v);

  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={H}>
          {bars.flatMap((bar, i) => {
            const h = bh(bar.value);
            const y = by(bar.value);
            const x = bx(i);
            const fillColor = bar.value === 0
              ? C.border
              : bar.highlight
                ? C.accent
                : C.accent + '66';
            const elems = [
              <Rect
                key={`r${i}`}
                x={x} y={y}
                width={barW} height={h}
                rx={3} ry={3}
                fill={fillColor}
              />,
              <SvgText
                key={`l${i}`}
                x={x + barW / 2} y={H - 8}
                fill={bar.highlight ? C.text : C.dim}
                fontSize={8} textAnchor="middle"
                fontWeight={bar.highlight ? '700' : '400'}
              >
                {bar.label}
              </SvgText>,
            ];
            if (bar.value > 0) {
              elems.splice(1, 0,
                <SvgText
                  key={`v${i}`}
                  x={x + barW / 2} y={y - 5}
                  fill={bar.highlight ? C.accent : C.dim}
                  fontSize={7.5} textAnchor="middle"
                  fontWeight={bar.highlight ? '800' : '600'}
                >
                  {fmt(bar.value)}
                </SvgText>
              );
            }
            return elems;
          })}
        </Svg>
      )}
    </View>
  );
}
