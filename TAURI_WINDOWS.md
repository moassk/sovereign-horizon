# Windows Desktop Packaging (Tauri v2) — Sovereign Horizon 2000

هذا الدليل يوثّق إعدادات التغليف المحلي لنظام Windows عبر **Tauri v2** مع الحفاظ الكامل على العمل 100% دون إنترنت (`dist/` يحتوي على `maplibre-gl-worker.mjs` والخطوط وصور `.webp` المحلية فقط).

## 1. المتطلبات المسبقة على جهاز Windows
لإنشاء الحزمة التنفيذية (`.exe` / `.msi`) يلزم توفر الأدوات التالية على الجهاز:
1. **Node.js + npm** (متوفر حالياً).
2. **Rust Toolchain (`rustc` و`cargo`)**: التثبيت عبر `https://rustup.rs/` (مفقود حالياً على هذا الجهاز).
3. **Microsoft C++ Build Tools (MSVC `cl.exe` / `link.exe` + Windows 10/11 SDK)**: عبر Visual Studio Build Tools مع حزمة *Desktop development with C++* (مفقود حالياً على هذا الجهاز).
4. **WebView2 Runtime**: مدمج افتراضياً في Windows 11 ومعظم إصدارات Windows 10.
5. **Tauri CLI**: إما عبر `npm install -D @tauri-apps/cli` أو مباشرة عبر `npx @tauri-apps/cli`.

## 2. أوامر التشغيل والبناء
```powershell
# تشغيل وضع التطوير داخل نافذة سطح المكتب
npm run tauri:dev

# بناء حزمة Windows الإنتاجية (تشغّل npm run build تلقائياً قبل تغليف dist/)
npm run tauri:build
```

## 3. مسارات المخرجات التنفيذية المتوقعة بعد نجاح البناء
بعد توفر Rust + MSVC وتشغيل `npm run tauri:build`، تُنتج الملفات في المسارات التالية:
- **الملف التنفيذي المستقل (Standalone Portable `.exe`):**
  `src-tauri/target/release/sovereign-horizon-2000.exe`
- **مثبّت Windows (NSIS Setup `.exe`):**
  `src-tauri/target/release/bundle/nsis/Sovereign Horizon 2000_0.1.0_x64-setup.exe`
- **مثبّت Windows (MSI `.msi`):**
  `src-tauri/target/release/bundle/msi/Sovereign Horizon 2000_0.1.0_x64_en-US.msi`

## 4. ملاحظة حول حالة البناء المحلي الحالية
تم التحقق من البيئة المحلية ولم يتوفر `rustc` أو `cargo` أو `cl.exe` (MSVC)، لذا تم تجهيز كافة ملفات `src-tauri/` والأيقونات وإعدادات `package.json` بالكامل دون محاكاة أو ادّعاء بناء `.exe` محلياً. فور تثبيت Rust وMSVC يعمل `npm run tauri:build` مباشرةً دون تعديلات إضافية.
