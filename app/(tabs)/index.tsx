import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, ListRenderItem, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { CalendarDays, Check, ChevronRight, Moon } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { Routine } from '../../lib/types';
import { C } from '../../lib/theme';

const ABR   = ['LUN','MAR','MIÉ','JUE','VIE','SÁB','DOM'];
const FULL  = ['LUNES','MARTES','MIÉRCOLES','JUEVES','VIERNES','SÁBADO','DOMINGO'];
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
               'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const SLOT: (number | null)[] = [0, 1, null, 2, 3, 4, null];

// Estas constantes deben coincidir exactamente con los estilos declarados abajo
const MONTH_H = 34;  // marginVertical:7*2 + height:20 = 34
const ROW_H   = 74;  // paddingVertical:9*2 + bubble:48 + border:2 + marginBottom:6 = 74
const HERO_H  = 234; // padding:22*2 + border:3 + contenido≈181 + marginBottom:6 = 234

const dk = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const monday = (d: Date) => {
  const x = new Date(d); x.setHours(0,0,0,0);
  x.setDate(x.getDate() - ((x.getDay()+6)%7)); return x;
};
const dow = (d: Date) => (d.getDay()+6)%7;

type MonthItem = { kind: 'month'; key: string; label: string };
type DayItem   = { kind: 'day';   key: string; date: Date; isToday: boolean; offset: number };
type Item = MonthItem | DayItem;

function buildItems(today: Date): { items: Item[]; todayIdx: number } {
  const result: Item[] = [];
  let lastMonth = -1;
  let todayIdx = 0;
  for (let off = -365; off <= 365; off++) {
    const d = new Date(today);
    d.setDate(d.getDate() + off);
    d.setHours(0,0,0,0);
    if (d.getMonth() !== lastMonth) {
      result.push({ kind: 'month', key: `m-${dk(d)}`,
        label: `${MESES[d.getMonth()].toUpperCase()}  ${d.getFullYear()}` });
      lastMonth = d.getMonth();
    }
    if (off === 0) todayIdx = result.length;
    result.push({ kind: 'day', key: dk(d), date: d, isToday: off === 0, offset: off });
  }
  return { items: result, todayIdx };
}

