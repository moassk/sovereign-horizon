/**
 * Quarrels of the era that stay cold: both sides are hostile, but something bigger keeps the peace.
 * An AI starts such a war only when world tension reaches `minTension`.
 */
export const FROZEN_CONFLICTS: ReadonlyArray<{ pair: readonly [string, string]; minTension: number; heldBackBy: string }> = [
  { pair: ['USA', 'CUB'], minTension: 90, heldBackBy: 'تفاهم 1962 بعدم غزو كوبا' },
  { pair: ['CHN', 'TWN'], minTension: 70, heldBackBy: 'الحماية الأمريكية للمضيق' },
  { pair: ['USA', 'PRK'], minTension: 60, heldBackBy: 'هدنة 1953 والمعاهدة الصينية' },
  { pair: ['KOR', 'PRK'], minTension: 45, heldBackBy: 'هدنة 1953 والجيوش على الخط الفاصل' },
];
