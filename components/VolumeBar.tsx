import { StyleSheet, Text, View } from 'react-native';
import { C } from '../lib/theme';

type Segment = { label: string; value: number; color: string };

export default function VolumeBar({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((s, g) => s + g.value, 0);
  if (total === 0) return <Text style={s.empty}>Sin datos este mes</Text>;

  return (
    <View style={s.wrap}>
      <View style={s.bar}>
        {segments.map((seg, i) => {
          if (seg.value === 0) return null;
          const pct = seg.value / total;
          return (
            <View key={i} style={[s.seg, {
              flex: pct,
              backgroundColor: seg.color,
              borderTopLeftRadius: i === 0 ? 999 : 0,
              borderBottomLeftRadius: i === 0 ? 999 : 0,
              borderTopRightRadius: i === segments.length - 1 ? 999 : 0,
              borderBottomRightRadius: i === segments.length - 1 ? 999 : 0,
            }]} />
          );
        })}
      </View>
      <View style={s.legend}>
        {segments.map((seg, i) => (
          <View key={i} style={s.legendItem}>
            <View style={[s.dot, { backgroundColor: seg.color }]} />
            <View>
              <Text style={s.legendLabel}>{seg.label}</Text>
              <Text style={[s.legendPct, { color: seg.color }]}>
                {total > 0 ? Math.round((seg.value / total) * 100) : 0}%
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 14 },
  bar: { height: 16, flexDirection: 'row', borderRadius: 999, overflow: 'hidden', backgroundColor: C.border },
  seg: {},
  legend: { flexDirection: 'row', justifyContent: 'space-around' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 999 },
  legendLabel: { color: C.dim, fontSize: 12, fontWeight: '600' },
  legendPct: { fontWeight: '800', fontSize: 16 },
  empty: { color: C.dim, textAlign: 'center', paddingVertical: 16 },
});
