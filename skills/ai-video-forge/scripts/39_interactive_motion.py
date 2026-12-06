# -*- coding: utf-8 -*-
"""
===================================================================================
Islam AI ReelForge — Interactive Motion Graphics & Blueprint Engine (Feature 39)
===================================================================================
Generates high-retention animated, interactive graphic designs on the official
White Blueprint Grid background (white_grid_bg.jpg) instead of dark/black canvas.

Simulated Interactivity Primitives:
1. 'toggle' : Animated sliding switch with simulated cursor click and active state change.
2. 'prompt' : Interactive prompt/terminal typing simulation with blinking pipe & submit button.
3. 'nodes'  : Multi-agent pipeline with flowing animated energy particles between cards.
4. 'metric' : Odometer count-up stat card with live badge and hover/pulse animation.
5. 'custom' : Custom interactive card with title, subtitle, metric, and simulated click.

Usage:
  python scripts/39_interactive_motion.py <work_dir> --type toggle --opt1 "يدوي تقليدي" --opt2 "نظام ذكاء اصطناعي"
  python scripts/39_interactive_motion.py <work_dir> --type prompt --text "اكتب خطة إطلاق نظام الأتمتة..."
  python scripts/39_interactive_motion.py <work_dir> --type nodes --title "هندسة النظام"
  python scripts/39_interactive_motion.py <work_dir> --render --dur 4.0
===================================================================================
"""

import os
import sys
import json
import subprocess
import argparse
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

HERE = Path(__file__).resolve().parent
PLUGIN_ROOT = HERE.parent
ASSETS_DIR = PLUGIN_ROOT / "assets"
WHITE_GRID_ASSET = ASSETS_DIR / "white_grid_bg.jpg"

