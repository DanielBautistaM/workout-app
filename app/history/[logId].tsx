import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Lock, Pencil, Trash2, X, Check } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { C } from '../../lib/theme';

// ─── Types ────────────────────────────────────────────────────────────────────
type SetRow = {
  id: string; set_number: number; weight: number; reps: number;
  exercises: { name: string; order_index: number };
};
type EditSet = { id: string; weight: string; reps: string };

const exit = () => router.canGoBack() ? router.back() : router.replace('/(tabs)/history');

// ─── Screen ───────────────────────────────────────────────────────────────────
export default function LogDetail() {
  const { logId } = useLocalSearchParams<{ logId: string }>();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<SetRow[] | null>(null);
  const [title, setTitle] = useState('Detalle');
  const [date, setDate] = useState('');
  const [editing, setEditing] = useState(false);
  // Map: set_log id → mutable draft during edit
  const [editMap, setEditMap] = useState<Map<string, EditSet>>(new Map());
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => { load(); }, [logId]);

  async function load() {
    const [{ data: log }, { data: sets }] = await Promise.all([
      supabase.from('workout_logs').select('completed_at, routines(name)').eq('id', logId).single(),
      supabase.from('set_logs')
        .select('id, set_number, weight, reps, exercises(name, order_index)')
        .eq('workout_log_id', logId)
        .order('set_number'),
    ]);
    if (log) {
      setTitle((log as any).routines?.name ?? 'Detalle');
      setDate(new Date((log as any).completed_at).toLocaleDateString('es-CO', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      }));
    }
    setRows((sets as unknown as SetRow[]) ?? []);
  }

  // Group rows by exercise, preserving exercise order
  const grouped = (() => {
    if (!rows) return [];
    const order = new Map<string, number>();
    for (const r of rows) order.set(r.exercises.name, r.exercises.order_index);
    return [...order.entries()]
      .sort((a, b) => a[1] - b[1])
      .map(([name]) => ({ name, sets: rows.filter(r => r.exercises.name === name) }));
  })();

  // ── Edit mode ─────────────────────────────────────────────────────────────
  const enterEdit = () => {
    const m = new Map<string, EditSet>();
    for (const r of rows ?? []) {
      m.set(r.id, { id: r.id, weight: String(r.weight), reps: String(r.reps) });
    }
    setEditMap(m);
    setEditing(true);
  };

  const cancelEdit = () => { setEditing(false); setEditMap(new Map()); };

  const patchEdit = (id: string, field: 'weight' | 'reps', val: string) => {
    setEditMap(m => {
      const next = new Map(m);
      const existing = next.get(id)!;
      next.set(id, { ...existing, [field]: val });
      return next;
    });
  };

  async function saveEdit() {
    setSaving(true);
    const updates = [...editMap.values()].map(s => ({
      id: s.id,
      weight: Number(s.weight) || 0,
      reps: parseInt(s.reps) || 0,
    }));
    // Batch update: one request per set in parallel
    const results = await Promise.all(
      updates.map(u =>
        supabase.from('set_logs')
          .update({ weight: u.weight, reps: u.reps })
          .eq('id', u.id)
      )
    );
    const firstError = results.find(r => r.error)?.error;
    if (firstError) {
      Alert.alert('Error al guardar', firstError.message);
      setSaving(false);
      return;
    }
    // Refresh rows from Supabase to reflect saved values
    const { data: fresh } = await supabase.from('set_logs')
      .select('id, set_number, weight, reps, exercises(name, order_index)')
      .eq('workout_log_id', logId)
      .order('set_number');
    setRows((fresh as unknown as SetRow[]) ?? []);
    setEditing(false);
    setEditMap(new Map());
    setSaving(false);
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  function confirmDelete() {
    Alert.alert(
      'Eliminar del Historial',
      'Se borrarán permanentemente este entrenamiento y todas sus series. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            // CASCADE in schema deletes set_logs automatically
            const { error } = await supabase.from('workout_logs').delete().eq('id', logId);
            if (error) {
              Alert.alert('Error', error.message);
              setDeleting(false);
              return;
            }
            exit();
          },
        },
      ]
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  if (!rows) return <ActivityIndicator style={{ flex: 1 }} color={C.accent} />;
  if (deleting) return <ActivityIndicator style={{ flex: 1 }} color={C.red} />;

  return (
    <ScrollView style={[s.screen, { paddingTop: insets.top }]} contentContainerStyle={s.content}>
      <View style={s.topBar}>
        <Pressable onPress={exit} hitSlop={8}>
          <ChevronLeft color={C.text} size={24} />
        </Pressable>
        <Text style={s.topBarTitle} numberOfLines={1}>{title}</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Date */}
      <Text style={s.date}>{date}</Text>

      {/* Control bar */}
      <View style={[s.ctrlBar, editing && s.ctrlBarEdit]}>
        {editing ? (
          <>
            <View style={s.editingBadge}>
              <Pencil color={C.accent} size={13} strokeWidth={2.5} />
              <Text style={s.editingLabel}>EDITANDO</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginLeft: 'auto' }}>
              <Pressable style={s.ctrlBtnGhost} onPress={cancelEdit}>
                <X color={C.dim} size={16} />
                <Text style={s.ctrlBtnGhostText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[s.ctrlBtnPrimary, saving && { opacity: 0.6 }]}
                onPress={saveEdit}
                disabled={saving}
              >
                <Check color="#000" size={16} strokeWidth={3} />
                <Text style={s.ctrlBtnPrimaryText}>{saving ? 'Guardando…' : 'Guardar'}</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View style={s.lockedBadge}>
              <Lock color={C.dim} size={13} strokeWidth={2.5} />
              <Text style={s.lockedLabel}>BLOQUEADO</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginLeft: 'auto' }}>
              <Pressable style={s.ctrlBtnGhost} onPress={enterEdit}>
                <Pencil color={C.dim} size={16} />
                <Text style={s.ctrlBtnGhostText}>Editar Registro</Text>
              </Pressable>
              <Pressable style={s.ctrlBtnDanger} onPress={confirmDelete}>
                <Trash2 color={C.red} size={16} />
              </Pressable>
            </View>
          </>
        )}
      </View>

      {/* Exercise cards */}
      {grouped.map(g => (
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

                {editing && draft ? (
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

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 10, gap: 8,
    marginBottom: 4,
  },
  topBarTitle: { flex: 1, color: C.text, fontSize: 17, fontWeight: '700' },
  date: { color: C.dim, fontSize: 13, textTransform: 'capitalize', marginBottom: 2 },

  ctrlBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
  },
  ctrlBarEdit: { borderColor: C.accent },

  lockedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lockedLabel: { color: C.dim, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  editingBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  editingLabel: { color: C.accent, fontSize: 11, fontWeight: '800', letterSpacing: 2 },

  ctrlBtnGhost: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderColor: C.border, borderWidth: 1, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  ctrlBtnGhostText: { color: C.dim, fontWeight: '600', fontSize: 13 },
  ctrlBtnPrimary: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.accent, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 8,
  },
  ctrlBtnPrimaryText: { color: '#000', fontWeight: '800', fontSize: 13 },
  ctrlBtnDanger: {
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
});
