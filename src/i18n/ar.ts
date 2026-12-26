import { COUNTRY_INDEX_BY_ID } from '../data/countries';
import { isolateNumbers } from './numberFormat';
import { COUNTRIES, type GeoRegion } from '../data';
import { dayToDate, getStrategicZoneById, type CausalEvent } from '../sim-core';

export type MapLens = 'political' | 'economy' | 'conflict';

const MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function formatSimDateAr(dayIndex: number): string {
  const { year, month, day } = dayToDate(dayIndex);
  return `${day} ${MONTHS_AR[month]} ${year}`;
}

export function formatGdpAr(billions: number): string {
  if (billions >= 1000) return `${(billions / 1000).toFixed(2)} تريليون $`;
  if (billions >= 10) return `${billions.toFixed(0)} مليار $`;
  return `${billions.toFixed(1)} مليار $`;
}

/** Billions of dollars in words: «19.6 مليار $», «480 مليون $». */
export function moneyAr(billions: number, digits = 1): string {
  const n = Math.abs(billions);
  const sign = billions < 0 ? '-' : '';
  if (n < 0.0005) return '0 $';
  if (n >= 999.5) return `${sign}${(n / 1000).toFixed(2)} تريليون $`;
  if (n >= 0.9995) return `${sign}${n.toFixed(n >= 99.5 ? 0 : digits)} مليار $`;
  return `${sign}${Math.round(n * 1000)} مليون $`;
}

/** Political power in words: «35 نقطة سياسية». */
export function ppAr(points: number): string {
  return countAr(points, 'نقطة سياسية واحدة', 'نقطتان سياسيتان', 'نقاط سياسية', 'نقطة سياسية');
}

export function formatPct(val: number, signed = false): string {
  const prefix = signed && val > 0 ? '+' : '';
  return isolateNumbers(`${prefix}${val.toFixed(1)}%`);
}

export const TIER_LABEL_AR: Record<number, string> = {
  1: 'قوة عظمى · المستوى 1',
  2: 'قوة إقليمية · المستوى 2',
  3: 'دولة · المستوى 3',
};

export const GEO_REGION_AR: Record<GeoRegion, string> = {
  mena: 'الشرق الأوسط وشمال أفريقيا',
  europe: 'أوروبا',
  asia: 'آسيا',
  americas: 'الأمريكتان',
  africa: 'أفريقيا',
  oceania: 'أوقيانوسيا',
};

export const LENS_LABEL_AR: Record<MapLens, string> = {
  political: 'السياسي والتضاريس',
  economy: 'الاقتصادي',
  conflict: 'العلاقات والحروب',
};

export const LENS_LEGEND_AR = {
  economy: {
    title: 'قوة الاقتصاد والاستقرار معًا:',
    items: { strong: 'قوي', healthy: 'جيد', moderate: 'متوسط', strained: 'متعثر', distressed: 'منهار' },
  },
  conflict: {
    title: 'علاقتها ببلدك:',
    items: {
      player: 'بلدك',
      ally: 'حليف',
      friendly: 'صديقة',
      warm: 'جيدة',
      neutral: 'محايدة',
      tense: 'متوترة',
      hostile: 'معادية',
      war: 'في حرب',
    },
  },
} as const;

export function countryNameAr(index: number): string {
  if (index < 0 || index >= COUNTRIES.length) return 'النظام العالمي';
  return COUNTRIES[index].nameAr;
}

/** Arabic name for a country id such as "USA"; the UI never shows the id itself. */
export function countryIdNameAr(countryId: string | null | undefined): string {
  return countryNameAr(COUNTRY_INDEX_BY_ID[countryId ?? ''] ?? -1);
}

export function formatCausalEventAr(ev: CausalEvent): string {
  return isolateNumbers(namePlaces(causalEventText(ev)));
}

/** Some engine labels carry a zone's id (LBN_capital); the reader gets its name. */
function namePlaces(text: string): string {
  return text.replace(/\b[A-Z]{3}_[a-z0-9_]+/g, (id) => getStrategicZoneById(id)?.nameAr ?? countryIdNameAr(id.slice(0, 3)));
}

