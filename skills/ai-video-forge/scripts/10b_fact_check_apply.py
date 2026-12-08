# -*- coding: utf-8 -*-
"""تطبيق قرارات بوابة التحقق من صحة المعلومات (fact_check.json).

الاستخدام:
    python 10b_fact_check_apply.py <work> summary
    python 10b_fact_check_apply.py <work> apply [--dry] [--ids 1 3]
    python 10b_fact_check_apply.py <work> badges [--ids 1 3]

يقرأ <work>/fact_check.json وينفّذ الحذف المعتمد عبر 10_script_edit.py drop
(مع التحقق الصارم من المدخلات وبدون shell=True)، أو يصدّر شارات التصحيح
البصرية بصيغة JSON جاهزة لمكوّن MK.correctionBadge في compose.html.
"""
# ── توافق ويندوز/UTF-8 ─────────────────────────────────────────────
import sys as _sys, builtins as _bi
try:
    _sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    _sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
_real_open = _bi.open
def _utf8_open(f, mode="r", *a, **k):
    if "b" not in mode:
        k.setdefault("encoding", "utf-8")
    return _real_open(f, mode, *a, **k)
_bi.open = _utf8_open
# ──────────────────────────────────────────────────────────────────

import argparse
import json
import subprocess
import sys
from pathlib import Path

VALID_ACTIONS = ("drop", "badge", "patch", "caption_note", "none")


def positive_int(value: str) -> int:
    """Validate that a CLI argument is a strict positive integer."""
    if not isinstance(value, str) or not value.isdigit():
        raise argparse.ArgumentTypeError(f"must be a positive integer, got: {value!r}")
    num = int(value)
    if num <= 0:
        raise argparse.ArgumentTypeError(f"must be >= 1, got: {value!r}")
    return num


def parse_sentence_nums(raw, claim_id) -> list[int]:
    """Validate sentence_num (positive int or list of positive ints)."""
    values = raw if isinstance(raw, list) else [raw]
    if not values:
        raise ValueError(f"Claim #{claim_id} has empty sentence_num.")
    out: list[int] = []
    for item in values:
        if isinstance(item, bool):
            raise ValueError(f"Claim #{claim_id} has invalid boolean sentence_num: {item!r}")
        if isinstance(item, int):
            num = item
        elif isinstance(item, str) and item.strip().isdigit():
            num = int(item.strip())
        else:
            raise ValueError(f"Claim #{claim_id} has non-integer sentence_num: {item!r}")
        if num <= 0:
            raise ValueError(f"Claim #{claim_id} has non-positive sentence_num: {num}")
        out.append(num)
    return out


def resolve_work_dir(work_arg: str) -> Path:
    """Resolve and validate the <work> directory path."""
    work_dir = Path(work_arg).resolve()
    if not work_dir.exists() or not work_dir.is_dir():
        sys.exit(f"Error: work directory does not exist: {work_dir}")
    return work_dir


