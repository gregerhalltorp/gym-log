// Used only when upgrading version 1 data. The exercises themselves are in catalogue.json.

// How version 1 names map to bank exercises. `slot` is what a program slot gets,
// `log` is what past logged entries under that name were. Keys are lower case.
export const V1_NAMES: Record<string, { slot: string; log: string }> = {
  'hack squat': { slot: 'hack-squat', log: 'hack-squat' },
  'bench press': { slot: 'bench-press', log: 'bench-press' },
  'barbell or dumbbell row': { slot: 'barbell-row', log: 'barbell-row' },
  'walking lunges': { slot: 'walking-lunges', log: 'walking-lunges' },
  "captain's chair knee raises or reverse crunch": { slot: 'captains-chair-knee-raises', log: 'captains-chair-knee-raises' },
  'hanging knee raises': { slot: 'hanging-knee-raises', log: 'hanging-knee-raises' },
  'plank': { slot: 'plank', log: 'plank' },
  'romanian deadlift': { slot: 'romanian-deadlift', log: 'romanian-deadlift' },
  'overhead press': { slot: 'overhead-press', log: 'overhead-press' },
  'pull-ups or lat pulldown': { slot: 'pull-ups', log: 'lat-pulldown' },
  'bulgarian split squat': { slot: 'bulgarian-split-squat', log: 'bulgarian-split-squat' },
  'pallof press': { slot: 'pallof-press', log: 'pallof-press' },
  'dead bug': { slot: 'dead-bug', log: 'dead-bug' },
  'deadlift or trap bar deadlift': { slot: 'deadlift', log: 'deadlift' },
  'incline dumbbell press': { slot: 'incline-dumbbell-press', log: 'incline-dumbbell-press' },
  'seated cable row': { slot: 'seated-cable-row', log: 'seated-cable-row' },
  'leg press or goblet squat': { slot: 'leg-press', log: 'goblet-squat' },
  'calf raises': { slot: 'calf-raises', log: 'calf-raises' },
  'ab wheel': { slot: 'ab-wheel', log: 'ab-wheel' },
  "farmer's carry (per hand)": { slot: 'farmers-carry', log: 'farmers-carry' },
  'side plank': { slot: 'side-plank', log: 'side-plank' },
};
