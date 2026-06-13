import { useEffect, useRef, useState } from 'react';
import { Animated as RNAnimated, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Check, ChevronsRight } from 'lucide-react-native';
import { C } from '../lib/theme';

const THUMB = 52;
const PAD = 4;

function Toast({ visible }: { visible: boolean }) {
  const opacity = useRef(new RNAnimated.Value(0)).current;
  useEffect(() => {
    RNAnimated.timing(opacity, { toValue: visible ? 1 : 0, duration: 160, useNativeDriver: true }).start();
  }, [visible]);
  return (
    <RNAnimated.View style={[s.toast, { opacity }]} pointerEvents="none">
      <Text style={s.toastText}>Marca al menos una serie primero</Text>
    </RNAnimated.View>
  );
}

export default function SwipeSlider({
  done, canComplete, onComplete,
}: {
  done: boolean;
  canComplete: boolean; // true when ≥2 sets individually checked
  onComplete: () => void;
}) {
  const [trackW, setTrackW] = useState(0);
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const x = useSharedValue(0);
  const max = Math.max(trackW - THUMB - PAD * 2, 1);

  const showToast = () => {
    setToastVisible(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastVisible(false), 2200);
  };

  const pan = Gesture.Pan()
    .enabled(!done)
    .onUpdate(e => { x.value = Math.min(Math.max(e.translationX, 0), max); })
    .onEnd(() => {
      if (x.value > max * 0.85) {
        if (canComplete) {
          x.value = withTiming(max, { duration: 120 });
          runOnJS(onComplete)();
        } else {
          x.value = withSpring(0, { damping: 14 });
          runOnJS(showToast)();
        }
      } else {
        x.value = withSpring(0);
      }
    });

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: done ? max : x.value }] }));
  const fillStyle = useAnimatedStyle(() => ({ width: (done ? max : x.value) + THUMB + PAD }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: done ? 0 : interpolate(x.value, [0, max * 0.6], [1, 0]),
  }));

  return (
    <View>
      <Toast visible={toastVisible} />
      <View style={s.track} onLayout={e => setTrackW(e.nativeEvent.layout.width)}>
        <Animated.View style={[s.fill, fillStyle]} />

        {/* Labels: absolutely centered so they never push each other */}
        <Animated.View style={[StyleSheet.absoluteFill, s.center, labelStyle]} pointerEvents="none">
          <Text style={s.label}>Desliza para completar</Text>
        </Animated.View>
        {done && (
          <View style={[StyleSheet.absoluteFill, s.center]} pointerEvents="none">
            <Text style={s.doneLabel}>Completado</Text>
          </View>
        )}

        <GestureDetector gesture={pan}>
          <Animated.View style={[s.thumb, thumbStyle]}>
            {done
              ? <Check color="#000" size={24} strokeWidth={3.5} />
              : <ChevronsRight color="#000" size={24} strokeWidth={3} />}
          </Animated.View>
        </GestureDetector>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  track: {
    height: THUMB + PAD * 2, borderRadius: 999, backgroundColor: C.card,
    borderWidth: 1, borderColor: C.border, overflow: 'hidden',
  },
  fill: { ...StyleSheet.absoluteFill, backgroundColor: C.accentDim, borderRadius: 999 },
  center: { alignItems: 'center', justifyContent: 'center' },
  label: { color: C.dim, fontWeight: '700' },
  doneLabel: { color: C.accent, fontWeight: '800' },
  thumb: {
    position: 'absolute', left: PAD, width: THUMB, height: THUMB, borderRadius: 999,
    backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center',
  },
  toast: {
    backgroundColor: C.card, borderColor: C.accent, borderWidth: 1,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, marginBottom: 8, alignSelf: 'center',
  },
  toastText: { color: C.accent, fontWeight: '700', fontSize: 13 },
});