def load_fact_check(work_dir: Path) -> dict:
    """Load and validate <work>/fact_check.json safely."""
    fc_path = (work_dir / "fact_check.json").resolve()
    if fc_path.parent != work_dir:
        sys.exit("Error: invalid fact_check.json path.")
    if not fc_path.is_file():
        sys.exit(f"Error: fact_check.json not found in {work_dir}")
    try:
        with open(fc_path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except json.JSONDecodeError as exc:
        sys.exit(f"Error: invalid JSON in {fc_path}: {exc}")
    if not isinstance(data, dict) or not isinstance(data.get("claims"), list):
        sys.exit("Error: fact_check.json must be a JSON object with a 'claims' list.")
    return data


def claim_id_matches(claim: dict, id_set: set[int]) -> bool:
    """Check whether a claim's id matches any requested integer ID."""
    cid = claim.get("id")
    if isinstance(cid, bool):
        return False
    if isinstance(cid, int):
        return cid in id_set
    if isinstance(cid, str) and cid.strip().isdigit():
        return int(cid.strip()) in id_set
    return False


def filter_claims(claims: list[dict], action: str, ids: list[int] | None) -> list[dict]:
    """Select claims matching an action and either --ids or approved=true."""
    id_set = set(ids) if ids else None
    selected = []
    for c in claims:
        if not isinstance(c, dict):
            continue
        if str(c.get("action", "")).strip().lower() != action:
            continue
        if id_set is not None:
            if claim_id_matches(c, id_set):
                selected.append(c)
        elif c.get("approved") is True:
            selected.append(c)
    return selected


def default_badge_label(claim: dict) -> str:
    """Choose a concise Arabic badge label ('تحديث' or 'تصحيح') with zero emojis."""
    explicit = str(claim.get("label") or "").strip()
    if explicit:
        return explicit
    status = str(claim.get("status") or "").strip().lower()
    if any(tok in status for tok in ("outdated", "قديم", "محدّث", "تحديث")):
        return "تحديث"
    return "تصحيح"


def cmd_summary(data: dict) -> int:
    """Print a compact (<25 lines) summary of fact_check.json."""
    claims = [c for c in data.get("claims", []) if isinstance(c, dict)]
    counts = {k: 0 for k in VALID_ACTIONS}
    approved_counts = {k: 0 for k in VALID_ACTIONS}
    other = 0
    for c in claims:
        act = str(c.get("action", "none")).strip().lower()
        if act in counts:
            counts[act] += 1
            if c.get("approved") is True:
                approved_counts[act] += 1
        else:
            other += 1

    video_name = str(data.get("video") or "unknown").strip()
    lines = [
        f"Fact-Check Summary | video: {video_name}",
        f"Total claims: {len(claims)}",
        f"  drop         : {counts['drop']} (approved: {approved_counts['drop']})",
        f"  badge        : {counts['badge']} (approved: {approved_counts['badge']})",
        f"  patch        : {counts['patch']} (approved: {approved_counts['patch']})",
        f"  caption_note : {counts['caption_note']} (approved: {approved_counts['caption_note']})",
        f"  none         : {counts['none']}" + (f" | other: {other}" if other else ""),
    ]

    actionable = [
        c for c in claims
        if str(c.get("action", "none")).strip().lower() in ("drop", "badge", "patch", "caption_note")
    ]
    if actionable:
        lines.append("Actionable items:")
        max_rows = 14
        for c in actionable[:max_rows]:
            cid = c.get("id", "?")
            sn = c.get("sentence_num", "?")
            ts = c.get("timestamp", "-")
            act = str(c.get("action", "none")).strip().lower()
            ok = "approved" if c.get("approved") is True else "pending"
            snippet = str(c.get("correction_text") or c.get("claim") or "").strip().replace("\n", " ")
            if len(snippet) > 52:
                snippet = snippet[:49] + "..."
            lines.append(f"  #{cid} [S{sn} @ {ts}] {act} ({ok}): {snippet}")
        if len(actionable) > max_rows:
            lines.append(f"  ... +{len(actionable) - max_rows} more")

    print("\n".join(lines[:24]))
    return 0


def cmd_apply(work_dir: Path, data: dict, dry: bool, ids: list[int] | None) -> int:
    """Invoke 10_script_edit.py drop for approved (or --ids) drop claims."""
    selected = filter_claims(data.get("claims", []), "drop", ids)
    if not selected:
        scope = f"matching --ids {ids}" if ids else "with approved=true"
        print(f"No 'drop' claims {scope}. Nothing to apply.")
        return 0

    nums: list[int] = []
    for c in selected:
        cid = c.get("id", "?")
        if "sentence_num" not in c or c["sentence_num"] is None:
            sys.exit(f"Error: drop claim #{cid} is missing 'sentence_num'.")
        try:
            nums.extend(parse_sentence_nums(c["sentence_num"], cid))
        except ValueError as exc:
            sys.exit(f"Error: {exc}")

    unique_nums = sorted(set(nums))
    edit_script = (Path(__file__).resolve().parent / "10_script_edit.py").resolve()
    if not edit_script.is_file():
        sys.exit(f"Error: sibling script not found: {edit_script}")

    cmd = [sys.executable, str(edit_script), str(work_dir), "drop", *[str(n) for n in unique_nums]]
    if dry:
        cmd.append("--dry")

    proc = subprocess.run(cmd, shell=False, check=False)
    return int(proc.returncode)


def cmd_badges(data: dict, ids: list[int] | None) -> int:
    """Print JSON array of approved badge entries for MK.correctionBadge."""
    selected = filter_claims(data.get("claims", []), "badge", ids)
    out = []
    for c in selected:
        out.append({
            "timestamp": c.get("timestamp", ""),
            "correction_text": str(c.get("correction_text") or "").strip(),
            "label": default_badge_label(c),
        })
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="10b_fact_check_apply.py",
        description="Summarize and apply approved remediation actions from <work>/fact_check.json.",
    )
    parser.add_argument("work", help="Path to the <work> directory containing fact_check.json")
    parser.add_argument(
        "command",
        choices=["summary", "apply", "badges"],
        help="summary: compact report | apply: drop approved sentences via 10_script_edit.py | badges: export MK.correctionBadge JSON",
    )
    parser.add_argument(
        "--dry",
        action="store_true",
        help="Preview sentence drops without modifying cut.json/caps.json/sfx.json (apply only)",
    )
    parser.add_argument(
        "--ids",
        nargs="+",
        type=positive_int,
        default=None,
        help="Explicit positive integer claim IDs to process (overrides approved:true filter)",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    work_dir = resolve_work_dir(args.work)
    data = load_fact_check(work_dir)

    if args.command == "summary":
        return cmd_summary(data)
    if args.command == "apply":
        return cmd_apply(work_dir, data, dry=args.dry, ids=args.ids)
    if args.command == "badges":
        return cmd_badges(data, ids=args.ids)
    return 1


if __name__ == "__main__":
    sys.exit(main())
