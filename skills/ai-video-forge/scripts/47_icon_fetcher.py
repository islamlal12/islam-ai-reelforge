# -*- coding: utf-8 -*-
"""
===================================================================================
ai-video-forge — Centralized Icon Fetcher & Persistent Local Cache (Script 47)
===================================================================================
Searches, validates, converts (SVG -> transparent PNG), and persistently caches
app, tool, brand, and platform icons so every video project can reuse them across
montages without redundant downloads.

Persistent Global Cache (survives plugin updates):
  ~/.video-ad-editor/icons/
    ├── index.json
    ├── <slug>.png
    └── <slug>.svg   (when vector source was fetched)

When `--work <work_dir>` is provided, resolved icons are also copied to:
  <work_dir>/icons/<slug>.png (and .svg if available)
  <work_dir>/icons/manifest.json

Commands:
  python scripts/47_icon_fetcher.py fetch <name> [--slug <slug>] [--domain <domain>] [--kind auto|brand|icon] [--work <work_dir>] [--size 256] [--color <hex>] [--refresh]
  python scripts/47_icon_fetcher.py batch <names...> [--kind auto|brand|icon] [--work <work_dir>] [--spec <json_file>] [--size 256] [--color <hex>] [--refresh]
  python scripts/47_icon_fetcher.py extract <work_dir> [--text <str>] [--file <path>] [--size 256] [--color <hex>] [--refresh] [--dry-run] [--json]
  python scripts/47_icon_fetcher.py list
  python scripts/47_icon_fetcher.py search <query>
===================================================================================
"""

import argparse
import datetime
import hashlib
import io
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

try:
    from PIL import Image
    HAS_PIL = True
except ImportError:
    Image = None
    HAS_PIL = False

UA = {"User-Agent": "ai-video-forge-icon-fetcher/1.0"}
TIMEOUT_SEC = 12
MIN_ICON_PX = 32
PREFERRED_MIN_PX = 64

