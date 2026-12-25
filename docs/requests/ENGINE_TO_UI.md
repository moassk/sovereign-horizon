# طلبات المحرك من الواجهة

- **E0 — `needsDecision`:** ‏`src/ui/NewspaperModal.tsx` يفتح الخبر حين يكون `choices.length > 1`. المطلوب أن يعتمد على `news.needsDecision`، لأن قفل الإيقاف في المحرك صار يعتمد عليه. قبل هذا التعديل قد يفتح خبر حرب بعيدة وحده دون إيقاف اللعبة.
- **E1 — مهلة 30 يومًا:** عطّل زر «تحسين العلاقات» وزر «عرض السلام» واعرض السبب من `dealings.relationsWaitAr` و`dealings.peaceWaitAr`.
- **E1 — قرارات بلا صورة مناسبة:** وضعت لها أقرب صورة موجودة. المطلوب صور جديدة (‏256×256 webp في `public/assets/focus`):
  - `sau_women` تمكين المرأة
  - `sau_councils` المجالس البلدية (صندوق اقتراع)
  - `sau_social` الحزمة الاجتماعية
  - `sau_tourism` و`egy_tourism` السياحة
  - `irn_shahed` و`tur_tb2` الطائرات المسيّرة
  - `irq_road` و`tur_mega` الطرق
