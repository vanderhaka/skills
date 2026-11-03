#!/usr/bin/env python3
"""Build the self-contained HTML report from report.json.

Usage: build_report.py <run>/report.json <run>/report.html

Screenshot paths in report.json are relative to the folder holding report.json.
Screenshots are shrunk to JPEG (macOS `sips`) and embedded, so the page stands alone.
"""

from __future__ import annotations

import base64
import html
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

MAX_PAGE_BYTES = 14 * 1024 * 1024  # artifact limit is 16MB; leave room
SEVERITIES = ["blocker", "bad", "annoying", "polish"]
SEVERITY_LABEL = {
    "blocker": "Blocker",
    "bad": "Bad",
    "annoying": "Annoying",
    "polish": "Polish",
}


def esc(value: object) -> str:
    return html.escape(str(value if value is not None else ""))


def shrink(path: Path, width: int, quality: int, tmp: Path) -> bytes:
    """Return JPEG bytes no wider than `width`; fall back to the raw file."""
    if shutil.which("sips"):
        probe = subprocess.run(["sips", "-g", "pixelWidth", str(path)], capture_output=True, text=True)
        current = int(probe.stdout.split()[-1]) if probe.returncode == 0 and probe.stdout.split()[-1].isdigit() else width
        out = tmp / f"{abs(hash((str(path), width, quality)))}.jpg"
        # sips upscales narrow images, so never resample above the current width
        result = subprocess.run(
            ["sips", "-s", "format", "jpeg", "-s", "formatOptions", str(quality),
             "--resampleWidth", str(min(width, current)), str(path), "--out", str(out)],
            capture_output=True,
        )
        if result.returncode == 0 and out.exists():
            return out.read_bytes()
    return path.read_bytes()


def data_uri(raw: bytes, path: Path) -> str:
    mime = "image/jpeg" if shutil.which("sips") else {
        ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
    }.get(path.suffix.lower(), "image/png")
    return f"data:{mime};base64,{base64.b64encode(raw).decode()}"


def embed_images(report: dict, base: Path, width: int, quality: int) -> tuple[dict[str, str], list[str]]:
    images: dict[str, str] = {}
    missing: list[str] = []
    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp = Path(tmp_dir)
        for issue in report.get("issues", []):
            for rel in issue.get("screenshots", []):
                if rel in images:
                    continue
                path = (base / rel).resolve()
                if not path.is_file():
                    missing.append(rel)
                    continue
                images[rel] = data_uri(shrink(path, width, quality, tmp), path)
    return images, missing


def render_issue(issue: dict, images: dict[str, str]) -> str:
    sev = issue.get("severity", "polish")
    shots = "".join(
        f'<button class="shot" type="button" data-full="{esc(rel)}" aria-label="Open screenshot {esc(rel)}">'
        f'<img src="{images[rel]}" alt="Screenshot: {esc(rel)}" loading="lazy"></button>'
        for rel in issue.get("screenshots", []) if rel in images
    )
    steps = "".join(f"<li>{esc(s)}</li>" for s in issue.get("steps", []))
    quotes = "".join(f"<blockquote>“{esc(q)}”</blockquote>" for q in issue.get("quotes", []))
    pick = issue.get("pick", 0)
    fixes = issue.get("fixes", [])
    fix_items = []
    for i, fix in enumerate(fixes):
        chosen = i == pick
        label = "Recommended" if chosen and len(fixes) > 1 else ("Fix" if len(fixes) == 1 else f"Option {i + 1}")
        fix_items.append(
            f'<li class="fix{" chosen" if chosen else ""}">'
            f'<div class="fix-head"><span class="fix-label">{label}</span>'
            f'<strong>{esc(fix.get("name", ""))}</strong>'
            f'<span class="effort effort-{esc(fix.get("effort", ""))}">{esc(fix.get("effort", ""))} effort</span></div>'
            f'<p>{esc(fix.get("what", ""))}</p>'
            + (f'<p class="muted">Downside: {esc(fix["downside"])}</p>' if fix.get("downside") else "")
            + "</li>"
        )
    pick_reason = (
        f'<p class="pick-reason"><strong>Why this one:</strong> {esc(issue["pick_reason"])}</p>'
        if issue.get("pick_reason") and len(fixes) > 1 else ""
    )
    error = f'<pre class="error">{esc(issue["error_text"])}</pre>' if issue.get("error_text") else ""
    hint = f'<p class="muted">Where in the code: <code>{esc(issue["code_hint"])}</code></p>' if issue.get("code_hint") else ""
    who = ", ".join(esc(p) for p in issue.get("personas", []))
    return f"""
<article class="issue" data-sev="{esc(sev)}" id="{esc(issue.get('id', ''))}">
  <header>
    <span class="badge sev-{esc(sev)}">{esc(SEVERITY_LABEL.get(sev, sev))}</span>
    <span class="issue-id">{esc(issue.get('id', ''))}</span>
    <h3>{esc(issue.get('title', ''))}</h3>
  </header>
  <p class="meta"><span>Where: <code>{esc(issue.get('where', ''))}</code></span><span>Hit by {len(issue.get('personas', []))}: {who}</span></p>
  <div class="cols">
    <div>
      <h4>What happened</h4><p>{esc(issue.get('what_happened', ''))}</p>
      <h4>Why it matters</h4><p>{esc(issue.get('why_it_matters', ''))}</p>
      {quotes}
      <details><summary>Steps to see it</summary><ol>{steps}</ol>{error}</details>
    </div>
    <div class="shots">{shots}</div>
  </div>
  <h4>How to fix it</h4>
  <ol class="fixes">{''.join(fix_items)}</ol>
  {pick_reason}
  {hint}
</article>"""


