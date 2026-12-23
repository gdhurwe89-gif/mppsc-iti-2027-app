"""Auto-update daily_ca.js and Daily_Current_Affairs/YYYY-MM-DD.md — 100% FREE (no billing card).

How it works:
1. Fetches real, live last-24h headlines from free public Google News RSS feeds (MP, Hindi MP,
   India/Cabinet/Awards/Sports, Skill/ITI/PM-SETU/MSDE/AICTE, ICT/AI/ISRO, MPPSC 2027).
2. Sends ONLY those verified live headlines to Gemini API Free Tier (standard text generation,
   NO paid google_search grounding tool) to synthesize crisp Hindi bullets + 3-5 MCQs.
3. Updates daily_ca.js (newest on top) and writes Daily_Current_Affairs/YYYY-MM-DD.md.

Requires environment variable: GEMINI_API_KEY
"""

from __future__ import annotations

import datetime as dt
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

from google import genai

ROOT = Path(__file__).resolve().parent.parent
DAILY_CA_JS = ROOT / "daily_ca.js"
ARCHIVE_DIR = ROOT / "Daily_Current_Affairs"

IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
HINDI_MONTHS = {
    1: "जन", 2: "फ़र", 3: "मार्च", 4: "अप्रैल", 5: "मई", 6: "जून",
    7: "जुला", 8: "अग", 9: "सित", 10: "अक्टू", 11: "नवं", 12: "दिस",
}
HINDI_MONTHS_FULL = {
    1: "जनवरी", 2: "फ़रवरी", 3: "मार्च", 4: "अप्रैल", 5: "मई", 6: "जून",
    7: "जुलाई", 8: "अगस्त", 9: "सितंबर", 10: "अक्टूबर", 11: "नवंबर", 12: "दिसंबर",
}

MODEL_CANDIDATES = [
    os.environ.get("GEMINI_MODEL", "gemini-3.8-flash"),
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
]

RSS_FEEDS = [
    ("MP_GOVT", "Madhya Pradesh cabinet OR scheme OR government OR project OR Mohan Yadav when:1d", "en-IN", "IN:en", 10),
    ("MP_HINDI", "मध्यप्रदेश योजना OR कैबिनेट OR मुख्यमंत्री OR इंदौर OR भोपाल when:1d", "hi", "IN:hi", 10),
    ("MP_ENV_SPORT", "Madhya Pradesh tiger OR cheetah OR river OR award OR sports OR tribal when:2d", "en-IN", "IN:en", 8),
    ("INDIA_EXAM", "India Union Cabinet OR RBI OR ISRO OR award OR Nobel OR Asian Games when:1d", "en-IN", "IN:en", 8),
    ("SKILL_ITI", "PM-SETU OR MSDE OR NCVET OR AICTE OR \"skill development\" OR ITI India when:3d", "en-IN", "IN:en", 8),
    ("TECH_AI", "India AI OR semiconductor OR cybersecurity OR cloud OR IoT government when:2d", "en-IN", "IN:en", 6),
    ("MPPSC_NOTIF", "MPPSC Principal OR \"Deputy Director\" OR \"Assistant Director\" 2027 notification when:7d", "en-IN", "IN:en", 6),
]


def fetch_rss_section(label: str, query: str, hl: str, ceid: str, limit: int) -> list[str]:
    encoded_q = urllib.parse.quote(query)
    url = f"https://news.google.com/rss/search?q={encoded_q}&hl={hl}&gl=IN&ceid={ceid}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; MPPSC-CA-Bot/1.0)"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read()
        root = ET.fromstring(raw)
        lines: list[str] = []
        seen: set[str] = set()
        for item in root.findall(".//item"):
            title = html.unescape((item.findtext("title") or "").strip())
            pub = (item.findtext("pubDate") or "").strip()
            if not title or title in seen:
                continue
            seen.add(title)
            lines.append(f"[{label}] {title} ({pub})")
            if len(lines) >= limit:
                break
        return lines
    except Exception as exc:  # noqa: BLE001
        print(f"WARN: RSS {label} failed: {exc}", file=sys.stderr)
        return []


def gather_live_news() -> str:
    sections: list[str] = []
    for label, query, hl, ceid, limit in RSS_FEEDS:
        items = fetch_rss_section(label, query, hl, ceid, limit)
        print(f"RSS {label}: {len(items)} items")
        sections.extend(items)
    if not sections:
        raise RuntimeError("All RSS feeds returned 0 items.")
    return "\n".join(sections)