# Common brand & developer tool metadata for accurate slug/domain/org resolution
KNOWN_BRANDS = {
    "claude": {"si": "claude", "domain": "claude.ai", "github": "anthropics", "iconify": ["logos:claude-icon", "simple-icons:claude"], "aliases": ["claude", "claude ai", "claude code", "anthropic claude"]},
    "anthropic": {"si": "anthropic", "domain": "anthropic.com", "github": "anthropics", "iconify": ["simple-icons:anthropic"], "aliases": ["anthropic"]},
    "openai": {"si": "openai", "domain": "openai.com", "github": "openai", "iconify": ["logos:openai-icon", "simple-icons:openai"], "aliases": ["openai", "chatgpt", "gpt", "gpt4", "gpt-4"]},
    "github": {"si": "github", "domain": "github.com", "github": "github", "iconify": ["logos:github-icon", "simple-icons:github"], "aliases": ["github", "gh"]},
    "gemini": {"si": "googlegemini", "domain": "gemini.google.com", "github": "google-gemini", "iconify": ["logos:google-gemini", "simple-icons:googlegemini"], "aliases": ["gemini", "google gemini", "gemini ai"]},
    "cursor": {"si": "cursor", "domain": "cursor.com", "github": "getcursor", "iconify": ["simple-icons:cursor"], "aliases": ["cursor", "cursor ai"]},
    "vscode": {"si": "visualstudiocode", "domain": "code.visualstudio.com", "github": "microsoft", "iconify": ["logos:visual-studio-code", "simple-icons:visualstudiocode"], "aliases": ["vscode", "vs code", "visual studio code"]},
    "n8n": {"si": "n8n", "domain": "n8n.io", "github": "n8n-io", "iconify": ["logos:n8n-icon", "simple-icons:n8n"], "aliases": ["n8n"]},
    "notion": {"si": "notion", "domain": "notion.so", "github": "makenotion", "iconify": ["logos:notion-icon", "simple-icons:notion"], "aliases": ["notion"]},
    "figma": {"si": "figma", "domain": "figma.com", "github": "figma", "iconify": ["logos:figma", "simple-icons:figma"], "aliases": ["figma"]},
    "docker": {"si": "docker", "domain": "docker.com", "github": "docker", "iconify": ["logos:docker-icon", "simple-icons:docker"], "aliases": ["docker"]},
    "python": {"si": "python", "domain": "python.org", "github": "python", "iconify": ["logos:python", "simple-icons:python"], "aliases": ["python", "py"]},
    "javascript": {"si": "javascript", "domain": "developer.mozilla.org", "iconify": ["logos:javascript", "simple-icons:javascript"], "aliases": ["javascript", "js"]},
    "typescript": {"si": "typescript", "domain": "typescriptlang.org", "iconify": ["logos:typescript-icon", "simple-icons:typescript"], "aliases": ["typescript", "ts"]},
    "react": {"si": "react", "domain": "react.dev", "iconify": ["logos:react", "simple-icons:react"], "aliases": ["react", "reactjs"]},
    "nextjs": {"si": "nextdotjs", "domain": "nextjs.org", "github": "vercel", "iconify": ["logos:nextjs-icon", "simple-icons:nextdotjs"], "aliases": ["nextjs", "next.js", "next"]},
    "vercel": {"si": "vercel", "domain": "vercel.com", "github": "vercel", "iconify": ["logos:vercel-icon", "simple-icons:vercel"], "aliases": ["vercel"]},
    "supabase": {"si": "supabase", "domain": "supabase.com", "github": "supabase", "iconify": ["logos:supabase-icon", "simple-icons:supabase"], "aliases": ["supabase"]},
    "stripe": {"si": "stripe", "domain": "stripe.com", "github": "stripe", "iconify": ["logos:stripe", "simple-icons:stripe"], "aliases": ["stripe"]},
    "telegram": {"si": "telegram", "domain": "telegram.org", "iconify": ["logos:telegram", "simple-icons:telegram"], "aliases": ["telegram"]},
    "whatsapp": {"si": "whatsapp", "domain": "whatsapp.com", "iconify": ["logos:whatsapp-icon", "simple-icons:whatsapp"], "aliases": ["whatsapp"]},
    "youtube": {"si": "youtube", "domain": "youtube.com", "iconify": ["logos:youtube-icon", "simple-icons:youtube"], "aliases": ["youtube", "yt"]},
    "instagram": {"si": "instagram", "domain": "instagram.com", "iconify": ["logos:instagram-icon", "simple-icons:instagram"], "aliases": ["instagram", "ig"]},
    "tiktok": {"si": "tiktok", "domain": "tiktok.com", "iconify": ["logos:tiktok-icon", "simple-icons:tiktok"], "aliases": ["tiktok"]},
    "slack": {"si": "slack", "domain": "slack.com", "iconify": ["logos:slack-icon", "simple-icons:slack"], "aliases": ["slack"]},
    "discord": {"si": "discord", "domain": "discord.com", "iconify": ["logos:discord-icon", "simple-icons:discord"], "aliases": ["discord"]},
    "obsidian": {"si": "obsidian", "domain": "obsidian.md", "github": "obsidianmd", "iconify": ["logos:obsidian-icon", "simple-icons:obsidian"], "aliases": ["obsidian"]},
    "perplexity": {"si": "perplexity", "domain": "perplexity.ai", "iconify": ["logos:perplexity-icon", "simple-icons:perplexity"], "aliases": ["perplexity", "perplexity ai"]},
    "huggingface": {"si": "huggingface", "domain": "huggingface.co", "github": "huggingface", "iconify": ["logos:hugging-face-icon", "simple-icons:huggingface"], "aliases": ["huggingface", "hugging face", "hf"]},
    "ffmpeg": {"si": "ffmpeg", "domain": "ffmpeg.org", "iconify": ["logos:ffmpeg-icon", "simple-icons:ffmpeg"], "aliases": ["ffmpeg"]},
    "davinciresolve": {"si": "davinciresolve", "domain": "blackmagicdesign.com", "iconify": ["simple-icons:davinciresolve"], "aliases": ["davinci", "davinci resolve"]},
    "capcut": {"si": "capcut", "domain": "capcut.com", "iconify": ["simple-icons:capcut"], "aliases": ["capcut"]},
    "langchain": {"si": "langchain", "domain": "langchain.com", "github": "langchain-ai", "iconify": ["simple-icons:langchain"], "aliases": ["langchain"]},
    "ollama": {"si": "ollama", "domain": "ollama.com", "github": "ollama", "iconify": ["simple-icons:ollama"], "aliases": ["ollama"]},
    "mcp": {"si": "modelcontextprotocol", "domain": "modelcontextprotocol.io", "github": "modelcontextprotocol", "iconify": ["simple-icons:modelcontextprotocol"], "aliases": ["mcp", "model context protocol"]},
    "canva": {"si": "canva", "domain": "canva.com", "iconify": ["simple-icons:canva"], "aliases": ["canva"]},
    "airtable": {"si": "airtable", "domain": "airtable.com", "iconify": ["logos:airtable", "simple-icons:airtable"], "aliases": ["airtable"]},
    "linear": {"si": "linear", "domain": "linear.app", "iconify": ["logos:linear-icon", "simple-icons:linear"], "aliases": ["linear"]},
    "zapier": {"si": "zapier", "domain": "zapier.com", "iconify": ["logos:zapier-icon", "simple-icons:zapier"], "aliases": ["zapier"]},
    "make": {"si": "make", "domain": "make.com", "iconify": ["simple-icons:make"], "aliases": ["make", "make.com", "integromat"]},
    "shopify": {"si": "shopify", "domain": "shopify.com", "iconify": ["logos:shopify", "simple-icons:shopify"], "aliases": ["shopify"]},
    "wordpress": {"si": "wordpress", "domain": "wordpress.org", "iconify": ["logos:wordpress-icon", "simple-icons:wordpress"], "aliases": ["wordpress", "wp"]},
    "google": {"si": "google", "domain": "google.com", "iconify": ["logos:google-icon", "simple-icons:google"], "aliases": ["google"]},
    "x": {"si": "x", "domain": "x.com", "iconify": ["simple-icons:x"], "aliases": ["x", "twitter"]},
    "linkedin": {"si": "linkedin", "domain": "linkedin.com", "iconify": ["logos:linkedin-icon", "simple-icons:linkedin"], "aliases": ["linkedin"]},
    "antigravity": {"domain": "antigravity.google", "iconify": ["logos:antigravity", "thesvg-color:google-antigravity", "devicon:antigravity"], "aliases": ["antigravity", "google antigravity"]},
    "markdown": {"si": "markdown", "domain": "markdownguide.org", "iconify": ["simple-icons:markdown", "logos:markdown"], "aliases": ["markdown", "md", "skill.md"]},
    "googlesheets": {"si": "googlesheets", "domain": "sheets.google.com", "iconify": ["simple-icons:googlesheets", "logos:google-sheets"], "aliases": ["googlesheets", "google sheets", "sheets"]},
    "excel": {"domain": "excel.office.com", "iconify": ["vscode-icons:file-type-excel", "icon-park:excel", "mdi:file-excel"], "aliases": ["excel", "microsoft excel", "microsoftexcel", "xlsx"]},
    "html5": {"si": "html5", "domain": "w3.org", "iconify": ["simple-icons:html5", "logos:html-5"], "aliases": ["html5", "html"]},
    "midjourney": {"domain": "midjourney.com", "iconify": ["simple-icons:midjourney"], "aliases": ["midjourney"]},
    "runway": {"si": "runway", "domain": "runwayml.com", "github": "runwayml", "iconify": ["simple-icons:runway"], "aliases": ["runway", "runwayml", "runway ml"]},
    "elevenlabs": {"si": "elevenlabs", "domain": "elevenlabs.io", "github": "elevenlabs", "iconify": ["simple-icons:elevenlabs"], "aliases": ["elevenlabs", "eleven labs", "11labs"]},
    "heygen": {"domain": "heygen.com", "iconify": ["simple-icons:heygen"], "aliases": ["heygen", "hey gen"]},
    "sora": {"domain": "sora.com", "aliases": ["sora", "openai sora"]},
    "kling": {"domain": "klingai.com", "aliases": ["kling", "kling ai", "klingai"]},
    "deepseek": {"domain": "deepseek.com", "github": "deepseek-ai", "iconify": ["simple-icons:deepseek"], "aliases": ["deepseek", "deep seek"]},
    "grok": {"domain": "grok.com", "iconify": ["simple-icons:grok"], "aliases": ["grok", "xai grok"]},
    "mistral": {"si": "mistralai", "domain": "mistral.ai", "github": "mistralai", "iconify": ["logos:mistral-ai-icon", "simple-icons:mistralai"], "aliases": ["mistral", "mistral ai"]},
    "qwen": {"domain": "qwenlm.github.io", "github": "QwenLM", "aliases": ["qwen", "qwen2", "qwen2.5", "qwen3"]},
    "comfyui": {"domain": "comfy.org", "github": "comfyanonymous", "aliases": ["comfyui", "comfy ui"]},
    "remotion": {"si": "remotion", "domain": "remotion.dev", "github": "remotion-dev", "iconify": ["logos:remotion-icon", "simple-icons:remotion"], "aliases": ["remotion"]},
    "playwright": {"si": "playwright", "domain": "playwright.dev", "github": "microsoft", "iconify": ["logos:playwright", "devicon:playwright", "simple-icons:playwright"], "aliases": ["playwright"]},
    "fastapi": {"si": "fastapi", "domain": "fastapi.tiangolo.com", "github": "fastapi", "iconify": ["logos:fastapi-icon", "devicon:fastapi", "simple-icons:fastapi"], "aliases": ["fastapi", "fast api"]},
    "coolify": {"si": "coolify", "domain": "coolify.io", "github": "coollabsio", "iconify": ["simple-icons:coolify"], "aliases": ["coolify"]},
    "hetzner": {"si": "hetzner", "domain": "hetzner.com", "github": "hetzneronline", "iconify": ["simple-icons:hetzner"], "aliases": ["hetzner"]},
    "hostinger": {"si": "hostinger", "domain": "hostinger.com", "iconify": ["simple-icons:hostinger"], "aliases": ["hostinger"]},
    "apify": {"si": "apify", "domain": "apify.com", "github": "apify", "iconify": ["simple-icons:apify"], "aliases": ["apify"]},
    "firecrawl": {"domain": "firecrawl.dev", "github": "mendableai", "aliases": ["firecrawl"]},
    "notebooklm": {"si": "notebooklm", "domain": "notebooklm.google.com", "iconify": ["simple-icons:notebooklm"], "aliases": ["notebooklm", "notebook lm"]},
    "blotato": {"domain": "blotato.com", "aliases": ["blotato"]},
    "windsurf": {"domain": "windsurf.com", "github": "codeium", "iconify": ["simple-icons:windsurf"], "aliases": ["windsurf"]},
    "gitlab": {"si": "gitlab", "domain": "gitlab.com", "github": "gitlabhq", "iconify": ["logos:gitlab-icon", "simple-icons:gitlab"], "aliases": ["gitlab"]},
    "premiere": {"si": "adobepremierepro", "domain": "adobe.com", "iconify": ["logos:adobe-premiere", "skill-icons:premiere", "simple-icons:adobepremierepro"], "aliases": ["premiere", "premiere pro", "adobe premiere"]},
    "aftereffects": {"si": "adobeaftereffects", "domain": "adobe.com", "iconify": ["logos:adobe-after-effects", "skill-icons:aftereffects", "simple-icons:adobeaftereffects"], "aliases": ["aftereffects", "after effects", "adobe after effects"]},
    "photoshop": {"si": "adobephotoshop", "domain": "adobe.com", "iconify": ["logos:adobe-photoshop", "skill-icons:photoshop", "simple-icons:adobephotoshop"], "aliases": ["photoshop", "adobe photoshop"]},
    "trello": {"si": "trello", "domain": "trello.com", "iconify": ["logos:trello", "simple-icons:trello"], "aliases": ["trello"]},
    "asana": {"si": "asana", "domain": "asana.com", "iconify": ["logos:asana-icon", "simple-icons:asana"], "aliases": ["asana"]},
    "jira": {"si": "jira", "domain": "atlassian.com", "iconify": ["logos:jira", "simple-icons:jira"], "aliases": ["jira"]},
    "loom": {"si": "loom", "domain": "loom.com", "iconify": ["logos:loom-icon", "simple-icons:loom"], "aliases": ["loom"]},
    "zoom": {"si": "zoom", "domain": "zoom.us", "iconify": ["logos:zoom-icon", "simple-icons:zoom"], "aliases": ["zoom"]},
    "spotify": {"si": "spotify", "domain": "spotify.com", "iconify": ["logos:spotify-icon", "simple-icons:spotify"], "aliases": ["spotify"]},
    "reddit": {"si": "reddit", "domain": "reddit.com", "iconify": ["logos:reddit-icon", "simple-icons:reddit"], "aliases": ["reddit"]},
    "pinterest": {"si": "pinterest", "domain": "pinterest.com", "iconify": ["logos:pinterest", "simple-icons:pinterest"], "aliases": ["pinterest"]},
    "snapchat": {"si": "snapchat", "domain": "snapchat.com", "iconify": ["logos:snapchat-icon", "simple-icons:snapchat"], "aliases": ["snapchat"]},
    "threads": {"si": "threads", "domain": "threads.net", "iconify": ["simple-icons:threads"], "aliases": ["threads"]},
    "windows": {"si": "windows", "domain": "microsoft.com", "iconify": ["logos:microsoft-windows-icon", "devicon:windows8", "simple-icons:windows"], "aliases": ["windows", "win", "microsoft windows"]},
    "apple": {"si": "apple", "domain": "apple.com", "iconify": ["logos:apple", "simple-icons:apple"], "aliases": ["apple", "mac", "macos", "osx"]},
    "linux": {"si": "linux", "domain": "kernel.org", "iconify": ["logos:linux-tux", "devicon:linux", "simple-icons:linux"], "aliases": ["linux", "ubuntu", "tux"]},
    "nvidia": {"si": "nvidia", "domain": "nvidia.com", "github": "NVIDIA", "iconify": ["logos:nvidia", "simple-icons:nvidia"], "aliases": ["nvidia", "nemotron", "cuda"]},
}