function causalEventText(ev: CausalEvent): string {
  const actor = countryNameAr(ev.countryIndex);
  const target = ev.targetIndex >= 0 ? countryNameAr(ev.targetIndex) : '';

  switch (ev.kind) {
    case 'energy_shock':
      return `صدمة طاقة عالمية ترفع ضغوط الإمداد (مؤشر ${Math.round(ev.value)})`;
    case 'price_shock':
      return `قفزة حادة في أسعار ${ev.label ?? 'الموارد'} العالمية (${Math.round(ev.value)}% من الأساس)`;
    case 'inflation_spike':
      return `ارتفاع حاد في التضخم داخل ${actor} إلى ${ev.value.toFixed(1)}%`;
    case 'inflation_cooled':
      return `تراجع وتباطؤ التضخم في ${actor} إلى ${ev.value.toFixed(1)}%`;
    case 'debt_stress':
      return `ضغوط ديون سيادية في ${actor} (${Math.round(ev.value)}% من الناتج)`;
    case 'gdp_expansion':
      return `تسارع النمو الاقتصادي في ${actor} (+${ev.value.toFixed(1)}%)`;
    case 'gdp_contraction':
      return `انكماش اقتصادي مسجّل في ${actor} (${ev.value.toFixed(1)}%)`;
    case 'stability_drop':
      return `تراجع ملحوظ في الاستقرار الداخلي في ${actor} (${Math.round(ev.value)}/100)`;
    case 'stability_recovery':
      return `تعافٍ وتحسن في الاستقرار الداخلي في ${actor} (${Math.round(ev.value)}/100)`;
    case 'policy_change':
      return ev.label
        ? `${ev.label} في ${actor}`
        : `تعديل السياسة المالية والاقتصادية في ${actor}`;
    case 'focus_completed':
      return `إنجاز قرار استراتيجي في ${actor}: «${ev.label ?? 'مشروع وطني'}»`;
    case 'relations_improved':
      return `تقارب دبلوماسي بين ${actor} و${target} (العلاقات ${Math.round(ev.value)})${ev.label ? ` — ${ev.label}` : ''}`;
    case 'alliance_formed':
      return `توقيع تحالف عسكري مشترك بين ${actor} و${target}`;
    case 'alliance_broken':
      return `إلغاء التحالف العسكري بين ${actor} و${target}`;
    case 'sanctions_imposed':
      return `${actor} تفرض عقوبات اقتصادية على ${target}`;
    case 'sanctions_lifted':
      return `${actor} ترفع العقوبات الاقتصادية عن ${target}`;
    case 'force_recruited':
      return `تجنيد وتشكيل وحدات ${ev.label ?? 'عسكرية'} جديدة في ${actor}`;
    case 'ammo_stockpiled':
      return `تعزيز مخزون ${ev.label ?? 'الذخائر'} في ${actor} (+${Math.round(ev.value)})`;
    case 'war_declared':
      return `${actor} تعلن الحرب على ${target}${ev.label ? ` — السبب: ${ev.label}` : ''}`;
    case 'border_incident':
      return `اشتباك على الحدود بين ${actor} و${target} يعيد خلافهما القديم`;
    case 'foreign_troops_left':
      return `قوات ${actor} تغادر أراضي ${target}`;
    case 'access_granted':
      return `${actor} تسمح لقوات ${target} بالمرور في أرضها`;
    case 'war_aid_sent':
      return `${actor} ترسل ${ev.label === 'cash' ? 'مالًا' : 'ذخيرة'} إلى حليفتها ${target} في الحرب`;
    case 'war_call_refused':
      return `${actor} ترفض دخول الحرب مع ${target}`;
    case 'war_ended':
      if (ev.value > 0) return `انتصار ${actor} على ${target} في ختام الحرب`;
      if (ev.value < 0) return `نجاح ${target} في صد هجوم ${actor} وحسم الحرب`;
      return `توقيع اتفاق سلام وإنهاء القتال بين ${actor} و${target}`;
    case 'front_shift':
      return `تحوّل ميداني لصالح ${actor} على جبهة ${target} (الجبهة ${Math.round(ev.value)})`;
    case 'ammo_depleted':
      return `نفاد مخزون الصواريخ لدى ${actor} في المواجهة ضد ${target}`;
    case 'interceptors_depleted':
      return `استنزاف الصواريخ الاعتراضية للدفاع الجوي في ${actor}`;
    case 'ai_policy_stabilize':
      return `إجراءات استقرار اقتصادي ودفاعي للقيادة في ${actor}`;
    case 'victory_achieved':
      return `تحقيق النصر الاستراتيجي لـ ${actor}: مسار ${ev.label ?? 'الهيمنة'}!`;
    case 'campaign_defeat':
      return `نهاية الحملة — هزيمة ${actor}: ${ev.label ?? 'سقوط استراتيجي'}${target ? ` (${target})` : ''}`;
    case 'industry_upgraded':
      return `ترقية الصناعة الدفاعية في ${actor} إلى المستوى L${Math.round(ev.value)}${ev.label ? ` (${ev.label})` : ''}`;
    case 'tank_designed':
      return `تدشين تصميم دبابة وطنية جديدة في ${actor}: «${ev.label ?? 'دبابة وطنية'}» (تقييم ${Math.round(ev.value)})`;
    case 'unsc_resolution_passed':
      return `مجلس الأمن يقرّ «${ev.label ?? 'قرار دولي'}» ضد ${target} بمبادرة من ${actor}`;
    case 'unsc_resolution_vetoed':
      return `تعطيل قرار مجلس الأمن ضد ${target}: ${ev.label ?? `استخدام حق النقض (الفيتو) من ${actor}`}`;
    case 'unsc_lobby_success':
      return `نجاح حشد دبلوماسي لـ ${actor} للحصول على حماية الفيتو من ${target}`;
    case 'arms_leverage_cutoff':
      return `ضغط مورّد السلاح: ${actor} يعلّق قطع الغيار عن ${target} (اعتماد ${Math.round(ev.value)}% · -25% اعتمادية)`;
    case 'leader_trait_impact':
      return `أثر سمات القيادة في ${actor}: ${ev.label ?? 'تحسين الأداء الاستراتيجي'}`;
    case 'economic_cycle_shift':
      return `تحوّل الدورة الاقتصادية العالمية: ${ev.label ?? 'تبدّل في الأسواق الدولية'}`;
    case 'corruption_drain':
      return `نزيف الفساد الإداري في ${actor}: ${ev.label ?? `استنزاف ${Math.round(ev.value)}% من الإيرادات الضريبية`}`;
    case 'budget_pillar_shift':
      return `تعديل الميزانية الثلاثية في ${actor}: ${ev.label ?? 'إعادة توزيع الإنفاق العام'}`;
    case 'newspaper_decision':
      return `قرار عاجل في ${actor} (الجريدة العالمية): «${ev.label ?? 'استجابة استراتيجية'}»`;
    case 'foreign_investment':
      return `استثمار خارجي من ${actor} في ${target}: ${ev.label ?? 'مشروع استراتيجي'} (النفوذ ${Math.round(ev.value)})`;
    case 'arms_market_purchase':
      return `صفقة تسليح عالمية: ${actor} تشتري «${ev.label ?? 'حزمة تسليح'}» من ${target}`;
    case 'tank_export_listed':
      return `${actor} تطرح دبابتها الوطنية للتصدير في سوق السلاح: ${ev.label ?? 'دبابة المستوى 3'}`;
    case 'tank_export_sold':
      return `تصدير دبابة المستوى 3: ${actor} تبيع دفعة إلى ${target} — ${ev.label ?? `${ev.value.toFixed(1)} مليار $`}`;
    case 'opec_vote_passed':
      return `قرار أوبك+ بمبادرة ${actor}: ${ev.label ?? `سعر النفط ${ev.value.toFixed(1)} $ للبرميل`}`;
    case 'oil_price_shock':
      return `صدمة في سوق النفط العالمي: ${ev.label ?? `${ev.value.toFixed(1)} $ للبرميل`}`;
    case 'bloc_vote_passed':
      return `قرار تكتل دفاعي: ${ev.label ?? 'مبادرة دفاعية مشتركة'}`;
    case 'bloc_collective_defense':
      return `الدفاع الجماعي: ${actor} تتحرك ضد ${target} — ${ev.label ?? 'تفعيل ميثاق التكتل'}`;
    case 'cyber_op_launched':
      return `عملية حرب ظل سيبرانية: ${actor} تطلق «${ev.label ?? 'عملية سيبرانية'}» ضد ${target}`;
    case 'cyber_op_detected':
      return ev.countryIndex >= 0
        ? `رصد اختراق سيبراني ضد ${target}: إسناد محتمل إلى ${actor} — ${ev.label ?? `ثقة ${Math.round(ev.value)}%`}`
        : `رصد هجوم سيبراني مجهول ضد ${target} — ${ev.label ?? `ضباب إسناد ${Math.round(ev.value)}%`}`;
    case 'shadow_false_flag_misattributed':
      return `تضليل استخباراتي (راية كاذبة): إسناد الهجوم ضد ${target} إلى ${actor} — ${ev.label ?? `ثقة ${Math.round(ev.value)}%`}`;
    case 'shadow_false_flag_exposed':
      return `انكشاف عملية راية كاذبة! فضيحة استخباراتية ضد ${actor} بعد استهداف ${target} — ${ev.label ?? ''}`;
    case 'satellite_unlocked':
      return `إطلاق قمر صناعي استراتيجي في ${actor}: «${ev.label ?? 'منظومة فضائية'}» (${Math.round(ev.value)}/3)`;
    case 'deterrence_doctrine_changed':
      return `تحديث عقيدة الردع الاستراتيجي في ${actor}: «${ev.label ?? 'عقيدة جديدة'}»`;
    case 'strategic_munitions_produced':
      return `تعزيز مخزون الذخائر الاستراتيجية في ${actor} (${ev.label ?? `${Math.round(ev.value)}%`})`;
    case 'escalation_alert':
      return `رفع مستوى الاستنفار الردعي في ${actor}${target ? ` أمام ${target}` : ''}: «${ev.label ?? `المرحلة ${Math.round(ev.value)}`}»`;
    case 'deterrence_standoff':
      return `مواجهة ردع استراتيجي حادة بين ${actor}${target ? ` و${target}` : ''}: «${ev.label ?? 'حافة الهاوية'}»`;
    case 'crisis_deescalated':
      return `خفض التصعيد الدبلوماسي من ${actor}${target ? ` مع ${target}` : ''} (${ev.label ?? 'تهدئة'})`;
    case 'nemesis_identified':
      return `رصد الخصم الرئيسي المتكيّف: ${ev.label ?? actor}`;
    case 'nemesis_counter_move':
      return `تحرّك مضاد من الخصم الرئيسي (${actor}) ضد ${target || 'دولتك'}: ${ev.label ?? 'تصعيد موجّه'}`;
    case 'leader_succession':
      return `انتقال قيادي تاريخي في ${actor} (${Math.round(ev.value)}): تولّي ${ev.label ?? 'قيادة جديدة'}`;
    case 'crisis_started':
      return `${ev.label ?? 'أزمة'} في ${actor}`;
    case 'crisis_ended':
      return `انتهت أزمة ${actor} (${ev.label ?? 'أزمة'})`;
    case 'resource_trade_created':
      return `عقد استيراد موارد: ${actor} تستورد ${ev.label ?? 'موارد استراتيجية'} من ${target}`;
    case 'resource_trade_cancelled':
      return `إلغاء عقد تجارة موارد في ${actor}${target ? ` مع ${target}` : ''}${ev.label ? ` — ${ev.label}` : ''}`;
    case 'building_completed':
      return `اكتمال بناء ${ev.label ?? 'منشأة'} في ${actor} (العدد ${Math.round(ev.value)})`;
    case 'company_upgraded':
      return `ترقية شركة وطنية في ${actor}: ${ev.label ?? `المستوى ${Math.round(ev.value)}`}`;
    case 'conscription_law_changed':
      return `تعديل قانون التجنيد في ${actor} إلى: ${ev.label ?? 'تعبئة جديدة'} (${ev.value}% من السكان)`;
    case 'equipment_purchased':
      return `شراء عتاد عسكري عبر الخزينة في ${actor}: ${ev.label ?? `+${Math.round(ev.value)}`}`;
    case 'division_deployed':
      return `نشر فرقة عسكرية جديدة في ${actor}: ${ev.label ?? 'فرقة قتالية'} (${Math.round(ev.value)} كتائب)`;
    case 'general_level_up':
      return `ترقية قائد عسكري في ${actor}: ${ev.label ?? `المستوى ${Math.round(ev.value)}`}`;
    case 'battle_started':
      return `اندلاع معركة برية بين ${actor} و${target} في قطاع ${ev.label ?? 'الحدود'}`;
    case 'battle_resolved':
      return `حسم المعركة البرية لصالح ${actor} ضد ${target}: ${ev.label ?? ''}`;
    case 'convoy_raided':
      return `اعتراض قوافل تجارية لـ ${target} بواسطة أسطول ${actor}: ${ev.label ?? ''}`;
    case 'airdrop_executed':
      return `عملية إنزال جوي للمظليين من ${actor}: ${ev.label ?? ''}`;
    case 'cas_strike':
      return `غارة إسناد جوي قريب لـ ${actor} فوق ${ev.label ?? 'الجبهة'} (+${Math.round(ev.value)}% ضرر)`;
    case 'sea_crossing_blocked':
      return `رفض عبور بحري لـ ${actor}: ${ev.label ?? 'نقص سفن النقل أو السيادة'}`;
    case 'casus_belli_started':
      return `بدء تبرير ذريعة حرب (${ev.label ?? 'ذريعة'}) من ${actor} ضد ${target} (${daysAr(Math.round(ev.value))})`;
    case 'casus_belli_ready':
      return `اكتمال ذريعة الحرب (${ev.label ?? 'جاهزة'}) لـ ${actor} ضد ${target}`;
    case 'surprise_war_penalty':
      return `عقوبات حرب مفاجئة ضد ${actor} بعد الهجوم على ${target}: ${ev.label ?? ''}`;
    case 'guarantee_issued':
      return `${actor} تمنح ضماناً دفاعياً سيادياً لـ ${target} (التوتر العالمي ${Math.round(ev.value)})`;
    case 'coalition_intervention':
      return `تدخل دفاعي من ${actor} ضد ${target}: ${ev.label ?? 'تفعيل الائتلاف الدولي'}`;
    case 'peace_conference_opened':
      return `افتتاح مؤتمر سلام بعد استسلام ${target} برئاسة ${actor}: ${ev.label ?? ''}`;
    case 'peace_demand_submitted':
      return `تقديم مطلب في مؤتمر السلام من ${actor} ضد ${target}: ${ev.label ?? ''} (${Math.round(ev.value)} نقطة حرب)`;
    case 'peace_conference_finalized':
      return `اختتام مؤتمر السلام ضد ${target} وتثبيت التسوية: ${ev.label ?? ''}`;
    case 'occupation_sabotage':
      return `عملية مقاومة وتخريب في مناطق ${actor} المحتلة من قِبل ${target}: ${ev.label ?? ''}`;
    case 'zone_looted':
      return `نهب موارد منطقة محتلة بواسطة ${actor} على حساب ${target}: ${ev.label ?? ''}`;
    case 'scorched_earth':
      return `تطبيق سياسة الأرض المحروقة بواسطة ${actor}: ${ev.label ?? ''}`;
    case 'mercenary_hired':
      return `تعاقد عسكري خاص في ${actor}: ${ev.label ?? ''}`;
    case 'mercenary_disbanded':
      return `إنهاء/انسحاب قوات مرتزقة في ${actor}: ${ev.label ?? ''}`;
    default:
      return ev.label ? `${ev.label} (${actor})` : `حدث استراتيجي في ${actor}`;
  }
}

export const UI_AR = {
  title: 'ميزان القوى 2000',
  subtitle: 'Sovereign Horizon 2000 · غرفة العمليات',
  noCountrySelected: 'اختر دولة على الخريطة',
  stepDay: 'تقديم يوم واحد',
  play: 'تشغيل المحاكاة',
  pause: 'إيقاف مؤقت',
  statusPaused: 'متوقف',
  statusRunning: 'جارٍ',
  close: 'إغلاق',
  coreMetrics: 'المؤشرات الأساسية',
  causalityLog: 'سجل السببية',
  whyHappened: 'لماذا حدث هذا؟',
  rootCause: 'حدث جذري مباشر (لا يسبقه سبب مسجّل)',
  noEventsYet: 'لا توجد أحداث سببية مسجّلة بعد — شغّل الزمن لمراقبة العالم.',
  linkedCause: 'السبب المرتبط',
  gdp: 'الناتج المحلي الإجمالي',
  debtToGdp: 'الدين إلى الناتج',
  inflation: 'التضخم السنوي',
  stability: 'الاستقرار الداخلي',
  energyBalance: 'ميزان الطاقة',
  budgetBalance: 'فائض / عجز الميزانية',
  energyExporter: 'مصدّر صافٍ',
  energyImporter: 'مستورد صافٍ',
  energyBalanced: 'متوازن',
  activeWars: 'الحروب النشطة',
  noActiveWars: 'لا توجد حروب نشطة حالياً — العالم في حالة سلام نسبي.',
  focusTree: 'شجرة القرارات',
  unscCouncil: 'مجلس الأمن والضغوط',
  worldLedger: 'سجل ترتيب الدول',
  worldNewspaper: 'الجريدة العالمية',
  campaignEnd: 'نهاية الحملة',
  quickGuide: 'دليل أول 5 دقائق',
  tankCustomizer: 'مُصمّم الدبابة الوطنية',
  influenceMarket: 'النفوذ وسوق السلاح',
  blocsCouncil: 'أوبك والتكتلات',
  startCampaign: 'ابدأ الحملة',
  saveLoad: 'حفظ / تحميل',
  simErrorTitle: 'حدث خطأ في محرك المحاكاة وتم إيقاف الزمن مؤقتاً',
  simErrorDismiss: 'إغلاق التنبيه',
  simErrorDetails: 'تفاصيل الخطأ',
} as const;

export const COMMAND_ERROR_AR: Record<string, string> = {
  'cmd.error.noWorld': 'المحرك غير جاهز بعد.',
  'cmd.error.invalidCountry': 'دولة غير صالحة للأمر.',
  'cmd.error.wrongPlayer': 'لا يمكن تنفيذ أوامر باسم دولة أخرى.',
  'cmd.error.commandRejected': 'تعذر تنفيذ الأمر المطلوب.',
  'cmd.error.executionFailed': 'حدث خطأ أثناء تنفيذ الأمر.',
};

