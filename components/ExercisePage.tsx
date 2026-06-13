import { useEffect, useRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Check, Plus } from 'lucide-react-native';
import { LiveExercise, LiveSet } from '../lib/types';
import { imageFor } from '../lib/exerciseImages';
import { C } from '../lib/theme';
import { useKeyboardHeight } from '../lib/useKeyboard';
import SwipeSlider from './SwipeSlider';
import RestTimer from './RestTimer';
import FinishButton from './FinishButton';

type Props = {
  e: LiveExercise; ei: number; width: number; epoch: number;
  exerciseDone: boolean; canComplete: boolean; allDone: boolean; saving: boolean;
  restEndsAt: number | null;
  update: (ei: number, si: number, patch: Partial<LiveSet>) => void;
  toggleDone: (ei: number, si: number) => void;
  addSet: (ei: number) => void;
  removeSet: (ei: number, si: number) => void;
  completeExercise: (ei: number) => void;
  onExtendRest: () => void; onEndRest: () => void; onFinish: () => void;
};

export default function ExercisePage({
  e, ei, width, epoch, exerciseDone, canComplete, allDone, saving, restEndsAt,
  update, toggleDone, addSet, removeSet, completeExercise, onExtendRest, onEndRest, onFinish,
}: Props) {
  const scroll = useRef<ScrollView>(null);
  const rowY = useRef<number[]>([]);
  const scrollH = useRef(0);
  const scrollPos = useRef(0);
  const dockH = useRef(0);
  const kb = useKeyboardHeight();
  const kbRef = useRef(0);
  const lastTap = useRef<Record<number, number>>({});
  useEffect(() => { kbRef.current = kb; }, [kb]);

  const handleNumDoubleTap = (si: number) => {
    const now = Date.now();
    if (now - (lastTap.current[si] ?? 0) < 400) {
      removeSet(ei, si);
      lastTap.current = {};
    } else {
      lastTap.current[si] = now;
    }
  };

  const reveal = (si: number) =>
    setTimeout(() => {
      const ROW_H = 54;
      const overlap = Platform.OS === 'ios' ? Math.max(0, kbRef.current - dockH.current) : 0;
      const visibleBottom = scrollPos.current + scrollH.current - overlap;
      const rowBottom = (rowY.current[si] ?? 0) + ROW_H;
      if (rowBottom > visibleBottom) {
        scroll.current?.scrollTo({ y: scrollPos.current + (rowBottom - visibleBottom) + 12, animated: true });
      }
    }, 80);

  return (
    <View style={{ width, flex: 1 }}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={[s.content, { paddingBottom: kb > 0 ? kb : 12 }]}
        keyboardShouldPersistTaps="handled"
        onLayout={ev => { scrollH.current = ev.nativeEvent.layout.height; }}
        onScroll={ev => { scrollPos.current = ev.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={32}
      >
        <View style={s.thumbBox}>
          <Image source={imageFor(e.name, e.category)} style={StyleSheet.absoluteFill} contentFit="contain" transition={200} />
          <Text style={s.category}>{e.category.toUpperCase()}</Text>
        </View>
        <Text style={s.exName}>{e.name}</Text>

        <View style={s.headRow}>
          <Text style={[s.head, { width: 28 }]}>#</Text>
          <Text style={[s.head, s.cell]}>Kg</Text>
          <Text style={[s.head, s.cell]}>Reps</Text>
          <View style={{ width: 40 }} />
        </View>

        {e.sets.map((st, si) => (
          // Key includes e.id + si + epoch — forces full unmount on exercise change or reset
          <View key={`${e.id}-${si}-${epoch}`} style={s.setRow}
            onLayout={ev => { rowY.current[si] = ev.nativeEvent.layout.y; }}>
            <TouchableOpacity onPress={() => handleNumDoubleTap(si)} hitSlop={8} activeOpacity={0.6}>
              <Text style={s.setNum}>{si + 1}</Text>
            </TouchableOpacity>
            <TextInput
              // Key forces native TextInput to remount, clearing any residual native text cache
              key={`w-${e.id}-${si}-${epoch}`}
              style={[s.input, st.done && s.inputDone]}
              value={st.weight}
              editable={!st.done}
              onChangeText={v => update(ei, si, { weight: v.replace(',', '.') })}
              onFocus={() => reveal(si)}
              textAlign="center"
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={C.dim}
              selectTextOnFocus
            />
            <TextInput
              key={`r-${e.id}-${si}-${epoch}`}
              style={[s.input, st.done && s.inputDone]}
              value={st.reps}
              editable={!st.done}
              onChangeText={v => update(ei, si, { reps: v.replace(/\D/g, '') })}
              onFocus={() => reveal(si)}
              textAlign="center"
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={C.dim}
              selectTextOnFocus
            />
            <Pressable style={[s.check, st.done && s.checkDone]} onPress={() => toggleDone(ei, si)} hitSlop={8}>
              <Check color={st.done ? '#000' : C.dim} size={18} strokeWidth={3} />
            </Pressable>
          </View>
        ))}

        <Pressable style={s.addSet} onPress={() => addSet(ei)}>
          <Plus color={C.accent} size={16} />
          <Text style={s.addText}>Serie</Text>
        </Pressable>
      </ScrollView>

      <View style={s.dock} onLayout={ev => { dockH.current = ev.nativeEvent.layout.height; }}>
        {restEndsAt !== null && (
          <RestTimer endsAt={restEndsAt} onExtend={onExtendRest} onDone={onEndRest} />
        )}
        {allDone
          ? <FinishButton saving={saving} onPress={onFinish} />
          : <SwipeSlider done={exerciseDone} canComplete={canComplete} onComplete={() => completeExercise(ei)} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 8 },
  thumbBox: {
    height: 170, borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: C.border, justifyContent: 'flex-end', alignItems: 'flex-start',
  },
  category: {
    color: C.accent, fontWeight: '800', fontSize: 11, letterSpacing: 3,
    backgroundColor: '#000', paddingHorizontal: 10, paddingVertical: 5, borderTopRightRadius: 12, overflow: 'hidden',
  },
  exName: { color: C.text, fontSize: 24, fontWeight: '800', marginBottom: 6 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  head: { color: C.dim, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  cell: { flex: 1 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  setNum: { color: C.dim, width: 28, textAlign: 'center', fontWeight: '700' },
  input: {
    flex: 1, height: 46, backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 10,
    color: C.text, fontSize: 16, fontWeight: '600', textAlignVertical: 'center',
    paddingVertical: 0, paddingHorizontal: 0, includeFontPadding: false,
  },
  inputDone: { borderColor: C.accent, color: C.accent },
  check: {
    width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: C.border,
    alignItems: 'center', justifyContent: 'center',
  },
  checkDone: { backgroundColor: C.accent, borderColor: C.accent },
  addSet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 6 },
  addText: { color: C.accent, fontWeight: '600' },
  dock: { paddingHorizontal: 16, paddingBottom: 20, paddingTop: 6 },
});