# Arabic words/phrases for non-brand objects, concepts, and tools -> English query & canonical slug
ARABIC_OBJECT_MAP = {
    "دماغ اصطناعي": {"slug": "brain-circuit", "query": "brain circuit", "iconify": ["lucide:brain-circuit", "mdi:brain", "fluent-emoji:brain"]},
    "ذكاء اصطناعي": {"slug": "brain-circuit", "query": "brain circuit", "iconify": ["lucide:brain-circuit", "mdi:brain", "fluent-emoji:brain"]},
    "دماغ": {"slug": "brain", "query": "brain"},
    "عقل": {"slug": "brain", "query": "brain"},
    "صاروخ": {"slug": "rocket", "query": "rocket"},
    "ساعة": {"slug": "clock", "query": "clock"},
    "وقت": {"slug": "clock", "query": "clock"},
    "كاميرا": {"slug": "camera", "query": "camera"},
    "ميكروفون": {"slug": "microphone", "query": "microphone"},
    "مايك": {"slug": "microphone", "query": "microphone"},
    "درع": {"slug": "shield", "query": "shield"},
    "أمان": {"slug": "shield", "query": "shield"},
    "امان": {"slug": "shield", "query": "shield"},
    "حماية": {"slug": "shield", "query": "shield"},
    "قفل": {"slug": "lock", "query": "lock"},
    "مفتاح": {"slug": "key", "query": "key"},
    "قاعدة بيانات": {"slug": "database", "query": "database"},
    "قواعد بيانات": {"slug": "database", "query": "database"},
    "داتا": {"slug": "database", "query": "database"},
    "سيرفر": {"slug": "server", "query": "server"},
    "خادم": {"slug": "server", "query": "server"},
    "روبوت": {"slug": "robot", "query": "robot"},
    "بوت": {"slug": "robot", "query": "robot"},
    "ملف": {"slug": "file", "query": "file"},
    "مجلد": {"slug": "folder", "query": "folder"},
    "مستند": {"slug": "document", "query": "document"},
    "وثيقة": {"slug": "document", "query": "document"},
    "بريد إلكتروني": {"slug": "mail", "query": "mail"},
    "بريد الكتروني": {"slug": "mail", "query": "mail"},
    "بريد": {"slug": "mail", "query": "mail"},
    "إيميل": {"slug": "mail", "query": "mail"},
    "ايميل": {"slug": "mail", "query": "mail"},
    "تقويم": {"slug": "calendar", "query": "calendar"},
    "خريطة": {"slug": "map", "query": "map"},
    "رسم بياني": {"slug": "chart", "query": "bar chart"},
    "إحصائيات": {"slug": "chart", "query": "bar chart"},
    "احصائيات": {"slug": "chart", "query": "bar chart"},
    "حاسوب": {"slug": "laptop", "query": "laptop"},
    "كمبيوتر": {"slug": "laptop", "query": "laptop"},
    "لابتوب": {"slug": "laptop", "query": "laptop"},
    "هاتف": {"slug": "smartphone", "query": "smartphone"},
    "جوال": {"slug": "smartphone", "query": "smartphone"},
    "موبايل": {"slug": "smartphone", "query": "smartphone"},
    "شاشة": {"slug": "monitor", "query": "monitor"},
    "سحابة": {"slug": "cloud", "query": "cloud"},
    "كتاب": {"slug": "book", "query": "book"},
    "مصباح": {"slug": "lightbulb", "query": "lightbulb"},
    "فكرة": {"slug": "lightbulb", "query": "lightbulb"},
    "ترس": {"slug": "settings", "query": "settings gear"},
    "إعدادات": {"slug": "settings", "query": "settings gear"},
    "اعدادات": {"slug": "settings", "query": "settings gear"},
    "أداة": {"slug": "wrench", "query": "wrench"},
    "اداة": {"slug": "wrench", "query": "wrench"},
    "مال": {"slug": "dollar", "query": "dollar coin"},
    "فلوس": {"slug": "dollar", "query": "dollar coin"},
    "دولار": {"slug": "dollar", "query": "dollar coin"},
    "هدف": {"slug": "target", "query": "target bullseye"},
    "بحث": {"slug": "search", "query": "magnifying glass search"},
    "برق": {"slug": "lightning", "query": "lightning bolt"},
    "طاقة": {"slug": "lightning", "query": "lightning bolt"},
    "فيديو": {"slug": "video", "query": "video camera"},
    "صورة": {"slug": "image", "query": "image picture"},
    "كود": {"slug": "code", "query": "code brackets"},
    "برمجة": {"slug": "code", "query": "code brackets"},
    "متصفح": {"slug": "browser", "query": "web browser"},
    "رسالة": {"slug": "message", "query": "chat message"},
    "تعليق": {"slug": "message", "query": "chat message"},
    "شبكة": {"slug": "globe", "query": "globe internet"},
    "إنترنت": {"slug": "globe", "query": "globe internet"},
    "انترنت": {"slug": "globe", "query": "globe internet"},
    "جدول": {"slug": "table", "query": "table grid"},
    "شجرة": {"slug": "tree", "query": "tree"},
    "قلم": {"slug": "pen", "query": "pen"},
    "ورقة": {"slug": "paper", "query": "paper page"},
    "جرس": {"slug": "bell", "query": "bell notification"},
    "إشعار": {"slug": "bell", "query": "bell notification"},
    "اشعار": {"slug": "bell", "query": "bell notification"},
    "قلب": {"slug": "heart", "query": "heart"},
    "نجمة": {"slug": "star", "query": "star"},
    "نار": {"slug": "fire", "query": "fire flame"},
    "ميكروسكوب": {"slug": "microscope", "query": "microscope"},
    "تحليل": {"slug": "microscope", "query": "microscope"},
    "معالج": {"slug": "cpu", "query": "cpu microchip"},
    "شريحة": {"slug": "cpu", "query": "cpu microchip"},
    "سماعة": {"slug": "headphones", "query": "headphones"},
    "هدية": {"slug": "gift", "query": "gift"},
    "كأس": {"slug": "trophy", "query": "trophy"},
    "رابط": {"slug": "link", "query": "link chain"},
}

# English object/concept keywords -> canonical slug & search query for extraction and kind=icon detection
OBJECT_KEYWORDS = {
    "brain": {"slug": "brain", "query": "brain"},
    "brain-circuit": {"slug": "brain-circuit", "query": "brain circuit"},
    "rocket": {"slug": "rocket", "query": "rocket"},
    "clock": {"slug": "clock", "query": "clock"},
    "camera": {"slug": "camera", "query": "camera"},
    "microphone": {"slug": "microphone", "query": "microphone"},
    "mic": {"slug": "microphone", "query": "microphone"},
    "shield": {"slug": "shield", "query": "shield"},
    "lock": {"slug": "lock", "query": "lock"},
    "key": {"slug": "key", "query": "key"},
    "database": {"slug": "database", "query": "database"},
    "server": {"slug": "server", "query": "server"},
    "robot": {"slug": "robot", "query": "robot"},
    "bot": {"slug": "robot", "query": "robot"},
    "file": {"slug": "file", "query": "file"},
    "folder": {"slug": "folder", "query": "folder"},
    "document": {"slug": "document", "query": "document"},
    "mail": {"slug": "mail", "query": "mail"},
    "email": {"slug": "mail", "query": "mail"},
    "calendar": {"slug": "calendar", "query": "calendar"},
    "map": {"slug": "map", "query": "map"},
    "chart": {"slug": "chart", "query": "bar chart"},
    "analytics": {"slug": "chart", "query": "bar chart"},
    "laptop": {"slug": "laptop", "query": "laptop"},
    "smartphone": {"slug": "smartphone", "query": "smartphone"},
    "monitor": {"slug": "monitor", "query": "monitor"},
    "cloud": {"slug": "cloud", "query": "cloud"},
    "book": {"slug": "book", "query": "book"},
    "lightbulb": {"slug": "lightbulb", "query": "lightbulb"},
    "settings": {"slug": "settings", "query": "settings gear"},
    "wrench": {"slug": "wrench", "query": "wrench"},
    "dollar": {"slug": "dollar", "query": "dollar coin"},
    "target": {"slug": "target", "query": "target bullseye"},
    "search": {"slug": "search", "query": "magnifying glass search"},
    "lightning": {"slug": "lightning", "query": "lightning bolt"},
    "video": {"slug": "video", "query": "video camera"},
    "image": {"slug": "image", "query": "image picture"},
    "code": {"slug": "code", "query": "code brackets"},
    "browser": {"slug": "browser", "query": "web browser"},
    "message": {"slug": "message", "query": "chat message"},
    "globe": {"slug": "globe", "query": "globe internet"},
    "table": {"slug": "table", "query": "table grid"},
    "tree": {"slug": "tree", "query": "tree"},
    "pen": {"slug": "pen", "query": "pen"},
    "paper": {"slug": "paper", "query": "paper page"},
    "bell": {"slug": "bell", "query": "bell notification"},
    "heart": {"slug": "heart", "query": "heart"},
    "star": {"slug": "star", "query": "star"},
    "fire": {"slug": "fire", "query": "fire flame"},
    "microscope": {"slug": "microscope", "query": "microscope"},
    "cpu": {"slug": "cpu", "query": "cpu microchip"},
    "terminal": {"slug": "terminal", "query": "terminal"},
    "workflow": {"slug": "workflow", "query": "workflow"},
    "headphones": {"slug": "headphones", "query": "headphones"},
    "speaker": {"slug": "speaker", "query": "speaker"},
    "trophy": {"slug": "trophy", "query": "trophy"},
    "gift": {"slug": "gift", "query": "gift"},
}

OBJECT_ICONIFY_PACKS = (
    "fluent-emoji:",
    "noto:",
    "twemoji:",
    "solar:",
    "lucide:",
    "tabler:",
    "mdi:",
    "material-symbols:",
)
BRAND_ICONIFY_PACKS = (
    "logos:",
    "skill-icons:",
    "devicon:",
    "simple-icons:",
    "cib:",
    "mdi:",
)


def get_cache_dir() -> Path:
    """Return the persistent global icon cache directory outside the plugin."""
    env_home = os.environ.get("VIDEO_FORGE_HOME") or os.environ.get("VAE_HOME")
    skill_dir = Path(__file__).resolve().parent.parent
    base = Path(env_home) if env_home else (skill_dir / "user_data")
    return base / "icons"


def get_index_path(cache_dir: Path) -> Path:
    return cache_dir / "index.json"


def normalize_arabic(text: str) -> str:
    """Normalize Arabic text by removing diacritics/tatweel and normalizing whitespace."""
    s = (text or "").strip().lower()
    s = re.sub(r"[\u064b-\u065f\u0670\u0640]", "", s)
    s = re.sub(r"\s+", " ", s)
    return s


def _fold_arabic_alef(text: str) -> str:
    return text.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي")


def lookup_arabic_object(text: str) -> dict | None:
    """Look up an Arabic word/phrase in ARABIC_OBJECT_MAP (handling definite article ال)."""
    norm = normalize_arabic(text)
    if not norm:
        return None
    if norm in ARABIC_OBJECT_MAP:
        return ARABIC_OBJECT_MAP[norm]
    folded = _fold_arabic_alef(norm)
    for k, v in ARABIC_OBJECT_MAP.items():
        if _fold_arabic_alef(k) == folded:
            return v
    if norm.startswith("ال") and len(norm) > 3 and " " not in norm:
        bare = norm[2:]
        if bare in ARABIC_OBJECT_MAP:
            return ARABIC_OBJECT_MAP[bare]
        bare_folded = _fold_arabic_alef(bare)
        for k, v in ARABIC_OBJECT_MAP.items():
            if _fold_arabic_alef(k) == bare_folded:
                return v
    return None