/** Confirmation dialogs for actions that cannot be taken back. */
export const CONFIRM_AR = {
  cancel: 'إلغاء',
  surpriseWarTitle: (name: string) => `حرب مفاجئة على ${name}؟`,
  surpriseWarBody: (tension: number) =>
    `تبدأ الحرب فوراً ولا يمكن التراجع: +${tension} توتر عالمي، −15 استقرار، وعقوبات من القوى العظمى.`,
  surpriseWarConfirm: 'أعلن الحرب',
  surpriseWarDone: (name: string) => `تم إعلان حرب مفاجئة على ${name} (عقوبات دولية!)`,
  joinWarTitle: (enemy: string) => `ندخل الحرب ضد ${enemy}؟`,
  joinWarBody: (side: string, enemy: string) =>
    `تصير دولتك في حرب رسمية مع ${enemy} إلى جانب ${side}، ولا تنتهي إلا بصلح. لا تُحسب حربًا مفاجئة، وعلاقتك مع ${side} ترتفع 15.`,
  joinWarConfirm: 'ندخل الحرب',
  joinWarDone: (side: string) => `دخلت دولتك الحرب إلى جانب ${side}`,
  signalTitle: (name: string) => `إشارة ردع نحو ${name}؟`,
  signalBody: 'ترفع التوتر العالمي ومستوى التصعيد مع هذه الدولة، وتسوء العلاقة معها.',
  signalConfirm: 'أرسل الإشارة',
  signalDone: (name: string) => `تم إرسال إشارة ردع استراتيجي نحو ${name}`,
  disbandTitle: (name: string) => `تسريح ${name}؟`,
  disbandBody: 'تختفي الفرقة من الخريطة نهائيًا. لا يمكن التراجع.',
  disbandConfirm: 'سرّح الفرقة',
  disbandDone: (name: string) => `تم تسريح ${name}`,
  lootTitle: (name: string) => `نهب ${name}؟`,
  lootBody: 'تأخذ مالًا وعتادًا وموارد مرة واحدة، لكن المقاومة ترتفع والتوتر العالمي يزيد وعلاقاتك تسوء. لا يمكن التراجع.',
  lootConfirm: 'انهب المنطقة',
  lootDone: (name: string) => `تم تنفيذ نهب موارد ${name}`,
  scorchTitle: (name: string) => `الأرض المحروقة في ${name}؟`,
  scorchBody: 'تدمّر السكك ومحطات الإمداد في المنطقة حتى لا يستفيد منها العدو. إصلاحها مكلف بعد الحرب، وناتج بلدك ينخفض. لا يمكن التراجع.',
  scorchConfirm: 'دمّر المنشآت',
  scorchDone: (name: string) => `تم تطبيق الأرض المحروقة في ${name}`,
} as const;

/** The crises list of the overview tab (src/ui/CrisisList.tsx). */
export const CRISES_AR = {
  title: 'الأزمات الجارية',
  count: (n: number, max: number) => `${n} من ${max}`,
  none: 'لا توجد أزمات قريبة منك الآن.',
  over: 'انتهت',
  answer: (label: string) => `قرارك: ${label}`,
} as const;

/** Requests between nations in the diplomacy tab (src/ui/DiplomacyRequests.tsx). */
export const REQUESTS_AR = {
  title: 'المساعدة والطلبات',
  favors: (owedToMe: number, owedByMe: number) => `فضلك عليها: ${owedToMe} من 3 · فضلها عليك: ${owedByMe}`,
  costsFavor: 'فضل واحد',
  free: 'مجانًا',
  sendCash: 'مساعدة مالية',
  sendAmmo: 'مساعدة ذخيرة',
  cash: (billions: number) => moneyAr(billions, 2),
  ammo: (missiles: number, interceptors: number) => `${missiles} صاروخًا و${interceptors} اعتراضيًا`,
  aidExplain: 'حليفك في حرب. المساعدة تخرج من عندك، وتعطيك فضلًا عليه تطلب به شيئًا لاحقًا.',
  aidSent: (name: string) => `أُرسلت المساعدة إلى ${name}، وصار لك فضل عليها`,
  call: (enemy: string) => `ناديها إلى الحرب ضد ${enemy}`,
  callExplain: (name: string) => `تدخل ${name} حربك فورًا.`,
  called: (name: string) => `${name} دخلت الحرب معك`,
  allyNote: 'حليفك: أرضه مفتوحة لقواتك. إذا دخل حربًا تستطيع مساعدته وكسب فضل عليه.',
  access: 'إذن مرور لقواتك',
  accessExplain: 'تمر فرقك في أرضها وتقف فيها سنة كاملة. لا تستطيع إعلان الحرب عليها ما دام الإذن ساريًا.',
  accessGranted: (name: string) => `${name} فتحت أرضها لقواتك سنة كاملة`,
  endAccess: 'إنهاء إذن المرور',
  endAccessExplain: 'ترجع فرقك من أرضها إلى بلدك من نفسها.',
  accessLeft: (days: number) => `باقٍ ${daysAr(days)}`,
  accessEnded: (name: string) => `انتهى إذن المرور في ${name}`,
  vote: 'اطلب صوتها',
  voteExplain: 'تصوّت معك مرة واحدة في تكتل أو في مجلس الأمن خلال 180 يومًا، إلا ضد حليفها.',
  votePromised: 'وعدتك بصوتها في اقتراحك القادم',
  join: (side: string, enemy: string) => `ادخل حرب ${side} ضد ${enemy}`,
  joinCost: 'حرب رسمية',
  joinExplain: 'تقاتل إلى جانبها. ليست حربًا مفاجئة، فلا عقوبات ولا خسارة استقرار.',
} as const;

export const DIPLOMACY_DISABLED_AR = {
  wait: (days: number) => `متاح بعد ${daysAr(days)}`,
  relationsFull: 'العلاقة في أعلى مستوى، ولا يمكن رفعها أكثر',
  needPp: (required: number, available: number) =>
    `تحتاج إلى ${ppAr(required)} (المتوفر: ${Math.floor(available)})`,
  needRelations: (minRel: number, currentRel: number) =>
    `يتطلب علاقات ${minRel > 0 ? `+${minRel}` : minRel} على الأقل (الحالي: ${currentRel > 0 ? `+${currentRel}` : currentRel})`,
  sanctionsActive: 'لا يمكن التحالف مع دولة خاضعة لعقوباتك — ارفع العقوبات أولاً',
  needWorldTension: (minTension: number, currentTension: number) =>
    `يتطلب توتراً عالمياً ≥ ${minTension}% (الحالي: ${Math.round(currentTension)}%)`,
  needWorldTensionOrAggressor: (minTension: number, currentTension: number) =>
    `يتطلب توتراً عالمياً ≥ ${minTension}% (الحالي: ${Math.round(currentTension)}%) أو عدواناً من الهدف`,
  needAdjacency: 'يتطلب حدوداً برية مشتركة مع الدولة الهدف',
  alreadyAtWar: 'في حالة حرب نشطة بالفعل',
  activeCbExists: 'توجد ذريعة حرب نشطة بالفعل ضد هذه الدولة',
  needUnPariah: 'الهدف ليس دولة منبوذة خاضعة لعقوبات أو تدابير فعّالة من مجلس الأمن',
  needUnpaidLoans: 'لا توجد قروض أو تعويضات مستحقة متعثرة من هذه الدولة (يتطلب دين ≥140% أو خزينة سالبة)',
  needBreachedInvestments: 'لا يوجد خرق أو تجميد لاستثماراتك النشطة لدى هذه الدولة',
} as const;

export const DIVISION_DESIGNER_AR = {
  windowTitle: 'مصمم الفرق والتجنيد',
  openWide: 'فتح نافذة المصمم والتجنيد',
  armyXpToggle: 'خصم نقاط خبرة الجيش عند تعديل القالب (مطفأ)',
  armyXpUnavailable: 'الخصم غير متاح بعد، فتعديل القوالب مجاني. خبرة الجيش تُصرف الآن على تدريب الفرق على التضاريس.',
  newTemplate: 'قالب جديد',
  newTemplateTitle: 'إنشاء قالب فرقة جديد مستقل',
  templateLimitReached: 'تم بلوغ الحد الأقصى لقوالب الفرق (12 قالباً)',
  defaultNewTemplateName: (num: number) => `فرقة مخصصة ${num}`,
  editNoteNewOnly: 'تعديل القالب ينطبق فقط على الفرق التي تُدرّب لاحقاً ولا يغيّر الفرق القائمة.',
  newDraftBadge: 'مسودة قالب جديد',
  templateSaved: (name: string) => `تم حفظ قالب الفرقة: ${name}`,
  trainingStarted: (name: string) => `بدأ تدريب فرقة جديدة: ${name}`,
  needOneBattalion: 'أضف كتيبة قتالية واحدة على الأقل قبل الحفظ',
  sfCapExceeded: (projected: number, cap: number) =>
    `تجاوز سقف القوات الخاصة (${projected}/${cap} كتيبة — الحد الأقصى 6% من الجيش)`,
  insufficientManpower: (required: number) =>
    `القوى البشرية غير كافية لحفظ القالب (المطلوب ${required.toLocaleString('en-US')})`,
  insufficientEquipment: (label: string, required: number) =>
    `نقص في ${label} لحفظ القالب (المطلوب ${required})`,
  eqInfantryGear: 'عتاد المشاة',
  eqArmor: 'الدبابات والمدرعات',
  eqArtillery: 'المدفعية',
  eqSupportGear: 'معدات الإسناد',
  breakthrough: 'اختراق',
  breakthroughTitle: 'ما تقل به خسارة تنظيم الفرقة المهاجمة بفضل المدرعات في السهول والصحراء والسواحل (نصفه في المدن، ولا شيء في الجبال والإنزال)',
} as const;

export const UNSC_UI_AR = {
  votePreviewTitle: 'معاينة تصويت الأعضاء الخمسة الدائمين قبل الطرح',
  projectedPassed: (yesCount: number) => `النتيجة المتوقعة: يُمرَّر القرار (${yesCount}/5 موافق، دون فيتو)`,
  projectedVetoed: (vetoId: string) => `النتيجة المتوقعة: تعطيل بالفيتو (${vetoId})`,
  projectedFailed: (yesCount: number) => `النتيجة المتوقعة: فشل الأغلبية (${yesCount}/5 موافق، يتطلب 2 على الأقل)`,
  costAndCooldown: (ppCost: number, cooldownDays: number) =>
    `الكلفة: ${ppAr(ppCost)} · الانتظار قبل قرار آخر: ${daysAr(cooldownDays)}`,
  cooldownBlocked: (daysLeft: number) =>
    `يمكنك طرح مشروع قرار جديد بعد ${daysAr(daysLeft)}`,
  ppBlocked: (required: number, available: number) =>
    `تحتاج إلى ${required} نقطة سياسية لطرح القرار (المتوفر: ${Math.floor(available)})`,
  proposalSubmitted: (label: string, targetName: string) =>
    `طُرح مشروع «${label}» ضد ${targetName} للتصويت`,
  lobbySubmitted: (p5Name: string) => `تم حشد حماية الفيتو من ${p5Name}`,
} as const;

