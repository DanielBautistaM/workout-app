# Workout Tracker

Tracker de entrenamiento personal: Expo + TypeScript + Supabase. Sin login — abre directo al dashboard.

## Setup

1. Crea un proyecto en [supabase.com](https://supabase.com) → SQL Editor → ejecuta `supabase/schema.sql` (crea tablas + seed de las 5 rutinas).
2. Copia `.env.example` a `.env` y pon tu URL y anon key (Settings → API).
3. `npm install && npx expo start`

## Estructura

- `app/(tabs)/` — Entrenar (rutinas), Historial, Progreso
- `app/workout/[routineId].tsx` — tracker en vivo: series con kg/reps, checkmark, rest timer 90s, prefill de la última sesión
- `app/history/[logId].tsx` — detalle de cada entrenamiento
- `components/LineChart.tsx` — gráfico SVG ligero (peso máximo / 1RM estimado Epley)
- `supabase/schema.sql` — DDL + seed
