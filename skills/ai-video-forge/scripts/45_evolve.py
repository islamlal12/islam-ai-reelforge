# -*- coding: utf-8 -*-
"""محرك التعلم المستمر والتوجيه الذكي (Continuous Learning & Dual-Layer Evolution) لـ ai-video-forge.

يفصل بذكاء بين:
1) طبقة التفضيلات الشخصية للمستخدم (~/.video-ad-editor/taste.md + preferences.json) — تبقى محلية وتنجو من التحديثات.
2) طبقة المزايا والإصلاحات العالمية للنسخة المفتوحة على GitHub (~/.video-ad-editor/global_backlog.json) — مع فحص تعقيم إجباري لمنع تسريب المسارات أو الحسابات الشخصية.

الاستخدام:
  python scripts/45_evolve.py context
  python scripts/45_evolve.py learn-personal "<القاعدة>" --tag <كابشن|موشن|صوت|قص|ألوان|هوية|عام> --why "<السبب>"
  python scripts/45_evolve.py set-pref <key> <value>
  python scripts/45_evolve.py propose-global "<العنوان>" --category <bugfix|feature|perf|docs> --files "<f1,f2>" --summary "<الوصف>"
  python scripts/45_evolve.py status
  python scripts/45_evolve.py mark-synced <id> [--commit <sha>]
  python scripts/45_evolve.py drop-personal <id>
"""
import argparse
import datetime
import difflib
import json
import os
import re
import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

_SKILL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_DIR = os.environ.get("VIDEO_FORGE_HOME") or os.environ.get("VAE_HOME") or os.path.join(_SKILL_DIR, "user_data")
TASTE_PATH = os.environ.get("TASTE_FILE") or os.path.join(BASE_DIR, "taste.md")
PREFS_PATH = os.path.join(BASE_DIR, "preferences.json")
BACKLOG_PATH = os.path.join(BASE_DIR, "global_backlog.json")

TASTE_HEAD = (
    "# ملف الذوق — قواعد المونتاج اللي تعلّمناها منك\n"
    "<!-- يكتبه scripts/41_review.py taste و scripts/45_evolve.py — كل قاعدة من ملاحظة نجحت. السكل يقراه أول كل شغل ويطبّقه قبل قواعده العامة. -->\n\n"
)
TASTE_RX = re.compile(r"^(\d+)\. \[(.+?)\] (.+?)(?:\n   ↳ (.+))?$", re.M)

# أنماط يُمنع تسريبها للنسخة العالمية في GitHub
PII_PATTERNS = [
    (re.compile(r"[A-Za-z]:\\Users\\[^\s\"']+", re.I), "مسار ويندوز محلي خاص"),
    (re.compile(r"/Users/[^\s\"']+"), "مسار ماك محلي خاص"),
    (re.compile(r"@islam\.(?:aisystem|ecomsystem)", re.I), "حساب شخصي (@islam.*)"),
    (re.compile(r"your-channel", re.I), "معرف يوتيوب شخصي"),
]


def load_taste():
    if not os.path.exists(TASTE_PATH):
        return []
    with open(TASTE_PATH, "r", encoding="utf-8") as f:
        text = f.read()
    return [
        {
            "n": int(m.group(1)),
            "tag": m.group(2),
            "rule": m.group(3).strip(),
            "why": (m.group(4) or "").strip(),
        }
        for m in TASTE_RX.finditer(text)
    ]


def save_taste(rules):
    os.makedirs(os.path.dirname(TASTE_PATH), exist_ok=True)
    body = "".join(
        f"{r['n']}. [{r['tag']}] {r['rule']}\n" + (f"   ↳ {r['why']}\n" if r["why"] else "")
        for r in rules
    )
    with open(TASTE_PATH, "w", encoding="utf-8") as f:
        f.write(TASTE_HEAD + body)