export const CEASEFIRE_OFFER_AR = {
  title: 'عرض وقف إطلاق نار دولي (مرور 5 سنوات على الحرب)',
  body: (opponentName: string) =>
    `مع بلوغ الحرب ضد ${opponentName} عامها الخامس، تطرح الأطراف الدولية عرضاً لوقف إطلاق النار وتجميد الجبهات وفتح مؤتمر سلام.`,
  acceptButton: 'قبول وقف إطلاق النار وفتح مؤتمر السلام',
  refuseButton: 'رفض العرض ومواصلة الحرب',
  refusalCostHint: (stabilityCost: number, tensionCost: number) =>
    `كلفة الرفض: -${stabilityCost} استقرار، +${tensionCost} توتر عالمي`,
} as const;

export const AIR_WINGS_AR = {
  sectionTitle: 'إدارة الأسراب الجوية والمهام',
  airbaseCapacity: (used: number, cap: number) => `سعة القواعد: ${used}/${cap}`,
  missionLabel: 'نوع المهمة',
  missionAirSuperiority: 'سيادة جوية (مقاتلات)',
  missionCas: 'دعم جوي قريب',
  missionAirSuperiorityShort: 'سيادة جوية',
  missionCasShort: 'دعم جوي',
  targetZoneLabel: 'منطقة العمليات',
  groupOwnZones: 'مناطقنا الاستراتيجية',
  groupWarZones: 'مناطق الجبهة والعدو',
  groupSeaZones: 'المناطق البحرية',
  aircraftCountLabel: 'عدد الطائرات',
  availableHint: (availAircraft: number, availCap: number) =>
    `المتاح: ${availAircraft} طائرة · سعة متبقية: ${availCap}`,
  assignButton: 'إرسال السرب للمهمة',
  recallButton: 'استدعاء السرب',
  activeMissionsTitle: 'الأسراب المنتشرة حالياً',
  noActiveMissions: 'لا توجد أسراب جوية منتشرة حالياً.',
  noAircraftAvailable: 'لا توجد طائرات متاحة أو سعة قواعد كافية لهذه المهمة.',
  assignedToast: (missionLabel: string, zoneName: string, count: number) =>
    `تم إرسال ${count} طائرة في مهمة ${missionLabel} فوق ${zoneName}`,
  recalledToast: (zoneName: string) => `تم استدعاء السرب الجوي من ${zoneName}`,
  fightersCount: (n: number) => `${n} مقاتلة`,
  casCount: (n: number) => `${n} قاذفة دعم`,
} as const;

export const FLEETS_AR = {
  sectionTitle: 'إدارة الأساطيل البحرية',
  fleetCountBadge: (count: number) => `${count} أسطول`,
  landlockedNotice: 'الدولة غير ساحلية — لا يمكن إنشاء أو نشر أساطيل بحرية.',
  availableShipsHint: (warships: number, transports: number) =>
    `سفن غير موزّعة: ${warships} حربية · ${transports} نقل`,
  seaZoneLabel: 'المنطقة البحرية',
  missionLabel: 'المهمة البحرية',
  warshipsLabel: 'سفن حربية',
  transportsLabel: 'سفن نقل',
  deployButton: 'تشكيل ونشر الأسطول',
  noShipsAvailable: 'لا توجد سفن حربية أو نقل متاحة لتشكيل أسطول جديد.',
  activeFleetsTitle: 'الأساطيل النشطة',
  noActiveFleets: 'لا توجد أساطيل بحرية نشطة حالياً.',
  moveSeaZoneLabel: 'نقل إلى منطقة بحرية',
  shipSummary: (warships: number, transports: number) => `${warships} حربية · ${transports} نقل`,
  deployedToast: (zoneName: string) => `تم تشكيل ونشر أسطول جديد في ${zoneName}`,
  movedToast: (fleetName: string, zoneName: string) => `تم نقل ${fleetName} إلى ${zoneName}`,
  missionUpdatedToast: (fleetName: string, missionName: string) =>
    `تم تحديث مهمة ${fleetName} إلى: ${missionName}`,
  missions: {
    supremacy: 'سيادة بحرية',
    escortConvoys: 'حماية القوافل',
    raidConvoys: 'اعتراض القوافل',
    amphibiousSupport: 'إسناد برمائي',
  },
} as const;

export const AIRDROP_UI_AR = {
  panelTitle: 'إنزال جوي للمظليين',
  targetLabel: 'منطقة الإنزال',
  noTargets: 'لا توجد مناطق إنزال متاحة (تتطلب حرباً رسمية أو منطقة صديقة).',
  launchButton: 'تنفيذ الإنزال الجوي',
  conditionAirSuperiority: 'التفوق الجوي فوق الهدف',
  conditionRange: 'مدى النقل الجوي',
  conditionOrganization: 'تنظيم الفرقة',
  conditionTransportPlanes: 'طائرات النقل الجوي',
  statusMet: 'مستوفى',
  statusUnmet: 'غير مستوفى',
  airSupValue: (pct: number, reqPct: number) => `${pct}% / ≥${reqPct}%`,
  rangeValue: (km: number, maxKm: number) => `${km} كم / ≤${maxKm} كم`,
  orgValue: (pct: number, reqPct: number) => `${pct}% / ≥${reqPct}%`,
  planesValue: (have: number, req: number) => `${have} / ≥${req}`,
  launchedToast: (zoneName: string) => `تم تنفيذ الإنزال الجوي للمظليين فوق ${zoneName}`,
} as const;

export const FRONTLINE_UI_AR = {
  pickerTitle: 'اختر حدود خط الجبهة',
  warFrontsHeading: 'جبهات الحرب النشطة',
  peaceFrontsHeading: 'حدود مجاورة (تموضع دفاعي في السلم)',
  peacePostureHint: 'تنتشر الفرق دفاعياً داخل أراضيك فقط — لا عبور للحدود قبل إعلان الحرب.',
  noBorderTargets: 'لا توجد حروب نشطة أو حدود برية مجاورة متاحة حالياً.',
  assignedWarToast: (name: string) => `تم تعيين خط الجبهة نحو ${name}`,
  assignedPeaceToast: (name: string) => `تم نشر جبهة دفاعية على حدود ${name} (دون عبور حتى الحرب)`,
  planBonus: (name: string, pct: number) => `خطة ${name}: ‎+${pct}%`,
  planBonusTitle: 'مكافأة الهجوم من الاستعداد: تزيد 2% كل يوم حتى 20%، وتنقص 4% كل يوم هجوم',
} as const;

export const MAP_UI_AR = {
  marchOrdered: (place: string) => `تم إصدار أمر تحريك إلى ${place}`,
  railOrdered: (place: string) => `تم إصدار أمر نقل بالقطار إلى ${place}`,
arrivesIn: (days: number) => (days <= 1 ? 'يصل غدًا' : days === 2 ? 'يصل بعد يومين' : `يصل بعد ${daysAr(days)}`),
  arrivesBetween: (first: number, last: number): string =>
    first === last ? MAP_UI_AR.arrivesIn(first) : `يصل خلال \u2066${first}–${last}\u2069 ${daysAr(last).split(' ').pop()}`,
  attackOn: (place: string) => `هجوم على ${place}`,
  warships: (n: number) => `${n} حربية`,
  transports: (n: number) => `${n} نقل`,
  battleTitle: (attacker: string, defender: string, pct: number, involved: boolean) =>
    `معركة: ${attacker} تهاجم ${defender} · ${involved ? 'تقدّمنا' : 'تقدّم المهاجم'} ${pct}% (النصر عند 100% والهزيمة عند 0%) · انقر للتفاصيل`,
  moveHint: 'انقر علامة للتحريك، أو انقر بالزر الأيمن أي مكان تصل إليه فرقك',
  clouds: 'الغيوم',
  cloudsOn: 'ظاهرة',
  cloudsOff: 'مخفية',
  politicalColors: 'ألوان سياسية',
  politicalColorsOnlyPlain: 'تعمل مع عرض الخريطة العادي فقط',
  politicalColorsOn: 'مفعّلة',
  politicalColorsOff: 'معطّلة',
} as const;

export type UnitLens = 'army' | 'navy' | 'air' | 'supply';

export const UNIT_LENS_AR: Record<UnitLens, string> = {
  army: 'القوات البرية فقط (F1)',
  navy: 'السفن والأساطيل فقط (F2)',
  air: 'الطائرات والأجنحة الجوية فقط (F3)',
  supply: 'الإمداد والسكك الحديدية (F4)',
};

export const LENS_STRIP_AR = {
  barLabel: 'عدسات الخريطة',
  noFleets: 'لا توجد أساطيل',
  noWings: 'لا توجد أسراب مكلّفة بمهام',
  noDivisions: 'لا توجد فرق',
  fleet: (warships: number, transports: number) => `${warships} حربية · ${transports} نقل`,
  wing: (fighters: number, cas: number) => `${fighters} مقاتلة · ${cas} دعم أرضي`,
  airSuperiority: 'سيادة جوية',
  cas: 'دعم أرضي',
  supplyLine: (pct: number) => `الإمداد ${pct}%`,
  supplyLow: 'ناقص',
  supplyOk: 'كافٍ',
} as const;

/** Soldiers in short form: «850», «5 آلاف», «9.5 ألف», «12 ألف», «1.2 مليون». */
export function formatSoldiersAr(count: number): string {
  const short = (v: number) => String(v < 10 ? Math.round(v * 10) / 10 : Math.round(v));
  if (count >= 999_500) return `${short(count / 1e6)} مليون`;
  if (count >= 999.5) {
    const thousands = short(count / 1e3);
    // Arabic takes the plural «آلاف» after the whole numbers 3 to 10.
    return `${thousands} ${/^([3-9]|10)$/.test(thousands) ? 'آلاف' : 'ألف'}`;
  }
  return String(Math.round(count));
}

/** Another army's size: a rounded figure marked «~», never the exact one. */
export function formatSoldiersApproxAr(count: number): string {
  const step = count >= 10_000 ? 5_000 : count >= 1_000 ? 1_000 : 100;
  const [figure, unit] = formatSoldiersAr(Math.max(step, Math.round(count / step) * step)).split(' ');
  return `\u2066~${figure}\u2069${unit ? ` ${unit}` : ''}`;
}

/** Tooltip of a division counter on the map. */
export function divisionCounterTitleAr(t: {
  name: string;
  zones: string;
  strengthPct: number;
  divisions: number;
  soldiers: number;
  own: boolean;
}): string {
  const strength = t.own ? `${t.strengthPct}%` : `\u2066~${Math.round(t.strengthPct / 10) * 10}%\u2069`;
  const men = t.soldiers > 0 ? ` · الجنود ${t.own ? formatSoldiersAr(t.soldiers) : formatSoldiersApproxAr(t.soldiers)}` : '';
  const count = t.divisions === 1 ? 'فرقة واحدة' : `عدد الفرق ${t.divisions}`;
  return `${t.name} — ${t.zones} · القوة ${strength}${men} · ${count}`;
}