def render(report: dict, images: dict[str, str], missing: list[str]) -> str:
    issues = report.get("issues", [])
    counts = {s: sum(1 for i in issues if i.get("severity") == s) for s in SEVERITIES}
    personas = report.get("personas", [])
    avg = sum(p.get("score", 0) for p in personas) / len(personas) if personas else 0
    back = sum(1 for p in personas if p.get("would_come_back"))

    stat_tiles = "".join(
        f'<div class="stat sev-{s}-soft"><span class="num">{counts[s]}</span><span>{SEVERITY_LABEL[s]}</span></div>'
        for s in SEVERITIES
    )
    filters = '<button type="button" class="filter active" data-f="all">All ({})</button>'.format(len(issues)) + "".join(
        f'<button type="button" class="filter" data-f="{s}">{SEVERITY_LABEL[s]} ({counts[s]})</button>'
        for s in SEVERITIES if counts[s]
    )
    persona_rows = "".join(
        f'<tr><td>{esc(p.get("name"))}<div class="muted small">{esc(p.get("setup", ""))}</div></td>'
        f'<td class="score"><span class="bar" style="--w:{max(0, min(10, p.get("score", 0))) * 10}%"></span>{esc(p.get("score"))}/10</td>'
        f'<td>{"Yes" if p.get("would_come_back") else "No"}</td><td>{esc(p.get("verdict", ""))}</td></tr>'
        for p in personas
    )
    not_repro = "".join(
        f'<li><strong>{esc(n.get("title"))}</strong> — reported by {esc(n.get("reported_by"))}. {esc(n.get("why_dropped"))}</li>'
        for n in report.get("not_reproduced", [])
    )
    not_verified = "".join(
        f'<li><strong>{esc(n.get("title"))}</strong> ({esc(n.get("severity", ""))}, <code>{esc(n.get("where", ""))}</code>)'
        f' — reported by {esc(n.get("reported_by"))}. {esc(n.get("why"))}</li>'
        for n in report.get("not_verified", [])
    )
    blocked = "".join(
        f'<li><strong>{esc(b.get("area"))}</strong>: {esc(b.get("reason"))}'
        + (f' <span class="muted">To unblock: {esc(b["unblock"])}</span>' if b.get("unblock") else "") + "</li>"
        for b in report.get("blocked", [])
    )
    fine = "".join(f"<li>{esc(f)}</li>" for f in report.get("fine", []))
    missing_note = (
        f'<p class="warn">Missing screenshot files (not shown): {esc(", ".join(missing))}</p>' if missing else ""
    )

    def section(title: str, body: str, cls: str = "") -> str:
        return f'<section class="{cls}"><h2>{title}</h2>{body}</section>' if body else ""

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(report.get('app', 'App'))} Persona Review</title>
<style>
:root {{
  --bg: #f7f7f5; --surface: #ffffff; --text: #1d1d1b; --muted: #6b6b66; --line: #e3e2dd;
  --blocker: #c4321f; --bad: #c46a12; --annoying: #a08a10; --polish: #5b6b80;
  --blocker-soft: #fbe6e2; --bad-soft: #fcefe0; --annoying-soft: #f8f3d9; --polish-soft: #e9edf2;
  --accent: #2a5bd7; --chosen: #e6f2ea; --chosen-line: #2f8a4c;
}}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
    --bg: #151514; --surface: #1f1f1d; --text: #ecebe6; --muted: #a3a29b; --line: #34332f;
    --blocker: #ff7a66; --bad: #f2a25a; --annoying: #e3cc5a; --polish: #9fb0c6;
    --blocker-soft: #3a1e1a; --bad-soft: #3a2a18; --annoying-soft: #34301a; --polish-soft: #252b33;
    --accent: #7aa2ff; --chosen: #1b2e22; --chosen-line: #5cc27f;
  }}
}}
:root[data-theme="dark"] {{
  --bg: #151514; --surface: #1f1f1d; --text: #ecebe6; --muted: #a3a29b; --line: #34332f;
  --blocker: #ff7a66; --bad: #f2a25a; --annoying: #e3cc5a; --polish: #9fb0c6;
  --blocker-soft: #3a1e1a; --bad-soft: #3a2a18; --annoying-soft: #34301a; --polish-soft: #252b33;
  --accent: #7aa2ff; --chosen: #1b2e22; --chosen-line: #5cc27f;
}}
* {{ box-sizing: border-box; }}
body {{ margin: 0; background: var(--bg); color: var(--text); font: 16px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }}
main {{ max-width: 1080px; margin: 0 auto; padding: 32px 16px 64px; }}
h1 {{ font-size: 1.9rem; margin: 0 0 4px; letter-spacing: -0.01em; }}
h2 {{ font-size: 1.25rem; margin: 40px 0 12px; }}
h3 {{ font-size: 1.1rem; margin: 0; flex: 1 1 100%; }}
h4 {{ font-size: .8rem; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); margin: 16px 0 4px; }}
p {{ margin: 0 0 8px; }}
code {{ font-size: .88em; background: var(--bg); padding: 1px 5px; border-radius: 4px; overflow-wrap: anywhere; }}
.muted {{ color: var(--muted); }} .small {{ font-size: .85rem; }}
.sub {{ color: var(--muted); margin-bottom: 20px; }}
.verdict {{ background: var(--surface); border: 1px solid var(--line); border-left: 4px solid var(--blocker); border-radius: 10px; padding: 16px 18px; font-size: 1.05rem; }}
.stats {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin: 16px 0; }}
.stat {{ border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; }}
.stat .num {{ font-size: 1.8rem; font-weight: 700; line-height: 1.1; }}
.sev-blocker-soft {{ background: var(--blocker-soft); color: var(--blocker); }}
.sev-bad-soft {{ background: var(--bad-soft); color: var(--bad); }}
.sev-annoying-soft {{ background: var(--annoying-soft); color: var(--annoying); }}
.sev-polish-soft {{ background: var(--polish-soft); color: var(--polish); }}
.stat.plain {{ background: var(--surface); border: 1px solid var(--line); color: var(--text); }}
.filters {{ display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; position: sticky; top: 0; background: var(--bg); padding: 8px 0; z-index: 2; }}
.filter {{ border: 1px solid var(--line); background: var(--surface); color: var(--text); border-radius: 999px; padding: 6px 14px; font: inherit; font-size: .9rem; cursor: pointer; }}
.filter.active {{ background: var(--text); color: var(--bg); border-color: var(--text); }}
.issue {{ background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 18px; margin-bottom: 16px; }}
.issue header {{ display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 6px; }}
.badge {{ font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; padding: 3px 8px; border-radius: 6px; color: #fff; }}
.sev-blocker {{ background: var(--blocker); }} .sev-bad {{ background: var(--bad); }}
.sev-annoying {{ background: var(--annoying); }} .sev-polish {{ background: var(--polish); }}
:root[data-theme="dark"] .badge, .badge {{ color: var(--surface); }}
.issue-id {{ color: var(--muted); font-size: .85rem; }}
.meta {{ display: flex; flex-wrap: wrap; gap: 4px 18px; color: var(--muted); font-size: .9rem; }}
.cols {{ display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; }}
@media (max-width: 760px) {{ .cols {{ grid-template-columns: minmax(0, 1fr); }} }}
.shots {{ display: grid; gap: 10px; align-content: start; }}
.shot {{ padding: 0; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: none; cursor: zoom-in; }}
.shot img {{ display: block; width: 100%; height: auto; max-height: 420px; object-fit: contain; background: var(--bg); }}
blockquote {{ margin: 10px 0; padding: 6px 12px; border-left: 3px solid var(--line); color: var(--muted); font-style: italic; }}
details {{ margin-top: 10px; }} summary {{ cursor: pointer; color: var(--accent); }}
pre.error {{ white-space: pre-wrap; overflow-wrap: anywhere; background: var(--bg); padding: 10px; border-radius: 6px; font-size: .82rem; }}
.fixes {{ list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }}
.fix {{ border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; }}
.fix.chosen {{ background: var(--chosen); border-color: var(--chosen-line); }}
.fix-head {{ display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: baseline; margin-bottom: 4px; }}
.fix-label {{ font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); }}
.fix.chosen .fix-label {{ color: var(--chosen-line); }}
.effort {{ margin-left: auto; font-size: .8rem; color: var(--muted); }}
.pick-reason {{ margin-top: 8px; font-size: .95rem; }}
.table-wrap {{ overflow-x: auto; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; }}
table {{ width: 100%; border-collapse: collapse; font-size: .92rem; }}
th, td {{ text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }}
th {{ font-size: .78rem; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); }}
tr:last-child td {{ border-bottom: 0; }}
td.score {{ white-space: nowrap; min-width: 110px; }}
.bar {{ display: block; height: 6px; border-radius: 3px; background: linear-gradient(90deg, var(--accent) var(--w), var(--line) var(--w)); margin-bottom: 4px; }}
ul.plain {{ padding-left: 20px; }} ul.plain li {{ margin-bottom: 6px; }}
.warn {{ color: var(--bad); }}
dialog {{ border: 0; padding: 0; background: transparent; max-width: 96vw; max-height: 96vh; }}
dialog::backdrop {{ background: rgba(0,0,0,.8); }}
dialog img {{ max-width: 96vw; max-height: 92vh; display: block; border-radius: 6px; }}
</style>
</head>
<body>
<main>
  <h1>{esc(report.get('app', 'App'))}: harsh persona review</h1>
  <p class="sub">{esc(report.get('date', ''))} · {esc(report.get('platform', ''))} · {esc(report.get('target', ''))} · {len(personas)} people really used the app</p>
  <div class="verdict">{esc(report.get('verdict', ''))}</div>
  <div class="stats">
    {stat_tiles}
    <div class="stat plain"><span class="num">{avg:.1f}</span><span>Average score /10</span></div>
    <div class="stat plain"><span class="num">{back}/{len(personas)}</span><span>Would come back</span></div>
  </div>
  {missing_note}
  <h2>Issues, worst first</h2>
  <div class="filters" role="group" aria-label="Filter issues by severity">{filters}</div>
  <div id="issues">{''.join(render_issue(i, images) for i in issues) or '<p>No confirmed issues.</p>'}</div>
  {section('What each person thought', f'<div class="table-wrap"><table><thead><tr><th>Person</th><th>Score</th><th>Come back?</th><th>Their verdict</th></tr></thead><tbody>{persona_rows}</tbody></table></div>' if persona_rows else '')}
  {section('Could not reproduce (dropped)', f'<ul class="plain">{not_repro}</ul>' if not_repro else '')}
  {section('Not verified (reported, but the check ran out of time)', f'<ul class="plain">{not_verified}</ul>' if not_verified else '')}
  {section('Not covered',f'<ul class="plain">{blocked}</ul>' if blocked else '')}
  {section('Checked and fine', f'<ul class="plain">{fine}</ul>' if fine else '')}