def normalize_slug(text: str) -> str:
    """Normalize a name or alias into a filesystem-safe lowercase slug without Unicode collisions."""
    raw = (text or "").strip()
    if not raw:
        return "icon"
    ar_obj = lookup_arabic_object(raw)
    if ar_obj:
        return ar_obj["slug"]
    has_non_ascii = any(ord(c) > 127 for c in raw)
    s = re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")
    if not s or has_non_ascii:
        digest = hashlib.sha1(raw.lower().encode("utf-8")).hexdigest()[:8]
        return f"item-{digest}"
    return s


def normalize_compact(text: str) -> str:
    """Compact alphanumeric form used for matching aliases and Simple Icons slugs."""
    return re.sub(r"[^a-z0-9]+", "", (text or "").strip().lower())


def clean_hex_color(color: str | None) -> str | None:
    if not color:
        return None
    c = color.strip().lstrip("#").upper()
    if re.fullmatch(r"[0-9A-F]{3}|[0-9A-F]{6}", c):
        return c
    raise ValueError(f"Invalid hex color: {color}")


def load_index(cache_dir: Path) -> dict:
    idx_path = get_index_path(cache_dir)
    if not idx_path.exists():
        return {}
    try:
        with open(idx_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    return {}


def save_index(cache_dir: Path, index: dict) -> None:
    cache_dir.mkdir(parents=True, exist_ok=True)
    idx_path = get_index_path(cache_dir)
    tmp_path = cache_dir / "index.json.tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, idx_path)


def resolve_brand_meta(
    name: str,
    slug: str | None = None,
    domain: str | None = None,
    kind: str = "auto",
) -> dict:
    """Resolve candidate slugs, domain, kind, Iconify names, search query, and aliases."""
    norm_slug = normalize_slug(slug or name)
    compact = normalize_compact(slug or name)

    matched_key = None
    if compact:
        for k, meta in KNOWN_BRANDS.items():
            if compact == k or compact in [normalize_compact(a) for a in meta.get("aliases", [])]:
                matched_key = k
                break

    ar_obj = lookup_arabic_object(name) or (lookup_arabic_object(slug) if slug else None)
    obj_kw = OBJECT_KEYWORDS.get(norm_slug) or OBJECT_KEYWORDS.get((name or "").strip().lower())

    meta = dict(KNOWN_BRANDS.get(matched_key, {})) if matched_key else {}
    resolved_domain = domain or meta.get("domain")

    if kind in ("brand", "icon"):
        effective_kind = kind
    else:
        effective_kind = "brand" if (matched_key or resolved_domain) else "icon"

    if slug:
        resolved_slug = normalize_slug(slug)
    elif matched_key:
        resolved_slug = matched_key
    elif ar_obj:
        resolved_slug = ar_obj["slug"]
    elif obj_kw:
        resolved_slug = obj_kw["slug"]
    else:
        resolved_slug = norm_slug

    if ar_obj:
        search_query = ar_obj["query"]
    elif obj_kw:
        search_query = obj_kw["query"]
    else:
        search_query = (name or "").strip() or resolved_slug

    si_candidates = []
    if effective_kind == "brand":
        for cand in [slug, meta.get("si"), compact, resolved_slug.replace("-", "")]:
            if cand:
                c = normalize_compact(cand)
                if c and c not in si_candidates:
                    si_candidates.append(c)

    iconify_candidates = list(meta.get("iconify", []))
    if ar_obj:
        for ic in ar_obj.get("iconify", []):
            if ic not in iconify_candidates:
                iconify_candidates.append(ic)

    ar_aliases = [k for k, v in ARABIC_OBJECT_MAP.items() if v["slug"] == resolved_slug]
    aliases = list(dict.fromkeys([
        (name or "").strip().lower(),
        normalize_arabic(name),
        norm_slug,
        resolved_slug,
        compact,
        *[a.lower() for a in meta.get("aliases", [])],
        *ar_aliases,
        *([resolved_domain.lower()] if resolved_domain else []),
    ]))

    return {
        "slug": resolved_slug,
        "domain": resolved_domain,
        "github": meta.get("github"),
        "kind": effective_kind,
        "is_known_brand": bool(matched_key),
        "is_known_object": bool(ar_obj or obj_kw),
        "search_query": search_query,
        "si_candidates": si_candidates,
        "iconify_candidates": iconify_candidates,
        "aliases": [a for a in aliases if a],
    }


def cache_key_for(slug: str, color_hex: str | None) -> str:
    return f"{slug}_{color_hex.lower()}" if color_hex else slug


def find_cached_entry(
    index: dict,
    cache_dir: Path,
    name: str,
    slug: str | None = None,
    domain: str | None = None,
    color_hex: str | None = None,
    kind: str = "auto",
):
    """Search index.json and cache directory for a valid cached icon entry."""
    meta = resolve_brand_meta(name, slug=slug, domain=domain, kind=kind)
    target_key = cache_key_for(meta["slug"], color_hex)
    raw_query_tokens = {
        normalize_slug(name),
        normalize_compact(name),
        normalize_arabic(name),
        meta["slug"],
        target_key,
    }
    if slug:
        raw_query_tokens.add(normalize_slug(slug))
        raw_query_tokens.add(normalize_compact(slug))
    if domain:
        raw_query_tokens.add(domain.strip().lower())
    query_tokens = {t for t in raw_query_tokens if t}

    def _entry_valid(entry: dict) -> bool:
        if color_hex and (entry.get("color") or "").upper() != color_hex.upper():
            return False
        if not color_hex and entry.get("color"):
            return False
        png_p = Path(entry.get("png_path", "")) if entry.get("png_path") else None
        if png_p and png_p.exists() and png_p.stat().st_size > 0:
            w, h = get_png_dimensions(png_p.read_bytes())
            return w >= MIN_ICON_PX and h >= MIN_ICON_PX
        return False

    if target_key in index and _entry_valid(index[target_key]):
        return target_key, index[target_key]

    for key, entry in index.items():
        if not isinstance(entry, dict):
            continue
        raw_entry_tokens = {
            normalize_slug(key),
            normalize_compact(key),
            normalize_slug(entry.get("slug", "")),
            normalize_compact(entry.get("slug", "")),
            normalize_slug(entry.get("name", "")),
            normalize_compact(entry.get("name", "")),
            normalize_arabic(entry.get("name", "")),
        }
        if entry.get("domain"):
            raw_entry_tokens.add(entry["domain"].strip().lower())
        for a in entry.get("aliases", []):
            raw_entry_tokens.add(a.strip().lower())
            raw_entry_tokens.add(normalize_arabic(a))
            raw_entry_tokens.add(normalize_slug(a))
            raw_entry_tokens.add(normalize_compact(a))
        entry_tokens = {t for t in raw_entry_tokens if t}

        if (query_tokens & entry_tokens) and _entry_valid(entry):
            return key, entry

    # Fallback: direct file on disk without index entry
    disk_png = cache_dir / f"{target_key}.png"
    if disk_png.exists() and disk_png.stat().st_size > 0:
        w, h = get_png_dimensions(disk_png.read_bytes())
        if w >= MIN_ICON_PX and h >= MIN_ICON_PX:
            disk_svg = cache_dir / f"{target_key}.svg"
            entry = {
                "name": name,
                "slug": meta["slug"],
                "domain": meta["domain"],
                "kind": meta["kind"],
                "color": color_hex,
                "aliases": meta["aliases"],
                "png_path": str(disk_png),
                "svg_path": str(disk_svg) if disk_svg.exists() else None,
                "source": "local-disk",
                "fetched_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "width": w,
                "height": h,
            }
            return target_key, entry

    return None, None


MAX_RESPONSE_BYTES = 10 * 1024 * 1024


def http_get(url: str, timeout: int = TIMEOUT_SEC) -> tuple[bytes | None, str]:
    """Fetch raw bytes and content-type from an HTTP(S) URL safely (capped at 10 MB)."""
    parsed = urllib.parse.urlparse(url or "")
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        return None, ""
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if getattr(resp, "status", 200) >= 400:
                return None, ""
            ctype = (resp.headers.get("Content-Type") or "").lower()
            data = resp.read(MAX_RESPONSE_BYTES + 1)
            if len(data) > MAX_RESPONSE_BYTES:
                return None, ""
            return data, ctype
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, OSError):
        return None, ""


def is_html_payload(data: bytes, ctype: str = "") -> bool:
    if not data:
        return True
    head = data[:512].lstrip().lower()
    if "text/html" in ctype:
        return True
    return head.startswith(b"<!doctype html") or head.startswith(b"<html") or b"<head>" in head


def is_valid_svg(data: bytes, ctype: str = "") -> bool:
    if not data or len(data) < 32 or is_html_payload(data, ctype):
        return False
    text = data.decode("utf-8", errors="ignore").lower()
    return "<svg" in text and "</svg>" in text


def get_png_dimensions(data: bytes) -> tuple[int, int]:
    """Return (width, height) for a PNG payload, or (0, 0) if invalid."""
    if not data or len(data) < 24:
        return 0, 0
    if data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR":
        w, h = struct.unpack(">II", data[16:24])
        return int(w), int(h)
    if HAS_PIL:
        try:
            with Image.open(io.BytesIO(data)) as im:
                return int(im.width), int(im.height)
        except Exception:
            return 0, 0
    return 0, 0


