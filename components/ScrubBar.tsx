import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { C } from '../lib/theme';

type Props = {
  count: number;
  current: number;
  done: boolean[];
  onSeek: (index: number) => void;
};

const H_BASE = 4;
const H_ACTIVE = 10;
const GAP = 4;

export default function ScrubBar({ count, current, done, onSeek }: Props) {
  const barW = useRef(1);

  const seek = (x: number) => {
    const rel = Math.max(0, Math.min(0.9999, x / barW.current));
    const idx = Math.min(count - 1, Math.floor(rel * count));
    onSeek(idx);
  };

  // minDistance(0) → activates on first touch, no delay
  const gesture = Gesture.Pan()
    .minDistance(0)
    .onBegin(e => runOnJS(seek)(e.x))
    .onUpdate(e => runOnJS(seek)(e.x));

  return (
    <View style={s.row}>
      <GestureDetector gesture={gesture}>
        <View
          style={s.track}
          onLayout={e => { barW.current = e.nativeEvent.layout.width; }}
        >
          {Array.from({ length: count }).map((_, i) => {
            const isCurrent = i === current;
            const isDone = done[i];
            return (
              <View
                key={i}
                style={[
                  s.seg,
                  isCurrent ? s.segCurrent : isDone ? s.segDone : s.segPending,
                ]}
              />
            );
          })}
        </View>
      </GestureDetector>
      <Text style={s.label}>{current + 1}/{count}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 10, gap: 12,
  },
  track: {
    flex: 1, flexDirection: 'row',
    alignItems: 'center', gap: GAP,
    paddingVertical: 8, // larger hit area than visual height
  },
  seg: {
    flex: 1, borderRadius: 999,
  },
  segCurrent: {
    height: H_ACTIVE, backgroundColor: C.accent,
  },
  segDone: {
    height: H_BASE, backgroundColor: C.accent + 'AA',
  },
  segPending: {
    height: H_BASE, backgroundColor: C.border,
  },
  label: {
    color: C.dim, fontSize: 12, fontWeight: '700', minWidth: 30, textAlign: 'right',
  },
});
