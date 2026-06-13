import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Plus, Timer, X } from 'lucide-react-native';
import { C } from '../lib/theme';

// Driven by a shared endsAt timestamp so every pager page shows the same countdown
export default function RestTimer({ endsAt, onExtend, onDone }: { endsAt: number; onExtend: () => void; onDone: () => void }) {
  const calc = () => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  const [left, setLeft] = useState(calc);

  useEffect(() => {
    setLeft(calc());
    const i = setInterval(() => {
      const l = calc();
      setLeft(l);
      if (l <= 0) onDone();
    }, 250);
    return () => clearInterval(i);
  }, [endsAt]);

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, '0');

  return (
    <View style={s.card}>
      <Timer color={C.accent} size={18} />
      <Text style={s.label}>DESCANSO</Text>
      <Text style={s.time}>{mm}:{ss}</Text>
      <Pressable style={s.btn} onPress={onExtend} hitSlop={6}>
        <Plus color={C.accent} size={14} strokeWidth={3} /><Text style={s.btnText}>15s</Text>
      </Pressable>
      <Pressable style={s.btn} onPress={onDone} hitSlop={6}>
        <X color={C.dim} size={16} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.card, borderColor: C.accent, borderWidth: 1, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10,
  },
  label: { color: C.dim, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  time: { color: C.accent, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'], flex: 1, textAlign: 'right' },
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    backgroundColor: C.accentDim, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6,
  },
  btnText: { color: C.accent, fontWeight: '700', fontSize: 12 },
});