def load_daily_ca() -> list[dict]:
    if not DAILY_CA_JS.exists():
        return []
    text = DAILY_CA_JS.read_text(encoding="utf-8")
    m = re.search(r"window\.DAILY_CA\s*=\s*(\[.*\])\s*;", text, re.S)
    if not m:
        raise ValueError("Could not parse window.DAILY_CA array from daily_ca.js")
    return json.loads(m.group(1))


def save_daily_ca(entries: list[dict]) -> None:
    header = "// Auto-updated daily at 8:00 PM IST by GitHub Actions (100% Free RSS + Gemini)\n"
    payload = json.dumps(entries, ensure_ascii=False, indent=2)
    DAILY_CA_JS.write_text(f"{header}window.DAILY_CA = {payload};\n", encoding="utf-8")


def write_markdown(entry: dict, full_date_hi: str) -> Path:
    ARCHIVE_DIR.mkdir(parents=True, exist_ok=True)
    md_path = ARCHIVE_DIR / f"{entry['date']}.md"

    lines = [
        f"# {full_date_hi} — डेली करंट अफेयर्स",
        "",
        "### 1. आधिकारिक नोटिफिकेशन स्थिति (mppsc.mp.gov.in)",
        f"- स्थिति: **{entry['notificationStatus']}**",
        "",
        "### 2. मध्यप्रदेश विशेष (MP Current Affairs)",
    ]
    for item in entry.get("mp", []):
        lines.append(f"- {item}")

    lines.extend(["", "### 3. राष्ट्रीय, अंतर्राष्ट्रीय एवं कौशल विकास/प्रौद्योगिकी"])
    for item in entry.get("national", []):
        lines.append(f"- {item}")

    lines.extend(["", f"### 4. आज के {len(entry.get('mcqs', []))} संभावित MCQ"])
    labels = ["A", "B", "C", "D"]
    for idx, q in enumerate(entry.get("mcqs", []), start=1):
        ans_idx = int(q["a"])
        ans_lbl = labels[ans_idx] if 0 <= ans_idx < 4 else "A"
        ans_txt = q["opts"][ans_idx] if 0 <= ans_idx < len(q["opts"]) else ""
        lines.append(f"{idx}. **{q['q']}** — **({ans_lbl}) {ans_txt}**")
        if q.get("exp"):
            lines.append(f"   - *व्याख्या:* {q['exp']}")

    md_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return md_path


def extract_json(raw: str) -> dict:
    raw = raw.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", raw, re.S)
    if fence:
        raw = fence.group(1)
    else:
        brace = re.search(r"\{.*\}", raw, re.S)
        if brace:
            raw = brace.group(0)
    return json.loads(raw)


def validate_entry(obj: dict, date_iso: str, label_hi: str) -> dict:
    entry = {
        "date": date_iso,
        "label": label_hi,
        "notificationReleased": bool(obj.get("notificationReleased", False)),
        "notificationStatus": str(obj.get("notificationStatus", "")).strip()
        or "प्रतीक्षित (Pending) — Exam Calendar 2027 (20.11.2026) के अनुसार प्रस्तावित परीक्षा तिथि 18 अप्रैल 2027। विस्तृत विज्ञापन mppsc.mp.gov.in पर अभी जारी नहीं हुआ है।",
        "mp": [str(x).strip() for x in obj.get("mp", []) if str(x).strip()][:8],
        "national": [str(x).strip() for x in obj.get("national", []) if str(x).strip()][:6],
        "mcqs": [],
    }
    for q in obj.get("mcqs", [])[:5]:
        opts = [str(o).strip() for o in q.get("opts", [])]
        if len(opts) != 4:
            continue
        ans = int(q.get("a", 0))
        if not (0 <= ans <= 3):
            continue
        entry["mcqs"].append({
            "q": str(q.get("q", "")).strip(),
            "opts": opts,
            "a": ans,
            "exp": str(q.get("exp", "")).strip(),
        })

    if not entry["mp"] and not entry["national"]:
        raise ValueError("Model returned empty MP and national sections.")
    if len(entry["mcqs"]) < 3:
        raise ValueError(f"Expected at least 3 valid MCQs, got {len(entry['mcqs'])}.")
    return entry


