# سجل تطوير الواجهة (UI_LOG) — Antigravity

## U1 — الشريط العلوي وشريط القوائم الثانوي
- **ما تغير:**
  - تحديث [TopBar.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/TopBar.tsx) بارتفاع ثابت 56px وسطْر واحد من اليمين إلى اليسار: العلم، النقاط السياسية، الاستقرار، القوى البشرية، فرق الجيش (`X ف`)، المصانع (`مدنية/عسكرية`)، الوقود، الإمداد (`%`)، سفن التجارة، الخزينة والدين جنبًا إلى جنب، ثم أزرار الأدوات والتاريخ والسرعات.
  - إضافة بطاقة تلميح (Tooltip) لكل رقم تعرض القيمة الحالية والمصدر والتغير بالأخضر/الأحمر مع إشارة `+` أو `-` دائمًا (`DeltaValue` و `formatSignedDelta`).
  - عرض الأيقونة + الرقم على دقة 1280px وإظهار الاسم العربي فوقها على 1920px (`min-[1800px]:block`).
  - إنشاء [MenuStrip.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/MenuStrip.tsx) بارتفاع 40px مباشرة أسفل الشريط العلوي يضم 10 قوائم (القرارات السياسية، الشجرة، الأبحاث المغلقة "قريبًا"، الدبلوماسية، التجارة، البناء، الإنتاج العسكري، التجنيد والفرق، المخزون، القادة والخبرة) وبجوارها 5 تنبيهات غير مُوقِفة للعبة (لا قرار وطني، مصانع متوقفة، فرق بلا أوامر، إمداد منخفض، أخبار غير مقروءة).
  - توحيد إزاحة النوافذ الجانبية واللوحات إلى `top-[104px]` لمنع أي تداخل مع الشريطين.
- **ما تم اختياره:**
  - نقل زر الأخبار غير المقروءة العائم من `NewspaperModal.tsx` إلى أيقونة التنبيهات في `MenuStrip.tsx` عبر `newsInboxOpen` في `store.ts`.
  - الإبقاء على `topBarAlerts` كما هي للتوافق التام مع الاختبارات القائمة وإضافة `menuStripAlerts` الجديدة.
- **الاختبارات والبوابة (GATE):**
  - إضافة اختبارين في `src/ui/__tests__/topBar.test.ts` لـ `menuStripAlerts` و `formatSignedDelta`.
  - `npm run typecheck` ✅ | `npm test` ✅ | `npm run build` ✅
- **غير مكتمل:** لا يوجد.

## U2 — اللوحات الجانبية بدل النوافذ الوسطى وتقسيم الملفات الكبيرة
- **ما تغير:**
  - إنشاء [SidePanel.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/components/SidePanel.tsx) بعرض 420px على اليمين أسفل شريط القوائم بحركة انزلاق 180ms (`<= 200ms`) دون خلفية حاجبة، بحيث تبقى الخريطة مرئية وقابلة للتحريك والنقر. تُفتح لوحة واحدة فقط في الوقت نفسه ويغلقها مفتاح `Escape`.
  - إنشاء [SidePanelsHost.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/SidePanelsHost.tsx) وربط جميع أزرار `MenuStrip` بلوحات جانبية مستقلة، مع تحويل `InfluenceMarketModal` (التجارة والنفوذ) إلى `SidePanel` أيضًا.
  - تطوير [ConscriptionSection.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/panels/ConscriptionSection.tsx): يعرض القانون الساري حاليًا، وجميع القوانين الأخرى مع الفوارق الدقيقة بالأخضر/الأحمر (القوى البشرية، إنتاج المصانع، دخل الدولة، الاستقرار)، وشرح واضح لمعنى «في الخدمة».
  - إبقاء `FocusTreeModal` و `DivisionDesignerModal` نوافذ كبيرة كما هو مطلوب.
  - تقسيم جميع الملفات التي تجاوزت 1000 سطر في `src/ui/`:
    - `store.ts` (1187 ← 997 سطر) عبر استخراج `storeShortcuts.ts` و `storeSettings.ts`.
    - `EconomyPolicyTab.tsx` (1001 ← 832 سطر) عبر استخراج `panels/EconomyResourcesSection.tsx`.
    - `MilitaryTab.tsx` (1967 ← 963 سطر) عبر استخراج `panels/ConscriptionSection.tsx` و `panels/AirAndNavalSection.tsx` و `panels/DefenseIndustrySection.tsx` و `panels/GeneralsAndMercsSection.tsx`.