def normalize_raster_to_png(data: bytes, size: int) -> tuple[bytes | None, int, int]:
    """Validate raster image bytes, reject tiny/HTML files, and resize cleanly to RGBA PNG."""
    if not data or is_html_payload(data):
        return None, 0, 0

    if HAS_PIL:
        try:
            with Image.open(io.BytesIO(data)) as im:
                w, h = im.size
                if w < MIN_ICON_PX or h < MIN_ICON_PX:
                    return None, w, h
                rgba = im.convert("RGBA")
                if rgba.getbbox() is None:
                    return None, 0, 0
                if size > 0 and (w != size or h != size):
                    # Preserve aspect ratio inside a transparent size x size square
                    rgba.thumbnail((size, size), Image.Resampling.LANCZOS)
                    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
                    ox = (size - rgba.width) // 2
                    oy = (size - rgba.height) // 2
                    canvas.paste(rgba, (ox, oy), rgba)
                    rgba = canvas
                out = io.BytesIO()
                rgba.save(out, format="PNG")
                return out.getvalue(), rgba.width, rgba.height
        except Exception:
            return None, 0, 0

    # Stdlib fallback when Pillow is absent: accept valid PNG directly
    w, h = get_png_dimensions(data)
    if w >= MIN_ICON_PX and h >= MIN_ICON_PX:
        return data, w, h
    return None, w, h


def find_chrome_executable() -> str | None:
    """Locate Chrome or Edge executable without hardcoding personal user paths."""
    env_chrome = os.environ.get("CHROME_PATH")
    if env_chrome and os.path.exists(env_chrome):
        return env_chrome

    candidates = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
    ]
    if os.name == "nt":
        la = os.environ.get("LOCALAPPDATA", "")
        pf = os.environ.get("ProgramFiles", r"C:\Program Files")
        p86 = os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
        candidates = [
            os.path.join(pf, "Google", "Chrome", "Application", "chrome.exe"),
            os.path.join(p86, "Google", "Chrome", "Application", "chrome.exe"),
            os.path.join(la, "Google", "Chrome", "Application", "chrome.exe"),
            os.path.join(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
            os.path.join(p86, "Microsoft", "Edge", "Application", "msedge.exe"),
        ] + candidates

    for c in candidates:
        if c and os.path.exists(c):
            return c
    return shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("msedge")


def sanitize_svg_text(svg_text: str) -> str:
    """Strip active script tags and inline event handlers from external SVGs."""
    cleaned = re.sub(r"<script\b[^>]*>.*?</script\s*>", "", svg_text, flags=re.I | re.S)
    cleaned = re.sub(r"<script\b[^>]*/>", "", cleaned, flags=re.I)
    cleaned = re.sub(r"\s+on[a-z]+\s*=\s*(?:\"[^\"]*\"|'[^']*'|[^\s>]+)", "", cleaned, flags=re.I)
    cleaned = re.sub(r"(?i)(href\s*=\s*[\"']\s*)javascript:[^\"']*([\"'])", r"\1#\2", cleaned)
    return cleaned


def prepare_svg_html(svg_text: str, size: int) -> str:
    """Wrap sanitized SVG in a transparent centered HTML viewport for crisp rasterization."""
    pad = max(8, round(size * 0.06))
    inner = size - (pad * 2)
    safe_svg = sanitize_svg_text(svg_text)
    # Ensure SVG scales nicely inside the inner box
    return (
        "<!DOCTYPE html><html><head><meta charset='utf-8'><style>"
        f"html,body{{margin:0;padding:0;width:{size}px;height:{size}px;background:transparent;"
        "display:flex;align-items:center;justify-content:center;overflow:hidden;}"
        f"svg{{width:{inner}px;height:{inner}px;max-width:{inner}px;max-height:{inner}px;display:block;}}"
        "</style></head><body>"
        f"{safe_svg}"
        "</body></html>"
    )


def svg_to_png_bytes(svg_bytes: bytes, size: int = 256, pw_page=None) -> tuple[bytes | None, str]:
    """Convert SVG bytes into a validated transparent PNG using available backends."""
    # 1) cairosvg (fastest native vector rasterizer)
    try:
        import cairosvg  # type: ignore
        raw_png = cairosvg.svg2png(bytestring=svg_bytes, output_width=size, output_height=size)
        png_bytes, w, h = normalize_raster_to_png(raw_png, size)
        if png_bytes:
            return png_bytes, "cairosvg"
    except Exception:
        pass

    svg_text = svg_bytes.decode("utf-8", errors="ignore")
    html = prepare_svg_html(svg_text, size)

    # 2) Shared Playwright page (fast & lazy in batch mode)
    if pw_page is not None:
        try:
            page_obj = pw_page() if callable(pw_page) else pw_page
            if page_obj is not None:
                page_obj.set_viewport_size({"width": size, "height": size})
                page_obj.set_content(html, wait_until="load")
                raw_png = page_obj.screenshot(type="png", omit_background=True)
                png_bytes, w, h = normalize_raster_to_png(raw_png, size)
                if png_bytes:
                    return png_bytes, "playwright"
        except Exception:
            pass

    # 3) On-demand Playwright (prefer bundled Chromium; fallback to system Chrome/Edge)
    try:
        from playwright.sync_api import sync_playwright  # type: ignore
        with sync_playwright() as pw:
            launch_args = ["--no-sandbox", "--disable-gpu"]
            try:
                browser = pw.chromium.launch(headless=True, args=launch_args)
            except Exception:
                chrome_path = find_chrome_executable()
                if not chrome_path:
                    raise
                browser = pw.chromium.launch(executable_path=chrome_path, headless=True, args=launch_args)
            try:
                ctx = browser.new_context(
                    java_script_enabled=False,
                    viewport={"width": size, "height": size},
                    device_scale_factor=1,
                )
                page = ctx.new_page()
                page.set_content(html, wait_until="load")
                raw_png = page.screenshot(type="png", omit_background=True)
                ctx.close()
            finally:
                browser.close()
        png_bytes, w, h = normalize_raster_to_png(raw_png, size)
        if png_bytes:
            return png_bytes, "playwright"
    except Exception:
        pass

    # 4) Headless Chrome/Edge CLI screenshot fallback
    chrome_path = find_chrome_executable()
    if chrome_path:
        try:
            with tempfile.TemporaryDirectory() as td:
                td_p = Path(td)
                html_p = td_p / "icon.html"
                png_p = td_p / "icon.png"
                html_p.write_text(html, encoding="utf-8")
                cmd = [
                    chrome_path,
                    "--headless=new",
                    "--no-sandbox",
                    "--disable-gpu",
                    "--default-background-color=00000000",
                    f"--window-size={size},{size}",
                    f"--screenshot={png_p}",
                    html_p.as_uri(),
                ]
                subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=20)
                if png_p.exists():
                    png_bytes, w, h = normalize_raster_to_png(png_p.read_bytes(), size)
                    if png_bytes:
                        return png_bytes, "chrome-cli"
        except Exception:
            pass

    # 5) ImageMagick / rsvg-convert CLI fallback
    for tool in ("rsvg-convert", "magick", "convert"):
        exe = shutil.which(tool)
        if not exe:
            continue
        try:
            with tempfile.TemporaryDirectory() as td:
                td_p = Path(td)
                svg_p = td_p / "icon.svg"
                png_p = td_p / "icon.png"
                svg_p.write_bytes(svg_bytes)
                if tool == "rsvg-convert":
                    cmd = [exe, "-w", str(size), "-h", str(size), "-o", str(png_p), str(svg_p)]
                else:
                    cmd = [exe, "-background", "none", "-resize", f"{size}x{size}", str(svg_p), str(png_p)]
                subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15)
                if png_p.exists():
                    png_bytes, w, h = normalize_raster_to_png(png_p.read_bytes(), size)
                    if png_bytes:
                        return png_bytes, tool
        except Exception:
            pass

    return None, "none"


def fetch_from_simple_icons(meta: dict, color_hex: str | None) -> tuple[bytes | None, str | None]:
    for cand in meta["si_candidates"]:
        url = f"https://cdn.simpleicons.org/{urllib.parse.quote(cand)}"
        if color_hex:
            url += f"/{color_hex.lower()}"
        data, ctype = http_get(url)
        if data and is_valid_svg(data, ctype):
            return data, f"simpleicons:{cand}"
    return None, None


def fetch_from_iconify(
    name: str,
    meta: dict,
    color_hex: str | None,
    kind: str = "auto",
) -> tuple[bytes | None, str | None]:
    candidates = list(meta["iconify_candidates"])
    q = urllib.parse.quote(name.strip())
    search_data, _ = http_get(f"https://api.iconify.design/search?query={q}&limit=20")
    if search_data:
        try:
            parsed = json.loads(search_data.decode("utf-8", errors="ignore"))
            found = parsed.get("icons", [])
            if kind == "icon" or meta.get("kind") == "icon":
                preferred_prefixes = OBJECT_ICONIFY_PACKS + ("logos:", "skill-icons:", "devicon:", "simple-icons:")
            else:
                preferred_prefixes = BRAND_ICONIFY_PACKS
            ranked = sorted(
                found,
                key=lambda ic: next((i for i, p in enumerate(preferred_prefixes) if ic.startswith(p)), 99),
            )
            if kind == "icon":
                object_only = [ic for ic in ranked if ic.startswith(OBJECT_ICONIFY_PACKS)]
                ranked = object_only if object_only else ranked
            for ic in ranked:
                if ic not in candidates:
                    candidates.append(ic)
        except Exception:
            pass

    for ic in candidates[:10]:
        if ":" not in ic:
            continue
        prefix, icon_name = ic.split(":", 1)
        url = f"https://api.iconify.design/{urllib.parse.quote(prefix)}/{urllib.parse.quote(icon_name)}.svg"
        if color_hex:
            url += f"?color=%23{color_hex.lower()}"
        data, ctype = http_get(url)
        if data and is_valid_svg(data, ctype):
            return data, f"iconify:{ic}"
    return None, None


def fetch_from_github(meta: dict, size: int) -> tuple[bytes | None, str | None]:
    org = meta.get("github")
    if not org:
        return None, None
    sz = max(64, min(512, size))
    url = f"https://github.com/{urllib.parse.quote(org)}.png?size={sz}"
    data, _ = http_get(url)
    png_bytes, w, h = normalize_raster_to_png(data or b"", size)
    if png_bytes and w >= PREFERRED_MIN_PX:
        return png_bytes, f"github:{org}"
    return None, None


