---
name: ai-video-forge
description: يمنتج فيديو كلام للكاميرا إلى ريل أو إعلان 9:16 — يشيل السكتات، كابشن عربي بتوقيت الكلمة، وموشن قرافيكس بألوانه. Use when user says "منتج هذا المقطع"، "سو من هذا الفيديو إعلان"، "شيّل السكتات"، "حوّل الفيديو لريل"، "ركّب كابشن عربي"، "اقص الصمت"، or sends a talking-head video. Not for carousels or video covers.
---

# AI Video Forge — مونتاج الريلز بالكود (نسخة موفّرة للتوكنز)

المونتاج كله كود: `ffmpeg` يقص، وِسبر `large-v3-turbo` يفرّغ بتوقيت الكلمة، ومحرّك الرسم (`04_render_frames.js`) يركّب الكابشن والموشن قرافيكس.
**مسار السكل:** `${CLAUDE_SKILL_DIR}` — على ويندوز استخدم `python` (لا `python3`).

> [!CAUTION]
> **🛡️ البوابات الخمس الإلزامية (غير قابلة للتجاوز):**
> 1. **بوابة الستوري بورد والتدقيق المسبق (Pre-Editing Approval Gate):** ممنوع قص الفيديو أو كتابة كود المشاهد أو رندر أي فريم قبل تفريغ الصوت، والتحقق من صحة الادعاءات الواقعية (`references/fact-check-protocol.md` عند وجودها)، وعرض **مخطط الستوري بورد الكامل** (القسم 0 + الأقسام الخمسة في `references/storyboard-protocol.md`) ونيل موافقة المستخدم الصريحة.
> 2. **تنقية الصوت + وِسبر الدائم:** تنقية مسبقة (`02c_denoise.py`) ثم التفريغ بـ `large-v3-turbo` (`large-v3-turbo`)، وفحص الهلوسة (`02a_whisper_check.py`)، ومحو التكرار (`01b_dedup.py`). محرك TTS (`01c_tts_engine.py`) محظور إلا بطلب صريح بالاسم.
> 3. **الهوية البصرية + الحركية + IslamBot:** خط `Readex Pro-Bold`، ألوان `#0C68E9` و`#F97316`، خلفية الجرافيك هندسية بيضاء (`white_grid_bg.jpg` — حظر الخلفيات الداكنة والجرافيك الثابت)، اعتماد `MK.islambot` في شروحات الموشن، والتناوب الديناميكي (`R_FULL` ↔ `R_DOWN` ↔ `R_FULL`) دون حجب وجه المتحدث. خلو الكابشن والمنشورات من الإيموجيز تماماً.
> 4. **قاعدة تقسيم الـ CTA للمنصات:** إذا كان الـ CTA من نوع **Comment CTA** (كلمة مفتاحية بالتعليقات) ← يُنتج **نسختان إجبارياً**: إنستغرام (`@your.account`) وتيك توك (`@your.account`). أي CTA آخر ← **نسخة موحدة واحدة فقط**. (يوتيوب: `your-channel`).
> 5. **التعلم المستمر:** اقرأ التفضيلات الشخصية عبر `python scripts/45_evolve.py context` (تُشغّل تلقائياً داخل `--phase prep`).
> 6. **فصل مجلد العمل عن الخام والنتائج النهائية (Work vs Raw Deliverables Separation):** اجعل مجلد العمل والملفات الوسيطة (`--work`) منفصلاً دائماً عن مجلد المصادر الخام، وعند اكتمال الرندر انقل النتائج النهائية فقط (ملفات `.mp4` النهائية، الغلاف `cover.jpg`، وملف التايملاين عند الحاجة) إلى مجلد الخام/التسليم دون نقل أي ملفات عمل مؤقتة.
> 7. **قاعدة تأطير الوجه في النصف السفلي (`R_DOWN` و`R_LOWER`) — منع التكبير المفرط:** ممنوع استخدام `w: 1080` في `rDown` أو قص الذقن والفم/الأنف؛ يجب دائماً تصغير كرت المتحدث بنسب `9:16` متناسبة في النصف السفلي (`rDown`: `h = Math.max(420, 1920 - top - 30)`, `w = Math.round(h * 1080 / 1920)`, `x = Math.round((1080 - w) / 2)`, `r: 36`؛ و`R_LOWER`: `{x: 385, y: 1340, w: 310, h: 550, r: 32}`) ليظهر الوجه كاملاً مع النظارة والذقن والأكتاف بحجم مريح وطبيعي.