- **خريطة نقل عناصر التحكم (لم يُفقد أي عنصر):**
  - السياسات والميزانية والضرائب ومؤشر الفساد والميزانية الثلاثية ← لوحة `القرارات السياسية` (`policies`).
  - الموارد الاستراتيجية والاستيراد السريع وعقود التجارة والاستثمار الخارجي وسوق السلاح ← لوحة `التجارة` (`InfluenceMarketModal` كـ `SidePanel`).
  - البناء والمنشآت وترقية الشركات ← لوحة `البناء` (`construction`).
  - خطوط الإنتاج، الصناعة الدفاعية L0-L3، مصمّم الدبابة، الأجنحة الجوية، الأساطيل البحرية، الردع النووي ← لوحة `الإنتاج العسكري` (`production`).
  - قوانين التجنيد، القوى البشرية، مصمّم الفرق والتدريب، المرتزقة ← لوحة `التجنيد والفرق` (`recruitment`).
  - مخزون المعدات، الإنتاج الأسبوعي، تجهيزات التضاريس، الذخائر الاستراتيجية ← لوحة `المخزون` (`stockpile`).
  - العلاقات الدبلوماسية والطلبات والضمانات ← لوحة `الدبلوماسية` (`diplomacy`).
  - المشير، الجنرالات، السمات القيادية، تجنيد جنرال، خبرة الجيش ← لوحة `القادة والخبرة` (`commanders`).
- **الاختبارات والبوابة (GATE):**
  - إضافة `src/ui/__tests__/sidePanels.test.ts` (3 اختبارات).
  - التأكد من عدم بقاء أي ملف في `src/ui/` فوق 1000 سطر.
  - `npm run typecheck` ✅ | `npx vitest run src/ui/__tests__/` (71/71) ✅ | `npm run build` ✅
- **غير مكتمل:** لا يوجد.

