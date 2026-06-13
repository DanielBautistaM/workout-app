import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { e1rm } from '../../lib/types';
import { C } from '../../lib/theme';
import BarChartVert from '../../components/BarChartVert';
import DonutChart from '../../components/DonutChart';

// ─── Types ────────────────────────────────────────────────────────────────────
type Period = '7d' | '30d' | 'all';
type SetRow = {
  exercise_id: string; weight: number; reps: number;
  exercises: { name: string; category: string };
  workout_logs: { id: string; completed_at: string };
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const weekMonday = (iso: string): string => {
  const d = new Date(iso);
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return localDate(d);
};

const last8Weeks = (): string[] => {
  const now = new Date();
  const mon = new Date(now);
  mon.setDate(now.getDate() - (now.getDay() + 6) % 7);
  return Array.from({ length: 8 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() - (7 - i) * 7);
    return localDate(d);
  });
};

const weekLabel = (monday: string): string => {
  const [y, m, d] = monday.split('-').map(Number);
  return new Date(y, m - 1, d)
    .toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
    .replace(/\./g, '');
};

const fmtBig = (v: number): string => {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
  return String(Math.round(v));
};

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({ icon, label, value, accent }: {
  icon: string; label: string; value: string; accent?: boolean;
}) {
  return (
    <View style={k.card}>
      <Text style={k.icon}>{icon}</Text>
      <Text style={[k.value, accent && { color: C.accent }]}>{value}</Text>
      <Text style={k.label}>{label}</Text>
    </View>
  );
}

const k = StyleSheet.create({
  card: {
    flex: 1, backgroundColor: C.card, borderColor: C.border, borderWidth: 1,
    borderRadius: 16, padding: 14, gap: 4,
  },
  icon: { fontSize: 20 },
  value: { color: C.text, fontSize: 22, fontWeight: '800', lineHeight: 28 },
  label: { color: C.dim, fontSize: 11, fontWeight: '600' },
});

// ─── Rank badge colors ────────────────────────────────────────────────────────
const RANK = ['#FFD700', '#C0C0C0', '#CD7F32'];