HTML_TEMPLATE = """<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8">
  <link href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1080px; height: 1920px;
      overflow: hidden;
      background: #FFFFFF;
      font-family: 'Readex Pro', sans-serif;
    }
    #cv { display: block; width: 1080px; height: 1920px; }
  </style>
</head>
<body>
  <canvas id="cv" width="1080" height="1920"></canvas>
  <img id="GRID_BG" src="white_grid_bg.jpg" style="display:none;">

  <script src="motion-kit.js"></script>
  <script>
    const C = document.getElementById('cv');
    const X = C.getContext('2d');
    const W = 1080, H = 1920;
    const GRID_BG = document.getElementById('GRID_BG');

    // Brand configuration
    window.X = X;
    window.BG = '#FFFFFF';
    window.INK = '#0F172A';
    window.ACC = '#0C68E9';
    window.CLAY = '#F97316';
    window.FONT = 'Readex Pro';

    const CONFIG = %CONFIG_JSON%;

    // Cached PNG icon registry & preloader
    window.ICONS = {};
    window.ICONS_RAW = {};
    const _iconKey = s => String(s || '').trim().toLowerCase().replace(/^icon:/, '').replace(/\\.png$/i, '');
    const _iconCompact = s => _iconKey(s).replace(/[\\s_.-]+/g, '');
    function _regIcon(im, slug, name, aliases) {
      const keys = new Set();
      for (const raw of [slug, name, ...(Array.isArray(aliases) ? aliases : [])]) {
        const k = _iconKey(raw), kc = _iconCompact(raw);
        if (k) keys.add(k);
        if (kc) keys.add(kc);
      }
      const main = _iconKey(slug) || _iconKey(name);
      if (main) window.ICONS[main] = im;
      for (const k of keys) {
        window.ICONS_RAW[k] = im;
        if (!window.ICONS[k]) window.ICONS[k] = im;
      }
    }
    window.getIcon = function (name) {
      if (!name) return null;
      if (typeof name !== 'string') return name.naturalWidth > 0 ? name : null;
      const k = _iconKey(name), kc = _iconCompact(name);
      const im = window.ICONS[k] || window.ICONS_RAW[k] || window.ICONS[kc] || window.ICONS_RAW[kc] || null;
      return (im && im.naturalWidth > 0) ? im : null;
    };
    function preloadIcons(list) {
      if (!Array.isArray(list) || !list.length) return Promise.resolve();
      return Promise.all(list.map(it => new Promise(resolve => {
        if (!it || !it.src) return resolve();
        const im = new Image();
        im.onload = () => { if (im.naturalWidth > 0) _regIcon(im, it.slug, it.name, it.aliases); resolve(); };
        im.onerror = () => resolve();
        im.src = it.src;
      })));
    }
    window.READY = preloadIcons(CONFIG.icons || []);

    function draw(t) {
      X.setTransform(1, 0, 0, 1, 0, 0);
      X.clearRect(0, 0, W, H);

      // 1. Draw White Blueprint Grid
      if (GRID_BG && GRID_BG.naturalWidth) {
        X.drawImage(GRID_BG, 0, 0, W, H);
      } else {
        X.fillStyle = '#FFFFFF';
        X.fillRect(0, 0, W, H);
        // Fallback procedural crosshair grid
        X.strokeStyle = 'rgba(15, 23, 42, 0.06)';
        X.lineWidth = 1.2;
        for (let x = 60; x < W; x += 60) { X.beginPath(); X.moveTo(x, 0); X.lineTo(x, H); X.stroke(); }
        for (let y = 60; y < H; y += 60) { X.beginPath(); X.moveTo(0, y); X.lineTo(W, y); X.stroke(); }
        X.strokeStyle = 'rgba(12, 104, 233, 0.25)';
        X.lineWidth = 1;
        for (let x = 120; x < W; x += 120) {
          for (let y = 120; y < H; y += 120) {
            X.beginPath();
            X.moveTo(x - 5, y); X.lineTo(x + 5, y);
            X.moveTo(x, y - 5); X.lineTo(x, y + 5);
            X.stroke();
          }
        }
      }

      // 2. Render Motion Element based on type
      const type = CONFIG.type || 'toggle';
      const dur = CONFIG.dur || 4.0;

      if (type === 'toggle') {
        MK.interactiveToggle(t, {
          s: 0.2, e: dur - 0.2,
          box: { x: 140, y: 580, w: 800, h: 120 },
          opt1: CONFIG.opt1 || 'يدوي تقليدي',
          opt2: CONFIG.opt2 || 'نظام ذكاء اصطناعي',
          switchAt: CONFIG.switchAt || 1.4,
          cursor: true
        });
      } else if (type === 'prompt') {
        MK.interactivePrompt(t, {
          s: 0.2, e: dur - 0.2,
          box: { x: 120, y: 560, w: 840, h: 120 },
          prompt: CONFIG.text || 'بناء تطبيق ذكاء اصطناعي متكامل في ثوان...',
          typeDur: 1.6,
          submitAt: 2.2
        });
        if (t >= 2.5) {
          MK.interactiveCard(t, {
            s: 2.5, e: dur - 0.2,
            box: { x: 120, y: 720, w: 840, h: 220 },
            title: 'تم إنشاء النظام بنجاح',
            metric: '100% تلقائي',
            desc: 'تم ربط قواعد البيانات ووكلاء التنفيذ الفوري',
            tag: 'LIVE'
          });
        }
      } else if (type === 'nodes') {
        MK.interactiveNodeFlow(t, {
          s: 0.2, e: dur - 0.2,
          box: { x: 80, y: 540, w: 920, h: 260 },
          nodes: CONFIG.nodes || [
            { title: 'المدخلات', icon: '->' },
            { title: 'وكيل الذكاء', icon: 'AI' },
            { title: 'النتيجة الفورية', icon: 'OK' }
          ]
        });
      } else if (type === 'metric') {
        MK.odometer(t, {
          s: 0.2, dur: 1.8,
          val: CONFIG.val || 1000,
          cx: 540, cy: 680,
          size: 140,
          color: '#0C68E9',
          prefix: CONFIG.prefix || '',
          suffix: CONFIG.suffix || '%'
        });
        // Interactive label
        X.save();
        X.font = '700 34px Readex Pro';
        X.fillStyle = '#0F172A';
        X.textAlign = 'center';
        X.fillText(CONFIG.label || 'معدل تسريع الأداء والإنتاجية', 540, 800);
        X.restore();
      } else if (type === 'custom') {
        if (typeof MK.toolLabel === 'function') {
          MK.toolLabel(t, {
            s: 0.2, e: dur - 0.2,
            box: { x: 120, y: 520, w: 840, h: 170 },
            name: CONFIG.title || 'نظام الذكاء الاصطناعي',
            sub: CONFIG.text || 'أتمتة ذكية متكاملة',
            icon: CONFIG.icon || '⚡'
          });
        }
        if (CONFIG.icon && typeof MK.iconBadge === 'function') {
          MK.iconBadge(t, {
            s: 0.45, e: dur - 0.2,
            cx: 540, cy: 790, size: 76,
            icon: CONFIG.icon,
            label: CONFIG.label || CONFIG.title || 'جاهز للتنفيذ',
            sub: CONFIG.sub || ''
          });
        }
      } else if (type === 'mascot' || type === 'explainer') {
        // IslamBot interactive explainer pointing at metric/card
        MK.mascot(t, {
          s: 0.2, e: dur - 0.2,
          state: CONFIG.state || 'pointing',
          x: 780, y: 440, size: 210,
          facing: 'left',
          target: { x: 420, y: 440 },
          bubble: CONFIG.bubble || 'نظام الأتمتة الفوري'
        });
        // Target card
        MK.statCard(t, {
          s: 0.5, e: dur - 0.2,
          box: { x: 140, y: 350, w: 460, h: 220 },
          label: CONFIG.label || 'الكفاءة والسرعة',
          val: CONFIG.val || 80,
          suffix: '%',
          viz: 'ring',
          vizVal: 0.85
        });
      }
    }

    window.draw = draw;
  </script>
</body>
</html>
"""

