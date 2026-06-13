import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Flag } from 'lucide-react-native';
import { C } from '../lib/theme';

export default function FinishButton({ saving, onPress }: { saving: boolean; onPress: () => void }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, []);

  const glow = useAnimatedStyle(() => ({
    borderColor: interpolateColor(pulse.value, [0, 1], ['rgba(0,255,65,0.35)', C.accent]),
    transform: [{ scale: 1 + pulse.value * 0.015 }],
  }));

  return (
    <Animated.View style={[s.wrap, glow]}>
      <Pressable style={[s.btn, saving && { opacity: 0.6 }]} onPress={onPress} disabled={saving}>
        <Flag color="#000" size={18} strokeWidth={3} />
        <Text style={s.text}>{saving ? 'Guardando…' : 'Acabar Entrenamiento'}</Text>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { borderWidth: 2, borderRadius: 999, padding: 3 },
  btn: {
    backgroundColor: C.accent, borderRadius: 999, paddingVertical: 15,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  text: { color: '#000', fontSize: 16, fontWeight: '800' },
});
