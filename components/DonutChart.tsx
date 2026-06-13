import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { StyleSheet, Text, View } from 'react-native';
import { C } from '../lib/theme';

export type DonutSlice = { label: string; value: number; color: string };

const OUTER = 62;
const INNER = 40;
const GAP = 0.02; // radians gap between slices

function polarXY(angle: number, r: number, cx: number, cy: number) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

function arcPath(start: number, end: number, cx: number, cy: number): string {
  const p1 = polarXY(start, OUTER, cx, cy);
  const p2 = polarXY(end, OUTER, cx, cy);
  const p3 = polarXY(end, INNER, cx, cy);
  const p4 = polarXY(start, INNER, cx, cy);
  const large = end - start > Math.PI ? 1 : 0;
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${OUTER} ${OUTER} 0 ${large} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${INNER} ${INNER} 0 ${large} 0 ${p4.x} ${p4.y}`,
    `Z`,
  ].join(' ');
}

function fmt(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
  return String(Math.round(v));
}

export default function DonutChart({ slices, size = 148 }: { slices: DonutSlice[]; size?: number }) {
  const total = slices.reduce((s, sl) => s + sl.value, 0);
  const cx = size / 2;
  const cy = size / 2;
  const nonZero = slices.filter(sl => sl.value > 0);

  const renderSvgContent = () => {
    if (total === 0 || nonZero.length === 0) {
      return (
        <>
          <Circle cx={cx} cy={cy} r={OUTER} fill={C.border} />
          <Circle cx={cx} cy={cy} r={INNER} fill={C.card} />
        </>
      );
    }

    if (nonZero.length === 1) {
      return (
        <>
          <Circle cx={cx} cy={cy} r={OUTER} fill={nonZero[0].color} />
          <Circle cx={cx} cy={cy} r={INNER} fill={C.card} />
        </>
      );
    }

    let angle = -Math.PI / 2;
    return slices
      .filter(sl => sl.value > 0)
      .map((sl, i) => {
        const sweep = (sl.value / total) * 2 * Math.PI;
        const start = angle;
        const end = angle + sweep - GAP;
        angle += sweep;
        return <Path key={i} d={arcPath(start, end, cx, cy)} fill={sl.color} />;
      });
  };

  const pcts = slices.map(sl => (total > 0 ? Math.round((sl.value / total) * 100) : 0));

  return (
    <View style={s.wrap}>
      <Svg width={size} height={size}>
        {renderSvgContent()}
        <SvgText x={cx} y={cy - 7} textAnchor="middle" fill={C.text} fontSize={16} fontWeight="800">
          {fmt(total)}
        </SvgText>
        <SvgText x={cx} y={cy + 11} textAnchor="middle" fill={C.dim} fontSize={10}>
          kg vol
        </SvgText>
      </Svg>

      <View style={s.legend}>
        {slices.map((sl, i) => (
          <View key={sl.label} style={s.legendRow}>
            <View style={[s.dot, { backgroundColor: sl.color }]} />
            <Text style={s.legendLabel}>{sl.label}</Text>
            <Text style={[s.legendPct, { color: total > 0 ? sl.color : C.dim }]}>
              {pcts[i]}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  legend: { flex: 1, gap: 10 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 999 },
  legendLabel: { color: C.dim, fontSize: 13, flex: 1 },
  legendPct: { fontSize: 16, fontWeight: '800' },
});
