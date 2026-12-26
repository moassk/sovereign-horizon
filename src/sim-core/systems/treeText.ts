/** The effects of tree events in words, made from the same numbers the game applies. */
import { COUNTRIES } from '../../data/countries';
import type { TreeEffects } from '../../data/trees';
import { GAUGE_AR, type Gauge } from '../palestineRules';
import type { WorldState } from '../types';

const NUMBER_AR: Record<string, readonly [label: string, unit: string]> = {
  stability: ['استقرار', ''], growth: ['نمو سنوي', '%'], debt: ['دين من الناتج', '%'], inflation: ['تضخم', '%'],
  worldTension: ['توتر عالمي', ''], deterrence: ['ردع', ''], oilPrice: ['سعر النفط', '%'], oilProduction: ['إنتاج النفط', '%'],
  taxIncome: ['دخل الضرائب', '%'], divisionOrg: ['تنظيم الفرق', '%'], domesticDecisionSpeed: ['سرعة القرارات الداخلية', '%'],
  treasuryPctGdp: ['من الناتج إلى الخزينة', '%'], closure: ['إغلاق المعابر', ''], control: ['منطقة أ', '%'],
};
const GROUP_AR: Record<string, string> = {
  gcc: 'دول الخليج', arab: 'الدول العربية', west: 'الدول الغربية', europe: 'أوروبا', islamic: 'الدول الإسلامية',
  majors: 'الدول الكبرى', armsSellers: 'مصدّري السلاح',
};
const WAR_AR: Record<string, string> = { IRQ_coalition: 'حرب مع أمريكا وبريطانيا', YEM_houthi: 'حرب اليمن', PSE_independence: 'حرب الاستقلال' };

const signed = (n: number, unit: string) => `${n > 0 ? '+' : '-'}${Math.round(Math.abs(n) * 100) / 100}${unit}`;

/** Every effect as one short phrase. */
export function treeEffectParts(w: WorldState, effects: TreeEffects): string[] {
  const nation = (id: string) => COUNTRIES[w.index[id]]?.nameAr ?? id;
  return Object.entries(effects).flatMap(([key, value]): string[] => {
    const number = NUMBER_AR[key];
    if (number) return value === 0 ? [] : [`${signed(Number(value), number[1])} ${number[0]}`];
    switch (key) {
      case 'relations':
        return Object.entries(value as Record<string, number>).filter(([, n]) => n !== 0).map(([who, n]) => `${signed(n, '')} علاقات مع ${GROUP_AR[who] ?? nation(who)}`);
      case 'gauges':
        return Object.entries(value as Record<Gauge, number>).map(([g, n]) => `${signed(n, '')} ${GAUGE_AR[g as Gauge]}`);
      case 'gaugeShock':
        return Object.entries(value as Record<Gauge, number>).map(([g, n]) => `${signed(n, '')} ${GAUGE_AR[g as Gauge]} (مؤقت)`);
      case 'timed':
        return (value as Array<{ effect: TreeEffects; forDays?: number; afterDays?: number }>).flatMap((t) =>
          treeEffectParts(w, t.effect).map((p) => `${p}${t.forDays ? ` لمدة ${t.forDays} يومًا` : ''}${t.afterDays ? ` بعد ${t.afterDays} يومًا` : ''}`),
        );
      case 'followUp': {
        const f = value as { afterDays: number; effects: TreeEffects };
        return treeEffectParts(w, f.effects).map((p) => `${p} بعد ${f.afterDays} يومًا`);
      }
      case 'influence': {
        const i = value as { country: string; by: string; pct: number };
        return [`${signed(i.pct, '%')} نفوذ ${nation(i.by)} في ${nation(i.country)}`];
      }
      case 'clearanceHold':
        return [`حجز أموال المقاصة ${Math.round(Number(value) * 10) / 10} شهرًا`];
      case 'divided':
        return [value ? 'انقسام الضفة وغزة' : 'انتهاء الانقسام'];
      case 'sanctionsRelief':
        return [`رفع ${value as number}% من العقوبات`];
      case 'defensePact':
        return (value as string[]).map((id) => `تحالف دفاعي مع ${nation(id)}`);
      case 'leader':
        return ['قائد جديد للدولة'];
      case 'borderClash': {
        const foe = typeof value === 'object' ? (value as { with: string }).with : (value as string);
        return [foe === 'ISIS' ? 'قتال مع داعش داخل البلاد' : `اشتباكات مع ${nation(foe)}`];
      }
      case 'foreignTroopsLeave':
        return [`قوات ${nation(value as string)} تغادر`];
      case 'startWar':
        return [`تبدأ ${WAR_AR[value as string] ?? 'حرب'}`];
      case 'endWar':
        return [`تنتهي ${WAR_AR[value as string] ?? 'الحرب'}`];
      default:
        return [];
    }
  });
}

export const treeEffectsAr = (w: WorldState, effects: TreeEffects): string => treeEffectParts(w, effects).join(' · ');
