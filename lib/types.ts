export type Routine = { id: string; name: string; order_index: number };
export type Exercise = { id: string; routine_id: string; name: string; category: string; order_index: number; default_sets: number };
export type WorkoutLog = { id: string; routine_id: string | null; started_at: string; completed_at: string | null; routines?: { name: string } | null };
export type SetLog = {
  id: string; workout_log_id: string; exercise_id: string;
  set_number: number; weight: number; reps: number; is_completed: boolean; notes: string | null;
};

// Local state while a workout is live (not yet pushed to Supabase)
export type LiveSet = { weight: string; reps: string; done: boolean };
export type LiveExercise = Exercise & { sets: LiveSet[]; swiped?: boolean };

export const e1rm = (weight: number, reps: number) => reps === 1 ? weight : weight * (1 + reps / 30); // Epley
