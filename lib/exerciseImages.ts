// Exact seed-name → image from free-exercise-db (public domain). All URLs verified.
const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
const img = (id: string) => BASE + encodeURIComponent(id) + '/0.jpg';

const IMG: Record<string, string> = {
  // Push
  'Press de banca plano con mancuernas': img('Dumbbell_Bench_Press'),
  'Elevación frontal en polea': img('Front_Cable_Raise'),
  'Fondos en paralelas': img('Parallel_Bar_Dip'),
  'Peck Deck': img('Butterfly'),
  'Elevación lateral en polea': img('Cable_Seated_Lateral_Raise'),
  'Elevación lateral con mancuernas': img('Side_Lateral_Raise'),
  'Press francés en banco inclinado': img('Cable_Incline_Triceps_Extension'),
  'Extensión de tríceps unilateral en polea': img('Cable_One_Arm_Tricep_Extension'),
  'Press de pecho en máquina agarre neutro': img('Machine_Bench_Press'),
  'Press de banca inclinado con mancuernas': img('Incline_Dumbbell_Press'),
  'Fondos en máquina para tríceps': img('Dip_Machine'),
  'Elevación lateral con mancuernas sentado': img('Seated_Side_Lateral_Raise'),
  'Press francés acostado con barra': img('EZ-Bar_Skullcrusher'),
  // Pull
  'Jalón al pecho unilateral en máquina': img('One_Arm_Lat_Pulldown'),
  'Remo sentado agarre neutro': img('Seated_Cable_Rows'),
  'Remo con barra en Multipower': img('Smith_Machine_Bent_Over_Row'),
  'Peck Deck Inverso (Pájaros)': img('Reverse_Flyes'),
  'Face Pull en polea': img('Face_Pull'),
  'Remo Gironda en polea baja': img('Low_Pulley_Row_To_Neck'),
  'Curl de bíceps con mancuernas de pie': img('Dumbbell_Bicep_Curl'),
  'Curl de bíceps en polea recta': img('Standing_Biceps_Cable_Curl'),
  'Extensiones de espalda': img('Hyperextensions_Back_Extensions'),
  'Jalón al pecho agarre estrecho neutro': img('Close-Grip_Front_Lat_Pulldown'),
  'Jalón al pecho agarre prono': img('Wide-Grip_Lat_Pulldown'),
  'Remo unilateral en máquina': img('Leverage_Iso_Row'),
  'Remo Gironda unilateral en polea baja': img('Seated_One-arm_Cable_Pulley_Rows'),
  'Band Pull-aparts en polea': img('Band_Pull_Apart'),
  'Pájaros en polea alta unilateral': img('Cable_Rear_Delt_Fly'),
  'Curl araña con barra Z': img('Spider_Curl'),
  'Curl predicador unilateral con mancuerna': img('One_Arm_Dumbbell_Preacher_Curl'),
  // Legs
  'Máquina de abductores': img('Thigh_Abductor'),
  'Sentadilla Hack': img('Hack_Squat'),
  'Elevación de talones en prensa a 45°': img('Calf_Press_On_The_Leg_Press_Machine'),
  'Prensa de piernas a 45°': img('Leg_Press'),
  'Hip Thrust con barra': img('Barbell_Hip_Thrust'),
  'Extensión de cuádriceps en máquina': img('Leg_Extensions'),
  'Curl femoral sentado': img('Seated_Leg_Curl'),
  'Crunch abdominal': img('Crunches'),
};

const FALLBACK: Record<string, string> = {
  Push: img('Dumbbell_Bench_Press'),
  Pull: img('Seated_Cable_Rows'),
  Legs: img('Leg_Press'),
};

export const imageFor = (name: string, category: string) => IMG[name] ?? FALLBACK[category] ?? FALLBACK.Push;
