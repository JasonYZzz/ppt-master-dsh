#!/usr/bin/env python3
"""
Browser regression for the @dongbi-ai/ppt-master-dsh cards.

Builds the harness page, loads the built client.js in Chrome through
Playwright, mounts the three cards with real view models from the skill's
command entry, and checks the answers they send.

Usage:
    python3 cards_test.py

Dependencies:
    host/dsh/node_modules (npm install), a Python with Playwright and the
    skill's requirements, and Chrome or a Playwright Chromium.
"""

from __future__ import annotations

import base64
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLUGIN = HERE.parents[1]
SKILL = PLUGIN.parents[1]
CLI = SKILL / "scripts" / "surface" / "cli.py"
ICON = SKILL / "templates" / "icons" / "tabler-outline" / "home.svg"
def cover_data_url() -> str:
    """A real PNG cover as a data URL, the way covers.py embeds one."""
    import io
    from PIL import Image
    buffer = io.BytesIO()
    Image.new("RGB", (800, 567), "#C00000").save(buffer, "JPEG", quality=80)
    return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")

# Canonical recommendation shapes (see scripts/docs/confirm_ui.md).
STAGE1 = {
    "stage": "stage1", "lang": "zh", "primary_language": "zh-CN",
    "recommend": {"canvas": "ppt169"},
    "audience": {"value": "公司管理层，包括财务与产品负责人"},
    "communication_intent": {"value": "先汇报进展并暴露交付风险，再推动管理层决定下一阶段投入"},
    "audience_outcome": {"value": "管理层能比较三个选项并选定一条路径"},
    "core_message": {"value": "现在为方案 B 增加投入能守住发布时间"},
    "delivery_context": {"value": "主要为有主讲的 20 分钟评审"},
    "artifact_afterlife": {"value": "作为审批记录与交接依据"},
    "content_divergence": {"value": ""},
    "template_options": {
        "schema_version": 1, "phase": "template", "lang": "zh",
        "default_mode": "free_design", "explicit_workspace_roots": [],
    },
}


def direction(index: int) -> dict:
    return {
        "id": f"direction-{index + 1}", "name": ["稳妥专业", "清晰有力", "大胆简洁"][index],
        "note": f"方案 {index + 1} 的摘要",
        "mode": "custom", "mode_behavior": f"金字塔基底，{index + 1} 道结论闸门。",
        "visual_style": "custom", "visual_style_behavior": "瑞士栅格加编辑规则。",
        "icons": "tabler-outline",
        "color": {"name": "冷静专业", "palette": {
            "background": "#FFFFFF", "secondary_bg": "#F4F6F8", "primary": "#1A3A6B",
            "accent": "#E8A317", "secondary_accent": "#4A7BB5", "body_text": "#1D2430"}},
        "typography": {
            "name": "微软雅黑 + Arial",
            "heading": {"primary": "Microsoft YaHei", "english": "Arial", "css": "sans-serif"},
            "body": {"primary": "Microsoft YaHei", "english": "Arial", "css": "sans-serif"},
            "body_size": 24},
        "image_strategy": {"name": "证据插画", "rendering": "custom", "visual": "简化矢量",
                           "mood": "审慎", "behavior": "矢量负责轮廓。"},
    }


def stage2(digest: str) -> dict:
    return {
        "stage": "stage2", "selection_sha256": digest, "lang": "zh",
        "recommend": {"delivery_purpose": "balanced", "mode": "custom", "visual_style": "custom",
                      "image_strategy": "custom", "image_usage": ["ai", "provided"],
                      "image_ai_path": "auto", "generation_mode": "continuous"},
        "page_count": {"value": "12-15"}, "image_notes": {"value": "封面用 AI 主视觉"},
        "proactive_speaker_notes": {"value": True}, "proactive_custom_animations": {"value": False},
        "proactive_narration_audio": {"value": False}, "refine_spec": {"value": False},
        "design_spec_depth": {"value": "brief"},
        "design_directions": {"selected": 1, "candidates": [direction(i) for i in range(3)]},
    }


def write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def cli(request: dict) -> dict:
    done = subprocess.run([sys.executable, "-B", str(CLI)], input=json.dumps(request, ensure_ascii=False),
                          capture_output=True, text=True, encoding="utf-8", timeout=180)
    response = json.loads([line for line in done.stdout.splitlines() if line.strip()][-1])
    if not response["ok"]:
        raise AssertionError(f"{request['cmd']}: {response['error']}\n{done.stderr}")
    return response["data"]