/** Arabic wording that replaced raw codes such as T1, L2 and CAS. */
export const PLAIN_LABEL_AR = {
  tierShort: (tier: number) => (TIER_LABEL_AR[tier] ?? '').split(' · ')[0]!,
  industry: (level: number) => `صناعة ${level}`,
  industryOf: (level: number, max: number) => `الصناعة ${level} من ${max}`,
  rank: (n: number) => `المرتبة ${n}`,
  level: (n: number) => `المستوى ${n}`,
  cas: 'دعم قريب',
  unknownZone: 'منطقة غير معروفة',
} as const;

/** Top bar, politics window and campaign menu. */
export const HUD_AR = {
  politicalPower: 'النقاط السياسية',
  stability: 'الاستقرار',
  warSupport: 'دعم الحرب',
  manpower: 'المتاحون',
  army: 'فرق الجيش',
  factories: 'المصانع',
  fuel: 'الوقود',
  tradeShips: 'سفن التجارة',
  tension: 'توتر العالم',
  treasury: 'الخزينة',
  perDay: 'في اليوم',
  economy: 'الاقتصاد',
  military: 'العسكرية',
  leaders: 'القادة',
  tree: 'الشجرة',
  income: 'الدخل الشهري',
  expenses: 'المصروفات الشهرية',
  net: 'الصافي الشهري',
  settlementIn: (days: number) => `التسوية خلال ${daysAr(days)}`,
  weariness: (v: number) => `إنهاك الحرب ${v}%`,
  manpowerDetail: (used: string, max: string) => `في الخدمة ${used} من أصل ${max}`,
  factoriesDetail: (civil: number, military: number) => `مدنية ${civil} · عسكرية ${military}`,
  fuelDetail: (net: string) => `صافي النفط الأسبوعي ${net}`,
  tradeDetail: 'سفن النقل التجاري المتاحة للقوافل',
  tensionCauses: 'أسباب التوتر الأخيرة',
  tensionNoCauses: 'لا أحداث مؤثرة مؤخراً',
  alertIdle: 'المصانع متوقفة: لا يوجد مشروع بناء',
  alertEquipment: 'نقص معدات: مخزون فارغ لأحد أصناف القوات البرية',
  alertResearch: 'خانة القرار فارغة: لا قرار قيد التنفيذ',
  politicsTitle: 'السياسة وإنفاق النقاط',
  politicsOpen: 'فتح نافذة السياسة',
  conscription: 'قانون التجنيد',
  current: 'ساري',
  cost: (pp: number) => `${pp} نقطة`,
  lawSet: (name: string) => `تم تفعيل قانون التجنيد: ${name}`,
  otherSpending: 'أبواب إنفاق أخرى',
  openEconomy: 'سياسات الاقتصاد',
  openDiplomacy: 'الدبلوماسية',
  openTree: 'شجرة القرارات',
  openCountry: 'لوحة دولتك',
  partiesLater: 'الأحزاب تأتي لاحقاً.',
  sandbox: 'نمط الفوضى المفتوحة',
  mainMenu: 'القائمة الرئيسية / حملة جديدة',
  newCampaign: 'حملة جديدة',
  confirmNew: 'العودة لاختيار الدولة؟ ما لم تحفظه سيضيع.',
  confirm: 'نعم، حملة جديدة',
  cancel: 'إلغاء',
} as const;

export const CONSTRUCTION_UI_AR = {
  title: 'البناء والشركات',
  companies: 'الشركات',
  openWide: 'فتح نافذة البناء والشركات',
} as const;

export const TRADE_UI_AR = {
  title: 'التجارة والموارد والنفوذ',
  resources: 'الموارد والتجارة',
  investments: 'الاستثمار الخارجي',
  arms: 'سوق السلاح والتصدير',
  sanctioned: 'الدولة تحت العقوبات، ولا يمكن توقيع عقود استيراد جديدة.',
  net: 'الصافي:',
  deficit: 'عجز',
  production: 'إنتاج',
  consumption: 'استهلاك',
  stockpile: 'مخزون',
  quickImport: (amount: number, offers: number) => `استيراد سريع (${amount} وحدات شهرياً) · ${offers} عرضاً`,
  freeFactories: 'مصانع مدنية متاحة:',
  blocked: 'محظور',
  noMoney: 'الخزينة لا تكفي',
  perMonth: (billions: number) => `${moneyAr(billions, 2)} شهريًا`,
  requested: (amount: number, resource: string, country: string) => `طلب استيراد ${amount} ${resource} من ${country}`,
  contracts: (count: number) => `عقود الاستيراد النشطة (${count})`,
  noContracts: 'لا توجد عقود استيراد نشطة.',
  cancel: 'إلغاء',
  prices: 'الأسعار العالمية للموارد',
} as const;

export const QUICK_BUILD_AR = {
  title: (place: string) => `بناء سريع · ${place}`,
  hint: 'انقر للإضافة · Shift-نقرة: أقصى عدد · Ctrl-نقرة: أعلى الطابور. المنشآت على مستوى الدولة.',
  status: (treasury: string, queued: number) => `الخزينة ${treasury} مليار $ · الطابور ${queued}/8`,
  cost: (billions: string, count: number) => `${billions} مليار $ · لديك ${count}`,
  coastal: 'يحتاج منفذاً بحرياً',
  queueFull: 'الطابور ممتلئ',
  noSlot: 'لا خانة شاغرة',
  maxed: 'بلغ الحد الأقصى',
  noMoney: 'الخزينة لا تكفي',
  queued: (name: string, max: boolean, top: boolean) =>
    `أُضيف ${name} إلى ${top ? 'أعلى الطابور' : 'الطابور'}${max ? ' بأقصى عدد' : ''}`,
} as const;

export const NEWS_AR = {
  issue: 'العدد',
  worldOrder: 'النظام العالمي',
  categories: {
    dilemma: 'قرار عاجل',
    economy: 'اقتصاد',
    war: 'شؤون عسكرية',
    unsc: 'مجلس الأمن',
    industry: 'صناعة وتقنية',
    geopolitics: 'موازين القوى',
    deterrence: 'إنذار ردع',
    crisis: 'أزمة',
  },
  debtNote:
    'الدين العام: ما على الدولة من قروض نسبةً إلى ناتجها. فوق 60% ترتفع الفائدة، وفوق 100% يتآكل الاستقرار، وفوق 115% يتباطأ النمو.',
  stimulusNote: 'التحفيز: إنفاق إضافي يرفع النمو مؤقتاً. يتناقص كل أسبوع، وتتحمل الخزينة كلفته ما دام قائماً.',
  choose: 'ما قرارك؟',
  adopted: (label: string) => `تم اعتماد القرار: ${label}`,
  autoPause: 'إيقاف تلقائي',
  unread: (count: number) => `أخبار غير مقروءة: ${count}`,
  later: 'لاحقاً',
  next: (left: number) => `الخبر التالي (${left})`,
  done: 'تم',
} as const;

export const GRAPHICS_AR = {
  title: 'جودة الرسوم',
  tiers: { low: 'منخفضة', medium: 'متوسطة', high: 'عالية' },
  hints: {
    low: 'تضاريس خشنة، بلا توهج للحدود، دقة رسم أقل، ودون وميض متحرك.',
    medium: 'تضاريس متوسطة الدقة وتوهج خفيف للحدود.',
    high: 'تضاريس كاملة الدقة، توهج أقوى، ورسم بدقة الشاشة.',
  },
} as const;

export const WINDOWS_AR = {
  quickActions: 'إجراءات سريعة',
  economy: 'نافذة الاقتصاد',
  forces: 'نافذة القوات',
  economyTitle: 'الاقتصاد والإنفاق',
  forcesTitle: 'القوات المسلحة',
};

export const COMPANY_UI_AR = {
  level: (level: number) => `المستوى ${level} / 3`,
  currentLevel: (level: number) => `المستوى الحالي: ${level} / 3`,
  maxed: 'بلغت الشركة الحد الأقصى للترقية (المستوى 3)',
  ppCost: (cost: number) => `يستهلك ${cost} نقطة سياسية`,
  upgradeButton: (level: number, costB: string, pp: number) => `ترقية للمستوى ${level} · ${moneyAr(Number(costB))} · ${ppAr(pp)}`,
  upgradedToast: (name: string, level: number) => `ترقية ${name} إلى المستوى ${level}`,
};

export const MILITARY_TAB_AR = {
  forces: 'القوات والعتاد',
  lawActive: 'هذا القانون هو المعمول به الآن',
  doctrineActive: 'هذه العقيدة هي المعتمدة الآن',
  thresholdNeeds: 'يلزم أن تبلغ صناعتك المستوى 1',
  secondStrikeNeeds: 'يلزم أن تبلغ صناعتك المستوى 2 وأن تبلغ جاهزية ذخائرك الاستراتيجية 40%',
  noEscalation: 'لا يوجد تصعيد حاليًا حتى يُخفَّض',
  noSignalTarget: 'لا توجد دولة معادية توجَّه إليها إشارة الردع الآن، أو لا تسمح عقيدتك بذلك',
};

export const PURCHASE_UI_AR = {
  buy: (amount: number, costB: number) => `استيراد +${amount} · ${moneyAr(costB, 2)}`,
  hint: 'الرقم الكبير هو المخزون، و«أسبوعيًا» ما تنتجه مصانعك. زر «استيراد» عقد مع دولة كبرى: تدفع الآن بسعر أعلى 30% ويصل العتاد لاحقًا.',
  title: (days: number) => `عقد استيراد يصل بعد ${daysAr(days)}. يلزم ألا تكون تحت عقوبات، وأن تقبل دولة كبرى البيع.`,
} as const;

export const VICTORY_AR = {
  title: 'مسارات النصر (تُحتسب من عام 2005)',
  economic: (share: number, target: number) => `حصتك من الناتج العالمي ${share}% من ${target}% · دين أقل من 60% · استقرار 70 فأكثر`,
  regional: (members: number, needed: number, leads: boolean, strongest: boolean) =>
    `أعضاء تحالفك ${members}/${needed} · تقوده: ${leads ? 'نعم' : 'لا'} · أقوى تحالف في المنطقة: ${strongest ? 'نعم' : 'لا'}`,
  security: (held: number, total: number, rank: number, capitalKept: boolean) =>
    `الممرات البحرية ${held}/${total} · ترتيب جيشك ${rank} (المطلوب ضمن أول 3) · العاصمة: ${capitalKept ? 'لم تسقط' : 'سقطت من قبل'}`,
  rival: (name: string, path: string, pct: number) => `أسرع المنافسين نموًا: ${name} (${path} ${pct}%) — مؤشر لا يُنهي اللعبة`,
  collapse: (days: number, limit: number) => `خطر الانهيار الداخلي: ${days}/${limit} يومًا واستقرارك دون 10`,
};

export const INTEL_AR = {
  title: 'تقدير الاستخبارات',
  levels: ['معلومات ضعيفة', 'معلومات متوسطة', 'معلومات جيدة', 'معلومات دقيقة'],
  militaryPower: 'القوة العسكرية',
  divisions: 'عدد الفرق',
  strength: 'متوسط القوة %',
  organization: 'متوسط التنظيم',
  stock: {
    infantryGear: 'عتاد المشاة',
    armor: 'المدرعات',
    artillery: 'المدفعية',
    fighters: 'المقاتلات',
    warships: 'السفن الحربية',
  },
};

