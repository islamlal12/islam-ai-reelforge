---
name: motion-video
description: فيلم موشن قرافيكس 2D/فيسلس أو ثلاثي الأبعاد بلا شخص ولا تصوير — من نص أو فكرة أو سكربت، بصوته أو صوت مولّد. يشرح موقعاً أو تطبيقاً أو جهازاً كآلة مقصوصة. Use when user says "فيديو موشن"، "شرح بالموشن"، "سو فيديو من هالنص"، "موشن قرافيكس"، "اشرح هالموقع بفيديو"، "اشرح التطبيق بفيديو"، "ديمو آيفون"، "اشرح لي شلون يشتغل"، "اشرح الجهاز كآلة". Not for editing a talking video (use ai-video-forge).
---

# Motion Video — Exclusionary Router

المحرّك المشترك: `ROOT = ${CLAUDE_SKILL_DIR}/../ai-video-forge`

## 🚦 المسار الإقصائي (اختر مساراً واحداً فوراً دون سؤال المستخدم)

1. **المسار الافتراضي — HyperFrames 2D/Faceless/UI/Explainers (90% من المشاريع):**
   - اقرأ **فقط** `ROOT/motion/hyperframes/HF-API.md`.
   - ⛔ **محظور تماماً** قراءة `motion/ENGINE-API.md` أو `references/moves.md` أو `motion/README.md` في هذا المسار.
2. **مسار 3D/الآلات الكامل — Three.js Legacy (أجهزة GLB، فيزياء Rapier، آلات مقصوصة «شلون يشتغل»):**
   - اقرأ `ROOT/motion/ENGINE-API.md` + (`references/devices-3d.md` أو `references/machine-explainer.md` حسب الطلب).
3. **مسار هجين (مشهد 3D واحد داخل فيديو HyperFrames):**
   - استعمل `tpl: "slot-3d"` في `scenes.json` ونفّذ مشهد الـ 3D في خطوة/وكيل فرعي معزول عبر `motion/engine.js`.

## خطوات التشغيل الـ 4 (مسار HyperFrames الافتراضي)

1. **التوقيت والصوت:** جهّز `vo_full.wav` + `timeline.json` (ساعة زمنية وحيدة متطابقة مع الصوت) و`theme.json`.
2. **عقد البيانات:** أنشئ `scenes.json` (Schema v2) وفق `HF-API.md` (القوالب الـ 7 + `cam`/`tx`/`bg`).
3. **بوابة الفحص الحتمي:** شغّل `node motion/hyperframes/hf_verify.mjs <proj>` — لا رندر قبل `OK`.
4. **الرندر والفحص البصري الوحيد:** شغّل `node motion/hyperframes/hf_render.mjs <proj>` (`--draft` للمعاينة السريعة)، ثم افحص `contact.png` **مرة واحدة نهائية** بعد نجاح `hf_verify.mjs`.

## قواعد ثابتة لا تُكسر

- **أرقام غربية (`1 2 3`)** مع `dir="ltr"`، وعربي بـ `dir="rtl"` و`letter-spacing: 0`.
- **الألوان من `theme.json` فقط**، ولا رقم أو حقيقة من خارج `facts.md`.
- **أيقونات العلامات الأصلية:** عند ذكر أي تطبيق أو أداة أو منصة حقيقية، أدرج دائماً اسم أيقونتها الأصلية (`icon` / `icons` / `icon_array`) — لا ترسم أشكالاً عامة ولا تستخدم إيموجيز.
- **صفر إيموجيز** في النصوص والكابشن والختام.
- **أنت من ينفّذ ويفحص:** لا ترمِ أوامر على المستخدم، ولا تسأله «أي وضع تبي؟» — صرّح بجملة بما اخترته وأكمل.
- **التسليم ملف فقط** (لا نشر ولا جدولة)؛ وصورة الغلاف/الختام من بنك الصور المفرغة إن وُجد.