def real_models(project: Path) -> tuple[dict, dict, list]:
    """Stage-1 and Stage-2 view models plus rendered pages, straight from the skill."""
    write_json(project / "confirm_ui" / "recommendations.stage1.json", STAGE1)
    stage1 = cli({"cmd": "confirm.view", "project": str(project)})
    assert stage1["stage"] == 1 and stage1["projection_ok"], stage1
    digest = cli({"cmd": "confirm.submit", "project": str(project), "stage": 1, "selection": {}})[
        "template_selection"]["selection_sha256"]
    write_json(project / "confirm_ui" / "recommendations.stage2.json", stage2(digest))
    stage2_view = cli({"cmd": "confirm.view", "project": str(project), "lang": "zh"})
    assert stage2_view["stage"] == 2, stage2_view

    icons = project / "icons" / "tabler-outline"
    icons.mkdir(parents=True)
    shutil.copy(ICON, icons / ICON.name)
    images = project / "images"
    images.mkdir(parents=True)
    from PIL import Image
    Image.new("RGB", (2400, 1350), "#336699").save(images / "photo.png")
    (project / "svg_output").mkdir(parents=True, exist_ok=True)
    for name, color in (("P01.svg", "#1A3A6B"), ("P02.svg", "#E8A317"), ("P03.svg", "#4A7BB5")):
        (project / "svg_output" / name).write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">'
            f'<rect width="1280" height="720" fill="{color}"/>'
            f'<text x="80" y="140" font-size="72" fill="#fff">{name}</text>'
            '<use data-icon="tabler-outline/home" x="80" y="200" width="64" height="64" fill="#fff"/>'
            '<image x="900" y="500" width="300" height="169" href="../images/photo.png"/>'
            '</svg>', encoding="utf-8")
    (project / "svg_output" / "P04.svg").write_text("<svg><broken", encoding="utf-8")
    slides = cli({"cmd": "preview.slide", "project": str(project), "write": True,
                  "cwd": str(project.parent.parent),
                  "names": ["P01.svg", "P02.svg", "P03.svg"]})["slides"]
    assert all(slide["svg"] and slide["openable"] for slide in slides), slides
    return stage1, stage2_view, slides


class Harness:
    def __init__(self, page) -> None:
        self.page = page
        page.goto((HERE / "harness.html").resolve().as_uri())
        page.wait_for_function("window.__harness && window.__harness.ready", timeout=20000)

    def mount(self, detail: dict) -> None:
        self.page.evaluate("detail => window.__harness.mount(detail)", detail)

    def answers(self) -> list:
        """The envelopes the cards sent, unwrapped from the question answer payload."""
        payloads = self.page.evaluate("() => window.__harness.answers.splice(0)")
        return [json.loads(payload["answers"][0]["custom"]) for payload in payloads]

    def opened(self) -> list:
        return self.page.evaluate("() => window.__harness.opened.splice(0)")


def confirm_detail(view: dict, nonce: str, **extra) -> dict:
    detail = {
        "v": 1, "view": "confirm", "nonce": nonce, "lang": view["lang"],
        "session": {"id": "s1", "cwd": "/w"}, "project": "/w/projects/demo",
        "projectName": view["project_name"], "stage": view["stage"], "model": view["model"],
        "draft": {}, "panel": None, "error": None,
        "projectionOk": view["projection_ok"], "projectionError": view["projection_error"],
    }
    detail.update(extra)
    return detail


def button(page, text: str):
    return page.locator(".ppt-master-dsh-btn", has_text=text).first