def build_prompt(date_iso: str, full_date_hi: str, news_digest: str) -> str:
    return f"""You are a strict, accurate MPPSC exam current-affairs editor for the
MPPSC Deputy Director, Principal Grade-II & Assistant Director (Technical) Exam 2027
(proposed exam date: 18 April 2027).

Today's date (Asia/Kolkata): {date_iso} ({full_date_hi}).

Below are REAL, LIVE Google News RSS headlines fetched right now:
---
{news_digest}
---

TASK:
Select ONLY exam-relevant, positive/policy/administrative/geography/environment/economy/sports/skill/tech
items directly supported by the headlines above (ignore crime, celebrity gossip, clickbait, or generic cricket schedules).

STRICT ACCURACY RULES:
- Use ONLY facts present in the headlines above. NEVER invent numbers, costs, names, or dates not stated in them.
- For notificationReleased: set true ONLY if a [MPPSC_NOTIF] headline explicitly announces the release of the 2027 detailed notification for Deputy Director / Principal Grade-2 / Assistant Director (Technical). Otherwise set false and write: "प्रतीक्षित (Pending) — ताज़ा RSS में mppsc.mp.gov.in पर 2027 का नया विस्तृत विज्ञापन नहीं दिखा। प्रस्तावित परीक्षा तिथि: 18 अप्रैल 2027।"
- Write clear, concise Hindi with key English terms/acronyms in parentheses.
- Generate 3 to 5 MCQs strictly from the selected headlines (`a` is 0-based index: 0, 1, 2, or 3).

Return ONLY a valid JSON object matching this exact schema (no extra text):
{{
  "notificationReleased": false,
  "notificationStatus": "Hindi status string",
  "mp": ["bullet 1", "bullet 2", "bullet 3"],
  "national": ["bullet 1", "bullet 2"],
  "mcqs": [
    {{
      "q": "Hindi MCQ question",
      "opts": ["opt A", "opt B", "opt C", "opt D"],
      "a": 1,
      "exp": "Short factual Hindi explanation grounded in the headline"
    }}
  ]
}}"""


def main() -> int:
    now_ist = dt.datetime.now(IST)
    date_iso = os.environ.get("TARGET_DATE", now_ist.strftime("%Y-%m-%d"))
    parsed_date = dt.date.fromisoformat(date_iso)
    label_hi = f"{parsed_date.day} {HINDI_MONTHS[parsed_date.month]} {parsed_date.year}"
    full_date_hi = f"{parsed_date.day} {HINDI_MONTHS_FULL[parsed_date.month]} {parsed_date.year}"

    entries = load_daily_ca()
    if any(e.get("date") == date_iso for e in entries) and os.environ.get("FORCE_UPDATE") != "1":
        print(f"SKIP: {date_iso} already exists in daily_ca.js")
        return 0

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("ERROR: GEMINI_API_KEY environment variable is missing.", file=sys.stderr)
        return 1

    news_digest = gather_live_news()
    client = genai.Client(api_key=api_key)
    prompt = build_prompt(date_iso, full_date_hi, news_digest)

    last_err = None
    entry = None
    for model_name in MODEL_CANDIDATES:
        if not model_name:
            continue
        try:
            print(f"Trying FREE model: {model_name} (RSS-grounded, no paid search tool)...")
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config={"response_mime_type": "application/json"},
            )
            raw_text = (resp.text or "").strip()
            data = extract_json(raw_text)
            entry = validate_entry(data, date_iso, label_hi)
            print(f"SUCCESS with {model_name}: {len(entry['mp'])} MP, {len(entry['national'])} Nat, {len(entry['mcqs'])} MCQs")
            break
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            print(f"WARN: {model_name} failed: {exc}", file=sys.stderr)

    if entry is None:
        print(f"ERROR: All models failed. Last error: {last_err}", file=sys.stderr)
        return 1

    entries = [e for e in entries if e.get("date") != date_iso]
    entries.insert(0, entry)
    entries.sort(key=lambda e: e.get("date", ""), reverse=True)

    save_daily_ca(entries[:120])
    md_path = write_markdown(entry, full_date_hi)
    print(f"UPDATED: {DAILY_CA_JS} and {md_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
