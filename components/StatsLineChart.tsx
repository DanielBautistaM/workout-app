import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { C } from '../lib/theme';

export type ChartPoint = { date: string; value: number };

const H = 210;
const PAD = { top: 24, right: 16, bottom: 36, left: 46 };

const fmtShort = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

export default function StatsLineChart({ points, unit = 'kg' }: { points: ChartPoint[]; unit?: string }) {
  const [w, setW] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <View style={s.empty}>
        <Text style={s.emptyText}>Sin datos todavía</Text>
      </View>
    );
  }

  if (points.length === 1) {
    return (
      <View style={s.single}>
        <Text style={s.singleVal}>{points[0].value.toFixed(1)}</Text>
        <Text style={s.singleSub}>{unit}  ·  {fmtShort(points[0].date)}</Text>
      </View>
    );
  }

  const vals = points.map(p => p.value);
  const minV = Math.min(...vals), maxV = Math.max(...vals);
  const range = maxV - minV || 1;
  const iw = w - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const px = (i: number) => PAD.left + (i / (points.length - 1)) * iw;
  const py = (v: number) => PAD.top + ih * (1 - (v - minV) / range);
  const minI = vals.indexOf(minV), maxI = vals.indexOf(maxV);

  // Smooth cubic bezier: control points at horizontal midpoint
  const linePath = points.reduce((acc, pt, i) => {
    if (i === 0) return `M${px(i)},${py(pt.value)}`;
    const cpx = (px(i - 1) + px(i)) / 2;
    return `${acc} C${cpx},${py(points[i - 1].value)} ${cpx},${py(pt.value)} ${px(i)},${py(pt.value)}`;
  }, '');

  const fillPath = `${linePath} L${px(points.length - 1)},${PAD.top + ih} L${PAD.left},${PAD.top + ih} Z`;

  const ticks = [minV, minV + range / 2, maxV];
  const labelX = (i: number, total: number, canvasW: number) => {
    const raw = px(i);
    if (i === 0) return Math.max(PAD.left, raw);
    if (i === total - 1) return Math.min(canvasW - PAD.right, raw);
    return raw;
  };

  const apt = active !== null ? points[active] : null;

  return (
    <View>
      <View onLayout={e => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Svg width={w} height={H}>
            <Defs>
              <LinearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={C.accent} stopOpacity="0.22" />
                <Stop offset="100%" stopColor={C.accent} stopOpacity="0" />
              </LinearGradient>
            </Defs>

            {/* Dotted gridlines + Y labels */}
            {ticks.map((t, i) => (
              <Line key={i} x1={PAD.left} y1={py(t)} x2={w - PAD.right} y2={py(t)}
                stroke={C.border} strokeWidth={1} strokeDasharray="3 6" />
            ))}
            {ticks.map((t, i) => (
              <SvgText key={`yl${i}`} x={PAD.left - 6} y={py(t) + 4}
                fill={C.dim} fontSize={10} textAnchor="end" fontWeight="600">
                {Math.round(t)}
              </SvgText>
            ))}

            {/* Gradient fill */}
            <Path d={fillPath} fill="url(#grad)" />

            {/* Main line */}
            <Path d={linePath} stroke={C.accent} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />

            {/* Min marker */}
            <Circle cx={px(minI)} cy={py(minV)} r={5} fill={C.red} />
            <SvgText x={px(minI)} y={py(minV) + 15} fill={C.red} fontSize={9} textAnchor="middle" fontWeight="700">
              {Math.round(minV)}
            </SvgText>

            {/* Max marker */}
            <Circle cx={px(maxI)} cy={py(maxV)} r={6} fill={C.accent} />
            <SvgText x={px(maxI)} y={py(maxV) - 10} fill={C.accent} fontSize={9} textAnchor="middle" fontWeight="800">
              PR {Math.round(maxV)}
            </SvgText>

            {/* Touchable dots */}
            {points.map((pt, i) => (
              i !== minI && i !== maxI ? (
                <Circle key={i} cx={px(i)} cy={py(pt.value)} r={active === i ? 6 : 3.5}
                  fill={active === i ? C.accent : C.bg} stroke={C.accent} strokeWidth={active === i ? 0 : 1.5}
                  onPress={() => setActive(active === i ? null : i)} />
              ) : null
            ))}

            {/* X axis: first + last date */}
            <SvgText x={labelX(0, points.length, w)} y={H - 8}
              fill={C.dim} fontSize={10} textAnchor="start">{fmtShort(points[0].date)}</SvgText>
            <SvgText x={labelX(points.length - 1, points.length, w)} y={H - 8}
              fill={C.dim} fontSize={10} textAnchor="end">{fmtShort(points[points.length - 1].date)}</SvgText>
          </Svg>
        )}
      </View>

      {/* Active point tooltip */}
      {apt && (
        <Pressable style={s.tooltip} onPress={() => setActive(null)}>
          <Text style={s.tooltipVal}>{apt.value.toFixed(1)} {unit}</Text>
          <Text style={s.tooltipDate}>{fmtShort(apt.date)}</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  empty: { height: 100, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: C.dim, fontSize: 14 },
  single: { height: 100, alignItems: 'center', justifyContent: 'center', gap: 4 },
  singleVal: { color: C.accent, fontSize: 36, fontWeight: '800' },
  singleSub: { color: C.dim, fontSize: 13 },
  tooltip: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10,
    paddingVertical: 6,
  },
  tooltipVal: { color: C.accent, fontWeight: '800', fontSize: 15 },
  tooltipDate: { color: C.dim, fontSize: 13 },
});