def run(page) -> int:
    checks = 0

    def ok(condition, message: str) -> None:
        nonlocal checks
        assert condition, message
        checks += 1

    with tempfile.TemporaryDirectory() as temporary:
        project = Path(temporary) / "projects" / "demo"
        stage1, stage2_view, slides = real_models(project)

        h = Harness(page)
        ok(h.page.evaluate("window.__harness.select({kind:'question', questions:[{id:'db-ppt:1', detail:'{\"view\":'}]})") is False,
           "the chain declines another plugin's question")
        foreign = {"kind": "question", "questions": [{"id": "ppt-master-dsh:x:c:n", "detail": "plain markdown"}]}
        ok(h.page.evaluate("p => window.__harness.select(p)", foreign) is False, "declines a non-envelope detail")
        ours = {"kind": "question", "questions": [{"id": "ppt-master-dsh:x:c:n", "detail": '{"v":1,"nonce":"n"}'}]}
        ok(h.page.evaluate("p => window.__harness.select(p)", ours) is True, "selects its own envelope")
        ok(h.page.evaluate("window.__harness.inject()") == ["slots", "sidebarRight"], "client inject list")

        # ---- Stage 1 -------------------------------------------------------
        labels = stage1["model"]["labels"]
        h.mount(confirm_detail(stage1, "s1a"))
        page.wait_for_selector("[data-ppt-master-dsh-stage='1']")
        core = stage1["model"]["prose"][3]
        ok(page.input_value(f"#ppt-master-dsh-prose-{core['key']}") == core["value"], "prose is prefilled")
        ok(page.locator(".ppt-master-dsh .ppt-master-dsh-h h2").inner_text() == labels["stage_anchors"], "page label reused")
        page.fill(f"#ppt-master-dsh-prose-{core['key']}", "先做试点再推广")
        page.click(f".ppt-master-dsh-card:has-text('{labels['template_use_title']}')")
        page.click("[data-ppt-master-dsh-pick='deck']")
        sent = h.answers()
        ok(sent[0]["action"] == "catalog" and sent[0]["kind"] == "deck" and sent[0]["offset"] == 0, "asks for a gallery page")
        ok(sent[0]["draft"]["prose"][core["key"]] == "先做试点再推广", "the draft travels with the request")

        key = "library:deck:中国电信"
        panel = {"kind": "deck", "query": "", "offset": 0, "limit": 12, "total": 1, "items": [{
            "key": key, "kind": "deck", "id": "中国电信", "label": "中国电信",
            "summary": "政企数字化方案", "source": "library", "cover": cover_data_url()}]}
        h.mount(confirm_detail(stage1, "s1b", panel=panel, draft=sent[0]["draft"]))
        page.wait_for_selector("[data-ppt-master-dsh-template]")
        page.wait_for_function("document.querySelector('.ppt-master-dsh-gallery img').naturalWidth > 0")
        ok(page.locator(".ppt-master-dsh-gallery img").first.evaluate("img => img.naturalWidth") == 800, "a cover renders")
        page.click(f"[data-ppt-master-dsh-template='{key}']")
        ok(page.get_attribute(f"[data-ppt-master-dsh-template='{key}']", "aria-pressed") == "true", "the tile is selected")
        page.click(".ppt-master-dsh .ppt-master-dsh-btn-primary")
        sent = h.answers()
        ok(sent[0]["action"] == "back", "back closes the gallery")
        ok(sent[0]["draft"]["template"]["selection_keys"] == [key], "and carries the choice")

        h.mount(confirm_detail(stage1, "s1c", draft=sent[0]["draft"]))
        page.wait_for_selector("[data-ppt-master-dsh-selected-kind='deck'] .ppt-master-dsh-badge")
        page.click(".ppt-master-dsh-foot .ppt-master-dsh-btn-primary")
        sent = h.answers()
        selection = sent[0]["selection"]
        ok(sent[0]["nonce"] == "s1c" and sent[0]["action"] == "submit", "submits on the card's nonce")
        ok(selection["template"] == {"mode": "templates", "selection_keys": [key]}, "template choice")
        ok(selection["prose"] == {core["key"]: "先做试点再推广"}, "only edited prose is sent")
        ok(selection["canvas"] == "ppt169", "canvas default")

        h.mount(confirm_detail(stage1, "s1d"))
        page.click(".ppt-master-dsh-h .ppt-master-dsh-btn")
        ok(h.answers() == [{"nonce": "s1d", "action": "later"}], "later releases the turn")

        h.mount(confirm_detail(stage1, "s1e", error="Choose at most one workspace per kind."))
        ok("at most one workspace" in page.locator(".ppt-master-dsh-note-error").inner_text(), "a server refusal is shown")
        h.mount(confirm_detail(stage1, "s1f", projectionOk=False, projectionError="legacy"))
        ok(page.locator(".ppt-master-dsh-foot .ppt-master-dsh-btn-primary").is_disabled(), "a legacy recommendation cannot submit")

        # ---- Stage 2 -------------------------------------------------------
        model = stage2_view["model"]
        labels = model["labels"]
        h.mount(confirm_detail(stage2_view, "s2a"))
        page.wait_for_selector("[data-ppt-master-dsh-direction]")
        ok(page.get_attribute("[data-ppt-master-dsh-direction='1']", "aria-pressed") == "true", "recommended direction is applied first")
        ok("推荐" in page.locator("[data-ppt-master-dsh-direction='1']").inner_text(), "with the page's badge")
        page.click("[data-ppt-master-dsh-direction='2']")
        page.fill("#ppt-master-dsh-page-count", "10")
        split = next(o["label"] for o in model["production"]["generation_mode"]["options"] if o["id"] == "split")
        depths = {o["id"]: o["label"] for o in model["production"]["design_spec_depth"]["options"]}
        brief, complete = depths["brief"], depths["complete"]
        page.click(f".ppt-master-dsh-option:has-text('{split}')")
        ok(page.locator(".ppt-master-dsh .ppt-master-dsh-hint:has-text('" + labels["design_spec_depth_locked"][:6] + "')").count() == 1,
           "split mode explains the locked depth")
        ok(page.locator(f".ppt-master-dsh-option:has-text('{brief}')").is_disabled(), "brief is locked out under split")
        page.click(".ppt-master-dsh-foot .ppt-master-dsh-btn-primary")
        sent = h.answers()
        selection = sent[0]["selection"]
        ok(sent[0]["nonce"] == "s2a" and selection["direction"] == 2, "chosen direction")
        ok(selection["page_count"] == "10" and selection["generation_mode"] == "split", "production choices")
        ok(selection["design_spec_depth"] == "complete", "depth follows split")
        ok(selection["image_usage"] == ["ai", "provided"] and selection["image_ai_path"] == "auto", "image defaults")

        none = next(o["label"] for o in model["image"]["options"] if o["id"] == "none")
        h.mount(confirm_detail(stage2_view, "s2b"))
        page.click(f".ppt-master-dsh-chip:has-text('{none}')")
        page.click(".ppt-master-dsh-foot .ppt-master-dsh-btn-primary")
        selection = h.answers()[0]["selection"]
        ok(selection["image_usage"] == ["none"] and "image_ai_path" not in selection, "no images is exclusive")

        # ---- Preview -------------------------------------------------------
        preview = {
            "v": 1, "view": "preview", "nonce": "p1", "lang": "zh",
            "session": {"id": "s1", "cwd": "/w"}, "project": "/w/projects/demo", "projectName": "demo",
            "preview": {"slides": slides, "failed": [{"file": "P04.svg", "error": "XML parse error"}],
                        "total": 4, "requested": "all", "budget_s": 0,
                        "delivered": {"path": "/w/projects/demo/exports/deck.pptx",
                                      "openable": "projects/demo/exports/deck.pptx"}},
        }
        h.mount(preview)
        page.wait_for_selector(".ppt-master-dsh-thumb img")
        ok(page.locator(".ppt-master-dsh-thumb").count() == 3, "one thumbnail per rendered page")
        page.wait_for_function("document.querySelector('.ppt-master-dsh-thumb img').naturalWidth > 0")
        ok(page.locator(".ppt-master-dsh-thumb img").first.evaluate("img => img.naturalWidth") == 1280,
           "a self-contained SVG renders through a Blob URL")
        ok("P04.svg" in page.locator(".ppt-master-dsh-note-warn").first.inner_text(), "broken pages are listed")
        page.click(".ppt-master-dsh-thumb >> nth=1")
        ok(page.get_attribute(".ppt-master-dsh-thumb >> nth=1", "aria-pressed") == "true", "a thumbnail can be enlarged")
        page.click(".ppt-master-dsh-stage .ppt-master-dsh-btn")
        page.click(".ppt-master-dsh-stage .ppt-master-dsh-btn-primary")
        opened = h.opened()
        ok(opened == ["dsh-resource://file/session/s1/projects/demo/.preview/live/P02.svg",
                      "dsh-resource://file/session/s1/projects/demo/exports/deck.pptx"], opened)

        page.click("button:has-text('添加一条修改')")
        page.select_option(".ppt-master-dsh-req select", "3")
        page.fill(".ppt-master-dsh-req textarea", "标题再大一点")
        page.click(".ppt-master-dsh-foot button:has-text('提交修改要求')")
        sent = h.answers()
        ok(sent[0]["action"] == "revise" and sent[0]["nonce"] == "p1", "sends change requests")
        ok(sent[0]["requests"] == [{"index": 3, "file": "P03.svg", "text": "标题再大一点"}], sent)

        ok(page.locator("[data-ppt-master-dsh-approve]").is_disabled(), "broken pages block approval")
        h.mount({**preview, "nonce": "p2", "preview": {**preview["preview"], "failed": []}})
        ok(page.locator(".ppt-master-dsh-foot button:has-text('提交修改要求')").is_disabled(), "no empty revision")
        page.click("[data-ppt-master-dsh-approve]")
        ok(h.answers() == [{"nonce": "p2", "action": "approve"}], "approve")

        h.mount({**preview, "nonce": "p3", "preview": {**preview["preview"], "budget_s": 90}})
        # A remount commits asynchronously; wait for the new card's own text.
        page.locator(".ppt-master-dsh-h p", has_text="90").wait_for()
        ok("90 秒内没有回应会自动继续" in page.locator(".ppt-master-dsh-h p").inner_text(), "the budget is stated")
        page.click(".ppt-master-dsh-h .ppt-master-dsh-btn")
        ok(h.answers() == [{"nonce": "p3", "action": "later"}], "preview later")

    return checks


def main() -> int:
    subprocess.run(["node", "build.mjs"], cwd=PLUGIN, check=True, capture_output=True)
    subprocess.run(["node", str(HERE / "build-harness.mjs")], cwd=PLUGIN, check=True, capture_output=True)
    from playwright.sync_api import sync_playwright

    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="chrome")
        except Exception:
            browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 760, "height": 1200})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        try:
            checks = run(page)
        finally:
            browser.close()
    if errors:
        raise SystemExit(f"page errors: {errors}")
    print(f"cards_test: {checks} checks passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