export const SELECTION_AR = {
  title: (count: number) => `الفرق المحددة: ${count}`,
  clear: 'إلغاء التحديد',
  remove: 'إزالة من التحديد',
  split: 'قسّم نصفين',
  rail: 'نقل بالقطار (B)',
  railHint: 'اختر منطقة من أرضك. النقل سريع لكنه يكلف نفطًا وتنظيمًا.',
};

export const PEACE_AR = {
  title: (loser: string) => `مؤتمر السلام مع ${loser}`,
  intro: 'اصرف نقاط الحرب على مطالبك ثم وقّع المعاهدة.',
  introLoser: 'المنتصرون يكتبون مطالبهم من بلدك.',
  deadline: (days: number) => `يُغلق المؤتمر بعد ${daysAr(days)}.`,
  heldBy: (name: string) => `بيد ${name} الآن`,
  tagOurs: 'تحتلها قواتك: الأولوية لك',
  tagAlly: 'يحتلها حليف: الكلفة أعلى',
  tagFree: 'لم يحتلها أحد',
  asked: 'سُجّل هذا المطلب في المعاهدة',
  notEnough: (cost: number) => `نقاط الحرب لا تكفي: يلزم ${cost}`,
  gives: {
    puppetNation: 'تبقى الدولة على الخريطة وتصبح حليفًا تابعًا لك',
    warReparations: 'تدفع لك 12% من دخلها كل شهر لمدة 3 سنوات',
    demilitarize: 'يُخفَّض جيشها 40% ولا تعلن حربًا لمدة 3 سنوات',
  },
  noDemands: 'لم تطلب شيئًا بعد. إذا وقّعت الآن انتهت الحرب بلا مكاسب.',
  footer: '«تمرير الدور» يترك الحلفاء يصرفون نقاطهم، و«توقيع المعاهدة» ينهي الحرب بالبنود المسجلة.',
};

export const BATTLE_AR = {
  frontHint: 'الشريط يبيّن من يتقدم على الجبهة: كلما امتلأ اقترب المهاجم من النصر، والخط الأبيض هو نقطة التعادل',
  frontEven: 'الجبهة متعادلة',
  frontLead: (name: string, by: number) => `الأفضلية: ${name} +${by}`,
  divisions: 'الفرق',
  men: 'الجنود',
  casualties: 'الخسائر',
  attacker: 'مهاجم',
  defender: 'مدافع',
  ourProgress: 'تقدّمنا:',
  attackerProgress: 'تقدّم المهاجم:',
  progressHint: 'من يبلغ 100% يكسب المعركة. القوة والتنظيم والإمداد والتضاريس والتفوق الجوي تحدد السرعة.',
  power: 'قوة القتال',
  powerHint: 'قوة هجوم الطرف المهاجم وقوة دفاع الطرف المدافع بعد أثر القائد والتضاريس والجو',
  air: 'التفوق الجوي',
  generals: 'القادة',
  noGeneral: 'بلا قائد',
  terrain: 'التضاريس',
  terrainNames: { plains: 'سهول', desert: 'صحراء', mountain: 'جبال', urban: 'مدن', coastal: 'ساحلي' },
  amphibious: 'إنزال بحري',
  airdrop: 'إنزال جوي',
  close: 'إغلاق',
  capitulation: 'قرب الاستسلام',
  armor: 'المدرعات المفقودة',
  artillery: 'المدفعية المفقودة',
  infantryGear: 'العتاد المفقود',
};

/** A counted noun in the form Arabic needs: «فرقة واحدة», «فرقتان», «5 فرق», «12 فرقة». */
export function countAr(n: number, one: string, two: string, few: string, many: string, hundred = many): string {
  if (n === 1) return one;
  if (n === 2) return two;
  const rest = Math.abs(n) % 100;
  return `${n} ${rest >= 3 && rest <= 10 ? few : rest >= 11 ? many : hundred}`;
}

export const divisionsAr = (n: number) => countAr(n, 'فرقة واحدة', 'فرقتان', 'فرق', 'فرقة');
export const daysAr = (n: number) => countAr(n, 'يوم واحد', 'يومان', 'أيام', 'يومًا', 'يوم');

export const STAFF_AR = { attack: 'هجوم', defense: 'دفاع', planning: 'تخطيط', logistics: 'إمداد' };

export const ECON_UI_AR = {
  defence: 'ميزانية الدفاع السنوية',
  balance: (pct: string) => `رصيد الدولة ${pct} من الناتج`,
};

export const COMMANDER_AR = {
  marshal: 'مشير',
  general: 'لواء',
  selectAll: 'انقر الصورة لاختيار كل الفرق',
  selectOwn: 'انقر الصورة لاختيار فرقه',
  noDivisions: 'لا توجد فرق مسندة إليه بعد',
  frontTitle: 'حدّد دولة تنتشر الفرق على حدودها، أو تهاجمها إن كنا في حرب معها',
  statusTitle: 'الجاهزية: متوسط القوة × التنظيم. الإمداد: متوسط ما يصل الفرق من تموين؛ تحت 50% تضعف في القتال.',
  selected: 'محدد',
  front: 'الجبهة',
  noFront: 'غير معيّنة',
  readiness: 'جاهزية',
  supply: 'إمداد',
  frontButton: 'تعيين',
  orders: { none: 'بلا فرق', fighting: 'في معركة', moving: 'تتحرك', attacking: 'تهاجم', guarding: 'ترابط', holding: 'تدافع' },
};

export const SHORTCUTS_AR = {
  title: 'اختصارات لوحة المفاتيح',
  saved: (slot: number) => `تم الحفظ السريع في الخانة ${slot}`,
  saveFailed: 'تعذر حفظ اللعبة',
  list: [
    ['Space', 'إيقاف / استئناف'],
    ['+ / -', 'تغيير السرعة'],
    ['Esc', 'إغلاق / إلغاء التحديد'],
    ['1', 'شجرة القرارات'],
    ['2', 'نافذة الاقتصاد'],
    ['3', 'نافذة القوات'],
    ['4', 'الدبلوماسية'],
    ['5', 'سجل الدول'],
    ['6', 'سلسلة الأسباب'],
    ['I', 'سوق النفوذ'],
    ['K', 'التكتلات'],
    ['U', 'مجلس الأمن'],
    ['WASD / الأسهم', 'تحريك الخريطة بسلاسة'],
    ['F1–F4', 'عدسات الخريطة (F1 يعيد الوضع العادي)'],
    ['F5', 'حفظ سريع'],
    ['7', 'كل الفرق (المشير)'],
    ['8 / 9', 'فرق كل لواء'],
    ['B', 'نقل بالقطار'],
    ['Shift + سحب', 'تحديد بمربع'],
  ] as [string, string][],
};

export const TERRAIN_PREP_AR = {
  title: 'الاستعداد للتضاريس',
  armyXp: (xp: number) => `خبرة الجيش: ${xp}`,
  kits: { desert: 'معدات صحراوية', mountain: 'معدات جبلية', river: 'معدات برمائية' },
  kitsHint: 'العدد هو أطقم المعدات في المخزن. الطقم المناسب يقلل خسارة الفرقة في تلك التضاريس.',
  buy: (amount: number, costB: number) => `شراء ${amount} · ${moneyAr(costB, 2)}`,
  ordered: (amount: number, name: string) => `تم شراء ${amount} من ${name}`,
  penaltyHint: 'النسبة بجانب التضاريس هي ما تخسره الفرقة من قوتها هناك. التدريب والمعدات يقللانها.',
  none: 'لا قدرات خاصة',
  train: 'تدريب على التضاريس',
  trainCost: (xp: number) => `درّب (${xp} خبرة)`,
  training: (terrain: string, days: number) => `تتدرب على ${terrain}: بقي ${daysAr(days)}`,
  kit: 'المعدات',
  noKit: 'بلا معدات',
  build: (cost: number) => `ابنِ (${moneyAr(cost, 2)})`,
  built: 'مكتمل',
  building: (days: number) => `قيد البناء: بقي ${daysAr(days)}`,
};

export const PRODUCTION_AR = {
  title: 'خطوط الإنتاج',
  antiShipHint: 'ترقية تُشترى مرة واحدة: تجعل مقاتلاتك تساند الأسطول في المعارك البحرية',
  change: 'غيّر الصنف الذي ينتجه هذا الخط',
  hint: 'كل سطر خط إنتاج في مصانعك العسكرية: اختر الصنف من القائمة، والنسبة هي كفاءة الخط. كفاءة الخط تنمو ما دام ينتج الصنف نفسه، وتبدأ من جديد عند تغييره.',
  stop: 'إيقاف الخط',
  start: 'تشغيل الخط',
  idle: 'متوقف',
  importOnly: 'استيراد فقط',
  antiShip: (cost: number) => `زوّد المقاتلات متعددة المهام بصواريخ مضادة للسفن (${cost} مليار $)`,
  imports: 'واردات في الطريق',
  arriving: (amount: number, days: number) => `+${amount} بعد ${daysAr(days)}`,
  ordered: (amount: number, name: string) => `تم التعاقد على استيراد ${amount} من ${name}`,
};

export const monthsAr = (n: number) => countAr(n, 'شهر واحد', 'شهران', 'أشهر', 'شهرًا', 'شهر');

export const PLEDGE_AR = {
  title: 'صفقات مع دولة أخرى: بيع ورهن واستئجار',
  partner: 'الدولة الشريكة',
  resource: 'المورد',
  asset: 'المصنع أو الشركة',
  relations: (value: number) => `علاقتنا بها الآن: ${value > 0 ? '+' : ''}${Math.round(value)}`,
  assets: { civilianFactory: 'مصنع مدني', militaryFactory: 'مصنع عسكري', company: 'شركة الإنشاءات' },
  sell: (amount: number, cost: number) => `بيع ${amount} وحدات شهريًا مقابل ${moneyAr(cost, 2)}`,
  sellHint: 'عقد مستمر: تدفع لك الدولة الشريكة كل شهر ما دام عندك فائض من المورد.',
  sold: (resource: string, partner: string) => `تم توقيع عقد بيع ${resource} إلى ${partner}`,
  pledge: (amount: number, months: number) => `ارهن مقابل ${amount} وحدات شهريًا لمدة ${monthsAr(months)}`,
  pledgeHint: 'يعمل ما ترهنه لصالح الشريك حتى ينتهي العقد، وتصلك الموارد بلا مال. يلزم ألا تكون العلاقات سلبية.',
  pledged: (asset: string, partner: string) => `تم رهن ${asset} لدى ${partner}`,
  running: (asset: string, partner: string, resource: string, amount: number, months: number, mine: boolean) =>
    `${asset} ${mine ? 'مرهون لدى' : 'رهنته لنا'} ${partner} مقابل ${amount} وحدات من ${resource} شهريًا: بقي ${monthsAr(months)}`,
  rent: (fee: number) => `استأجر منها (${moneyAr(fee)} شهريًا)`,
  rentHint: (months: number) => `يعمل المصنع أو الشركة عندك ${monthsAr(months)} مقابل إيجار شهري. يلزم ألا تكون العلاقات سلبية.`,
  rentOrdered: (asset: string, partner: string) => `تم استئجار ${asset} من ${partner}`,
  rented: (asset: string, partner: string, months: number) => `${asset} مستأجر من ${partner}: بقي ${monthsAr(months)}`,
  license: (cost: number) => `اشترِ رخصة إنتاج (${cost} مليار $)`,
  licenseHint: (relations: number) => `تتيح لمصانعك إنتاج صنف كنت تستورده فقط. يلزم أن تبلغ العلاقات ${relations}.`,
  licensed: (item: string) => `تم شراء رخصة إنتاج ${item}`,
  transfer: (cost: number) => `نقل تقنية (${cost} مليار $)`,
  transferHint: (relations: number) =>
    `يختصر نصف ما بقي من ترقية الصناعة الجارية. يلزم أن تكون الترقية قد بدأت، وأن تكون صناعة الشريك أعلى، وأن تبلغ العلاقات ${relations}.`,
  transferred: 'تم شراء نقل التقنية',
  runningTitle: 'العقود الجارية',
  none: 'لا توجد عقود بيع أو رهن أو إيجار جارية.',
  sale: (amount: number, resource: string, partner: string, cost: number) =>
    `نبيع ${amount} وحدات من ${resource} إلى ${partner}: ${moneyAr(cost, 2)} شهريًا`,
  cancel: 'إلغاء العقد',
};