// ─── Screen ───────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const [rows, setRows] = useState<SetRow[]>([]);
  const [period, setPeriod] = useState<Period>('30d');

  useFocusEffect(useCallback(() => {
    supabase
      .from('set_logs')
      .select('exercise_id, weight, reps, exercises!inner(name, category), workout_logs!inner(id, completed_at)')
      .not('workout_logs.completed_at', 'is', null)
      .then(({ data }) => setRows((data as unknown as SetRow[]) ?? []));
  }, []));

  // ── Period filter ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    if (period === 'all') return rows;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - (period === '7d' ? 7 : 30));
    const iso = cutoff.toISOString();
    return rows.filter(r => r.workout_logs.completed_at >= iso);
  }, [rows, period]);

  // ── KPIs ─────────────────────────────────────────────────────────────────
  const totalSessions = useMemo(
    () => new Set(filtered.map(r => r.workout_logs.id)).size,
    [filtered]
  );
  const totalVolume = useMemo(
    () => filtered.reduce((s, r) => s + r.weight * r.reps, 0),
    [filtered]
  );
  const totalSets = useMemo(() => filtered.length, [filtered]);
  const bestOneRm = useMemo(() => {
    if (!filtered.length) return 0;
    return Math.max(...filtered.map(r => e1rm(r.weight, r.reps)));
  }, [filtered]);

  // ── Weekly bars (always last 8 weeks, all data) ───────────────────────────
  const weeklyBars = useMemo(() => {
    const vol = new Map<string, number>();
    for (const r of rows) {
      const wk = weekMonday(r.workout_logs.completed_at);
      vol.set(wk, (vol.get(wk) ?? 0) + r.weight * r.reps);
    }
    const currentWk = weekMonday(new Date().toISOString());
    return last8Weeks().map(wk => ({
      label: weekLabel(wk),
      value: vol.get(wk) ?? 0,
      highlight: wk === currentWk,
    }));
  }, [rows]);

  // ── Muscle split ─────────────────────────────────────────────────────────
  const muscleSplit = useMemo(() => {
    const t: Record<string, number> = { Push: 0, Pull: 0, Legs: 0 };
    for (const r of filtered) {
      const c = r.exercises.category;
      if (c in t) t[c] += r.weight * r.reps;
    }
    return t;
  }, [filtered]);

  // ── Top 1RMs ─────────────────────────────────────────────────────────────
  const topRms = useMemo(() => {
    const m = new Map<string, { name: string; best: number }>();
    for (const r of filtered) {
      const v = e1rm(r.weight, r.reps);
      const ex = m.get(r.exercise_id) ?? { name: r.exercises.name, best: 0 };
      if (v > ex.best) ex.best = v;
      m.set(r.exercise_id, ex);
    }
    return [...m.values()].sort((a, b) => b.best - a.best).slice(0, 6);
  }, [filtered]);

  // ── Day of week frequency ─────────────────────────────────────────────────
  const dayFreq = useMemo(() => {
    const freq = new Array(7).fill(0);
    const seen = new Set<string>();
    for (const r of filtered) {
      if (seen.has(r.workout_logs.id)) continue;
      seen.add(r.workout_logs.id);
      freq[(new Date(r.workout_logs.completed_at).getDay() + 6) % 7]++;
    }
    return freq;
  }, [filtered]);

  const hasData = filtered.length > 0;
  const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const maxFreq = Math.max(...dayFreq, 1);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>

      {/* ── Period selector ─────────────────────────────────── */}
      <View style={s.pills}>
        {(['7d', '30d', 'all'] as Period[]).map(p => (
          <Pressable key={p} style={[s.pill, period === p && s.pillActive]} onPress={() => setPeriod(p)}>
            <Text style={[s.pillText, period === p && s.pillTextActive]}>
              {p === '7d' ? '7 días' : p === '30d' ? '30 días' : 'Todo'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* ── Empty state ─────────────────────────────────────── */}
      {!hasData && (
        <View style={s.empty}>
          <Text style={s.emptyText}>Sin datos para el período seleccionado.{'\n'}Completa un entrenamiento para ver estadísticas.</Text>
        </View>
      )}

      {hasData && (
        <>
          {/* ── KPI grid ──────────────────────────────────────── */}
          <View style={s.kpiRow}>
            <KpiCard icon="💪" label="Sesiones" value={String(totalSessions)} />
            <KpiCard icon="📦" label="Volumen total" value={`${fmtBig(totalVolume)} kg`} />
          </View>
          <View style={s.kpiRow}>
            <KpiCard icon="✅" label="Series completadas" value={String(totalSets)} />
            <KpiCard icon="🏆" label="Mejor 1RM" value={`${Math.round(bestOneRm)} kg`} accent />
          </View>

          {/* ── Weekly volume ──────────────────────────────────── */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Volumen por Semana</Text>
            <Text style={s.cardSub}>Últimas 8 semanas · kg × reps</Text>
            <BarChartVert bars={weeklyBars} />
          </View>

          {/* ── Muscle distribution ────────────────────────────── */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Distribución Muscular</Text>
            <Text style={s.cardSub}>Porcentaje de volumen por grupo</Text>
            <DonutChart slices={[
              { label: 'Push', value: muscleSplit.Push, color: C.accent },
              { label: 'Pull', value: muscleSplit.Pull, color: '#4F8EF7' },
              { label: 'Legs', value: muscleSplit.Legs, color: C.amber },
            ]} />
          </View>

          {/* ── Top PRs ────────────────────────────────────────── */}
          {topRms.length > 0 && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Top Récords · 1RM Estimado</Text>
              <Text style={s.cardSub}>Fórmula de Epley</Text>
              {topRms.map((ex, i) => (
                <View key={ex.name} style={s.prRow}>
                  <View style={[
                    s.rankBadge,
                    i < 3 && { backgroundColor: RANK[i] + '22', borderColor: RANK[i] + '88' },
                  ]}>
                    <Text style={[s.rankText, i < 3 && { color: RANK[i] }]}>{i + 1}</Text>
                  </View>
                  <Text style={s.prName} numberOfLines={1}>{ex.name}</Text>
                  <Text style={s.prVal}>{Math.round(ex.best)} kg</Text>
                </View>
              ))}
            </View>
          )}

          {/* ── Day of week frequency ──────────────────────────── */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Frecuencia por Día</Text>
            <Text style={s.cardSub}>Número de entrenamientos</Text>
            {DAY_LABELS.map((day, i) => {
              const pct = dayFreq[i] / maxFreq;
              return (
                <View key={day} style={s.dayRow}>
                  <Text style={s.dayLabel}>{day}</Text>
                  <View style={s.dayTrack}>
                    {pct > 0 && (
                      <View style={[s.dayFill, { flex: pct }]} />
                    )}
                    {pct < 1 && (
                      <View style={{ flex: 1 - pct }} />
                    )}
                  </View>
                  <Text style={[s.dayCount, dayFreq[i] > 0 && { color: C.text }]}>
                    {dayFreq[i]}
                  </Text>
                </View>
              );
            })}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 14, paddingBottom: 48 },

  // ── Period pills ─────────────────────────────────────────────
  pills: {
    flexDirection: 'row', backgroundColor: C.card,
    borderRadius: 12, padding: 4, gap: 4,
  },
  pill: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  pillActive: { backgroundColor: C.accent },
  pillText: { color: C.dim, fontWeight: '700', fontSize: 13 },
  pillTextActive: { color: '#000', fontWeight: '800' },

  // ── Empty ────────────────────────────────────────────────────
  empty: { alignItems: 'center', paddingVertical: 80 },
  emptyText: { color: C.dim, textAlign: 'center', lineHeight: 24, fontSize: 14 },

  // ── KPI ──────────────────────────────────────────────────────
  kpiRow: { flexDirection: 'row', gap: 10 },

  // ── Card ─────────────────────────────────────────────────────
  card: {
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1,
    borderRadius: 16, padding: 16, gap: 12,
  },
  cardTitle: {
    color: C.dim, fontSize: 11, fontWeight: '800',
    textTransform: 'uppercase', letterSpacing: 1.5,
  },
  cardSub: { color: C.border, fontSize: 11, marginTop: -8 },

  // ── Top PRs ──────────────────────────────────────────────────
  prRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankBadge: {
    width: 28, height: 28, borderRadius: 999, borderWidth: 1,
    borderColor: C.border, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.bg,
  },
  rankText: { color: C.dim, fontSize: 12, fontWeight: '800' },
  prName: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  prVal: { color: C.accent, fontSize: 15, fontWeight: '800' },

  // ── Day frequency ─────────────────────────────────────────────
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dayLabel: { color: C.dim, fontSize: 12, fontWeight: '700', width: 30 },
  dayTrack: {
    flex: 1, height: 10, borderRadius: 999,
    backgroundColor: C.border, flexDirection: 'row', overflow: 'hidden',
  },
  dayFill: { backgroundColor: C.accent + 'CC', borderRadius: 999 },
  dayCount: { color: C.dim, fontSize: 12, fontWeight: '700', width: 20, textAlign: 'right' },
});