export default function Home() {
  const [routines,  setRoutines]  = useState<Routine[]>([]);
  const [doneDays,  setDoneDays]  = useState<Set<string>>(new Set());
  const [streak,    setStreak]    = useState(0);
  const [weekCount, setWeekCount] = useState(0);
  const [showFab,   setShowFab]   = useState(false);
  const flatRef   = useRef<FlatList<Item>>(null);
  const didScroll = useRef(false);

  useFocusEffect(useCallback(() => {
    supabase.from('routines').select('*').order('order_index')
      .then(({ data }) => setRoutines(data ?? []));
    supabase.from('workout_logs').select('completed_at').not('completed_at','is',null)
      .then(({ data }) => {
        const all = new Set<string>();
        const perWeek = new Map<string,number>();
        for (const r of data ?? []) {
          const d = new Date(r.completed_at!);
          all.add(dk(d));
          const wk = dk(monday(d));
          perWeek.set(wk, (perWeek.get(wk)??0)+1);
        }
        setDoneDays(all);
        const thisMon = monday(new Date());
        const tw = perWeek.get(dk(thisMon))??0;
        setWeekCount(tw);
        let s = 0; const cur = new Date(thisMon);
        if (tw >= 5) s++;
        cur.setDate(cur.getDate()-7);
        while ((perWeek.get(dk(cur))??0) >= 5) { s++; cur.setDate(cur.getDate()-7); }
        setStreak(s);
      });
  }, []));

  const today = useMemo(() => { const d = new Date(); d.setHours(0,0,0,0); return d; }, []);
  const { items, todayIdx } = useMemo(() => buildItems(today), [today]);

  // Alturas y offsets precomputados — sin padding del contenedor (listPad no tiene paddingTop)
  const { heights, offsets } = useMemo(() => {
    const h = items.map(item => {
      if (item.kind === 'month') return MONTH_H;
      if (item.kind === 'day' && item.isToday) return HERO_H;
      return ROW_H;
    });
    const o: number[] = [0];
    for (let i = 1; i < h.length; i++) o.push(o[i-1] + h[i-1]);
    return { heights: h, offsets: o };
  }, [items]);

  const getItemLayout = useCallback((_: any, index: number) => ({
    length: heights[index] ?? ROW_H,
    offset: offsets[index] ?? 0,
    index,
  }), [heights, offsets]);

  const todayOffset = offsets[todayIdx] ?? 0;

  const handleLayout = useCallback(() => {
    if (didScroll.current) return;
    didScroll.current = true;
    flatRef.current?.scrollToIndex({ index: todayIdx, animated: false, viewPosition: 0 });
  }, [todayIdx]);

  const handleScrollFail = useCallback(() => {
    flatRef.current?.scrollToOffset({ offset: todayOffset, animated: false });
  }, [todayOffset]);

  const handleScroll = useCallback(({ nativeEvent }: any) => {
    const y = nativeEvent.contentOffset.y;
    const vh = nativeEvent.layoutMeasurement.height;
    setShowFab(y + vh < todayOffset || y > todayOffset + HERO_H);
  }, [todayOffset]);

  const renderItem = useCallback<ListRenderItem<Item>>(({ item }) => {
    if (item.kind === 'month') {
      return (
        <View style={s.monthRow}>
          <View style={s.monthLine} />
          <Text style={s.monthLabel}>{item.label}</Text>
          <View style={s.monthLine} />
        </View>
      );
    }

    const { date, isToday, offset } = item;
    const d       = dow(date);
    const slotIdx = SLOT[d];
    const routine = slotIdx !== null ? (routines[slotIdx] ?? null) : null;
    const done    = doneDays.has(dk(date));
    const isPast  = offset < 0;
    const isRest  = !routine;

    if (isToday) {
      return (
        <Pressable
          style={({ pressed }) => [s.hero, done && s.heroDone, pressed && { opacity: 0.9 }]}
          disabled={!routine}
          onPress={() => routine && router.push(`/workout/${routine.id}`)}
        >
          <View style={s.heroHead}>
            <Text style={s.heroMes}>{MESES[date.getMonth()].toUpperCase()}  {date.getFullYear()}</Text>
            <View style={s.hoyPill}><Text style={s.hoyTxt}>HOY</Text></View>
          </View>
          <Text style={s.heroNum}>{date.getDate()}</Text>
          <Text style={s.heroDayName}>{FULL[d]}</Text>
          <View style={s.heroSep} />
          {routine ? (
            <View style={s.heroFoot}>
              <Text style={s.heroRutina} numberOfLines={1}>{routine.name}</Text>
              {done
                ? <View style={s.heroDoneCircle}><Check color="#000" size={15} strokeWidth={4}/></View>
                : <View style={s.heroArrow}><ChevronRight color="#000" size={18} strokeWidth={2.5}/></View>
              }
            </View>
          ) : (
            <View style={s.heroFoot}>
              <Moon color={C.dim} size={18}/>
              <Text style={[s.heroRutina, { color: C.dim, marginLeft: 8 }]}>Día de descanso</Text>
            </View>
          )}
        </Pressable>
      );
    }

    return (
      <Pressable
        disabled={isRest || isPast}
        onPress={() => routine && router.push(`/workout/${routine.id}`)}
        style={({ pressed }) => [
          s.row,
          isRest && s.rowRest,
          isPast && !done && s.rowFaded,
          pressed && { opacity: 0.7 },
        ]}
      >
        <View style={[
          s.bubble,
          done && s.bubbleDone,
          !done && !isRest && !isPast && s.bubbleNext,
        ]}>
          <Text style={[s.bubAbbr, done && s.dark]}>{ABR[d]}</Text>
          <Text style={[s.bubNum,  done && s.dark]}>{date.getDate()}</Text>
        </View>
        <Text style={[s.rowName, (isRest || (isPast && !done)) && { color: C.dim }]} numberOfLines={1}>
          {routine?.name ?? 'Descanso'}
        </Text>
        {done
          ? <View style={s.checkCircle}><Check color="#000" size={12} strokeWidth={4}/></View>
          : isRest  ? <Moon color={C.dim} size={15}/>
          : isPast  ? <View style={s.missedDot}/>
          : <ChevronRight color={C.dim} size={17}/>
        }
      </Pressable>
    );
  }, [routines, doneDays]);

  return (
    <View style={s.screen}>
      <View style={s.streakBar}>
        <Text style={s.fire}>🔥</Text>
        <Text style={s.streakNum}>{streak}</Text>
        <Text style={s.streakUnit}>{streak === 1 ? 'semana' : 'semanas'}</Text>
        <View style={s.barSep}/>
        <View style={s.dotRow}>
          {Array.from({ length: 5 }, (_, i) => (
            <View key={i} style={[s.dot, i < weekCount && s.dotOn]}/>
          ))}
        </View>
        <Text style={s.fraction}>{weekCount}<Text style={s.fracSub}>/5</Text></Text>
      </View>

      <FlatList
        ref={flatRef}
        data={items}
        keyExtractor={item => item.key}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        onLayout={handleLayout}
        onScrollToIndexFailed={handleScrollFail}
        onScroll={handleScroll}
        scrollEventThrottle={150}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.listPad}
        windowSize={7}
        maxToRenderPerBatch={12}
        initialNumToRender={12}
      />

      {showFab && (
        <Pressable
          style={s.fab}
          onPress={() => flatRef.current?.scrollToIndex({ index: todayIdx, animated: true, viewPosition: 0 })}
          hitSlop={8}
        >
          <CalendarDays color="#000" size={15} strokeWidth={2.5}/>
          <Text style={s.fabText}>HOY</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },

  streakBar: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.border,
    paddingHorizontal: 16, paddingVertical: 10,
  },
  fire:       { fontSize: 17 },
  streakNum:  { color: C.accent, fontSize: 15, fontWeight: '800' },
  streakUnit: { color: C.dim, fontSize: 12 },
  barSep:     { width: 1, height: 14, backgroundColor: C.border, marginHorizontal: 2 },
  dotRow:     { flexDirection: 'row', gap: 5, flex: 1 },
  dot:        { width: 7, height: 7, borderRadius: 999, backgroundColor: C.border },
  dotOn:      { backgroundColor: C.accent },
  fraction:   { color: C.accent, fontSize: 13, fontWeight: '800' },
  fracSub:    { color: C.dim, fontSize: 11, fontWeight: '400' },

  // Sin paddingTop para que getItemLayout sea preciso
  listPad: { paddingHorizontal: 16, paddingBottom: 48 },

  // Separador de mes: marginVertical:7*2 + height:20 = 34 == MONTH_H
  monthRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    height: 20, marginVertical: 7,
  },
  monthLine:  { flex: 1, height: 1, backgroundColor: C.border },
  monthLabel: { color: C.dim, fontSize: 10, fontWeight: '800', letterSpacing: 2 },

  // Hero: padding:22*2=44 + border:1.5*2≈3 + marginBottom:6 + contenido≈181 = 234 == HERO_H
  hero: {
    backgroundColor: C.card, borderRadius: 22,
    borderWidth: 1.5, borderColor: C.border,
    padding: 22, marginBottom: 6,
  },
  heroDone:    { borderColor: C.accent },
  heroHead:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  heroMes:     { color: C.dim, fontSize: 12, fontWeight: '700', letterSpacing: 1.5 },
  hoyPill:     { backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  hoyTxt:      { color: '#000', fontSize: 10, fontWeight: '900', letterSpacing: 2.5 },
  heroNum:     { color: C.accent, fontSize: 72, fontWeight: '900', lineHeight: 78, marginTop: 4 },
  heroDayName: { color: C.dim, fontSize: 12, fontWeight: '800', letterSpacing: 2.5, marginBottom: 10 },
  heroSep:     { height: 1, backgroundColor: C.border, marginBottom: 12 },
  heroFoot:    { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroRutina:  { flex: 1, color: C.text, fontSize: 18, fontWeight: '700' },
  heroDoneCircle: {
    backgroundColor: C.accent, borderRadius: 999,
    width: 30, height: 30, alignItems: 'center', justifyContent: 'center',
  },
  heroArrow: {
    backgroundColor: C.accent, borderRadius: 10,
    width: 30, height: 30, alignItems: 'center', justifyContent: 'center',
  },

  // Fila: paddingVertical:9*2=18 + bubble:48 + border:1*2=2 + marginBottom:6 = 74 == ROW_H
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.card, borderRadius: 14,
    borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 12, paddingVertical: 9,
    marginBottom: 6,
  },
  rowRest:  { opacity: 0.35 },
  rowFaded: { opacity: 0.42 },

  bubble: {
    width: 48, height: 48, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.border,
  },
  bubbleDone: { backgroundColor: C.accent },
  bubbleNext: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.accent },
  bubAbbr: { color: C.dim, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  bubNum:  { color: C.text, fontSize: 18, fontWeight: '800', lineHeight: 22 },
  dark:    { color: '#000' },

  rowName: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  checkCircle: {
    backgroundColor: C.accent, borderRadius: 999,
    width: 24, height: 24, alignItems: 'center', justifyContent: 'center',
  },
  missedDot: { width: 8, height: 8, borderRadius: 999, backgroundColor: C.border },

  fab: {
    position: 'absolute', bottom: 24, right: 20,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.accent, borderRadius: 999,
    paddingHorizontal: 16, paddingVertical: 10,
    shadowColor: C.accent, shadowOpacity: 0.45, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  fabText: { color: '#000', fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
});