export const OCCUPATION_OUTPUT_AR = {
  line: (pct: number) =>
    pct > 0 ? `موارد المنطقة الواصلة إليك: ${pct}%` : 'لا إنتاج: يلزمها حرس كافٍ ومقاومة أقل من 50%',
};

export const TREE_AR = {
  title: 'شجرة القرارات',
  satellites: 'الأقمار',
  days: (n: number) => daysAr(n),
  progress: (done: number, total: number) => `يوم ${done} من ${total}`,
  gives: 'تعطيك',
  cost: 'تكلفك',
  start: 'ابدأ',
  cancel: 'إلغاء',
  close: 'إغلاق',
  soon: 'قريبًا',
  soonNote: 'بعض تأثيرات هذا القرار قريبًا ولا تعمل بعد',
  done: 'منجز',
  active: 'قيد التنفيذ',
  started: (name: string) => `بدأ تنفيذ القرار: ${name}`,
  open: 'متاح الآن',
  locked: 'مغلق',
  chooseOne: 'اختر واحدًا فقط',
  legendGroup: 'إطار ذهبي متقطع: تختار واحدًا فقط من داخله، ويُغلق الباقي',
  or: 'أو',
  legendAll: 'خط متصل: يلزم إنجاز القرار الذي يبدأ منه',
  legendAny: 'خط متقطع: يكفي إنجاز أحدها',
  clickHint: 'انقر أي قرار لترى ما يعطيك وما يكلفك ولماذا هو مغلق.',
  busy: 'يوجد قرار آخر قيد التنفيذ',
  funds: (money: number, pp: number) => `يلزم ${money} مليار $ و${pp} نقطة سياسية`,
  rival: (name: string) => `اخترت البديل: ${name}`,
  needs: (names: string[], any: boolean) => `يلزم أولًا: ${names.join(any ? ' أو ' : ' و')}`,
  early: (date: string) => `يفتح في ${date}`,
  late: (date: string) => `أُغلق في ${date}`,
  condition: {
    iraq_crisis_active: 'يلزم أن تكون أزمة العراق قائمة',
    'regime:IRQ=old': 'يلزم بقاء النظام القديم في العراق خارج الحرب',
    'regime:IRQ=new': 'يلزم سقوط النظام القديم في العراق',
  } as Record<string, string>,
  conditionOther: 'شرطه غير متحقق الآن',
  editHint: 'لتعديل الشجرة افتح src/data/trees، والشرح في docs/TREES_GUIDE.md',
};

/** Second menu strip under the top bar, plus non-pausing alert icons and stat tooltips. */
export const MENU_STRIP_AR = {
  navLabel: 'شريط القوائم الرئيسية',
  alertsLabel: 'التنبيهات السريعة',
  soon: 'قريبًا',
  items: {
    policies: { label: 'القرارات السياسية', tip: 'السياسة والقرارات الحكومية والميزانية (P)' },
    tree: { label: 'الشجرة', tip: 'شجرة القرارات الوطنية (1)' },
    research: { label: 'الأبحاث', tip: 'الأبحاث والتقنية: اختر بحثًا وتابع أيامه' },
    diplomacy: { label: 'الدبلوماسية', tip: 'الدبلوماسية والعلاقات الدولية (4)' },
    trade: { label: 'التجارة', tip: 'التجارة والموارد والنفوذ الاقتصادي (I)' },
    construction: { label: 'البناء', tip: 'البناء والمصانع والشركات (2)' },
    production: { label: 'الإنتاج العسكري', tip: 'خطوط الإنتاج العسكري والمصانع الحربية (3)' },
    recruitment: { label: 'التجنيد والفرق', tip: 'التجنيد وتدريب الفرق وتصميمها (3)' },
    stockpile: { label: 'المخزون', tip: 'مخزون الأسلحة والعتاد والذخيرة (3)' },
    commanders: { label: 'القادة والخبرة', tip: 'القادة العسكريون وخبرة الجيش (3)' },
  },
  alerts: {
    lowStability: (stab: number, daysLeft: number | null) =>
      daysLeft !== null
        ? `خطر انهيار داخلي! الاستقرار ${stab}% — بقي ${daysAr(daysLeft)} قبل الانهيار (انقر لفتح السياسات)`
        : `تحذير: الاستقرار منخفض (${stab}%) — انقر لفتح السياسات والميزانية`,
    noFocus: 'لا يوجد قرار وطني قيد التنفيذ — انقر لفتح الشجرة',
    idleFactories: 'مصانع مدنية متوقفة — انقر لبدء مشروع بناء',
    idleDivisions: (n: number) => `${divisionsAr(n)} بلا أوامر — انقر لتحديدها`,
    lowSupply: (n: number) => (n > 0 ? `إمداد منخفض لدى ${divisionsAr(n)} — انقر لعرض خريطة الإمداد` : 'كفاءة الإمداد الوطني منخفضة — انقر لعرض خريطة الإمداد'),
    unreadNews: (n: number) => `${n} أخبار غير مقروءة — انقر للقراءة`,
  },
  stats: {
    supply: 'الإمداد',
    debt: 'الدين',
    currentValue: 'القيمة الحالية',
    source: 'المصدر',
    changes: 'التغير',
    stabilityTrend: 'التغير الشهري',
    conscriptionLaw: 'قانون التجنيد',
    inService: 'في الخدمة',
    available: 'المتاحون للتجنيد',
    maxPool: 'الحد الأقصى',
    trainingQueue: 'فرق قيد التدريب',
    avgOrg: 'متوسط التنظيم',
    civFactories: 'مصانع مدنية',
    milFactories: 'مصانع عسكرية',
    slotsUsed: 'خانات البناء',
    powerEff: 'كفاءة الكهرباء',
    oilProd: 'الإنتاج الأسبوعي',
    oilCons: 'الاستهلاك الأسبوعي',
    oilNet: 'صافي الوقود',
    supplyThroughput: 'قدرة الإمداد الوطني',
    lowSupplyDivs: 'فرق تعاني نقص إمداد',
    merchantConvoys: 'سفن القوافل التجارية',
    navalFleets: 'الأساطيل البحرية',
    debtToGdp: 'الدين إلى الناتج',
    debtTrend: 'تغير الدين الشهري',
    gdpBillions: 'الناتج المحلي',
  },
} as const;

/** Side panels opened from the secondary menu strip (keeping the map visible and usable). */
export const SIDE_PANEL_AR = {
  titles: {
    policies: 'السياسات والميزانية',
    trade: 'التجارة والموارد والنفوذ',
    construction: 'البناء والشركات',
    production: 'الإنتاج العسكري',
    recruitment: 'التجنيد والفرق',
    stockpile: 'المخزون العسكري',
    diplomacy: 'الدبلوماسية والعلاقات',
    commanders: 'القادة والخبرة',
    armyList: 'قائمة فرق الجيش',
    research: 'الأبحاث والتطوير',
    palestine: 'طريق التحرر',
    dev: 'لوحة المطور',
  },
  conscription: {
    title: 'قوانين التجنيد والقوى البشرية',
    currentBadge: 'القانون الساري الآن',
    otherLaws: 'القوانين الأخرى والفارق عن الحالي',
    inServiceLabel: 'في الخدمة',
    inServiceExplain:
      '«في الخدمة» هم الجنود العاملون حاليًا في فرقك النشطة وقيد التدريب، ويُخصمون من إجمالي القوى البشرية المؤهلة.',
    availableLabel: 'المتاحون للتجنيد',
    maxLabel: 'الحد الأقصى المؤهل',
    manpowerDiff: 'القوى البشرية',
    factoryDiff: 'إنتاج المصانع',
    incomeDiff: 'دخل الدولة',
    stabilityDiff: 'الاستقرار',
    noChange: 'بلا تغيير إضافي',
    enact: 'تفعيل القانون',
  },
} as const;

export const MAP_CONTROLS_AR = {
  settingTitle: 'التحكم القديم بالخريطة (السحب الأيسر للتحريك)',
  settingDesc:
    'عند الإيقاف (الافتراضي): اسحب بالزر الأيسر لتحديد الفرق، وحرّك الخريطة بالسحب الأيمن أو الأوسط أو WASD والأسهم أو حافة الشاشة. عند التفعيل: يعود السحب الأيسر لتحريك الخريطة مع Shift+سحب للتحديد.',
  modeNew: 'الوضع الجديد (سحب أيسر للتحديد)',
  modeLegacy: 'الوضع القديم (سحب أيسر للتحريك)',
  dragSpeedTitle: 'سرعة سحب الخريطة بالزر الأيمن',
  dragSpeedDesc: 'يضبط هدوء وسرعة تحريك الخريطة عند السحب بالزر الأيمن أو الأوسط (الافتراضي 55%).',
  hintText:
    'تلميح التحكم: اسحب بالزر الأيسر لتحديد فرقك · حرّك الخريطة بالسحب الأيمن أو WASD والأسهم أو حافة الشاشة · نقرة يمينية سريعة للتحرك.',
  hintDismiss: 'فهمت',
  mergedFleets: (count: number) => `${count} أساطيل`,
} as const;

export const DESIGNER_U8_AR = {
  sizeExplain:
    'كلما كبرت الفرقة زادت قوتها القتالية، لكنها تستغرق وقتًا أطول في التدريب وتكلف جنودًا ومعدات وإمدادًا أكثر.',
  supportCol: 'سرايا الدعم (4)',
  battalionCols: 'أعمدة الكتائب القتالية (9)',
  groupBasic: 'الأساسية',
  groupCombat: 'القتالية',
  groupCost: 'الكلفة والتدريب',
  terrainTitle: 'مكافآت وعقوبات التضاريس',
  terrainLabels: {
    mountain: 'الجبال',
    urban: 'المدن',
    amphibious: 'الإنزال البحري',
    airdrop: 'الإنزال الجوي',
  },
  unsavedChanges: 'تغييرات غير محفوظة (الفارق بالأخضر والأحمر)',
  soldierShowcase: 'قوات المشاة والفرقة الميدانية',
  tankShowcase: 'الدبابة الوطنية المعتمدة في الفرقة',
  totalEquipment: 'إجمالي المعدات',
} as const;