def _normalize_icon_tokens(raw_icons):
    tokens = []
    for item in raw_icons or []:
        for part in str(item).split(","):
            part = part.strip()
            if part and part not in tokens:
                tokens.append(part)
    return tokens


def load_work_icons(work_path, requested_icons=None):
    """Load <work>/icons/manifest.json + *.png fallback, fetching missing --icons via 47_icon_fetcher.py."""
    icons_dir = work_path / "icons"
    req = _normalize_icon_tokens(requested_icons)

    def _scan():
        items = []
        seen_src = set()
        known_tokens = set()
        mf = icons_dir / "manifest.json"
        if mf.exists():
            try:
                raw = json.loads(mf.read_text(encoding="utf-8"))
                src_obj = raw.get("icons") if isinstance(raw, dict) and isinstance(raw.get("icons"), (dict, list)) else raw
                entries = (
                    [(v.get("slug") or str(i), v) for i, v in enumerate(src_obj) if isinstance(v, dict)]
                    if isinstance(src_obj, list)
                    else list((src_obj or {}).items())
                )
                for k, v in entries:
                    if isinstance(v, str):
                        fn = Path(v).name
                        slug = str(k).strip()
                        name, aliases = slug, []
                    elif isinstance(v, dict):
                        slug = str(v.get("slug") or k).strip()
                        fn = Path(v.get("png") or v.get("src") or f"{slug}.png").name
                        name = v.get("name") or slug
                        aliases = v.get("aliases") if isinstance(v.get("aliases"), list) else []
                    else:
                        continue
                    src = f"icons/{fn}"
                    if (icons_dir / fn).exists() and src not in seen_src:
                        seen_src.add(src)
                        items.append({"slug": slug, "src": src, "name": name, "aliases": aliases})
                        for tok in [slug, name, *aliases]:
                            known_tokens.add(str(tok).strip().lower())
            except Exception as e:
                print(f"⚠️ Could not parse {mf}: {e}", file=sys.stderr)
        if icons_dir.exists():
            for p in sorted(icons_dir.glob("*.png")):
                src = f"icons/{p.name}"
                if src not in seen_src:
                    seen_src.add(src)
                    items.append({"slug": p.stem, "src": src, "name": p.stem, "aliases": [p.stem]})
                    known_tokens.add(p.stem.lower())
        return items, known_tokens

    items, known = _scan()
    missing = [tok for tok in req if tok.lower() not in known and not (icons_dir / f"{tok}.png").exists()]
    fetcher = HERE / "47_icon_fetcher.py"
    if missing and fetcher.exists():
        try:
            subprocess.run(
                [sys.executable, str(fetcher), "batch", *missing, "--work", str(work_path)],
                check=False,
            )
            items, _ = _scan()
        except Exception as e:
            print(f"⚠️ Icon fetch failed for {missing}: {e}", file=sys.stderr)
    return items


