# دليل التخصيص والإعداد | Customization & GitHub Setup Guide (`ai-video-forge`)

دليل ثنائي اللغة (عربي / English) لتخصيص الهوية البصرية، بصمة المونتاج (Edit DNA)، ومكتبة المؤثرات الصوتية في **ai-video-forge**.

---

## 1. الإعداد السريع | Quick Setup

1. **استنساخ المستودع أو التثبيت | Clone or Install:**
   ```bash
   git clone https://github.com/<your-org>/ai-video-forge.git
   cd ai-video-forge/skills/ai-video-forge
   ```
2. **صفحة التعارف التفاعلية | Interactive Onboarding:**
   شغّل صفحة التعارف لاختيار الألوان، الخط، نمط الكابشن، الصوت، وكثافة المؤثرات:
   ```bash
   python scripts/00_onboard.py
   ```
   تُحفظ تفضيلاتك في `user_data/profile.json` (خارج مسار التحديثات) وتُحوَّل تلقائياً إلى `<work>/theme.json` عبر:
   ```bash
   python scripts/00_onboard.py theme <work>
   ```

---

## 2. ملفات القوالب | Template Files (`templates/`)

انسخ القوالب من مجلد `templates/` وخصّصها حسب هويتك:

| القالب / Template | الوصف / Description | الوجهة / Destination |
|---|---|---|
| `templates/theme.example.json` | الألوان، الخط، الكابشن، وإعدادات الصوت | `<work>/theme.json` |
| `templates/style_guide.example.json` | بصمة المونتاج (Edit DNA) من 3–5 ريلز مرجعية | `<work>/style_guide.json` أو `user_data/style_guide.json` |
| `templates/sfx.example.json` | توقيت المؤثرات الصوتية والصمت قبل الكشف | `<work>/sfx.json` |

---

## 3. بصمة المونتاج | Edit DNA (`style_guide.json`)

لجعل الفيديوهات تطابق أسلوبك الخاص:
- زوّد الوكيل بـ **3 إلى 5 ريلز مرجعية** أو اكتب ملاحظاتك في قسم **Edit DNA** داخل صفحة التعارف.
- يتم استخراج متوسط مدة اللقطة، وتيرة القص، نمط الكابشن، كثافة المؤثرات (`sfxDensity`)، والانتقال المميز (`signatureTransition`) إلى `style_guide.json`.

---

## 4. إضافة مؤثراتك الصوتية | Custom SFX Library (`assets/sfx/`)

يدعم المحرّك (`scripts/05_sfx.py`) قراءة ملفات `.wav` و`.mp3` و`.m4a` الحقيقية مع التبديل الذكي لمنع تكرار نفس الصوت، ويعود تلقائياً للتوليد البرمجي (NumPy) عند عدم وجود ملفات.

### أين تضع الملفات؟ | Where to drop files:
1. **المكتبة الافتراضية للمهارة:** ضع الملفات مباشرة في `assets/sfx/` أو داخل مجلدات فرعية حسب الفئة:
   - `whoosh_up/`, `whoosh_down/`, `whooshes/`
   - `thud/`, `hits/`, `sub/`, `braam/`
   - `tap/`, `tick/`, `pop/`, `click/`, `riser/`, `glitch/`, `shimmer/`
2. **مجلد خاص للمشروع:** `<work>/sfx_pack/<category>/`
3. **مسار مخصص في الإعدادات:** حدّد `sfxLibrary` في `theme.json` أو اختر «مكتبة مؤثرات خاصة» في صفحة التعارف.

---

## 5. أفضل 10 مصادر مجانية لمؤثرات صوتية (CC0 / بدون إسناد تجاري)
### Top 10 Free CC0 / No-Attribution Commercial SFX Sources

1. **Pixabay Sound Effects** — ترخيص Pixabay المجاني (تجاري بدون إسناد).
2. **Mixkit Sound Effects** — ترخيص Mixkit المجاني (تجاري بدون إسناد).
3. **Freesound.org (فلتر CC0 فقط / CC0 Filter ONLY)** — تأكد من تفعيل فلتر `Creative Commons 0`.
4. **Sonniss GDC Game Audio Archive (`#GameAudioGDC`)** — حزم احترافية مجانية بدون إتاوات.
5. **Kenney Assets Audio Packs** — رخصة CC0 بالكامل (100% CC0).
6. **Lots of Sounds** — مؤثرات عامة برخصة CC0 بالكامل.
7. **OpenGameArt.org (فلتر CC0 فقط / CC0 Filter ONLY)** — اختر رخصة CC0.
8. **99Sounds** — حزم تصميم صوتي احترافية مجانية للاستخدام التجاري بدون إسناد إلزامي.
9. **jsfxr / sfxr** — مولّد أصوات إلكترونية مفتوح المصدر (CC0).
10. **ChipTone by SFBGames** — مولّد مؤثرات متصفح مجاني بدون قيود.

> **⚠️ تحذير قانوني | Legal Warning:**
> تجنّب الخطة المجانية من **ZapSplat** (تتطلب إسناداً إلزامياً) وأرشيف **BBC Sound Effects (RemArc)** (للاستخدام غير التجاري فقط).