def fetch_from_clearbit(domain: str | None, size: int) -> tuple[bytes | None, str | None]:
    if not domain:
        return None, None
    sz = max(64, min(512, size))
    url = f"https://logo.clearbit.com/{urllib.parse.quote(domain)}?size={sz}"
    data, _ = http_get(url, timeout=6)
    png_bytes, w, h = normalize_raster_to_png(data or b"", size)
    if png_bytes and w >= PREFERRED_MIN_PX:
        return png_bytes, f"clearbit:{domain}"
    return None, None


def fetch_from_google_favicon(domain: str | None, slug: str, size: int) -> tuple[bytes | None, str | None]:
    domains = []
    if domain:
        domains.append(domain)
    elif slug:
        domains.append(f"{slug}.com")
    for dom in domains:
        url = f"https://www.google.com/s2/favicons?domain={urllib.parse.quote(dom)}&sz=256"
        data, _ = http_get(url)
        png_bytes, w, h = normalize_raster_to_png(data or b"", size)
        if png_bytes and w >= MIN_ICON_PX:
            return png_bytes, f"google-favicon:{dom}"
    return None, None


def fetch_from_wikimedia(name: str, size: int, kind: str = "auto") -> tuple[bytes | None, str | None, bool]:
    """Search Wikimedia Commons for a clean logo/icon PNG or SVG."""
    search_suffix = "icon" if kind == "icon" else "logo icon"
    params = urllib.parse.urlencode({
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": f"{name} {search_suffix}",
        "gsrnamespace": 6,
        "gsrlimit": 8,
        "prop": "imageinfo",
        "iiprop": "url|size|mime",
        "iiurlwidth": max(256, size),
    })
    data, _ = http_get(f"https://commons.wikimedia.org/w/api.php?{params}")
    if not data:
        return None, None, False
    try:
        pages = (json.loads(data.decode("utf-8")).get("query", {}) or {}).get("pages") or {}
    except Exception:
        return None, None, False

    for p in pages.values():
        ii = (p.get("imageinfo") or [{}])[0]
        mime = (ii.get("mime") or "").lower()
        img_url = ii.get("thumburl") or ii.get("url")
        if not img_url:
            continue
        raw, ctype = http_get(img_url)
        if not raw:
            continue
        if mime == "image/svg+xml" or img_url.lower().endswith(".svg"):
            if is_valid_svg(raw, ctype):
                return raw, f"wikimedia:{p.get('title', '')}", True
        elif mime.startswith("image/"):
            png_bytes, w, h = normalize_raster_to_png(raw, size)
            if png_bytes and w >= PREFERRED_MIN_PX:
                return png_bytes, f"wikimedia:{p.get('title', '')}", False
    return None, None, False


def update_work_manifest(
    work_dir: Path,
    slug_key: str,
    name: str,
    slug: str,
    png_name: str | None,
    svg_name: str | None,
    aliases: list[str] | None = None,
) -> Path:
    """Create or update <work_dir>/icons/manifest.json mapping slug -> {name, slug, png, svg, aliases}."""
    dest_dir = work_dir / "icons"
    dest_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = dest_dir / "manifest.json"
    manifest: dict = {}
    if manifest_path.exists():
        try:
            loaded = json.loads(manifest_path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                manifest = loaded
        except Exception:
            manifest = {}

    entry_slug = slug or slug_key
    manifest[slug_key] = {
        "name": name,
        "slug": entry_slug,
        "png": png_name,
        "svg": svg_name,
        "aliases": list(dict.fromkeys(aliases or [name, entry_slug])),
    }
    tmp_path = dest_dir / "manifest.json.tmp"
    tmp_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp_path, manifest_path)
    return manifest_path


def copy_to_work(
    work_dir: Path,
    slug_key: str,
    png_path: Path | None,
    svg_path: Path | None,
    name: str | None = None,
    slug: str | None = None,
    aliases: list[str] | None = None,
) -> list[str]:
    """Copy cached icon files into <work_dir>/icons/ and synchronize manifest.json."""
    dest_dir = work_dir / "icons"
    dest_dir.mkdir(parents=True, exist_ok=True)
    copied = []
    png_name = None
    svg_name = None
    if png_path and png_path.exists():
        dst = dest_dir / png_path.name
        shutil.copy2(png_path, dst)
        copied.append(str(dst))
        png_name = dst.name
    if svg_path and svg_path.exists():
        dst = dest_dir / svg_path.name
        shutil.copy2(svg_path, dst)
        copied.append(str(dst))
        svg_name = dst.name

    update_work_manifest(
        work_dir=work_dir,
        slug_key=slug_key,
        name=name or slug_key,
        slug=slug or slug_key,
        png_name=png_name,
        svg_name=svg_name,
        aliases=aliases,
    )
    return copied


def fetch_icon(
    name: str,
    slug: str | None = None,
    domain: str | None = None,
    work_dir: str | None = None,
    size: int = 256,
    color: str | None = None,
    refresh: bool = False,
    kind: str = "auto",
    pw_page=None,
) -> dict:
    """Resolve an icon from local cache first, or fetch/validate/cache online."""
    cache_dir = get_cache_dir()
    cache_dir.mkdir(parents=True, exist_ok=True)
    color_hex = clean_hex_color(color)
    index = load_index(cache_dir)

    if not refresh:
        hit_key, hit_entry = find_cached_entry(
            index, cache_dir, name, slug=slug, domain=domain, color_hex=color_hex, kind=kind
        )
        if hit_entry:
            # Ensure index stays populated if hit came from disk fallback
            if hit_key not in index:
                index[hit_key] = hit_entry
                save_index(cache_dir, index)
            png_p = Path(hit_entry["png_path"]) if hit_entry.get("png_path") else None
            svg_p = Path(hit_entry["svg_path"]) if hit_entry.get("svg_path") else None
            copied = (
                copy_to_work(
                    Path(work_dir),
                    hit_key,
                    png_p,
                    svg_p,
                    name=hit_entry.get("name", name),
                    slug=hit_entry.get("slug", hit_key),
                    aliases=hit_entry.get("aliases"),
                )
                if work_dir
                else []
            )
            return {
                "ok": True,
                "cache_hit": True,
                "key": hit_key,
                "entry": hit_entry,
                "copied_to_work": copied,
            }

    meta = resolve_brand_meta(name, slug=slug, domain=domain, kind=kind)
    key = cache_key_for(meta["slug"], color_hex)
    svg_bytes = None
    png_bytes = None
    source_used = None
    raster_backend = None

    effective_kind = meta["kind"]
    query_str = meta["search_query"]

    if effective_kind == "icon":
        # Non-brand object or explicit --kind icon: Iconify object/emoji packs + Wikimedia BEFORE domain favicons
        ic_svg, ic_src = fetch_from_iconify(query_str, meta, color_hex, kind="icon")
        if ic_svg:
            converted, backend = svg_to_png_bytes(ic_svg, size=size, pw_page=pw_page)
            if converted:
                svg_bytes = ic_svg
                png_bytes = converted
                source_used = ic_src
                raster_backend = backend

        if not png_bytes:
            wm_raw, wm_src, is_svg = fetch_from_wikimedia(query_str, size=size, kind="icon")
            if wm_raw:
                if is_svg:
                    converted, backend = svg_to_png_bytes(wm_raw, size=size, pw_page=pw_page)
                    if converted:
                        svg_bytes = wm_raw
                        png_bytes = converted
                        source_used = wm_src
                        raster_backend = backend
                else:
                    png_bytes = wm_raw
                    source_used = wm_src

        # Only try brand/domain fallbacks in auto mode if NOT a known object and not explicit --kind icon
        if not png_bytes and kind == "auto" and not meta["is_known_object"]:
            compact = normalize_compact(name)
            if compact:
                si_meta = dict(meta, si_candidates=[compact])
                si_svg, si_src = fetch_from_simple_icons(si_meta, color_hex)
                if si_svg:
                    converted, backend = svg_to_png_bytes(si_svg, size=size, pw_page=pw_page)
                    if converted:
                        svg_bytes = si_svg
                        png_bytes = converted
                        source_used = si_src
                        raster_backend = backend
            if not png_bytes and meta["domain"]:
                cb_png, cb_src = fetch_from_clearbit(meta["domain"], size=size)
                if cb_png:
                    png_bytes = cb_png
                    source_used = cb_src
            if not png_bytes and meta["domain"]:
                gf_png, gf_src = fetch_from_google_favicon(meta["domain"], meta["slug"], size=size)
                if gf_png:
                    png_bytes = gf_png
                    source_used = gf_src
    else:
        # Brand resolution order: Simple Icons -> Iconify -> GitHub -> Clearbit -> Google Favicon -> Wikimedia
        si_svg, si_src = fetch_from_simple_icons(meta, color_hex)
        if si_svg:
            converted, backend = svg_to_png_bytes(si_svg, size=size, pw_page=pw_page)
            if converted:
                svg_bytes = si_svg
                png_bytes = converted
                source_used = si_src
                raster_backend = backend

        if not png_bytes:
            ic_svg, ic_src = fetch_from_iconify(query_str, meta, color_hex, kind="brand")
            if ic_svg:
                converted, backend = svg_to_png_bytes(ic_svg, size=size, pw_page=pw_page)
                if converted:
                    svg_bytes = ic_svg
                    png_bytes = converted
                    source_used = ic_src
                    raster_backend = backend

        if not png_bytes:
            gh_png, gh_src = fetch_from_github(meta, size=size)
            if gh_png:
                png_bytes = gh_png
                source_used = gh_src

        if not png_bytes:
            cb_png, cb_src = fetch_from_clearbit(meta["domain"], size=size)
            if cb_png:
                png_bytes = cb_png
                source_used = cb_src

        if not png_bytes:
            gf_png, gf_src = fetch_from_google_favicon(meta["domain"], meta["slug"], size=size)
            if gf_png:
                png_bytes = gf_png
                source_used = gf_src

        if not png_bytes:
            wm_raw, wm_src, is_svg = fetch_from_wikimedia(query_str, size=size, kind="brand")
            if wm_raw:
                if is_svg:
                    converted, backend = svg_to_png_bytes(wm_raw, size=size, pw_page=pw_page)
                    if converted:
                        svg_bytes = wm_raw
                        png_bytes = converted
                        source_used = wm_src
                        raster_backend = backend
                else:
                    png_bytes = wm_raw
                    source_used = wm_src

    if not png_bytes:
        return {
            "ok": False,
            "cache_hit": False,
            "key": key,
            "error": f"Could not fetch a valid icon (>= {MIN_ICON_PX}px) for '{name}'",
        }

    w, h = get_png_dimensions(png_bytes)
    png_path = cache_dir / f"{key}.png"
    png_path.write_bytes(png_bytes)

    svg_path = None
    if svg_bytes:
        svg_path = cache_dir / f"{key}.svg"
        svg_path.write_bytes(svg_bytes)

    entry = {
        "name": name,
        "slug": meta["slug"],
        "domain": meta["domain"],
        "kind": effective_kind,
        "color": color_hex,
        "aliases": meta["aliases"],
        "png_path": str(png_path),
        "svg_path": str(svg_path) if svg_path else None,
        "source": source_used + (f" ({raster_backend})" if raster_backend else ""),
        "fetched_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "width": w,
        "height": h,
    }
    index[key] = entry
    save_index(cache_dir, index)

    copied = (
        copy_to_work(
            Path(work_dir),
            key,
            png_path,
            svg_path,
            name=name,
            slug=meta["slug"],
            aliases=meta["aliases"],
        )
        if work_dir
        else []
    )
    return {
        "ok": True,
        "cache_hit": False,
        "key": key,
        "entry": entry,
        "copied_to_work": copied,
    }


