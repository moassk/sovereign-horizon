# Windows Desktop Packaging (Tauri v2) — Sovereign Horizon 2000

هذا الدليل يوثّق إعدادات التغليف المحلي لنظام Windows عبر **Tauri v2** مع الحفاظ الكامل على العمل 100% دون إنترنت (`dist/` يحتوي على `maplibre-gl-worker.mjs` والخطوط وصور `.webp` المحلية فقط).

## 1. المتطلبات المسبقة على جهاز Windows (حالة الفحص المحلي)
لإنشاء الحزمة التنفيذية (`.exe` / `.msi`) يلزم توفر الأدوات التالية على الجهاز:
1. **Node.js + npm:** متوفر محلياً (`Node v26.15.1` / `npm 11.21.3`).
2. **WebView2 Runtime:** متوفر محلياً (`Microsoft Edge WebView2 Runtime v159.0.4402.72` مسجّل تحت `HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`).
3. **Rust Toolchain (`rustc` و`cargo`):** **غير مثبّت محلياً** (غير موجود في `PATH` ومجلد `%USERPROFILE%\.cargo\bin` غير موجود) — يلزم التثبيت عبر `https://rustup.rs/`.
4. **Microsoft C++ Build Tools (MSVC `cl.exe` / `link.exe` + Windows 10/11 SDK):** **غير مثبّت محلياً** (`vswhere.exe` و`cl.exe` و`link.exe` مفقودة) — يلزم تثبيت *Visual Studio Build Tools* مع حزمة *Desktop development with C++*.
5. **Tauri CLI (`@tauri-apps/cli`):** غير مثبّت داخل `node_modules` حالياً (يُستدعى عبر `npx @tauri-apps/cli` أو يُضاف بـ `npm install -D @tauri-apps/cli` عند توفر الاتصال).

## 2. أوامر التشغيل والبناء
```powershell
# تشغيل وضع التطوير داخل نافذة سطح المكتب
npm run tauri:dev

# بناء حزمة Windows الإنتاجية (تشغّل npm run build تلقائياً قبل تغليف dist/)
npm run tauri:build
```

## 3. مسارات المخرجات التنفيذية المتوقعة بعد نجاح البناء
بعد توفر Rust + MSVC + `@tauri-apps/cli` وتشغيل `npm run tauri:build`، تُنتج الملفات في المسارات التالية:
- **الملف التنفيذي المستقل (Standalone Portable `.exe`):**
  `src-tauri/target/release/sovereign-horizon-2000.exe`
- **مثبّت Windows (NSIS Setup `.exe`):**
  `src-tauri/target/release/bundle/nsis/Sovereign Horizon 2000_0.1.0_x64-setup.exe`
- **مثبّت Windows (MSI `.msi`):**
  `src-tauri/target/release/bundle/msi/Sovereign Horizon 2000_0.1.0_x64_en-US.msi`

## 4. مسارات حفظ ملفات اللعب (Save-File Storage Paths)
- **خانات الحفظ السريع (`1–3`) وإعدادات غرفة العمليات (`localStorage` داخل WebView2):**
  تُخزَّن المفاتيح `sh2000_save_slot_1..3` و`sh2000_settings_v1` (`src/ui/saveLoad.ts`، `src/ui/store.ts`) في دليل بيانات WebView2 المخصّص لمعرّف التطبيق `com.sovereignhorizon.game2000`:
  `%LOCALAPPDATA%\com.sovereignhorizon.game2000\EBWebView\Default\Local Storage\leveldb\`
- **تصدير/استيراد ملفات الحفظ المحمولة (Portable JSON):**
  عند الضغط على تصدير ملف حفظ (`downloadSaveJson`) يُحفظ ملف بصيغة:
  `sovereign-horizon-2000-<COUNTRY_ID>-day<DAY>.json`
  في مجلد التنزيلات الافتراضي (`%USERPROFILE%\Downloads\`) أو المسار الذي يختاره اللاعب، ويمكن استيراده من أي مسار محلي عبر `parseSaveFile`.

## 5. ملاحظات الأداء والذاكرة المتوقعة على AMD Radeon RX 6600 XT (إعداد متوسط / Medium)
*(تقديرات هندسية مبنية على بنية التطبيق الفعلية وليست قياس FPS مُفبركاً لعدم توفر بناء `.exe` محلياً بعد)*:
- **حمل الرسوميات:** لوحة MapLibre GL JS (WebGL2) واحدة بخريطة تضاريس محلية مخبوزة + مضلعات `world-atlas` (110m) + طبقة تسميات عربية `<canvas>` ثنائية الأبعاد (`MapLabelsCanvas.tsx`) دون طلبات شبكة أو ظلال ثلاثية الأبعاد ثقيلة.
- **حمل المحاكاة:** نواة TypedArray نقية (`Float64Array`/`Float32Array`) داخل Web Worker مستقل مع تقنين الفروقات `WorldDelta` إلى حد أقصى **6 Hz** (`MIN_FLUSH_INTERVAL_MS = 167ms`).
- **معدل الإطارات المتوقع (FPS — Medium / 1080p–1440p):** 60 FPS ثابتة (وقابلية 120+ FPS على الشاشات عالية التحديث) أثناء التحريك والتكبير؛ مع احتمال انخفاض لحظي طفيف (1–2 إطار) فقط عند سرعة `5x` في حدود الشهر عند تزامن قرارات AI مع تكبير سريع للخريطة (ويمكن تفعيل وضع الأداء الخفيف `reducedEffects` من نافذة الإعدادات).
- **الذاكرة المتوقعة (RAM / VRAM):** نحو **250–450 MB RAM** إجمالاً على Windows (~15–25 MB لقشرة Tauri/Rust + ~150–250 MB لأساس WebView2 + ~60–120 MB لـ MapLibre وبيانات المحاكاة)، ونحو **120–220 MB VRAM** من أصل 8 GB على RX 6600 XT.

## 6. التحقق من `.gitignore` وحالة البناء المحلي
- تم التحقق عبر `git check-ignore -v` من استبعاد `node_modules` و`dist` و`target/` و`src-tauri/target/` بالكامل في `.gitignore`.
- **سبب التعثّر الفعلي للبناء المحلي حالياً:** غياب `rustc` و`cargo` وMSVC (`cl.exe` / `link.exe`) و`@tauri-apps/cli` على الجهاز الحالي؛ لذا لم يُنشأ أي ملف `.exe` أو مثبّت، وجميع ملفات `src-tauri/` جاهزة للتشغيل الفوري فور تثبيت المتطلبات أعلاه.