</main>
<dialog id="viewer" aria-label="Screenshot"><img alt=""></dialog>
<script>
document.querySelectorAll('.filter').forEach(b => b.addEventListener('click', () => {{
  document.querySelectorAll('.filter').forEach(x => x.classList.toggle('active', x === b));
  const f = b.dataset.f;
  document.querySelectorAll('.issue').forEach(i => {{ i.hidden = f !== 'all' && i.dataset.sev !== f; }});
}}));
const viewer = document.getElementById('viewer');
document.querySelectorAll('.shot').forEach(s => s.addEventListener('click', () => {{
  viewer.querySelector('img').src = s.querySelector('img').src;
  viewer.querySelector('img').alt = s.querySelector('img').alt;
  viewer.showModal();
}}));
viewer.addEventListener('click', () => viewer.close());
</script>
</body>
</html>
"""


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2
    src, dest = Path(sys.argv[1]), Path(sys.argv[2])
    report = json.loads(src.read_text(encoding="utf-8"))
    report["issues"] = sorted(
        report.get("issues", []),
        key=lambda i: (SEVERITIES.index(i.get("severity", "polish")) if i.get("severity") in SEVERITIES else 9,
                       -len(i.get("personas", []))),
    )
    page = ""
    missing: list[str] = []
    for width, quality in ((1000, 70), (800, 60), (640, 50), (480, 40)):
        images, missing = embed_images(report, src.parent, width, quality)
        page = render(report, images, missing)
        if len(page.encode()) <= MAX_PAGE_BYTES:
            break
    dest.write_text(page, encoding="utf-8")
    size_mb = len(page.encode()) / 1024 / 1024
    print(f"Wrote {dest} ({size_mb:.1f} MB, {len(report['issues'])} issues)")
    if missing:
        print(f"Missing screenshots: {', '.join(missing)}", file=sys.stderr)
    if size_mb > 16:
        print("Page is over the 16MB artifact limit; drop some screenshots.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
