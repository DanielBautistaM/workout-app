import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { C } from '../lib/theme';

const DAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export default function ActivityGrid({ workoutDays }: { workoutDays: Set<string> }) {
  const { width } = useWindowDimensions();
  const CELL = Math.floor((width - 32 - 6 * 4) / 7); // 32px screen padding, 6 gaps of 4px

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay(); // 0 = Sun
  const offset = (firstDow + 6) % 7; // shift to Mon-start

  // Pad the beginning with nulls, then fill the month days
  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isoFor = (day: number) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const todayIso = now.toISOString().slice(0, 10);
  const monthName = now.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });

  return (
    <View style={s.wrap}>
      <Text style={s.month}>{monthName.charAt(0).toUpperCase() + monthName.slice(1)}</Text>
      <View style={s.headers}>
        {DAY_LABELS.map(d => (
          <Text key={d} style={[s.dayH, { width: CELL }]}>{d}</Text>
        ))}
      </View>
      <View style={s.grid}>
        {cells.map((day, i) => {
          const iso = day ? isoFor(day) : null;
          const active = iso ? workoutDays.has(iso) : false;
          const isToday = iso === todayIso;
          return (
            <View key={i} style={[
              s.cell,
              { width: CELL, height: CELL },
              day === null && s.cellGhost,
              active && s.cellActive,
              isToday && !active && s.cellToday,
            ]}>
              {day !== null && (
                <Text style={[s.dayNum, active && s.dayNumActive, isToday && !active && s.dayNumToday]}>
                  {day}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8 },
  month: { color: C.text, fontWeight: '700', fontSize: 14, textTransform: 'capitalize', marginBottom: 2 },
  headers: { flexDirection: 'row', gap: 4 },
  dayH: { textAlign: 'center', color: C.dim, fontSize: 11, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cell: {
    borderRadius: 8, backgroundColor: C.card,
    borderWidth: 1, borderColor: C.border,
    alignItems: 'center', justifyContent: 'center',
  },
  cellGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  cellActive: { backgroundColor: C.accentDim, borderColor: C.accent },
  cellToday: { borderColor: C.dim },
  dayNum: { color: C.dim, fontSize: 12, fontWeight: '600' },
  dayNumActive: { color: C.accent, fontWeight: '800' },
  dayNumToday: { color: C.text, fontWeight: '700' },
});