## U3 — الوحدات والأساطيل والتحديد بالمربع على الخريطة (+ تحديث U1 من النسخة 3)
- **ما تغير:**
  - **تحديث U1 (نسخة 3):** إضافة أيقونة إنذار الاستقرار الحمراء في [MenuStrip.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/MenuStrip.tsx) عند هبوط الاستقرار إلى `<= 20%` مع عدّاد الأيام المتبقية قبل الانهيار الداخلي عند `< 10%`، دون إيقاف اللعبة.
  - **عدسات الوحدات F1–F4 ([markerScene.ts](file:///C:/Users/m7110/Documents/sovereign-ui/src/map/markerScene.ts) و [ar.ts](file:///C:/Users/m7110/Documents/sovereign-ui/src/i18n/ar.ts)):**
    - `F1`: القوات البرية فقط، `F2`: السفن والأساطيل فقط، `F3`: الطائرات فقط، `F4`: الإمداد والسكك. وتحديث نصوص التلميحات لتوضح ذلك.
  - **تجميع وإخفاء العدادات عند التصغير:** زيادة نطاق دمج الفرق المتجاورة عند التصغير قبل إخفائها في مستوى البعد، وتثبيت موضع الكتلة على أكبر منطقة داخل الدولة مع `maxShift` محدود حتى لا يخرج أي عدّاد ساكن خارج حدود دولته.
  - **الأساطيل والقوافل:** دمج أساطيل الدولة الواحدة داخل نفس المنطقة البحرية وتثبيتها على الماء دائمًا (`mergeFleetsBySeaZone`)، عرض أيقونة صغيرة مع علم مصغّر افتراضيًا والبطاقة الكاملة فقط في `F2` أو التقريب القريب، ودمج القوافل في أيقونة واحدة لكل منطقة بحرية.
  - **إطار الأساطيل الأجنبية الصديقة:** تعديل `fleetBadgeShape` في [TacticalMapOverlay.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/map/TacticalMapOverlay.tsx) بحيث لا تأخذ الأساطيل الأجنبية غير المعادية إطارًا أحمر أبدًا (الإطار الأحمر للعدو في حالة حرب فقط).
  - **تحكم الخريطة الجديد ([boxSelect.ts](file:///C:/Users/m7110/Documents/sovereign-ui/src/map/boxSelect.ts) و [TacticalMapOverlay.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/map/TacticalMapOverlay.tsx) و [SettingsModal.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/SettingsModal.tsx)):**
    - السحب بالزر الأيسر يرسم مربع تحديد ويختار كل فرق اللاعب بداخله.
    - تحريك الخريطة بالسحب الأيمن أو الأوسط أو مفاتيح الأسهم أو حافة الشاشة.
    - النقرة اليمينية السريعة (`classifyPointerGesture === 'click'`) تواصل إصدار أمر التحرك.
    - إضافة خيار في الإعدادات للعودة للتحكم القديم + شريط تلميح يظهر مرة واحدة.
    - الإبقاء على مزامنة MapLibre وإصلاح خط التاريخ دون أي تعديل.
- **الاختبارات والبوابة (GATE):**
  - إضافة `src/map/__tests__/boxSelect.test.ts` (4 اختبارات للتحديد بالمربع، التمييز بين النقر والسحب، عدسات F1–F4، دمج الأساطيل، وإطار الأساطيل الصديقة).
  - `npm run typecheck` ✅ | `npx vitest run src/map/__tests__/ src/ui/__tests__/` (119/119) ✅ | `npm run build` ✅
- **غير مكتمل:** لا يوجد.

## U8 — مصمّم الفرق القتالية (Division Designer)
- **ما تغير:**
  - إعادة تنظيم [DivisionDesignerModal.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/DivisionDesignerModal.tsx) بالتخطيط المطلوب: عمود سرايا الدعم (4 خانات) بجانب أعمدة الكتائب القتالية (3×3 مع خلايا `+` وبنفس السقف: 9 كتائب و4 سرايا دعم دون اختراع أي إحصاءات جديدة).
  - إنشاء [DivisionStatsPanel.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/panels/DivisionStatsPanel.tsx) على الجانب المقابل يضم:
    - عرض صورة الدبابة الوطنية (عند وجود مدرعات) أو صورة الجندي/المشاة.
    - جميع الأرقام في 3 مجموعات واضحة: **الأساسية** (التنظيم، السرعة، الإمداد)، **القتالية** (هجوم مشاة/مدرعات، الدفاع، الاختراق)، **الكلفة والتدريب** (الجنود، إجمالي المعدات، مدة التدريب).
    - إظهار الفوارق المباشرة قبل الحفظ بالأخضر والأحمر (`computeTemplateDiff`) لكل من الجنود، المعدات، الأيام، الهجوم، الدفاع، التنظيم، والسرعة.
    - شرائح التضاريس (`computeTerrainModifiers`) للجبال والمدن والإنزال البحري والجوي بعلامات `+` و `-`.
  - إضافة الشرح المختصر في سطر واحد: «كلما كبرت الفرقة زادت قوتها القتالية، لكنها تستغرق وقتًا أطول في التدريب وتكلف جنودًا ومعدات وإمدادًا أكثر».
- **الاختبارات والبوابة (GATE):**
  - إضافة اختبار U8 في `src/ui/__tests__/divisionDesigner.test.ts` للتحقق من المجموعات الثلاث والفوارق المباشرة ومعدّلات التضاريس.
  - `npm run typecheck` ✅ | `npm test` (516/516) ✅ | `npm run build` ✅
- **غير مكتمل:** لا يوجد.

## فحص لقطات الشاشة والتصحيحات البصرية (U1, U2, U3, U8) + طلب المحرك E0
- **ما تغير:**
  - **طلب المحرك (`ENGINE_TO_UI.md` — E0):** تحديث `newsNeedsDecision` في `src/ui/NewspaperModal.tsx` للاعتماد على `news.needsDecision` مع بديل آمن عند غياب الحقل، وإصلاح استيراد `ZoneProgressView` في `src/ui/store.ts`.
  - **إزاحة شريط الجيش مع اللوحات الجانبية (`src/ui/ArmyBar.tsx`):** تحديث `drawerOpen` ليشمل اللوحات الجانبية (`activeSidePanel` و `influenceMarketOpen`) ورفع الإزاحة اليمنى إلى `432px` حتى لا ينقطع شريط القادة أو أزرار الجبهة خلف اللوحة على دقة `1280x720`.
  - **تنسيق لوحة التجارة الجانبية (`src/ui/InfluenceMarketModal.tsx`):** تحويل شبكة الموارد إلى عمودين وشبكة الاستيراد السريع إلى عمود واحد داخل العرض `420px` لسهولة القراءة دون تداخل.
  - **تحسين مصمّم الفرق (`src/ui/DivisionDesignerModal.tsx`):** توسيع الفاصل بين عمود سرايا الدعم وعمود الكتائب القتالية، وإزالة التكرار في العناوين، وتقصير تسميات البطاقات الأربع لمنع القص.
  - **شريط تلميح التحكم (`src/map/TacticalMapOverlay.tsx`):** نقله إلى `top-[108px]` أسفل شريط القوائم حتى لا يتداخل مع شريط القادة بالأسفل.
- **لقطات الشاشة (`1280x720` و `1920x1080`):**
  - `docs/screenshots/u1-main-1280.webp` | `docs/screenshots/u1-main-1920.webp`
  - `docs/screenshots/u2-recruitment-1280.webp` | `docs/screenshots/u2-trade-1920.webp`
  - `docs/screenshots/u3-lenses-1280.webp`
  - `docs/screenshots/u8-designer-1280.webp` | `docs/screenshots/u8-designer-1920.webp`
- **ما تم اختياره:** حفظ اللقطات بصيغة `webp` خفيفة مثل باقي لقطات المشروع، والتحقق من عدم وجود أخطاء في وحدة التحكم أو نصوص أصغر من `11px`.
- **غير مكتمل:** لا يوجد.

## U4 — المدن والقطع والأراضي بعد السلام
- **ما تغير:**
  - **المناطق الحضرية والمدن ([WorldMap.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/map/WorldMap.tsx) و [MapLabelsCanvas.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/map/MapLabelsCanvas.tsx)):**
    - تحميل `public/data/urban_areas.geojson` ورسمه بنقش عمراني داكن بشوارع دقيقة مولّد برمجيًا (`buildUrbanGridPattern`) يظهر من مستوى التقريب المتوسط.
    - إزالة النقاط البيضاء للمدن، واستبدالها بنجمة خماسية ذهبية للعاصمة ومربع صغير واضح للمدن الكبرى مع أسمائها.
  - **الحدود والقطع:** جعل حدود القطع (`tile-borders`) خطوطًا متقطعة رفيعة (`line-dasharray: [3, 3]`)، وحدود المناطق (`zone-borders`) أسمك، والحدود الوطنية الأسمك، مع زيادة وضوح القطع تلقائيًا عند تحديد أي وحدة.
  - **الأراضي المضمومة بعد السلام (`annexedZones`):**
    - استثناء المناطق المضمومة من طبقة الخطوط المائلة للاحتلال (`buildOccupationAreas`) ورسمها كأرض صلبة بلون المالك الجديد وإطار ذهبي للاعب (`buildAnnexedAreas`).
    - عند النقر على أرض مضمومة تُفتح لوحة مالكها الجديد (ولا تظهر أبدًا إجراءات معادية ضد أرضك).
  - **أسماء الدول وكاميرا البداية:** تكبير أسماء الدول وتوسيع نطاقها تلقائيًا عند ضم أراضٍ جديدة (`expandAnchorsForAnnexations`) مع تلاشي تدريجي عند التقريب القريب (`countryLabelAlpha`)، وتوجيه كاميرا البداية تلقائيًا على دولة اللاعب بحيث لا يغطيها شريط الاختيار السفلي.
  - **تلبية طلب المحرك (`ENGINE_TO_UI.md`):** اعتماد `news.needsDecision` في [NewspaperModal.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/NewspaperModal.tsx).
- **الاختبارات والبوابة (GATE):**
  - إضافة اختبار U4 في `src/map/__tests__/occupationAreas.test.ts` للتحقق من فصل الأراضي المضمومة عن المحتلة وتمدد اسم الدولة وتلاشيه في التقريب القريب.
  - `npm run typecheck` ✅ | `npx vitest run src/map/__tests__/ src/ui/__tests__/` ✅ | `npm run build` ✅
- **غير مكتمل:** لا يوجد.

## U5 — الجبهات والأسهم وقائمة فرق الجيش
- **ما تغير:**
  - **شريط القادة السفلي ([ArmyBar.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/ArmyBar.tsx)):**
    - وضع المشير في المنتصف بحجم أكبر وإطار ذهبي وبجانبه الجنرالات مع صورهم وعداد الفرق `X/24`.
    - دعم السحب والإفلات (Drag & Drop) لإسناد الفرق مباشرة إلى أي جنرال عبر `assignDivisionToGeneral`.
    - إضافة شريط أدوات الخطط أعلى شريط القادة: رسم جبهة، سهم هجوم، بدء الهجوم، إيقاف مؤقت، حذف الخطة (مرتبطة بأوامر `setFrontPlan` و `startFrontPlan` و `pauseFrontPlan` و `deleteFrontPlan`).
  - **قائمة فرق الجيش الجانبية ([GeneralArmyListPanel.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/panels/GeneralArmyListPanel.tsx)):**
    - تفتح داخل `SidePanel` عند اختيار أي جنرال أو المشير، وتعرض بطاقته (الهجوم، الدفاع، التخطيط، الإمداد)، توزيع أنواع الفرق، وصفًّا قابلًا للسحب لكل فرقة مع أيقونتها وشريط تنظيم أخضر وشريط قوة كهرماني وحالتها المباشرة (`divisionStatus`).
  - **الرسم التكتيكي على الخريطة ([frontPlanDraw.ts](file:///C:/Users/m7110/Documents/sovereign-ui/src/map/frontPlanDraw.ts) و [TacticalMapOverlay.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/map/TacticalMapOverlay.tsx)):**
    - رسم خط الجبهة المسنّن على القطع مع التسمية «X فرق · الجيش Y»، وسهم الهجوم العريض المخطط مع اختلاف الشكل واللون بين التجهيز والهجوم والإيقاف المؤقت.
    - مسار التحرك أخضر مع وقت الوصول، ومسار الهجوم أحمر.
    - إظهار سبب رفض الأمر مباشرة عند مؤشر الفأرة عند وصول `lastCommandError`.
- **الاختبارات والبوابة (GATE):**
  - إضافة `src/map/__tests__/frontPlanDraw.test.ts` (4 اختبارات لتحويل الخط المرسوم إلى معرفات قطع، بناء الخط المسنّن، تمييز حالات الخطة شكلًا ولونًا، وتنسيق حالة الفرقة).
  - `npm run typecheck` ✅ | `npx vitest run src/map/__tests__/ src/ui/__tests__/` ✅ | `npm run build` ✅
- **غير مكتمل:** لا يوجد.

## U6 — نوافذ الحرب والمعركة والسلام والنصر والدول التابعة
- **ما تغير:**
  - **نافذة الحرب ([WarsDrawer.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/WarsDrawer.tsx)):** عرض الطرفين جنبًا إلى جنب مع الفرق، القتلى، العائدين للخدمة، المعدات المفقودة والمغتنمة، الفرق المدمّرة (تُخفى القيم الصفرية حتى E4)، نسبة الاستسلام، والمناطق المتنازع عليها بصيغة «3 من 6 قطع» من `zoneProgress`.
  - **نافذة المعركة ([BattleWindow.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/BattleWindow.tsx)):** إظهار التطويق الجانبي، التحصين، الحصار الكامل، صدمة الانسحاب، التضاريس، ومكافأة الخطة بأيقونة ورقم لكل منها.
  - **الاستخبارات ([IntelSection.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/IntelSection.tsx)):** إظهار «؟» عند غياب المعلومات مع تلميح يشرح كيفية كشف المزيد.
  - **مؤتمر السلام ([PeaceConferenceModal.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/PeaceConferenceModal.tsx)):** إبقاء الخريطة مرئية بدون خلفية حاجبة، وتوضيح شاشة الخاسر (خسرت الحرب، السبب، مطالب المنتصر، وإشعار التحول إلى دولة تابعة قابلة للتحرر دون عبارة «مناطق يمكن ضمها»).
  - **مسارات النصر ومؤشر التطور ([VictoryPanel.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/VictoryPanel.tsx) و [TopBar.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/TopBar.tsx)):** توحيد لوحة النصر في الشريط العلوي مع `VictoryPanel` باستخدام الشروط الحقيقية (`victoryProgress`: قيمة 2000، الآن، الهدف، وشريط الصمود «صمدت X من Y يومًا»)، وعرض «مؤشر التطور» فقط للقوى الكبرى دون أي ذكر لسباق أو فوز للذكاء الاصطناعي.
  - **الدول التابعة ([SubjectStateSection.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/panels/SubjectStateSection.tsx)):** عرض الدولة المهيمنة، الشروط، شريط الاستقلالية، العوامل الشهرية، وطرق الحرية الثلاث مع سبب القفل، وقائمة الدول التابعة للمهيمن مع زر «منح الاستقلال».
- **الاختبارات والبوابة (GATE):**
  - إضافة `src/ui/__tests__/u6Windows.test.ts` (3 اختبارات).
  - `npm run typecheck` ✅ | `npx vitest run src/map/__tests__/ src/ui/__tests__/` ✅ | `npm run build` ✅
- **غير مكتمل:** لا يوجد.

## U7 — شجرة القرارات الموحّدة والقرارات السياسية والقروض
- **ما تغير:**
  - **شجرة القرارات على لوحة واحدة ([FileTreeModal.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/FileTreeModal.tsx)):**
    - جمع كافة الفروع والأقمار الصناعية جنبًا إلى جنب على لوحة واحدة قابلة للسحب والتكبير والتصغير بدون تبويبات.
    - أزرار قفز للكاميرا لكل فرع (السياسة، الاقتصاد، الجيش، العالم، الأقمار) مع مربع بحث يميّز القرار المطابق ويقفز إليه مباشرة.
    - عرض سبب القفل الدقيق مع تاريخ الفتح (`treeOpensOn`) للقرارات المؤرّخة.
  - **بطاقة إنجاز القرار ([FocusCompleteCard.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/FocusCompleteCard.tsx)):** بطاقة زاوية غير موقِفة للعبة تعرض صورة القرار وتأثيراته الحقيقية مع صوت تأكيد وزر «اختر التالي».
  - **القرارات الحكومية والقروض ([GovDecisionsAndLoansPanel.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/panels/GovDecisionsAndLoansPanel.tsx)):**
    - لوحة القرارات الحكومية مصنفة حسب الفئة (`داخلي، اقتصاد، جيش، دبلوماسية، مجلس التعاون`) مع التكلفة والمدة والتهدئة والسبب، مربوطة بأمر `enactGovDecision`.
    - بطاقة القروض السيادية داخل لوحة السياسات (المبلغ، الفائدة، الدين بعد القرض، أخذ قرض وسداد قرض) مربوطة بـ `takeLoan` و `repayLoan`.
- **الاختبارات والبوابة (GATE):**
  - إضافة `src/ui/__tests__/u7Decisions.test.ts`.
  - `npm run typecheck` ✅ | `npx vitest run src/map/__tests__/ src/ui/__tests__/` ✅ | `npm run build` ✅
- **غير مكتمل:** لا يوجد.

## U9 — الأخبار والحفظ التلقائي وإنذار الاستقرار والصقل
- **ما تغير:**
  - **الأخبار ([NewspaperModal.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/NewspaperModal.tsx)):**
    - الاقتصار على `needsDecision` لفتح الأخبار في المنتصف؛ وتوجيه الأخبار العادية للأيقونة مع إشعار زاوية اختياري غير موقِف يختفي تلقائيًا خلال 5 ثوانٍ.
    - تقييد السرعة بحد أقصى `2x` بعد إغلاق خبر حرب إذا كان اللاعب في حالة حرب.
  - **الحفظ التلقائي واليدوي ([saveLoad.ts](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/saveLoad.ts) و [TopBar.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/TopBar.tsx) و [App.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/App.tsx)):**
    - حفظ تلقائي شهري في 3 خانات دوّارة مستقلة تمامًا عن الخانات اليدوية الـ3.
    - حفظ واستعادة حالة الواجهة المرافقة (تقدم الدليل وإخفائه والسرعة) مع التحميل.
    - طلب تأكيد قبل استبدال أي خانة حفظ يدوية مستخدمة.
  - **مفاتيح الأرقام ([storeShortcuts.ts](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/storeShortcuts.ts)):** إغلاق النوافذ الكبرى الحاجبة عند الضغط على مفاتيح الأرقام حتى لا تفتح أي لوحة خلف نافذة أخرى.
  - **إنذار الاستقرار ([StabilityWarningModal.tsx](file:///C:/Users/m7110/Documents/sovereign-ui/src/ui/StabilityWarningModal.tsx)):** يفتح مرة واحدة في المنتصف عند هبوط الاستقرار إلى `<= 20%` موضحًا السبب وما يساعد على رفعه، ثم يبقى كأيقونة إنذار حمراء في الشريط.
- **الاختبارات والبوابة (GATE):**
  - إضافة `src/ui/__tests__/u9Autosave.test.ts` (اختبار دوران الخانات الـ3 دون المساس باليدوية، استعادة حالة الواجهة، وإغلاق النوافذ الحاجبة بمفاتيح الأرقام).
  - `npm run typecheck` ✅ | `npx vitest run src/map/__tests__/ src/ui/__tests__/` ✅ | `npm run build` ✅
- **ملاحظة:** بقي بند الاختبار التفاعلي بالماوس (السعودية ضد اليمن لسنة كاملة) للفحص اليدوي أو عند اكتمال E1–E3، أما **U10 (الأبحاث)** فمتوقفة عن قصد حتى يكتمل `E9` حسب الخطة (`أيقونة الأبحاث تبقى مقفلة "قريبًا"`).
