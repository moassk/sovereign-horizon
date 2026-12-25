import type { NationContentPack } from '../types';

/** The leaders only: the decisions and events of Palestine are in src/data/trees/PSE.json. */
export const palestineContentPack: NationContentPack = {
  id: 'pse',
  name: 'فلسطين',
  code: 'PSE',
  leaders: [
    {
      id: 'pse_yasser_arafat',
      name: 'ياسر عرفات',
      title: 'رئيس السلطة الفلسطينية ومنظمة التحرير',
      startYear: 2000,
      endYear: 2004,
      portraitId: 'pse_yasser_arafat',
      traits: [
        {
          name: 'رمز الحركة الوطنية',
          description: 'مكانة تجمع الفصائل، وقرار مركزي في يد الرئيس.',
          modifiers: { stability: 0.06, diplomaticInfluence: 0.08, bureaucraticEfficiency: -0.06 },
        },
      ],
    },
    {
      id: 'pse_mahmoud_abbas',
      name: 'محمود عباس',
      title: 'رئيس السلطة الفلسطينية ومنظمة التحرير',
      startYear: 2005,
      endYear: null,
      portraitId: 'pse_mahmoud_abbas',
      traits: [
        {
          name: 'طريق التفاوض والمؤسسات الدولية',
          description: 'اعتماد على الدبلوماسية والأمم المتحدة بدل المواجهة.',
          modifiers: { diplomaticInfluence: 0.12, bureaucraticEfficiency: 0.03 },
        },
      ],
    },
  ],
  ministers: [],
  commanders: [],
  geopolitics: { rivalries: ['ISR'], alliances: [], nationalStrengths: [], structuralWeaknesses: [] },
  weapons: [],
  decisionTree: [],
  events: [],
};