def load_json(path, default):
    if not os.path.exists(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def check_pii(text):
    hits = []
    for rx, label in PII_PATTERNS:
        if rx.search(text or ""):
            hits.append(label)
    return hits


def cmd_context(_args):
    rules = load_taste()
    prefs = load_json(PREFS_PATH, {})
    backlog = load_json(BACKLOG_PATH, [])
    pending = [b for b in backlog if b.get("status") == "pending"]

    print(f"🧠 سياق التعلم الشخصي ({len(rules)} قاعدة · {len(prefs)} تفضيل · {len(pending)} مقترح GitHub معلّق)")
    if rules:
        print("\n🎯 القواعد الشخصية (تُطبّق قبل القواعد العامة):")
        for r in rules:
            why = f"  ← {r['why']}" if r["why"] else ""
            print(f"  {r['n']}. [{r['tag']}] {r['rule']}{why}")
    else:
        print("\n🎯 القواعد الشخصية: فارغة حتى الآن (سيتم حفظ ملاحظاتك تلقائياً هنا).")

    if prefs:
        print("\n⚙️ التفضيلات المهيكلة:")
        for k, v in prefs.items():
            print(f"  - {k}: {v}")

    if pending:
        print("\n🌍 مقترحات جاهزة للنسخة العالمية (GitHub):")
        for b in pending:
            print(f"  #{b['id']} [{b['category']}] {b['title']} ({', '.join(b.get('files', [])) or 'عام'})")


def cmd_learn_personal(args):
    rules = load_taste()
    rule_text = args.rule.strip()
    near = [r for r in rules if difflib.SequenceMatcher(None, r["rule"], rule_text).ratio() > 0.72]
    if near:
        print("⚠️ قاعدة قريبة موجودة مسبقاً (لم تُضف لتجنب التكرار):")
        for r in near:
            print(f"  {r['n']}. [{r['tag']}] {r['rule']}")
        sys.exit(3)

    today = datetime.date.today().isoformat()
    why = (args.why.strip() + " · " if args.why else "") + today
    next_id = (max(r["n"] for r in rules) + 1) if rules else 1
    rules.append({"n": next_id, "tag": args.tag.strip(), "rule": rule_text, "why": why})
    save_taste(rules)
    print(f"✅ [Personal Layer] حُفظت القاعدة #{next_id} في {TASTE_PATH}")


def cmd_set_pref(args):
    prefs = load_json(PREFS_PATH, {})
    val = args.value
    try:
        val = json.loads(args.value)
    except Exception:
        pass
    prefs[args.key] = val
    save_json(PREFS_PATH, prefs)
    print(f"✅ [Personal Pref] {args.key} = {val}")


def cmd_drop_personal(args):
    rules = load_taste()
    filtered = [r for r in rules if r["n"] != args.id]
    if len(filtered) == len(rules):
        print(f"⚠️ لا توجد قاعدة شخصية بالرقم {args.id}")
        sys.exit(2)
    save_taste(filtered)
    print(f"🗑️ حُذفت القاعدة الشخصية #{args.id} (المتبقي {len(filtered)})")


def cmd_propose_global(args):
    combined = f"{args.title}\n{args.summary}\n{args.files}"
    pii_hits = check_pii(combined)
    if pii_hits and not args.allow_raw:
        print("⛔ [Sanitization Guard] رُفض المقترح العالمي لاحتوائه على بيانات شخصية/محلية:")
        for h in pii_hits:
            print(f"  - {h}")
        print("عمّم الوصف (استبدل المسارات والحسابات بمتغيرات عامة مثل theme.json/socials.json) وأعد المحاولة.")
        sys.exit(4)

    backlog = load_json(BACKLOG_PATH, [])
    next_id = (max(b["id"] for b in backlog) + 1) if backlog else 1
    files = [f.strip() for f in (args.files or "").split(",") if f.strip()]
    entry = {
        "id": next_id,
        "title": args.title.strip(),
        "category": args.category,
        "files": files,
        "summary": args.summary.strip(),
        "status": "pending",
        "created_at": datetime.date.today().isoformat(),
        "commit": None,
    }
    backlog.append(entry)
    save_json(BACKLOG_PATH, backlog)
    print(f"🌍 [Global GitHub Backlog] أُضيف المقترح #{next_id}: {entry['title']}")


def cmd_mark_synced(args):
    backlog = load_json(BACKLOG_PATH, [])
    found = False
    for b in backlog:
        if b["id"] == args.id:
            b["status"] = "synced"
            b["synced_at"] = datetime.date.today().isoformat()
            if args.commit:
                b["commit"] = args.commit
            found = True
            break
    if not found:
        print(f"⚠️ لا يوجد مقترح عالمي بالرقم #{args.id}")
        sys.exit(2)
    save_json(BACKLOG_PATH, backlog)
    print(f"✅ حُدّث المقترح #{args.id} إلى synced")


def cmd_status(_args):
    rules = load_taste()
    prefs = load_json(PREFS_PATH, {})
    backlog = load_json(BACKLOG_PATH, [])
    pending = [b for b in backlog if b.get("status") == "pending"]
    synced = [b for b in backlog if b.get("status") == "synced"]
    print(f"📊 حالة التطور المستمر لـ ai-video-forge:")
    print(f"  • قواعد الذوق الشخصية: {len(rules)} ({TASTE_PATH})")
    print(f"  • تفضيلات مهيكلة: {len(prefs)} ({PREFS_PATH})")
    print(f"  • مقترحات GitHub العالمية: {len(pending)} معلّقة · {len(synced)} مرفوعة ({BACKLOG_PATH})")
    if pending:
        print("\nالمعلّقة للرفع إلى GitHub:")
        for b in pending:
            print(f"  - #{b['id']} [{b['category']}] {b['title']}: {b['summary']}")


def main():
    parser = argparse.ArgumentParser(description="ai-video-forge Dual-Layer Evolution Engine")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("context", help="طباعة سياق التعلم الشخصي والمقترحات المعلقة").set_defaults(func=cmd_context)
    sub.add_parser("status", help="عرض إحصائيات التعلم والتحديثات").set_defaults(func=cmd_status)

    p_lp = sub.add_parser("learn-personal", help="حفظ قاعدة شخصية في ملف الذوق")
    p_lp.add_argument("rule")
    p_lp.add_argument("--tag", default="عام")
    p_lp.add_argument("--why", default="")
    p_lp.set_defaults(func=cmd_learn_personal)

    p_sp = sub.add_parser("set-pref", help="حفظ تفضيل شخصي مهيكل")
    p_sp.add_argument("key")
    p_sp.add_argument("value")
    p_sp.set_defaults(func=cmd_set_pref)

    p_dp = sub.add_parser("drop-personal", help="حذف قاعدة شخصية بالرقم")
    p_dp.add_argument("id", type=int)
    p_dp.set_defaults(func=cmd_drop_personal)

    p_pg = sub.add_parser("propose-global", help="تسجيل ميزة/إصلاح عام للنسخة العالمية في GitHub")
    p_pg.add_argument("title")
    p_pg.add_argument("--category", choices=["bugfix", "feature", "perf", "docs"], default="feature")
    p_pg.add_argument("--files", default="")
    p_pg.add_argument("--summary", default="")
    p_pg.add_argument("--allow-raw", action="store_true")
    p_pg.set_defaults(func=cmd_propose_global)

    p_ms = sub.add_parser("mark-synced", help="تحديد مقترح عالمي كمرفوع لـ GitHub")
    p_ms.add_argument("id", type=int)
    p_ms.add_argument("--commit", default="")
    p_ms.set_defaults(func=cmd_mark_synced)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
