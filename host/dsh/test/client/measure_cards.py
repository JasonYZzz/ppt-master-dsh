#!/usr/bin/env python3
"""
Card measurements for the design review baseline and its re-measurement.

Mounts the same cards as cards_test.py at the review viewport (760 x 900,
the harness page's own 720 px column) and reports, per card, how tall the
content is against the visible area and whether the primary action is on the
first screen without scrolling. Run it before and after a change with the
same materials and compare the two reports.

Usage:
    python3 measure_cards.py [--json] [--shots DIR]

    --shots DIR   also save one PNG per view into DIR (the review's five
                  screens), for the before/after archive

Dependencies:
    Same as cards_test.py.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cards_test
from cards_test import Harness, confirm_detail, cover_data_url, preview_detail, real_models
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
VIEWPORT = {"width": 760, "height": 900}

MEASURE = """() => {
    const card = document.querySelector('.ppt-master-dsh');
    card.scrollTop = 0;
    const box = card.getBoundingClientRect();
    const visible = (node) => {
        if (!node) return false;
        const r = node.getBoundingClientRect();
        return r.top >= box.top - 1 && r.bottom <= Math.min(box.bottom, window.innerHeight) + 1 && r.height > 0;
    };
    const primary = card.querySelector('.ppt-master-dsh-bar .ppt-master-dsh-btn-primary');
    const inputs = [...card.querySelectorAll('input:not([type=checkbox]):not([type=search]), textarea')];
    return {
        contentHeight: Math.round(card.scrollHeight),
        visibleHeight: Math.round(box.height),
        overflow: Math.round(card.scrollHeight - card.clientHeight),
        primaryOnFirstScreen: visible(primary),
        primaryLabel: primary ? primary.innerText.trim() : null,
        inputsOnFirstScreen: inputs.filter(visible).length,
        textInputs: inputs.length,
        focusable: card.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), summary, [tabindex="0"]').length,
    };
}"""


def measure(page, shots: Path | None = None) -> dict:
    out = {}
    with cards_test.tempfile.TemporaryDirectory() as temporary:
        project = Path(temporary) / "projects" / "demo"
        stage1, stage2_view, slides = real_models(project)
        harness = Harness(page)
        failed = [{"index": 4, "file": "P04.svg", "error": "XML parse error"}]
        key = "library:deck:中国电信"
        panel = {"kind": "deck", "query": "", "offset": 0, "limit": 12, "total": 2, "items": [{
            "key": key, "kind": "deck", "id": "中国电信", "label": "中国电信",
            "summary": "政企数字化方案", "source": "library", "cover": cover_data_url()}]}
        picked = {"prose": {}, "canvas": "ppt169", "template": {"mode": "templates", "selection_keys": [key], "labels": {key: "中国电信"}}}
        review = preview_detail("m3", slides, failed=failed, draft={
            "page": 2, "requests": [{"index": 2, "file": "P02.svg", "text": "请把这一页的标题放大"}]})
        cards = {
            "01-intake": confirm_detail(stage1, "m1"),
            "02-gallery": confirm_detail(stage1, "m2", panel=panel, draft=picked),
            "03-design": confirm_detail(stage2_view, "m4"),
            "04-revision": review,
            "05-delivered": preview_detail("m5", slides, purpose="delivered", failed=[], delivered={
                "path": "/w/projects/demo/exports/demo_20261201.pptx", "openable": "projects/demo/exports/demo_20261201.pptx"}),
        }
        for name, detail in cards.items():
            harness.mount(detail)
            page.wait_for_timeout(250)
            if name == "04-revision":
                page.click(".ppt-master-dsh-thumb >> nth=1")
            out[name] = page.evaluate(MEASURE)
            if shots:
                shots.mkdir(parents=True, exist_ok=True)
                page.locator(".ppt-master-dsh").screenshot(path=str(shots / f"{name}.png"))
    return out


def main() -> int:
    cards_test.subprocess.run(["node", "build.mjs"], cwd=cards_test.PLUGIN, check=True, capture_output=True)
    cards_test.subprocess.run(["node", str(HERE / "build-harness.mjs")], cwd=cards_test.PLUGIN, check=True, capture_output=True)
    shots = None
    if "--shots" in sys.argv:
        shots = Path(sys.argv[sys.argv.index("--shots") + 1])
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="chrome")
        except Exception:
            browser = playwright.chromium.launch()
        page = browser.new_page(viewport=VIEWPORT)
        page.set_default_timeout(8000)
        try:
            report = measure(page, shots)
        finally:
            browser.close()
    if "--json" in sys.argv:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    for name, row in report.items():
        print(f"{name}: content {row['contentHeight']} px / visible {row['visibleHeight']} px, "
              f"overflow {row['overflow']} px, primary “{row['primaryLabel']}” on first screen: {row['primaryOnFirstScreen']}, "
              f"inputs on first screen {row['inputsOnFirstScreen']}/{row['textInputs']}, focusable {row['focusable']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
