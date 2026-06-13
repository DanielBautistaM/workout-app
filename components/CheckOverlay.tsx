import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Check } from 'lucide-react-native';
import { C } from '../lib/theme';

export default function CheckOverlay({ onDone }: { onDone: () => void }) {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 120 });
    scale.value = withSequence(
      withTiming(1.15, { duration: 260, easing: Easing.out(Easing.back(2)) }),
      withTiming(1, { duration: 120 }),
    );
    const t = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 180 });
      setTimeout(onDone, 200);
    }, 650);
    return () => clearTimeout(t);
  }, []);

  const bg = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const badge = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[s.overlay, bg]} pointerEvents="none">
      <Animated.View style={[s.badge, badge]}>
        <Check color="#000" size={64} strokeWidth={4} />
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  badge: { width: 130, height: 130, borderRadius: 999, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});
