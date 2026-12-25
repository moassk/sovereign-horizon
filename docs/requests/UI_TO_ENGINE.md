# طلبات الواجهة من المحرك

## الحالة الحالية
- **لا توجد طلبات عاجلة أو عوائق من جهة الواجهة حاليًا.** جميع حقول وأوامر `E0`–`E11` و`E13` (بما فيها `surpriseWarTension`، `seaTransport`، `govDecisions`، `loanQuotes`، `forceUpkeep`، `moneyTrouble`، `research`، `setScholarships`، `ceasefireOffers`، `subjectStates`، `frontPlans`، و`dev`) مربوطة ومختبرة في الواجهة.
- **بانتظار `E12` فقط:** حقل `selectedDetail.aiInsight.plan` (الذي يعرض حاليًا «قريبًا») سيعرض تلقائيًا خطة الذكاء الاصطناعي داخل لوحة المطور فور تفعيله في المحرك.

## طلبات سابقة تم حلّها ✅
- ~~تباين التوتر العالمي في الحرب المفاجئة~~ ← تم استخدام `selectedDetail.surpriseWarTension` (رد E5).
- ~~الأبحاث (U10 / E9)~~ ← وصلت `E9` وبُنيت لوحة الأبحاث `U10` بالكامل.
- ~~عداد الحروب النشطة بعد الاستعادة~~ ← تم التحقق من `wars` في E5.