export const FRONT_PLAN_AR = {
  drawFront: 'رسم جبهة',
  drawArrow: 'سهم هجوم',
  startPlan: 'بدء الهجوم',
  pausePlan: 'إيقاف مؤقت',
  deletePlan: 'حذف الخطة',
  drawingFrontHint: 'اسحب على الخريطة لرسم خط الجبهة على القطع (Esc للإلغاء)',
  drawingArrowHint: 'اسحب من الجبهة نحو الهدف لرسم سهم الهجوم (Esc للإلغاء)',
  dropHint: 'اسحب فرقة وأفلتها على أي جنرال لإسنادها إليه',
  armyLabel: (divs: number, armyNum: number) => `${divisionsAr(divs)} · الجيش ${armyNum}`,
  states: {
    preparing: 'تجهيز',
    attacking: 'هجوم جارٍ',
    paused: 'متوقفة',
  },
  divStatus: {
    ready: 'جاهزة',
    moving: 'في مسير',
    fighting: 'في اشتباك',
    retreating: 'انسحاب',
    recovering: 'تستعيد عافيتها',
  },
  unitTypes: 'توزيع أنواع الفرق',
  noDivisionsAssigned: 'لا توجد فرق مسندة لهذا القائد بعد.',
} as const;

export const U6_AR = {
  war: {
    killed: 'قتلى',
    recovered: 'عائدون للخدمة',
    equipmentLost: 'معدات مفقودة',
    equipmentCaptured: 'معدات مغتنمة',
    divisionsDestroyed: 'فرق مدمّرة',
    contestedZones: 'المناطق المتنازع عليها',
    tilesHeld: (held: number, total: number) => `${held} من ${total} قطع`,
    cityHeld: 'المدينة مسيطر عليها',
  },
  battle: {
    flanking: 'التطويق الجانبي',
    entrenchment: 'التحصين',
    encirclement: 'حصار كامل',
    retreatShock: 'صدمة الانسحاب',
    planBonus: 'مكافأة الخطة',
  },
  intelUnknown: '؟',
  intelLearnMore: 'لا تتوفر معلومات كافية بعد — يمكنك كشف المزيد عبر الأقمار الصناعية أو التماس الحدودي أو الاشتباك المباشر.',
  peace: {
    loserHeading: 'لقد خسرت هذه الحرب',
    loserSub: 'خسرت الحرب نتيجة سقوط العاصمة أو فقدان أغلب المناطق. هذه مطالب الطرف المنتصر:',
    loserSubjectNotice: (overlord: string) =>
      `ستصبح دولتك دولة تابعة لـ ${overlord} وفق الشروط أدناه — هذه ليست نهاية اللعبة ويمكنك استعادة حريتك لاحقًا.`,
    demandsList: 'مطالب المنتصرين',
  },
  victory: {
    devIndicator: 'مؤشر التطور',
    year2000: '2000',
    now: 'الآن',
    target: 'الهدف',
    holdBar: (held: number, req: number) => `صمدت ${held} من ${req} يومًا`,
  },
  subject: {
    title: 'وضع الدولة التابعة',
    overlord: 'الدولة المهيمنة',
    autonomy: 'الاستقلالية',
    terms: 'الشروط المفروضة',
    noTerms: 'لا توجد شروط إضافية مفروضة حاليًا.',
    factors: 'ما يرفع ويخفض الاستقلالية شهريًا',
    freedomPaths: 'طرق استعادة الحرية الثلاث',
    pathLabels: {
      peaceful: 'استقلال سلمي (تفاوض)',
      war: 'إعلان حرب الاستقلال',
      overlordFall: 'سقوط الدولة المهيمنة',
    },
    overlordTitle: 'الدول التابعة لك',
    release: 'منح الاستقلال',
    supportFreedom: 'دعم الاستقلال',
  },
} as const;

export const ECON_CYCLE_SHORT_AR: Record<'BOOM' | 'STABLE' | 'SLOWDOWN' | 'RECESSION', string> = {
  BOOM: 'ازدهار اقتصادي',
  STABLE: 'دورة متوازنة',
  SLOWDOWN: 'تباطؤ اقتصادي',
  RECESSION: 'ركود اقتصادي',
};

export const U7_AR = {
  searchPlaceholder: 'ابحث عن قرار في الشجرة...',
  opensOn: (date: string) => `يفتح في: ${date}`,
  finishedTitle: 'أُنجز قرار وطني',
  chooseNext: 'اختر التالي',
  govTitle: 'القرارات السياسية والحكومية',
  govComingSoon: 'قريبًا',
  govCategories: {
    internal: 'داخلي',
    economy: 'اقتصاد',
    army: 'جيش',
    diplomacy: 'دبلوماسية',
    gcc: 'مجلس التعاون',
  },
  enact: 'تنفيذ',
  cooldown: (days: number) => `تهدئة ${daysAr(days)}`,
  loansTitle: 'القروض السيادية',
  currentLoanDebt: 'رصيد القروض القائم',
  interestRate: 'الفائدة',
  newDebtRatio: 'الدين بعد القرض',
  takeLoan: 'أخذ قرض',
  repayLoan: 'سداد قرض',
  loansComingSoon: 'قريبًا',
} as const;

export const U9_AR = {
  autosavesTitle: 'الحفظ التلقائي الشهري (3 خانات دوّارة)',
  autosaveSlot: (n: number) => `تلقائي ${n}`,
  saveFailedWithReason: (reason: string) => `تعذر حفظ اللعبة: ${reason}`,
  autosaveFailedWithReason: (reason: string) => `تعذر الحفظ التلقائي: ${reason}`,
  continueLatestTitle: 'متابعة أحدث حفظ (يدوي أو تلقائي)',
  saveErrQuota: 'مساحة التخزين ممتلئة (QuotaExceededError). حرّر بعض المساحة ثم أعد المحاولة.',
  saveErrUnavailable: 'التخزين المحلي (IndexedDB) غير متاح أو محجوب في المتصفح.',
  saveErrAborted: 'انقطعت عملية الكتابة في قاعدة البيانات (IndexedDB).',
  saveErrUnknown: 'خطأ غير متوقع أثناء الكتابة في التخزين.',
  overwriteConfirmTitle: 'تأكيد استبدال الحفظ',
  overwriteConfirmBody: (slot: number, desc: string) =>
    `الخانة ${slot} تحتوي على حفظ (${desc}). هل تريد استبداله؟`,
  overwriteConfirmBtn: 'نعم، استبدل',
  newsCornerPrefix: 'خبر جديد:',
  stabilityModalTitle: 'تحذير: الاستقرار الوطني في خطر!',
  stabilityModalWhy: (stab: number, daysLeft: number | null) =>
    daysLeft !== null
      ? `هبط الاستقرار إلى ${stab}% (أقل من 10%). إذا لم يرتفع خلال ${daysAr(daysLeft)} ستنهار الدولة داخليًا.`
      : `هبط الاستقرار إلى ${stab}% (20% أو أقل). استمرار الهبوط دون 10% يهدد بانهيار داخلي للحملة.`,
  stabilityModalHelpsTitle: 'ما الذي يساعد على رفع الاستقرار؟',
  stabilityModalHelps: [
    'رفع ميزانية الرعاية الاجتماعية والأمن ومكافحة الفساد من لوحة السياسات.',
    'خفض الضرائب المرتفعة وتقليل إنهاك الحرب عبر إنهاء الحروب الطويلة.',
    'تنفيذ قرارات داخلية داعمة للاستقرار من شجرة القرارات أو القرارات السياسية.',
  ],
  stabilityModalAck: 'فهمت — إبقاء التنبيه في الشريط',
  ceasefireOfferTitle: 'عرض وقف إطلاق نار قائم',
  ceasefireMaxDuration: 'مضت 5 سنوات على الحرب — يمكنك قبول وقف إطلاق النار أو مواصلة القتال.',
  ceasefireNegotiated: 'الخصم يعرض وقف إطلاق نار تفاوضي على خطوط التماس الحالية.',
  ceasefireAccept: 'نقبل',
  ceasefireRefuse: 'نرفض',
  ceasefireRefuseCost: (stab: number, tension: number) =>
    `كلفة الرفض: -${stab} استقرار، +${tension} توتر عالمي`,
} as const;

export const DEV_UI_AR = {
  settingTitle: 'وضع المطور',
  settingDesc: 'يفتح لوحة المطور (Ctrl+Shift+D) للقفز الزمني وتعديل الدول والحروب والسيناريوهات. استخدامه يوقف تسجيل النصر لهذه الحملة.',
  openPanel: 'فتح لوحة المطور',
  badgeUsed: 'وضع المطور',
  badgeUsedTip: 'استُخدم وضع المطور في هذه الحملة — لن يُسجّل فيها نصر، وتبقى أشرطة التقدم تعمل.',
  modeOffNotice: 'وضع المطور متوقف في هذه الحملة. فعّله لتنفيذ الأوامر.',
  enableBtn: 'تفعيل وضع المطور',
  disableBtn: 'إيقاف وضع المطور',
  copyBugReport: 'نسخ تقرير خطأ',
  bugReportCopied: 'تم نسخ تقرير الخطأ إلى الحافظة',
  sections: {
    time: 'الوقت',
    nation: 'الدولة',
    army: 'الجيش',
    war: 'الحرب والأرض',
    events: 'القرارات والأحداث',
    reveal: 'كشف الخريطة وذكاء الدول',
    scenarios: 'السيناريوهات الجاهزة',
  },
  scenarios: {
    iraq_2003: 'غزو العراق 2003',
    player_loses_war: 'خسارة حرب وشيكة',
    player_is_subject: 'دولة تابعة للعراق',
    stability_20: 'استقرار 20%',
    near_collapse: 'قرب الانهيار الداخلي',
    near_victory: 'قرب النصر العسكري',
    big_battle: 'معركة كبيرة على الحدود',
    encirclement: 'حصار فرق عراقية',
    peace_as_winner: 'مؤتمر سلام (منتصر)',
    landing: 'إنزال بحري',
    bankrupt: 'مصر في أزمة دين 280%',
    news_with_decision: 'خبر ينتظر قرارًا',
  } as Record<string, string>,
} as const;

export const RESEARCH_UI_AR = {
  title: 'الأبحاث والتطوير',
  slots: (used: number, total: number) => `الخانات: ${used}/${total}`,
  pointsPerMonth: (pts: number) => `${pts.toFixed(1)} نقطة/شهر`,
  scholarshipsTitle: 'الابتعاث الخارجي',
  scholarshipsLevel: (lvl: number) => `المستوى ${lvl}`,
  abroadCount: (n: number) => `مبتعثون: ${n}`,
  searchPlaceholder: 'ابحث في الأبحاث...',
  start: 'ابدأ البحث',
  cancel: 'إلغاء البحث',
  cancelConfirm: 'إلغاء البحث يضيّع التقدم الحالي. هل تريد المتابعة؟',
  cancelYes: 'نعم، ألغِ',
  done: 'مُنجَز',
  active: 'قيد البحث',
  locked: 'مغلق',
  timing: {
    early: 'مبكر (أبطأ)',
    onTime: 'في وقته',
    late: 'متأخر (أسرع)',
  },
  categories: {
    artillery: 'مدفعية وصواريخ',
    tanks: 'دبابات',
    air: 'طيران',
    helicopters: 'مروحيات',
    navy: 'بحرية',
    industry: 'صناعة',
  },
} as const;