def load_batch_items(names: list[str], spec_file: str | None) -> list[dict]:
    items = []
    for n in names:
        if n.strip():
            items.append({"name": n.strip()})

    if spec_file:
        with open(spec_file, "r", encoding="utf-8") as f:
            raw = json.load(f)
        if isinstance(raw, dict):
            raw = raw.get("icons") or raw.get("items") or []
        if isinstance(raw, list):
            for entry in raw:
                if isinstance(entry, str):
                    items.append({"name": entry})
                elif isinstance(entry, dict) and entry.get("name"):
                    items.append(entry)
    return items


def _make_lazy_pw_context(size: int):
    """Create a lazy Playwright page factory + cleanup callback for batch/extract."""
    pw_state = {"ctx": None, "browser": None, "bctx": None, "page": None, "failed": False}

    def get_lazy_pw_page():
        if pw_state["page"] is not None or pw_state["failed"]:
            return pw_state["page"]
        try:
            from playwright.sync_api import sync_playwright  # type: ignore
            pw_ctx = sync_playwright().start()
            launch_args = ["--no-sandbox", "--disable-gpu"]
            browser = None
            try:
                browser = pw_ctx.chromium.launch(headless=True, args=launch_args)
            except Exception:
                chrome_path = find_chrome_executable()
                if chrome_path:
                    browser = pw_ctx.chromium.launch(executable_path=chrome_path, headless=True, args=launch_args)
            if browser:
                bctx = browser.new_context(
                    java_script_enabled=False,
                    viewport={"width": size, "height": size},
                    device_scale_factor=1,
                )
                pw_state["ctx"] = pw_ctx
                pw_state["browser"] = browser
                pw_state["bctx"] = bctx
                pw_state["page"] = bctx.new_page()
                return pw_state["page"]
            pw_ctx.stop()
        except Exception:
            pass
        pw_state["failed"] = True
        return None

    def cleanup():
        for k in ("bctx", "browser", "ctx"):
            obj = pw_state.get(k)
            if obj:
                try:
                    obj.stop() if k == "ctx" else obj.close()
                except Exception:
                    pass

    return get_lazy_pw_page, cleanup


def _collect_json_strings(obj, out: list[str]) -> None:
    if isinstance(obj, str):
        if obj.strip():
            out.append(obj)
    elif isinstance(obj, list):
        for item in obj:
            _collect_json_strings(item, out)
    elif isinstance(obj, dict):
        for v in obj.values():
            _collect_json_strings(v, out)


def scan_work_texts(work_dir: Path, extra_text: str | None = None, extra_file: str | None = None) -> list[str]:
    """Collect text corpus from a.json, caps.json, script.txt, fixes.json, storyboard*, plus --text/--file."""
    chunks: list[str] = []
    json_files = [
        work_dir / "a.json",
        work_dir / "caps.json",
        work_dir / "fixes.json",
        *sorted(work_dir.glob("storyboard*.json")),
    ]
    for jf in json_files:
        if jf.exists() and jf.is_file():
            try:
                data = json.loads(jf.read_text(encoding="utf-8", errors="ignore"))
                _collect_json_strings(data, chunks)
            except Exception:
                pass

    text_files = [
        work_dir / "script.txt",
        *sorted(work_dir.glob("storyboard*.md")),
    ]
    for tf in text_files:
        if tf.exists() and tf.is_file():
            try:
                txt = tf.read_text(encoding="utf-8", errors="ignore")
                if txt.strip():
                    chunks.append(txt)
            except Exception:
                pass

    if extra_file:
        ef = Path(extra_file)
        if ef.exists() and ef.is_file():
            raw = ef.read_text(encoding="utf-8", errors="ignore")
            if ef.suffix.lower() == ".json":
                try:
                    _collect_json_strings(json.loads(raw), chunks)
                except Exception:
                    chunks.append(raw)
            elif raw.strip():
                chunks.append(raw)

    if extra_text and extra_text.strip():
        chunks.append(extra_text)

    return chunks


_NOISE_DOMAINS = {"example.com", "schema.org", "w3.org", "json.org", "localhost.com", "test.com", "domain.com"}
_AMBIGUOUS_LOWER_BRANDS = {"make", "next"}


def extract_candidates_from_text(text: str) -> list[dict]:
    """Extract deduplicated brand/app and iconable object candidates from text."""
    if not text or not text.strip():
        return []

    found: dict[str, dict] = {}

    def _add(slug: str, name: str, kind: str, domain: str | None, matched: str) -> None:
        if slug not in found:
            found[slug] = {
                "name": name,
                "slug": slug,
                "kind": kind,
                "domain": domain,
                "matched": matched,
            }

    # 1. Domain references (.com/.ai/.io/.app/.dev/.org/.net/.co/.so)
    domain_re = re.compile(
        r"(?<![a-zA-Z0-9_.-])([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.(?:com|ai|io|app|dev|org|net|co|so))(?![a-zA-Z0-9_.-])",
        re.IGNORECASE,
    )
    for m in domain_re.finditer(text):
        dom = m.group(1).lower()
        if dom in _NOISE_DOMAINS:
            continue
        matched_brand = None
        for bkey, bmeta in KNOWN_BRANDS.items():
            bdom = (bmeta.get("domain") or "").lower()
            if bdom and (dom == bdom or dom.endswith("." + bdom)):
                matched_brand = (bkey, bdom)
                break
        if matched_brand:
            _add(matched_brand[0], matched_brand[0], "brand", matched_brand[1], dom)
        else:
            parts = dom.split(".")
            stem = parts[-2] if len(parts) >= 2 else parts[0]
            _add(normalize_slug(stem), stem, "brand", dom, dom)

    # 2. Known brands & aliases
    for bkey, bmeta in KNOWN_BRANDS.items():
        aliases = [bkey, *bmeta.get("aliases", [])]
        for alias in aliases:
            a = alias.strip()
            if len(a) <= 2:
                continue
            al = a.lower()
            if al in _AMBIGUOUS_LOWER_BRANDS:
                # Only match capitalized "Make" or explicit "make.com"/"nextjs"
                if al == "make":
                    pat = re.compile(r"(?<![a-zA-Z0-9_])Make(?![a-zA-Z0-9_])")
                    if pat.search(text):
                        _add(bkey, bkey, "brand", bmeta.get("domain"), "Make")
                        break
                continue
            pat = re.compile(r"(?<![a-zA-Z0-9_])" + re.escape(a) + r"(?![a-zA-Z0-9_])", re.IGNORECASE)
            if pat.search(text):
                _add(bkey, bkey, "brand", bmeta.get("domain"), a)
                break

    # 3. Arabic object/concept keywords (longest phrase first, masking matched spans)
    norm_ar_text = normalize_arabic(text)
    masked_ar = norm_ar_text
    for ar_phrase in sorted(ARABIC_OBJECT_MAP.keys(), key=len, reverse=True):
        entry = ARABIC_OBJECT_MAP[ar_phrase]
        escaped = re.escape(ar_phrase)
        escaped = re.sub(r"[أإآا]", "[أإآا]", escaped)
        escaped = re.sub(r"[ىي]", "[ىي]", escaped)
        escaped = re.sub(r"(?:\\ )+", r"\\s+(?:ال)?", escaped)
        prefix = "" if ar_phrase.startswith("ال") else r"(?:[وفبكل])?(?:ال)?"
        pat = re.compile(r"(?<![\u0621-\u064a])" + prefix + escaped + r"(?![\u0621-\u064a])")
        m = pat.search(masked_ar)
        if m:
            _add(entry["slug"], ar_phrase, "icon", None, m.group(0))
            masked_ar = pat.sub(lambda mm: " " * len(mm.group(0)), masked_ar)

    # 4. English object/concept keywords
    for kw in sorted(OBJECT_KEYWORDS.keys(), key=len, reverse=True):
        entry = OBJECT_KEYWORDS[kw]
        pat = re.compile(r"(?<![a-zA-Z0-9_])" + re.escape(kw) + r"(?![a-zA-Z0-9_])", re.IGNORECASE)
        m = pat.search(text)
        if m:
            _add(entry["slug"], kw, "icon", None, m.group(0))

    return list(found.values())