def generate_interactive_html(work_dir, config):
    work_path = Path(work_dir)
    work_path.mkdir(parents=True, exist_ok=True)

    # Copy white_grid_bg.jpg if available
    target_bg = work_path / "white_grid_bg.jpg"
    if not target_bg.exists() and WHITE_GRID_ASSET.exists():
        import shutil
        shutil.copy2(str(WHITE_GRID_ASSET), str(target_bg))

    # Copy motion-kit.js
    target_mk = work_path / "motion-kit.js"
    source_mk = HERE / "motion-kit.js"
    if source_mk.exists() and not target_mk.exists():
        import shutil
        shutil.copy2(str(source_mk), str(target_mk))

    safe_cfg_json = json.dumps(config, ensure_ascii=False).replace("</", "<\\/")
    html_content = HTML_TEMPLATE.replace("%CONFIG_JSON%", safe_cfg_json)
    out_html = work_path / "interactive_motion.html"
    with open(out_html, "w", encoding="utf-8") as f:
        f.write(html_content)

    print(f"✅ Generated interactive motion blueprint: {out_html}")
    return out_html

def render_preview_frame(work_dir, out_html, time_sec=1.6):
    work_path = Path(work_dir)
    preview_jpg = work_path / "preview_interactive.jpg"

    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1080, "height": 1920})
            page.goto(out_html.as_uri(), wait_until="networkidle")
            page.evaluate("() => window.READY")
            page.evaluate(f"t => window.draw({time_sec})")
            page.screenshot(path=str(preview_jpg), type="jpeg", quality=92)
            browser.close()
        print(f"📸 Saved snapshot preview: {preview_jpg}")
    except Exception as e:
        print(f"⚠️ Playwright preview note: {e}")

    return preview_jpg

def main():
    parser = argparse.ArgumentParser(description="Islam AI Interactive Motion Graphics Engine")
    parser.add_argument("work_dir", help="Path to project directory")
    parser.add_argument("--type", choices=["toggle", "prompt", "nodes", "metric", "custom", "mascot", "explainer"], default="toggle")
    parser.add_argument("--title", default="نظام الذكاء الاصطناعي")
    parser.add_argument("--opt1", default="يدوي تقليدي")
    parser.add_argument("--opt2", default="نظام ذكاء اصطناعي")
    parser.add_argument("--text", default="حلل بيانات المبيعات واقترح خطة العمل...")
    parser.add_argument("--val", type=float, default=1000.0)
    parser.add_argument("--dur", type=float, default=4.0)
    parser.add_argument("--icons", nargs="+", default=[], help="Icon names/slugs to preload and attach (e.g. --icons claude github)")
    parser.add_argument("--render", action="store_true", help="Render preview snapshot")

    args = parser.parse_args()

    work_path = Path(args.work_dir)
    icons_list = load_work_icons(work_path, args.icons)
    req_icons = _normalize_icon_tokens(args.icons)
    icon_keys = req_icons or [ic["slug"] for ic in icons_list]

    cfg = {
        "type": args.type,
        "title": args.title,
        "opt1": args.opt1,
        "opt2": args.opt2,
        "text": args.text,
        "val": args.val,
        "dur": args.dur,
        "switchAt": 1.4,
        "bubble": "نظام الأتمتة الفوري",
        "state": "pointing",
        "icons": icons_list,
    }
    if icon_keys:
        cfg["icon"] = icon_keys[0]
        if args.type == "nodes":
            if len(icon_keys) >= 2:
                cfg["nodes"] = [
                    {"title": next((ic["name"] for ic in icons_list if ic["slug"] == k or k.lower() in [a.lower() for a in ic.get("aliases", [])]), k), "icon": k}
                    for k in icon_keys[:4]
                ]
            else:
                cfg["nodes"] = [
                    {"title": "المدخلات", "icon": "->"},
                    {"title": args.title or icon_keys[0], "icon": icon_keys[0]},
                    {"title": "النتيجة الفورية", "icon": "OK"},
                ]

    out_html = generate_interactive_html(args.work_dir, cfg)
    if args.render:
        render_preview_frame(args.work_dir, out_html, time_sec=1.6)

if __name__ == "__main__":
    main()
