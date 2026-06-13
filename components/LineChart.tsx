import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Path, Line as SvgLine, Text as SvgText } from 'react-native-svg';
import { C } from '../lib/theme';

export type Point = { date: string; value: number };
const H = 220;
const PAD = { top: 16, right: 12, bottom: 28, left: 40 };

export default function LineChart({ points, unit = 'kg' }: { points: Point[]; unit?: string }) {
  const [width, setWidth] = useState(0);
  if (points.length < 2) {
    return <Text style={{ color: C.dim, textAlign: 'center', paddingVertical: 40 }}>Necesitas al menos 2 sesiones para ver progreso.</Text>;
  }

  const vals = points.map(p => p.value);
  const min = Math.min(...vals), max = Math.max(...vals);
  const range = max - min || 1;
  const iw = width - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / (points.length - 1)) * iw;
  const y = (v: number) => PAD.top + ih - ((v - min) / range) * ih;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');
  const ticks = [min, (min + max) / 2, max];
  const short = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={H}>
          {ticks.map(t => (
            <SvgLine key={t} x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={C.border} strokeWidth={1} />
          ))}
          {ticks.map(t => (
            <SvgText key={`l${t}`} x={PAD.left - 6} y={y(t) + 4} fill={C.dim} fontSize={11} textAnchor="end">
              {Math.round(t)}
            </SvgText>
          ))}
          <Path d={path} stroke={C.accent} strokeWidth={2.5} fill="none" />
          {points.map((p, i) => <Circle key={i} cx={x(i)} cy={y(p.value)} r={4} fill={C.accent} />)}
          <SvgText x={PAD.left} y={H - 8} fill={C.dim} fontSize={11}>{short(points[0].date)}</SvgText>
          <SvgText x={width - PAD.right} y={H - 8} fill={C.dim} fontSize={11} textAnchor="end">
            {short(points[points.length - 1].date)}
          </SvgText>
        </Svg>
      )}
      <Text style={{ color: C.dim, fontSize: 12, textAlign: 'center' }}>{unit}</Text>
    </View>
  );
}