---

## 💰 بروتوكول التوفير الذكي للتوكنز (إلزامي في كل جلسة)

1. **التحميل التدريجي (Progressive Disclosure):** لا تفتح أي ملف في `references/` إلا عند الحاجة الفعلية له (ممنوع قراءة `moves.md` 56 KB أو `sync-and-pro-audio-rules.md` 20 KB تلقائياً؛ للحركات شغّل `python scripts/35_moves.py plan` فقط، واقرأ `sync-and-pro-audio-rules.md` فقط عند وجود مجلد `audio/` خارجي).
2. **التنفيذ على مرحلتين مجمّعتين (`--phase prep` ← موافقة ← `--phase build`):** بدلاً من 20 أمر طرفية، نفّذ المرحلة كلها بأمر واحد عبر `reelforge.py` مع توجيه السجلات التفصيلية إلى `<work>/logs/*.log` وطباعة ملخص مضغوط (<25 سطراً).
3. **لا تقرأ `a.json` الخام أبداً:** اقرأ `<work>/transcript_compact.txt` الذي يولّده `--phase prep` (~90% أصغر).
4. **حماية الـ Prompt Cache من تضخم الصور:** اعتمد الفحوصات النصية (`08_safe_check.js`, `19_seam_check.py`) أولاً. عند الحاجة لمعاينة `sheet.jpg` أو `cover_grid.jpg`، فوّض فحصها لوكيل فرعي `flash` يعيد 5 أسطر نصية فقط.
5. **تعديلات جراحية:** استخدم `edit_file` ونطاقات الأسطر على `compose.html` بدلاً من قراءة أو إعادة كتابة الملف كاملاً.

---

## توجيه الأوضاع (اقرأ المرجع فقط إذا انطبق الوضع)

| المدخل | الوضع | المرجع (يُفتح عند الحاجة فقط) |
|---|---|---|
| فيديو كلام للكاميرا (الافتراضي) | ريل كلام 9:16 | استمر بهذا الملف |
| فلوغ عمل أو تصوير شاشة (صامت أو بكلام متقطع) | ريل فلوغ 9:16 | `../vlog-video/SKILL.md` |
| وجود مجلد `audio/` بصوت خارجي أو تصفيقة | مزامنة صوت احترافي | `references/sync-and-pro-audio-rules.md` |
| لقطات منتج + تعليق صوتي | ريل مراجعة منتج | `references/review-video.md` |
| إعلان لعميل أو فويس فوق لقطات (6.13) | إعلان سريع | `references/ad-rhythm.md` |
| تصوير بمكان حقيقي / كتابة على الأسطح (6.14) | منظور المكان | `references/place-text.md` (`47_surface.py`) |
| «فيلم قصير»، «ماتش كت»، لقطات مولّدة واقعية، فيلم من صور قديمة (6.15) | فيلم قصير واقعي | `references/film.md` (`48_film.py`) |
| مقاطع بلا كلام (مقهى/سفرة/منتج) | مونتاج على الإيقاع (يدعم `--fps 24`) | `references/montage.md` |
| كاميرتان أو حلقة طويلة ← ريلات | بودكاست / عرضي | `references/podcast.md` أو `references/landscape.md` |
| فيديو بدون وجه (Faceless) أو B-Roll ذكي | فيسلس / B-Roll | `references/smart-broll-and-faceless.md` |
| شرح بالموشن أو جهاز 3D أو موقع/تطبيق | موشن / 3D | `references/motion-mode.md` / `references/devices-3d.md` |
| تعديل في دافنشي أو كاب كت | تصدير NLE | `references/davinci-export.md` / `references/capcut.md` |
| جوال / سحابة / ويندوز | بيئة تشغيل | `references/any-environment.md` / `references/windows.md` |

