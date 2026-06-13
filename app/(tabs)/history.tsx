import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { CalendarDays, ChevronRight } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { WorkoutLog } from '../../lib/types';
import { C } from '../../lib/theme';

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export default function HistoryScreen() {
  const [logs, setLogs] = useState<WorkoutLog[]>([]);

  useFocusEffect(useCallback(() => {
    supabase.from('workout_logs')
      .select('*, routines(name)')
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .then(({ data }) => setLogs((data as WorkoutLog[]) ?? []));
  }, []));

  return (
    <View style={s.screen}>
      <FlatList
        data={logs}
        keyExtractor={l => l.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        ListEmptyComponent={<Text style={s.empty}>Sin entrenamientos todavía.</Text>}
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => router.push(`/history/${item.id}`)}>
            <CalendarDays color={C.accent} size={20} />
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{item.routines?.name ?? 'Rutina eliminada'}</Text>
              <Text style={s.date}>{fmt(item.completed_at!)}</Text>
            </View>
            <ChevronRight color={C.dim} size={20} />
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  card: {
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 14,
    padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  name: { color: C.text, fontSize: 16, fontWeight: '600' },
  date: { color: C.dim, fontSize: 13, marginTop: 2, textTransform: 'capitalize' },
  empty: { color: C.dim, textAlign: 'center', marginTop: 40 },
});
