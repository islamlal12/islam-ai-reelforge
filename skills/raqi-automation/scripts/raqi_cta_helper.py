#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
raqi_cta_helper.py - استخراج وتجهيز بيانات الأتمتة لـ raqi.io من نصوص وفيديوهات ai-video-forge

الوظيفة:
1. فحص سكريبت الفيديو أو تفريغ الصوت واستكشاف ما إذا كان يحتوي على Comment CTA.
2. استخراج الكلمة المفتاحية (Keyword) وتوليد اشتقاقاتها اللغوية والأخطاء الشائعة لضمان تفعيل الرد 100%.
3. تجهيز ردود التعليقات العامة المتنوعة (Anti-Spam Variations) الخالية تماماً من الإيموجيز.
4. صياغة نص الرسالة الخاصة الترحيبية وتحديد رابط وزر التوجيه.
5. حفظ النتيجة بصيغة JSON معيارية (raqi_intent.json) لتغذية وكيل المتصفح (Browser Agent).
"""

import sys
import re
import json
import argparse
from pathlib import Path

# الحساب الرسمي الافتراضي لإسلام آي على إنستغرام
DEFAULT_INSTAGRAM_ACCOUNT = "@islam.aisystem"

# قوالب ردود التعليقات العامة (بدون أي إيموجيز نهائياً التزاماً بقواعد المنصة والصوت الرصين)
DEFAULT_PUBLIC_REPLIES = [
    "تم إرسال التفاصيل والرابط في رسالة خاصة، تفقد صندوق الرسائل المباشرة.",
    "أهلاً بك، أرسلت لك الرابط على الخاص الآن، يمكنك الاطلاع عليه فوراً.",
    "تم الإرسال على الـ DM بنجاح، تمنياتنا لك بكامل التوفيق والفائدة.",
    "شيك الخاص يا غالي، الرابط والتفاصيل الكاملة بانتظارك."
]

def remove_emojis(text: str) -> str:
    """إزالة أي إيموجيز أو رموز تعبيرية نهائياً"""
    if not text:
        return ""
    # نطاقات اليونيكود الخاصة بالإيموجيز والرموز الرسومية
    emoji_pattern = re.compile(
        "[\U00010000-\U0010ffff]|"
        "[\u2600-\u27bf]|"
        "[\u2300-\u23ff]|"
        "[\u2b50-\u2b55]|"
        "[\ufe00-\ufe0f]|"
        "[\u200d]|"
        "[\u2190-\u21ff]"
    )
    return emoji_pattern.sub("", text).strip()

def normalize_arabic(text: str) -> str:
    """تنظيف وتوحيد الأحرف العربية للمطابقة"""
    text = re.sub(r"[ـًٌٍَُِّْ]", "", text)  # إزالة التشكيل والتطويل
    return text

def generate_keyword_variants(keyword: str) -> list:
    """
    توليد التنويعات الإملائية الشائعة للكلمة المفتاحية
    (مع/بدون التعريف، همزات، تاء مربوطة/هاء)
    """
    kw = normalize_arabic(keyword.strip())
    variants = {kw}

    # إذا كانت الكلمة تبدأ بـ "الـ" أو العكس
    if kw.startswith("ال") and len(kw) > 3:
        variants.add(kw[2:])
    else:
        variants.add("ال" + kw)

    # تنويعات الهمزة في أول الكلمة
    base_forms = list(variants)
    for w in base_forms:
        if w.startswith("ا"):
            variants.add("أ" + w[1:])
            variants.add("إ" + w[1:])
            variants.add("آ" + w[1:])
        elif w.startswith("أ") or w.startswith("إ") or w.startswith("آ"):
            variants.add("ا" + w[1:])

        # تنويعات الهاء والتاء المربوطة في آخر الكلمة
        if w.endswith("ة"):
            variants.add(w[:-1] + "ه")
        elif w.endswith("ه"):
            variants.add(w[:-1] + "ة")

        # تنويعات الياء والألف المقصورة في آخر الكلمة
        if w.endswith("ي"):
            variants.add(w[:-1] + "ى")
        elif w.endswith("ى"):
            variants.add(w[:-1] + "ي")

    return sorted(list(variants))

def detect_cta_from_text(text: str) -> dict:
    """
    فحص النص والتحقق من وجود Comment CTA واستخلاص الكلمة المفتاحية
    """
    if not text:
        return {"is_comment_cta": False, "keyword": None, "matched_sentence": None}

    cleaned_text = normalize_arabic(text)

    # تنظيف كافة أشكال علامات التنصيص لتسهيل الاستخراج
    quote_clean = re.sub(r"['\"«»“”‘’]", " ", cleaned_text)

    # أنماط شائعة لعبارات الدعوة للتفاعل في الكومنت
    patterns = [
        # اكتب كلمة [كذا]
        r"(?:اكتب|أكتب|علق|علّق)\s+كلمة\s+([^\s]+)",
        # اكتب [كذا] في/بالتعليقات أو الكومنت
        r"(?:اكتب|أكتب|علق|علّق)\s+([^\s]+)\s+(?:في|بال|ف)?\s*(?:تعليقات|كومنت|التعليقات|الكومنت|تعليق)",
        # اكتب في/بالتعليقات [كذا]
        r"(?:اكتب|أكتب|علق|علّق)\s+(?:في|بال|ف)?\s*(?:تعليقات|كومنت|التعليقات|الكومنت|تعليق)\s+([^\s]+)",
        # اكتب [كذا] وأرسل لك / يوصلك
        r"(?:اكتب|أكتب)\s+([^\s]+)\s+(?:وارسل|وأرسل|وراح|وابعت|يوصلك|نرسل|عشان)",
        # علق بـ [كذا]
        r"علق\s+ب?([^\s]+)\s+(?:في|بال)?(?:تعليقات|كومنت|التعليقات|الكومنت)?"
    ]

    detected_keyword = None
    matched_sentence = None

    stop_words = {"في", "على", "من", "كلمة", "التعليقات", "الكومنت", "كومنت", "تعليق", "لنا", "لي", "تحت", "هنا"}

    for p in patterns:
        m = re.search(p, quote_clean, re.IGNORECASE)
        if m:
            candidate = m.group(1).strip()
            # تجنب الكلمات العامة والرموز
            if candidate not in stop_words and len(candidate) >= 2:
                detected_keyword = candidate
                matched_sentence = m.group(0)
                break

    # فحص أعم لو ذكر تعليقات مع رابط أو خاص
    is_comment_cta = bool(detected_keyword)
    if not is_comment_cta:
        generic_comment_match = re.search(r"(?:تعليقات|كومنت|تعليق).*(?:ارسل|أرسل|خاص|رابط|dm|دايركت)", quote_clean)
        if generic_comment_match:
            is_comment_cta = True
            matched_sentence = generic_comment_match.group(0)

    return {
        "is_comment_cta": is_comment_cta,
        "keyword": detected_keyword,
        "matched_sentence": matched_sentence
    }

def build_automation_payload(keyword: str,
                             target_url: str = "https://example.com/resource",
                             resource_name: str = "المورد المطلوب",
                             account: str = DEFAULT_INSTAGRAM_ACCOUNT,
                             automation_name: str = None) -> dict:
    """
    بناء كائن الأتمتة الكامل المتوافق مع متطلبات raqi.io
    """
    keyword_clean = remove_emojis(keyword.strip()) if keyword else "تطبيق"
    variants = generate_keyword_variants(keyword_clean)

    if not automation_name:
        automation_name = f"[Ai-Video-Forge] Comment CTA - {keyword_clean} ({account})"

    dm_text = (
        f"أهلاً بك وسهلاً! بناءً على طلبك في تعليقات الريل، تفضل الرابط المباشر للوصول إلى {resource_name}:\n\n"
        f"اضغط على الزر أدناه للانتقال مباشرة."
    )
    dm_text = remove_emojis(dm_text)

    payload = {
        "platform": "instagram",
        "account": account,
        "automation_type": "comment_to_dm",
        "automation_name": automation_name,
        "trigger": {
            "type": "post_comment",
            "scope": "any_post_or_next_reel",  # يمكن تخصيصه لبوست محدد
            "matching_type": "contains_or_exact",
            "primary_keyword": keyword_clean,
            "keyword_variants": variants,
            "auto_like_comment": True
        },
        "public_reply": {
            "enabled": True,
            "rotate_replies": True,
            "replies": [remove_emojis(r) for r in DEFAULT_PUBLIC_REPLIES]
        },
        "direct_message": {
            "enabled": True,
            "text": dm_text,
            "buttons": [
                {
                    "title": remove_emojis("فتح الرابط الآن"),
                    "type": "web_url",
                    "url": target_url.strip()
                }
            ]
        },
        "metadata": {
            "generator": "ai-video-forge/raqi-automation",
            "zero_emojis_verified": True
        }
    }
    return payload

def process_work_dir(work_dir: Path, target_url: str = None, resource_name: str = None) -> dict:
    """
    معالجة مجلد الفيديو في ai-video-forge واستخراج نية الأتمتة
    """
    text_content = ""

    # 1. فحص script.txt
    script_file = work_dir / "script.txt"
    if script_file.exists():
        try:
            text_content += script_file.read_text(encoding="utf-8") + "\n"
        except Exception:
            pass

    # 2. فحص a.json
    a_json_file = work_dir / "a.json"
    if not text_content and a_json_file.exists():
        try:
            data = json.loads(a_json_file.read_text(encoding="utf-8"))
            if isinstance(data, list):
                text_content = " ".join([seg.get("text", "") for seg in data])
            elif isinstance(data, dict) and "segments" in data:
                text_content = " ".join([seg.get("text", "") for seg in data["segments"]])
        except Exception:
            pass

    # 3. فحص socials.json للحصول على اسم الحساب المعتمد
    account = DEFAULT_INSTAGRAM_ACCOUNT
    socials_file = work_dir / "socials.json"
    if not socials_file.exists():
        # فحص المجلد الرئيسي للمهارة
        root_socials = Path(__file__).resolve().parent.parent.parent / "ai-video-forge" / "socials.json"
        if root_socials.exists():
            socials_file = root_socials

    if socials_file.exists():
        try:
            soc_data = json.loads(socials_file.read_text(encoding="utf-8"))
            account = soc_data.get("socials", {}).get("instagram", {}).get("username", DEFAULT_INSTAGRAM_ACCOUNT)
        except Exception:
            pass

    # تحليل النص
    cta_analysis = detect_cta_from_text(text_content)
    keyword = cta_analysis.get("keyword") or "تطبيق"

    if not resource_name:
        resource_name = f"رابط ({keyword})"

    payload = build_automation_payload(
        keyword=keyword,
        target_url=target_url or "https://islam-ai.com/resource",
        resource_name=resource_name,
        account=account
    )
    payload["analysis"] = cta_analysis

    # حفظ الملف في مجلد العمل
    out_path = work_dir / "raqi_intent.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload

def main():
    parser = argparse.ArgumentParser(description="استخراج بيانات أتمتة raqi.io من محتوى ai-video-forge")
    parser.add_argument("--work", type=str, help="مسار مجلد العمل الخاص بالفيديو في ai-video-forge")
    parser.add_argument("--text", type=str, help="فحص نص مباشر بدلاً من مجلد")
    parser.add_argument("--keyword", type=str, help="تحديد الكلمة المفتاحية يدوياً")
    parser.add_argument("--url", type=str, default="https://islam-ai.com/resource", help="رابط الزر في الرسالة الخاصة")
    parser.add_argument("--resource", type=str, default="الملف المطلوب", help="اسم المورد المشروح في الفيديو")
    parser.add_argument("--account", type=str, default=DEFAULT_INSTAGRAM_ACCOUNT, help="اسم حساب إنستغرام")
    parser.add_argument("--out", type=str, help="مسار ملف الإخراج JSON")

    args = parser.parse_args()

    if args.work:
        wpath = Path(args.work)
        if not wpath.exists():
            print(f"Error: Work dir {wpath} does not exist.", file=sys.stderr)
            sys.exit(1)
        res = process_work_dir(wpath, target_url=args.url, resource_name=args.resource)
        print(f"Generated: {wpath / 'raqi_intent.json'}")
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return

    # نص مباشر أو كلمة مفتاحية
    kw = args.keyword
    analysis = {}
    if args.text and not kw:
        analysis = detect_cta_from_text(args.text)
        kw = analysis.get("keyword") or "تطبيق"
    elif not kw:
        kw = "تطبيق"

    payload = build_automation_payload(
        keyword=kw,
        target_url=args.url,
        resource_name=args.resource,
        account=args.account
    )
    if analysis:
        payload["analysis"] = analysis

    output_str = json.dumps(payload, ensure_ascii=False, indent=2)
    if args.out:
        Path(args.out).write_text(output_str, encoding="utf-8")
        print(f"Written to {args.out}")
    else:
        print(output_str)

if __name__ == "__main__":
    main()
