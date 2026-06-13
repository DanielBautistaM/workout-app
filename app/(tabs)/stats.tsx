import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ChevronDown, ChevronUp, Medal, Weight } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { e1rm } from '../../lib/types';
import { C } from '../../lib/theme';
import StatsLineChart, { ChartPoint } from '../../components/StatsLineChart';
import VolumeBar from '../../components/VolumeBar';
import ActivityGrid from '../../components/ActivityGrid';

// ─── Types ────────────────────────────────────────────────────────────────────
type SetRow = {
  exercise_id: string; weight: number; reps: number;
  exercises: { name: string; category: string };
  workout_logs: { completed_at: string };
};
type Tab = 'strength' | 'volume';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const dayOf = (iso: string) => iso.slice(0, 10);

const thisMonthStart = () => {
  const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d.toISOString().slice(0, 10);
};

// ─── Screen ───────────────────────────────────────────────────────────────────
export default function Stats() {
  const [rows, setRows] = useState<SetRow[]>([]);
  const [tab, setTab] = useState<Tab>('strength');
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useFocusEffect(useCallback(() => {
    supabase
      .from('set_logs')
      .select('exercise_id, weight, reps, exercises!inner(name, category), workout_logs!inner(completed_at)')
      .not('workout_logs.completed_at', 'is', null)
      .then(({ data }) => setRows((data as unknown as SetRow[]) ?? []));
  }, []));

  // ── Exercise list (only those with logged data) ───────────────────────────
  const exerciseList = useMemo(() => {
    const m = new Map<string, { name: string; category: string; count: number }>();
    for (const r of rows) {
      const ex = m.get(r.exercise_id) ?? { name: r.exercises.name, category: r.exercises.category, count: 0 };
      ex.count++;
      m.set(r.exercise_id, ex);
    }
    return [...m.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [rows]);

  const selectedId = exerciseId ?? exerciseList[0]?.[0] ?? null;
  const selectedEx = exerciseList.find(([id]) => id === selectedId)?.[1];

  // ── Tab 1: 1RM trend ─────────────────────────────────────────────────────
  const oneRmPoints = useMemo((): ChartPoint[] => {
    if (!selectedId) return [];
    const byDay = new Map<string, number>();
    for (const r of rows) {
      if (r.exercise_id !== selectedId) continue;
      const d = dayOf(r.workout_logs.completed_at);
      const v = e1rm(r.weight, r.reps);
      byDay.set(d, Math.max(byDay.get(d) ?? 0, v));
    }
    return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))
      .map(([date, value]) => ({ date, value: Math.round(value * 10) / 10 }));
  }, [rows, selectedId]);

  // ── Tab 1: PR cards ───────────────────────────────────────────────────────
  const prs = useMemo(() => {
    if (!selectedId) return { maxWeight: 0, bestVolumeSet: 0 };
    let maxWeight = 0, bestVolumeSet = 0;
    for (const r of rows) {
      if (r.exercise_id !== selectedId) continue;
      if (r.weight > maxWeight) maxWeight = r.weight;
      const vol = r.weight * r.reps;
      if (vol > bestVolumeSet) bestVolumeSet = vol;
    }
    return { maxWeight, bestVolumeSet };
  }, [rows, selectedId]);

  // ── Tab 2: Volume distribution (this month) ───────────────────────────────
  const volumeSplit = useMemo(() => {
    const monthStart = thisMonthStart();
    const totals: Record<string, number> = { Push: 0, Pull: 0, Legs: 0 };
    for (const r of rows) {
      if (dayOf(r.workout_logs.completed_at) < monthStart) continue;
      const cat = r.exercises.category;
      if (cat in totals) totals[cat] += r.weight * r.reps;
    }
    return totals;
  }, [rows]);

  // ── Tab 2: Activity grid ──────────────────────────────────────────────────
  const workoutDays = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows) s.add(dayOf(r.workout_logs.completed_at));
    return s;
  }, [rows]);

  const hasData = rows.length > 0;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      {/* Tab selector */}
      <View style={s.tabs}>
        {(['strength', 'volume'] as Tab[]).map(t => (
          <Pressable key={t} style={[s.tabBtn, tab === t && s.tabActive]} onPress={() => setTab(t)}>
            <Text style={[s.tabText, tab === t && s.tabTextActive]}>
              {t === 'strength' ? 'Fuerza' : 'Volumen'}
            </Text>
          </Pressable>
        ))}
      </View>

      {!hasData && (
        <View style={s.emptyState}>
          <Text style={s.emptyText}>Completa tu primer entrenamiento{'\n'}para ver estadísticas</Text>
        </View>
      )}

      {/* ── TAB 1: Fuerza ─────────────────────────────────── */}
      {tab === 'strength' && hasData && (
        <>
          {/* Exercise picker */}
          <Pressable style={s.picker} onPress={() => setPickerOpen(o => !o)}>
            <View style={{ flex: 1 }}>
              <Text style={s.pickerLabel} numberOfLines={1}>{selectedEx?.name ?? '–'}</Text>
              <Text style={s.pickerSub}>{selectedEx?.category ?? ''}</Text>
            </View>
            {pickerOpen
              ? <ChevronUp color={C.dim} size={18} />
              : <ChevronDown color={C.dim} size={18} />}
          </Pressable>

          {pickerOpen && (
            <View style={s.dropdown}>
              <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {exerciseList.map(([id, ex]) => (
                  <Pressable key={id} style={[s.dropItem, id === selectedId && s.dropItemActive]}
                    onPress={() => { setExerciseId(id); setPickerOpen(false); }}>
                    <Text style={[s.dropName, id === selectedId && { color: C.accent }]} numberOfLines={1}>
                      {ex.name}
                    </Text>
                    <Text style={s.dropCat}>{ex.category}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          {/* 1RM chart */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Curva de 1RM estimado</Text>
            <StatsLineChart points={oneRmPoints} unit="kg" />
          </View>

          {/* PR cards */}
          <View style={s.prRow}>
            <View style={[s.prCard, { flex: 1 }]}>
              <Weight color={C.accent} size={20} />
              <Text style={s.prValue}>{prs.maxWeight} kg</Text>
              <Text style={s.prLabel}>Peso Máximo</Text>
            </View>
            <View style={[s.prCard, { flex: 1 }]}>
              <Medal color={C.accent} size={20} />
              <Text style={s.prValue}>{prs.bestVolumeSet} kg</Text>
              <Text style={s.prLabel}>Mejor Volumen</Text>
              <Text style={s.prSub}>(peso × reps)</Text>
            </View>
          </View>
        </>
      )}

      {/* ── TAB 2: Volumen ────────────────────────────────── */}
      {tab === 'volume' && hasData && (
        <>
          <View style={s.card}>
            <Text style={s.cardTitle}>Distribución de volumen mensual</Text>
            <VolumeBar segments={[
              { label: 'Push', value: volumeSplit.Push, color: C.accent },
              { label: 'Pull', value: volumeSplit.Pull, color: '#4F8EF7' },
              { label: 'Legs', value: volumeSplit.Legs, color: C.amber },
            ]} />
          </View>

          <View style={s.card}>
            <ActivityGrid workoutDays={workoutDays} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  tabs: {
    flexDirection: 'row', backgroundColor: C.card,
    borderRadius: 12, padding: 4, gap: 4,
  },
  tabBtn: { flex: 1, paddingVertical: 11, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: C.accent },
  tabText: { color: C.dim, fontWeight: '700', fontSize: 14 },
  tabTextActive: { color: '#000', fontWeight: '800' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { color: C.dim, textAlign: 'center', lineHeight: 22 },
  picker: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  pickerLabel: { color: C.text, fontSize: 15, fontWeight: '700' },
  pickerSub: { color: C.dim, fontSize: 12, marginTop: 2 },
  dropdown: {
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 14,
    overflow: 'hidden', marginTop: -8,
  },
  dropItem: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dropItemActive: { backgroundColor: C.accentDim },
  dropName: { color: C.text, fontSize: 14, flex: 1 },
  dropCat: { color: C.dim, fontSize: 12, marginLeft: 8 },
  card: {
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1,
    borderRadius: 16, padding: 16, gap: 12,
  },
  cardTitle: { color: C.dim, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.5 },
  prRow: { flexDirection: 'row', gap: 12 },
  prCard: {
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1,
    borderRadius: 16, padding: 16, alignItems: 'center', gap: 6,
  },
  prValue: { color: C.text, fontSize: 24, fontWeight: '800' },
  prLabel: { color: C.dim, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  prSub: { color: C.border, fontSize: 11, textAlign: 'center' },
});
