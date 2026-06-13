import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import PagerView from 'react-native-pager-view';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronLeft, Flag, Lock, Pencil, Trash2, X } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { Exercise, LiveExercise, LiveSet } from '../../lib/types';
import { C } from '../../lib/theme';
import ExercisePage from '../../components/ExercisePage';
import CheckOverlay from '../../components/CheckOverlay';
import ScrubBar from '../../components/ScrubBar';

// ─── Types ────────────────────────────────────────────────────────────────────
type ScreenMode = 'loading' | 'live' | 'locked' | 'editing';
type CompletedSet = { id: string; set_number: number; weight: number; reps: number };
type CompletedGroup = { name: string; orderIndex: number; sets: CompletedSet[] };
type EditSet = { weight: string; reps: string };

// ─── Constants ────────────────────────────────────────────────────────────────
const REST_SECONDS = 180;
const emptySet = (): LiveSet => ({ weight: '', reps: '', done: false });
const DRAFT = (id: string) => `draft:${id}`;
const exit = () => router.canGoBack() ? router.back() : router.replace('/(tabs)');

export default function WorkoutScreen() {
  const { routineId } = useLocalSearchParams<{ routineId: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<ScreenMode>('loading');

  // ── Completed view state ──────────────────────────────────────────────────
  const [completedLogId, setCompletedLogId] = useState<string | null>(null);
  const [completedRawDate, setCompletedRawDate] = useState('');   // ISO for reloads
  const [completedDate, setCompletedDate] = useState('');          // localized display
  const [completedGroups, setCompletedGroups] = useState<CompletedGroup[]>([]);
  const [editMap, setEditMap] = useState<Map<string, EditSet>>(new Map());
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // ── Live workout state ────────────────────────────────────────────────────
  const [exercises, setExercises] = useState<LiveExercise[] | null>(null);
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [liveSaving, setLiveSaving] = useState(false);
  const [page, setPage] = useState(0);
  const [celebrating, setCelebrating] = useState<number | null>(null);
  const [epoch, setEpoch] = useState(0);
  const startedAt = useRef(new Date().toISOString());
  const skipSave = useRef(false);
  const pager = useRef<PagerView>(null);

  useEffect(() => { load(); }, [routineId]);

  // Draft persistence — only active in live mode
  useEffect(() => {
    if (mode !== 'live' || !exercises) return;
    if (skipSave.current) { skipSave.current = false; return; }
    AsyncStorage.setItem(DRAFT(routineId), JSON.stringify({ startedAt: startedAt.current, exercises }));
  }, [exercises, mode]);

  // ── Initial load ──────────────────────────────────────────────────────────
  async function load() {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [{ data: routine }, draft, { data: todayLog }] = await Promise.all([
      supabase.from('routines').select('name').eq('id', routineId).single(),
      AsyncStorage.getItem(DRAFT(routineId)),
      supabase
        .from('workout_logs')
        .select('id, completed_at')
        .eq('routine_id', routineId)
        .not('completed_at', 'is', null)
        .gte('completed_at', todayStart.toISOString())
        .order('completed_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    setTitle(routine?.name ?? '');

    if (todayLog) {
      // Today's workout is already completed — show locked view
      await loadCompletedSets(todayLog.id, todayLog.completed_at);
      return;
    }

    // No completed workout today — enter live mode
    if (draft) {
      const d = JSON.parse(draft);
      startedAt.current = d.startedAt;
      skipSave.current = true;
      setExercises(d.exercises);
      setMode('live');
      return;
    }

    const { data: exs } = await supabase
      .from('exercises').select('*').eq('routine_id', routineId).order('order_index');

    const ids = (exs ?? []).map((e: Exercise) => e.id);
    const { data: prev } = await supabase
      .from('set_logs')
      .select('exercise_id, set_number, weight, reps, workout_logs!inner(completed_at)')
      .in('exercise_id', ids)
      .not('workout_logs.completed_at', 'is', null)
      .order('set_number');

    type PrevRow = { exercise_id: string; weight: number; reps: number; workout_logs: { completed_at: string } };
    const rows = (prev ?? []) as unknown as PrevRow[];
    const lastDate = new Map<string, string>();
    for (const r of rows) {
      const at = r.workout_logs.completed_at;
      if (at > (lastDate.get(r.exercise_id) ?? '')) lastDate.set(r.exercise_id, at);
    }

    skipSave.current = true;
    setExercises((exs ?? []).map((e: Exercise) => {
      const prevSets = rows.filter(r =>
        r.exercise_id === e.id && r.workout_logs.completed_at === lastDate.get(e.id)
      );
      const sets = prevSets.length
        ? prevSets.map(p => ({ weight: String(p.weight), reps: String(p.reps), done: false }))
        : Array.from({ length: e.default_sets }, emptySet);
      return { ...e, sets };
    }));
    setMode('live');
  }

  async function loadCompletedSets(logId: string, completedAtISO: string) {
    const { data: sets } = await supabase
      .from('set_logs')
      .select('id, set_number, weight, reps, exercise_id, exercises(name, order_index)')
      .eq('workout_log_id', logId)
      .order('set_number');

    type SetRow = {
      id: string; set_number: number; weight: number; reps: number;
      exercise_id: string; exercises: { name: string; order_index: number };
    };
    const rows = (sets as unknown as SetRow[]) ?? [];

    const groupMap = new Map<string, CompletedGroup>();
    for (const r of rows) {
      if (!groupMap.has(r.exercise_id)) {
        groupMap.set(r.exercise_id, { name: r.exercises.name, orderIndex: r.exercises.order_index, sets: [] });
      }
      groupMap.get(r.exercise_id)!.sets.push({
        id: r.id, set_number: r.set_number, weight: r.weight, reps: r.reps,
      });
    }
    const groups = [...groupMap.values()].sort((a, b) => a.orderIndex - b.orderIndex);

    setCompletedLogId(logId);
    setCompletedRawDate(completedAtISO);
    setCompletedDate(new Date(completedAtISO).toLocaleDateString('es-CO', {
      weekday: 'long', day: 'numeric', month: 'long',
    }));
    setCompletedGroups(groups);
    setMode('locked');
  }

  // ── Completed view: edit ──────────────────────────────────────────────────
  const enterEdit = () => {
    const m = new Map<string, EditSet>();
    for (const g of completedGroups) {
      for (const st of g.sets) m.set(st.id, { weight: String(st.weight), reps: String(st.reps) });
    }
    setEditMap(m);
    setMode('editing');
  };

  const cancelEdit = () => { setMode('locked'); setEditMap(new Map()); };

  const patchEdit = (id: string, field: 'weight' | 'reps', val: string) =>
    setEditMap(m => { const n = new Map(m); n.set(id, { ...n.get(id)!, [field]: val }); return n; });

  async function saveEdit() {
    setSaving(true);
    const results = await Promise.all(
      [...editMap.entries()].map(([id, s]) =>
        supabase.from('set_logs')
          .update({ weight: Number(s.weight) || 0, reps: parseInt(s.reps) || 0 })
          .eq('id', id)
      )
    );
    const err = results.find(r => r.error)?.error;
    if (err) { Alert.alert('Error al guardar', err.message); setSaving(false); return; }
    setEditMap(new Map());
    setSaving(false);
    // Reload fresh data from Supabase to reflect saved changes
    if (completedLogId) await loadCompletedSets(completedLogId, completedRawDate);
  }

  // ── Completed view: delete ────────────────────────────────────────────────
  function confirmDelete() {
    Alert.alert(
      'Eliminar Entrenamiento',
      'Se eliminará permanentemente este entrenamiento del historial y el progreso. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            // ON DELETE CASCADE removes set_logs automatically
            const { error } = await supabase.from('workout_logs').delete().eq('id', completedLogId!);
            if (error) { Alert.alert('Error', error.message); setDeleting(false); return; }
            exit();
          },
        },
      ]
    );
  }

  // ── Live workout handlers ─────────────────────────────────────────────────
  const update = (ei: number, si: number, patch: Partial<LiveSet>) =>
    setExercises(exs => exs!.map((e, i) =>
      i !== ei ? e : { ...e, sets: e.sets.map((s, j) => j !== si ? s : { ...s, ...patch }) }
    ));

  const addSet = (ei: number) =>
    setExercises(exs => exs!.map((x, i) => i !== ei ? x : { ...x, sets: [...x.sets, emptySet()] }));

  const removeSet = (ei: number, si: number) =>
    setExercises(exs => exs!.map((x, i) => i !== ei ? x : {
      ...x, sets: x.sets.length > 1 ? x.sets.filter((_, j) => j !== si) : x.sets,
    }));

  const startRest = () => setRestEndsAt(Date.now() + REST_SECONDS * 1000);

  const toggleDone = (ei: number, si: number) => {
    let toggled = false;
    setExercises(exs => {
      const st = exs![ei].sets[si];
      if (!st.done && (!st.weight || !st.reps)) return exs;
      toggled = !st.done;
      return exs!.map((e, i) =>
        i !== ei ? e : { ...e, sets: e.sets.map((s, j) => j !== si ? s : { ...s, done: !st.done }) }
      );
    });
    if (toggled) startRest();
  };

  const manualDoneCount = (e: LiveExercise) => e.sets.filter(st => st.done).length;

  const isExerciseDone = (e: LiveExercise) => {
    // Deslizador → siempre done
    if (e.swiped) return true;
    // Auto: todas las series con datos marcadas y al menos default_sets rellenas
    const fillable = e.sets.filter(st => st.weight && st.reps);
    return fillable.length >= e.default_sets && fillable.every(st => st.done);
  };

  const completeExercise = (ei: number) => {
    setExercises(exs => exs!.map((e, i) => i !== ei ? e : ({
      ...e,
      swiped: true,
      sets: e.sets.map(s => s.weight && s.reps ? { ...s, done: true } : s),
    })));
    setCelebrating(ei);
  };

  const onCelebrationDone = () => {
    const ei = celebrating!;
    setCelebrating(null);
    startRest();
    if (ei < exercises!.length - 1) {
      pager.current?.setPage(ei + 1);
      setPage(ei + 1);
    }
  };

  async function finish() {
    if (liveSaving) return;
    const payload = exercises!.flatMap(e =>
      e.sets
        .map((st, i) => ({ ...st, set_number: i + 1, exercise_id: e.id }))
        .filter(st => st.done && Number.isFinite(Number(st.weight)) && Number.isFinite(parseInt(st.reps)))
    );
    if (!payload.length) { Alert.alert('Sin series', 'Marca al menos una serie completada.'); return; }
    setLiveSaving(true);
    const { data: log, error } = await supabase
      .from('workout_logs')
      .insert({ routine_id: routineId, started_at: startedAt.current, completed_at: new Date().toISOString() })
      .select('id').single();
    if (error || !log) { setLiveSaving(false); Alert.alert('Error', error?.message ?? 'No se pudo guardar'); return; }
    const { error: err2 } = await supabase.from('set_logs').insert(payload.map(st => ({
      workout_log_id: log.id, exercise_id: st.exercise_id, set_number: st.set_number,
      weight: Number(st.weight), reps: parseInt(st.reps), is_completed: true,
    })));
    if (err2) {
      await supabase.from('workout_logs').delete().eq('id', log.id);
      setLiveSaving(false); Alert.alert('Error', err2.message); return;
    }
    await AsyncStorage.removeItem(DRAFT(routineId));
    setLiveSaving(false);
    exit();
  }

  function resetDraft() {
    Alert.alert('Reiniciar entrenamiento', 'Se borrará el progreso de esta sesión.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar', style: 'destructive',
        onPress: async () => {
          await AsyncStorage.removeItem(DRAFT(routineId));
          startedAt.current = new Date().toISOString();
          setRestEndsAt(null);
          setCelebrating(null);
          setPage(0);
          setEpoch(n => n + 1);
          pager.current?.setPageWithoutAnimation(0);
          skipSave.current = true;
          setExercises(exs =>
            exs!.map(e => ({ ...e, swiped: false, sets: Array.from({ length: e.default_sets }, emptySet) }))
          );
        },
      },
    ]);
  }

  // ── Render: loading / deleting ────────────────────────────────────────────
  if (mode === 'loading' || deleting) {
    return (
      <View style={[s.screen, { paddingTop: insets.top }]}>
        <ActivityIndicator style={{ flex: 1 }} color={deleting ? C.red : C.accent} />
      </View>
    );
  }

  // ── Render: completed session (locked / editing) ──────────────────────────
  if (mode === 'locked' || mode === 'editing') {
    const isEditing = mode === 'editing';
    return (
      <ScrollView style={[s.screen, { paddingTop: insets.top }]} contentContainerStyle={s.completedContent}>
        <View style={s.topBar}>
          <Pressable onPress={exit} hitSlop={8}>
            <ChevronLeft color={C.text} size={24} />
          </Pressable>
          <Text style={s.topBarTitle} numberOfLines={1}>{title}</Text>
          <View style={{ width: 24 }} />
        </View>

        <Text style={s.completedDate}>{completedDate}</Text>

        {/* Control bar */}
        <View style={[s.ctrlBar, isEditing && s.ctrlBarEdit]}>
          {isEditing ? (
            <>
              <View style={s.badge}>
                <Pencil color={C.accent} size={13} strokeWidth={2.5} />
                <Text style={[s.badgeText, { color: C.accent }]}>EDITANDO</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginLeft: 'auto' }}>
                <Pressable style={s.btnGhost} onPress={cancelEdit}>
                  <X color={C.dim} size={16} />
                  <Text style={s.btnGhostText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  style={[s.btnPrimary, saving && { opacity: 0.6 }]}
                  onPress={saveEdit}
                  disabled={saving}
                >
                  <Check color="#000" size={16} strokeWidth={3} />
                  <Text style={s.btnPrimaryText}>{saving ? 'Guardando…' : 'Guardar'}</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <View style={s.badge}>
                <Lock color={C.dim} size={13} strokeWidth={2.5} />
                <Text style={s.badgeText}>BLOQUEADO</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginLeft: 'auto' }}>
                <Pressable style={s.btnGhost} onPress={enterEdit}>
                  <Pencil color={C.dim} size={16} />
                  <Text style={s.btnGhostText}>Editar Registro</Text>
                </Pressable>
                <Pressable style={s.btnDanger} onPress={confirmDelete}>
                  <Trash2 color={C.red} size={16} />
                </Pressable>
              </View>
            </>
          )}
        </View>

        {/* Exercise cards */}
        {completedGroups.map(g => (
          <View key={g.name} style={s.card}>
            <Text style={s.exName}>{g.name}</Text>
            <View style={s.headRow}>
              <Text style={[s.head, { width: 24 }]}>#</Text>
              <Text style={[s.head, s.cell]}>Kg</Text>
              <Text style={[s.head, s.cell]}>Reps</Text>
            </View>
            {g.sets.map(st => {
              const draft = editMap.get(st.id);
              return (
                <View key={st.id} style={s.setRow}>
                  <Text style={s.setNum}>{st.set_number}</Text>
                  {isEditing && draft ? (
                    <>
                      <TextInput
                        style={s.input}
                        value={draft.weight}
                        onChangeText={v => patchEdit(st.id, 'weight', v.replace(',', '.'))}
                        keyboardType="decimal-pad"
                        textAlign="center"
                        selectTextOnFocus
                        placeholderTextColor={C.dim}
                        placeholder="0"
                      />
                      <TextInput
                        style={s.input}
                        value={draft.reps}
                        onChangeText={v => patchEdit(st.id, 'reps', v.replace(/\D/g, ''))}
                        keyboardType="number-pad"
                        textAlign="center"
                        selectTextOnFocus
                        placeholderTextColor={C.dim}
                        placeholder="0"
                      />
                    </>
                  ) : (
                    <>
                      <Text style={s.val}>{st.weight} kg</Text>
                      <Text style={s.val}>{st.reps} reps</Text>
                    </>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
    );
  }

  // ── Render: live workout ──────────────────────────────────────────────────
  if (!exercises) return <ActivityIndicator style={{ flex: 1 }} color={C.accent} />;
  const totalDone = exercises.reduce((n, e) => n + e.sets.filter(st => st.done).length, 0);
  const allDone = exercises.length > 0 && exercises.every(isExerciseDone);

  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <View style={s.topBar}>
        <Pressable onPress={exit} hitSlop={8}>
          <ChevronLeft color={C.text} size={24} />
        </Pressable>
        <Text style={s.topBarTitle} numberOfLines={1}>{title}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable onPress={resetDraft} hitSlop={8}>
            <Trash2 color={C.dim} size={18} />
          </Pressable>
          <Pressable onPress={finish} disabled={liveSaving} style={s.finishBtn}>
            <Flag color="#000" size={14} strokeWidth={3} />
            <Text style={s.finishText}>{liveSaving ? '…' : totalDone}</Text>
          </Pressable>
        </View>
      </View>

      <ScrubBar
        count={exercises.length}
        current={page}
        done={exercises.map(e => isExerciseDone(e))}
        onSeek={idx => pager.current?.setPage(idx)}
      />

      <PagerView
        ref={pager}
        style={{ flex: 1 }}
        initialPage={0}
        overScrollMode="never"
        onPageSelected={e => setPage(e.nativeEvent.position)}
      >
        {exercises.map((e, ei) => (
          <View key={`${e.id}:${epoch}`} style={{ flex: 1 }} collapsable={false}>
            <ExercisePage
              e={e} ei={ei} width={width} epoch={epoch}
              exerciseDone={isExerciseDone(e)}
              canComplete={manualDoneCount(e) >= 1}
              allDone={allDone} saving={liveSaving} restEndsAt={restEndsAt}
              update={update} toggleDone={toggleDone} addSet={addSet} removeSet={removeSet}
              completeExercise={completeExercise}
              onExtendRest={() => setRestEndsAt(t => (t ?? Date.now()) + 15000)}
              onEndRest={() => setRestEndsAt(null)}
              onFinish={finish}
            />
          </View>
        ))}
      </PagerView>
      {celebrating !== null && <CheckOverlay onDone={onCelebrationDone} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },

  // ── Custom top bar ──────────────────────────────────────────────────────
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 10, gap: 8,
  },
  topBarTitle: {
    flex: 1, color: C.text, fontSize: 17, fontWeight: '700',
  },

  // ── Completed view ─────────────────────────────────────────────────────
  completedContent: { padding: 16, gap: 12, paddingBottom: 40 },
  completedDate: { color: C.dim, fontSize: 13, textTransform: 'capitalize', marginBottom: 2 },

  ctrlBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
  },
  ctrlBarEdit: { borderColor: C.accent },

  badge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badgeText: { color: C.dim, fontSize: 11, fontWeight: '800', letterSpacing: 2 },

  btnGhost: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderColor: C.border, borderWidth: 1, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  btnGhostText: { color: C.dim, fontWeight: '600', fontSize: 13 },
  btnPrimary: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.accent, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 8,
  },
  btnPrimaryText: { color: '#000', fontWeight: '800', fontSize: 13 },
  btnDanger: {
    borderColor: C.red, borderWidth: 1, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8,
    alignItems: 'center', justifyContent: 'center',
  },

  card: {
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1,
    borderRadius: 14, padding: 14, gap: 8,
  },
  exName: { color: C.text, fontSize: 15, fontWeight: '700' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  head: { color: C.dim, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  cell: { flex: 1 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  setNum: { color: C.dim, width: 24, textAlign: 'center', fontWeight: '700', fontSize: 13 },
  val: { flex: 1, color: C.text, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  input: {
    flex: 1, height: 42, backgroundColor: C.bg, borderColor: C.accent, borderWidth: 1,
    borderRadius: 10, color: C.text, fontSize: 15, fontWeight: '600',
    textAlignVertical: 'center', paddingVertical: 0, includeFontPadding: false,
  },

  // ── Live workout ────────────────────────────────────────────────────────
  finishBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
  },
  finishText: { color: '#000', fontWeight: '800' },
});