⛔ **لا تسأل المستخدم «أي وضع تبي؟»** — قل بجملة ماذا فهمت وأكمل. وبلا مصطلحات تقنية («أداة ترسم الشرائح» لا «puppeteer»).

---

## سير العمل الذكي (3 مراحل فقط)

### المرحلة 1: التجهيز والتفريغ المجمّع (أمر واحد — قبل أي تعديل)

```bash
python reelforge.py "<مسار_الفيديو>" --work "<work>" --phase prep --quiet
```

يقوم هذا الأمر الواحد تلقائياً (دون أي قص أو تعديل للفيديو) بـ:
1. فحص الأدوات وقراءة سياق التفضيلات الشخصية (`45_evolve.py context`) وتهيئة `theme.json`.
2. فحص المدة، الدقة، الفريمات الساقطة، الـ HDR، والإضاءة (`25_scopes.py`).
3. استخراج الصوت + تنقية DeepFilterNet (`02c_denoise.py`) + تفريغ Whisper `large-v3-turbo` (`01b_transcribe.py`) + فحص الهلوسة (`02a_whisper_check.py`).
4. توليد النص المضغوط `<work>/transcript_compact.txt` وكشف الجمل المكررة (قراءة فقط عبر `10_script_edit.py show`).
5. طباعة ملخص موجز (<25 سطراً) مع حفظ كل السجلات في `<work>/logs/`.

**ملاحظات سريعة للمرحلة 1:**
- إذا أظهر الملخص فريمات ساقطة ← رمّمها بـ `minterpolate` قبل المرحلة 3.
- إذا أظهر `25_scopes.py` مشكلة إضاءة ← استأذن المستخدم بجملة واحدة قبل `"grade": "auto"`.
- اعرض السكربت المرقّم (`transcript_compact.txt`) للمستخدم واسأله إن أراد حذف جمل أو تكرارات (`10_script_edit.py drop`، أو `tighten` لشد السكتات، و`retakes` للجمل المعادة؛ وفي الموشن الصامت `voice.py --own`).

---

### المرحلة 2: بوابة الستوري بورد والتدقيق المسبق (إلزامي قبل كتابة الكود)

1. **الخطوة 2.1 — التحقق من صحة المعلومات (Fact-Check Gate):** افحص `<work>/transcript_compact.txt`؛ إذا احتوى الفيديو ادعاءات واقعية (أرقام، أسعار، إصدارات أدوات/نماذج، تواريخ، حقائق تقنية، آيات/أحاديث) اقرأ `references/fact-check-protocol.md`، تحقّق منها عبر البحث الحي على الويب، واحفظ `<work>/fact_check.json` (وإن كان الفيديو رأياً شخصياً صرفاً طبّق التخطي الذكي بسطر واحد).
2. اقرأ `references/storyboard-protocol.md` (مرة واحدة عند أول فيديو بالجلسة).
3. لتخطيط الحركات والستايل بلا قراءة `moves.md` (56 KB):
   ```bash
   python scripts/35_moves.py plan --title "<عنوان_الفيديو>" --cues "<كلمات_مفتاحية>"
   ```
4. اكتب `fixes.json` لتصحيح أخطاء وِسبر بنفس عدد كلمات كل جملة + تحديد `hot` words.
5. اعرض على المستخدم في المحادثة **مخطط الستوري بورد الكامل** مدمجاً فيه قرارات التدقيق (القسم 0: تقرير التحقق وخطط القص/التصحيح، ثم الأقسام الخمسة: الهوية البصرية والهوك النصي 88-102px، التناوب `R_FULL`↔`R_DOWN`، كشف الـ B-Roll والأيقونات، جدول النبضات بالفريم والـ SFX شاملاً الجمل المحذوفة وشارات `MK.correctionBadge`، وتحديد نوع الـ CTA والنسخ).
6. **توقّف تماماً** وانتظر موافقة المستخدم الصريحة. بعد الاعتماد، نفّذ القص النظيف المعتمد عبر `python scripts/10b_fact_check_apply.py <work> apply` (أو `10_script_edit.py drop`) قبل الانتقال للمرحلة 3.