def cmd_fetch(args) -> int:
    res = fetch_icon(
        name=args.name,
        slug=args.slug,
        domain=args.domain,
        work_dir=args.work,
        size=args.size,
        color=args.color,
        refresh=args.refresh,
        kind=args.kind,
    )
    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0 if res["ok"] else 1

    if not res["ok"]:
        print(f"✗ {res['error']}", file=sys.stderr)
        return 1

    e = res["entry"]
    tag = "CACHE HIT" if res["cache_hit"] else "FETCHED"
    print(f"✓ [{tag}] {e['slug']} ({e['width']}x{e['height']}) ← {e['source']}")
    print(f"  PNG: {e['png_path']}")
    if e.get("svg_path"):
        print(f"  SVG: {e['svg_path']}")
    for c in res.get("copied_to_work", []):
        print(f"  Work copy: {c}")
    return 0


def cmd_batch(args) -> int:
    items = load_batch_items(args.names or [], args.spec)
    if not items:
        print("✗ No icon names or --spec provided.", file=sys.stderr)
        return 1

    results = []
    get_lazy_pw_page, cleanup_pw = _make_lazy_pw_context(args.size)

    try:
        for item in items:
            res = fetch_icon(
                name=item["name"],
                slug=item.get("slug"),
                domain=item.get("domain"),
                work_dir=args.work,
                size=int(item.get("size") or args.size),
                color=item.get("color") or args.color,
                refresh=args.refresh,
                kind=item.get("kind") or args.kind,
                pw_page=get_lazy_pw_page,
            )
            results.append(res)
    finally:
        cleanup_pw()

    if args.json:
        print(json.dumps(results, ensure_ascii=False, indent=2))
    else:
        for res in results:
            if res["ok"]:
                e = res["entry"]
                tag = "CACHE" if res["cache_hit"] else "FETCH"
                print(f"✓ [{tag}] {e['slug']} ({e['width']}x{e['height']}) ← {e['source']} | {e['png_path']}")
            else:
                print(f"✗ {res.get('key')}: {res.get('error')}")

    ok_count = sum(1 for r in results if r["ok"])
    if not args.json:
        print(f"\nSummary: {ok_count}/{len(results)} icons ready in {get_cache_dir()}")
    return 0 if ok_count == len(results) else 1


def cmd_extract(args) -> int:
    work_dir = Path(args.work_dir).resolve()
    if not work_dir.exists() and not args.text and not args.file:
        print(f"✗ Work directory not found: {work_dir}", file=sys.stderr)
        return 1

    chunks = scan_work_texts(work_dir, extra_text=args.text, extra_file=args.file)
    combined = "\n".join(chunks)
    candidates = extract_candidates_from_text(combined)

    if args.dry_run:
        payload = {
            "ok": True,
            "dry_run": True,
            "work_dir": str(work_dir),
            "extracted": candidates,
        }
        if args.json:
            print(json.dumps(payload, ensure_ascii=False, indent=2))
        else:
            print(f"🔍 Extracted {len(candidates)} icon candidate(s) (dry-run):")
            for c in candidates:
                dom_info = f" ({c['domain']})" if c.get("domain") else ""
                print(f"  - {c['slug']} [{c['kind']}] <- '{c['matched']}'{dom_info}")
        return 0

    if not candidates:
        if args.json:
            print(json.dumps({"ok": True, "work_dir": str(work_dir), "extracted": [], "results": []}, ensure_ascii=False, indent=2))
        else:
            print("ℹ️  No brand or object icons detected in workspace texts.")
        return 0

    results = []
    get_lazy_pw_page, cleanup_pw = _make_lazy_pw_context(args.size)
    try:
        for item in candidates:
            res = fetch_icon(
                name=item["name"],
                slug=item["slug"],
                domain=item.get("domain"),
                work_dir=str(work_dir),
                size=args.size,
                color=args.color,
                refresh=args.refresh,
                kind=item["kind"],
                pw_page=get_lazy_pw_page,
            )
            results.append(res)
    finally:
        cleanup_pw()

    ok_count = sum(1 for r in results if r["ok"])
    if args.json:
        print(json.dumps({
            "ok": ok_count == len(results),
            "work_dir": str(work_dir),
            "extracted": candidates,
            "results": results,
        }, ensure_ascii=False, indent=2))
    else:
        for res in results:
            if res["ok"]:
                e = res["entry"]
                tag = "CACHE" if res["cache_hit"] else "FETCH"
                print(f"✓ [{tag}] {e['slug']} ({e['width']}x{e['height']}) ← {e['source']}")
            else:
                print(f"✗ {res.get('key')}: {res.get('error')}")
        print(f"\nSummary: {ok_count}/{len(results)} icons synced to {work_dir / 'icons'}")
    return 0 if ok_count == len(results) else 1


def cmd_list(args) -> int:
    cache_dir = get_cache_dir()
    index = load_index(cache_dir)
    if args.json:
        print(json.dumps({"cache_dir": str(cache_dir), "icons": index}, ensure_ascii=False, indent=2))
        return 0

    print(f"📦 Persistent Icon Cache: {cache_dir} ({len(index)} entries)")
    if not index:
        print("  (empty)")
        return 0
    for key in sorted(index):
        e = index[key]
        png_ok = "PNG" if e.get("png_path") and Path(e["png_path"]).exists() else "missing"
        svg_ok = "+SVG" if e.get("svg_path") and Path(e["svg_path"]).exists() else ""
        print(f"  - {key}: {e.get('name')} [{e.get('width', 0)}x{e.get('height', 0)} {png_ok}{svg_ok}] ({e.get('source', '')})")
    return 0


def cmd_search(args) -> int:
    cache_dir = get_cache_dir()
    index = load_index(cache_dir)
    q = args.query.strip().lower()
    q_comp = normalize_compact(q)
    matches = {}
    for key, e in index.items():
        hay = [
            key.lower(),
            (e.get("name") or "").lower(),
            (e.get("slug") or "").lower(),
            (e.get("domain") or "").lower(),
            *[a.lower() for a in e.get("aliases", [])],
        ]
        if any(q in h or (q_comp and q_comp in normalize_compact(h)) for h in hay):
            matches[key] = e

    if args.json:
        print(json.dumps(matches, ensure_ascii=False, indent=2))
        return 0

    print(f"🔍 Matches for '{args.query}' in {cache_dir}: {len(matches)}")
    for key, e in sorted(matches.items()):
        print(f"  - {key}: {e.get('name')} ({e.get('width', 0)}x{e.get('height', 0)}) -> {e.get('png_path')}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="ai-video-forge Centralized Icon Fetcher & Persistent Cache")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_fetch = sub.add_parser("fetch", help="Fetch a single icon (cache-first) and optionally copy to <work>/icons/")
    p_fetch.add_argument("name", help="App, tool, or brand name")
    p_fetch.add_argument("--slug", help="Override normalized slug")
    p_fetch.add_argument("--domain", help="Website domain for favicon/logo fallback")
    p_fetch.add_argument("--kind", choices=["auto", "brand", "icon"], default="auto", help="Resolution mode (default: auto)")
    p_fetch.add_argument("--work", help="Work directory to copy resolved icon into (<work>/icons/)")
    p_fetch.add_argument("--size", type=int, default=256, help="Output PNG size in px (default: 256)")
    p_fetch.add_argument("--color", help="Optional hex tint color (e.g. 0C68E9)")
    p_fetch.add_argument("--refresh", action="store_true", help="Bypass local cache and re-fetch online")
    p_fetch.add_argument("--json", action="store_true", help="Output JSON")
    p_fetch.set_defaults(func=cmd_fetch)

    p_batch = sub.add_parser("batch", help="Fetch multiple icons from CLI args and/or --spec JSON")
    p_batch.add_argument("names", nargs="*", help="Icon names")
    p_batch.add_argument("--spec", help="JSON file containing icon names or {name, slug, domain, color} objects")
    p_batch.add_argument("--kind", choices=["auto", "brand", "icon"], default="auto", help="Default resolution mode (default: auto)")
    p_batch.add_argument("--work", help="Work directory to copy resolved icons into (<work>/icons/)")
    p_batch.add_argument("--size", type=int, default=256, help="Output PNG size in px (default: 256)")
    p_batch.add_argument("--color", help="Optional default hex tint color")
    p_batch.add_argument("--refresh", action="store_true", help="Bypass local cache")
    p_batch.add_argument("--json", action="store_true", help="Output JSON")
    p_batch.set_defaults(func=cmd_batch)

    p_extract = sub.add_parser("extract", help="Scan workspace texts/storyboards for brands & objects and sync <work>/icons/")
    p_extract.add_argument("work_dir", help="Workspace directory to scan and sync icons into")
    p_extract.add_argument("--text", help="Optional extra text snippet to scan")
    p_extract.add_argument("--file", help="Optional extra text/JSON file to scan")
    p_extract.add_argument("--size", type=int, default=256, help="Output PNG size in px (default: 256)")
    p_extract.add_argument("--color", help="Optional hex tint color")
    p_extract.add_argument("--refresh", action="store_true", help="Bypass local cache")
    p_extract.add_argument("--dry-run", action="store_true", help="List detected icons without downloading")
    p_extract.add_argument("--json", action="store_true", help="Output JSON")
    p_extract.set_defaults(func=cmd_extract)

    p_list = sub.add_parser("list", help="List all icons in the persistent local cache")
    p_list.add_argument("--json", action="store_true", help="Output JSON")
    p_list.set_defaults(func=cmd_list)

    p_search = sub.add_parser("search", help="Search cached icons by name, slug, domain, or alias")
    p_search.add_argument("query", help="Search query")
    p_search.add_argument("--json", action="store_true", help="Output JSON")
    p_search.set_defaults(func=cmd_search)

    return parser


def main():
    parser = build_parser()
    args = parser.parse_args()
    sys.exit(args.func(args))


if __name__ == "__main__":
    main()