---

### المرحلة 3: التنفيذ والريندر والتسليم المجمّع (بعد الموافقة فقط)

1. جهّز `compose.html` (انسخ `scripts/compose.REFERENCE.html` وعدّل المشاهد جراحياً بـ `edit_file` وفق الستوري بورد المعتمد).
   - اقرأ `references/scenes.md` أو `references/mascot_animation_system.md` **فقط** إذا احتجت تفاصيل مكوّن محدد.
2. لمعاينة سريعة قبل الرندر الكامل (6 لقطات في ورقة واحدة):
   ```bash
   node scripts/04_render_frames.js <work> preview 1.2 4.6 12.3 27.6 31.0 48.4 && bash scripts/07_contact_sheet.sh <work> <work>/sheet.jpg 1.2 4.6 12.3 27.6 31.0 48.4
   ```
   *(فحص `sheet.jpg` عبر وكيل `flash` فرعي أو عرضه مباشرة للمستخدم).*
3. نفّذ البناء النهائي الكامل بأمر واحد:
   ```bash
   python reelforge.py "<مسار_الفيديو>" --work "<work>" --phase build --quiet \
     --hook "<نص_الهوك>" --hook-style card-orange --platform instagram \
     --cover "سطر أول|*سطر ثاني*" [--davinci] [--capcut]
   ```
   ينفّذ هذا الأمر الواحد بالترتيب: `02_captions.py` ← `01_cut_plan.py` ← `03_cut_zoom.py` ← `23_headcrop.py` ← `47_icon_fetcher.py` ← `22_hook.py` ← `36_motion_mapper.py` ← `05_sfx.py` (`lib:` بلا تكرار) ← `08_safe_check.js` (منطقة آمنة + فحص عدم وجود نص على الوجه) ← `04_render_frames.js` ← `06_encode_master.py` (-14 LUFS) ← `19_seam_check.py` ← `09_srt.py` ← `28c_semantic_namer.py` ← `28_cover.py` (أول فريم 0.1s بنفس FPS الفيديو).

---

## مراجع عند الطلب فقط (On-Demand References)

| الحاجة | الملف |
|---|---|
| مواصفات الستوري بورد الكاملة والجدول والهوك والـ CTA | `references/storyboard-protocol.md` |
| بوابة التحقق من صحة المعلومات والتصحيح الذكي (Fact-Check Gate) | `references/fact-check-protocol.md` |
| القواعد الـ 33 الثابتة (الألوان، HDR، القرآن، العمق، Zero Tofu، BiDi) | `references/core-rules.md` |
| التحقق النهائي، الغلاف (`1080×1080`)، والتسليم | `references/cover-and-delivery.md` |
| بروتوكول توفير التوكنز والتفاصيل الهندسية | `references/token-optimization.md` |
| إعداد الأدوات لأول مرة والهوية البصرية من صور مرجعية | `references/start.md` |
| تحريك إسلام بوت (`MK.islambot`) والحالات السبع | `references/mascot_animation_system.md` |
| هندسة الصوت بالفريم الدقيق وخامات الـ SFX | `references/sound-design-guide.md` |
| خريطة كل السكربتات (47+ سكربت) | `references/script-map.md` |
| إضافات خاصة (تسجيل شاشة، طبقات، عمق، تتبع يد، مؤثرات نبضة، أفاتار) | `references/screen-recording.md`, `cut-styles.md`, `depth.md`, `beat-fx.md`, `word-fx.md`, `talking-avatar.md` |
| الإعلان السريع والكتابة بمنظور المكان (`47_surface.py`، حركات `110`–`112`) | `references/ad-rhythm.md`, `references/place-text.md` |
| التعلم المستمر والرفع العالمي لـ GitHub | `references/continuous-learning.md` |
