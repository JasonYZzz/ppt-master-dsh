#!/usr/bin/env python3
"""
Browser regression for the ppt-master-dsh cards.

Builds the harness page, loads the built client.js in Chrome through
Playwright, mounts the cards with real view models from the skill's
command entry, and drives them the way a user would: real clicks, real
typing, real key presses. Every answer is read back from what the card sent.

Locators use roles and accessible names wherever the name matters, so a
button that lost its name fails here before it reaches a screen reader.

Usage:
    python3 cards_test.py

Dependencies:
    host/dsh/node_modules (npm install), a Python with Playwright and the
    skill's requirements, and Chrome or a Playwright Chromium.
"""

from __future__ import annotations

import base64
import json
import re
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


# Canonical recommendation shapes (see docs/tools/confirm_ui.md).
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
    """Include an explicit base style and two older prose-only recommendations."""
    palettes = [
        {"background": "#FFFFFF", "secondary_bg": "#F4F6F8", "primary": "#1A3A6B",
         "accent": "#E8A317", "secondary_accent": "#4A7BB5", "body_text": "#1D2430"},
        {"background": "#0F172A", "secondary_bg": "#1E293B", "primary": "#F8FAFC",
         "accent": "#38BDF8", "secondary_accent": "#A78BFA", "body_text": "#E2E8F0"},
        {"background": "#FAFAF7", "secondary_bg": "#EFEFEA", "primary": "#111111",
         "accent": "#FF4D00", "secondary_accent": "#111111", "body_text": "#222222"},
    ]
    fonts = [("Georgia, serif", "Georgia, serif", 20), ("Helvetica, Arial, sans-serif", "Helvetica, Arial, sans-serif", 24),
             ("Helvetica, Arial, sans-serif", "Helvetica, Arial, sans-serif", 30)]
    return {
        "id": f"direction-{index + 1}", "name": ["稳妥专业", "清晰有力", "大胆简洁"][index],
        "note": f"方案 {index + 1} 的摘要",
        "mode": "custom", "mode_behavior": f"金字塔基底，{index + 1} 道结论闸门。",
        "visual_style": "custom", "visual_style_behavior": ["由 editorial 负责文字。", "以 dark-tech 为唯一基底", "以swiss-minimal为基底"][index],
        **({"base_visual_style": "ink-wash"} if index == 0 else {}),
        "icons": "tabler-outline",
        "color": {"name": "冷静专业", "palette": palettes[index]},
        "typography": {
            "name": "微软雅黑 + Arial",
            "heading": {"primary": "Microsoft YaHei", "english": "Arial", "css": fonts[index][0]},
            "body": {"primary": "Microsoft YaHei", "english": "Arial", "css": fonts[index][1]},
            "body_size": fonts[index][2]},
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
    for position, slide in enumerate(slides):
        slide["index"] = position + 1
        slide["mtime"] = 1000 + position
    assert all(slide["svg"] and slide["openable"] for slide in slides), slides
    return stage1, stage2_view, slides


class Harness:
    def __init__(self, page) -> None:
        self.page = page
        page.goto((HERE / "harness.html").resolve().as_uri())
        self.ready()

    def ready(self) -> None:
        self.page.wait_for_function("window.__harness && window.__harness.ready", timeout=20000)

    def mount(self, detail: dict) -> None:
        """Mount a card and wait until that very card (its nonce) is on screen, so
        no assertion ever lands on the card it replaces."""
        self.page.evaluate("detail => window.__harness.mount(detail)", detail)
        self.page.wait_for_selector(f"[data-ppt-master-dsh-nonce='{detail['nonce']}']")

    def answers(self) -> list:
        """The envelopes the cards sent, unwrapped from the question answer payload."""
        payloads = self.page.evaluate("() => window.__harness.answers.splice(0)")
        return [json.loads(payload["answers"][0]["custom"]) for payload in payloads]

    def opened(self) -> list:
        return self.page.evaluate("() => window.__harness.opened.splice(0)")

    def service(self, **changes) -> None:
        self.page.evaluate("changes => Object.assign(window.__harness.services, changes)", changes)


def confirm_detail(view: dict, nonce: str, **extra) -> dict:
    detail = {
        "v": 1, "view": "confirm", "nonce": nonce, "lang": view["lang"],
        "session": {"id": "s1", "cwd": "/w"}, "project": "/w/projects/demo",
        "projectName": view["project_name"], "stage": view["stage"], "model": view["model"],
        "revision": view.get("revision"), "draft": {}, "panel": None, "error": None, "errorKind": None,
        "focus": None, "restored": None,
        "projectionOk": view["projection_ok"], "projectionError": view["projection_error"],
    }
    detail.update(extra)
    return detail


def preview_detail(nonce: str, slides: list, purpose: str = "final", focus: str | None = None, **preview_extra) -> dict:
    preview = {
        "purpose": purpose, "slides": slides, "failed": [], "more": False, "total": len(slides),
        "requested": "all", "budget_s": 0, "delivered": None, "draft": None, "error": None, "errorKind": None,
        "batch": {"from": 1, "to": len(slides), "of": len(slides)},
        "signature": [{"index": s["index"], "file": s["file"], "mtime": s.get("mtime")} for s in slides],
    }
    preview.update(preview_extra)
    return {
        "v": 1, "view": "preview", "nonce": nonce, "lang": "zh",
        "session": {"id": "s1", "cwd": "/w"}, "project": "/w/projects/demo", "projectName": "demo",
        "focus": focus, "preview": preview,
    }


class Checks:
    def __init__(self) -> None:
        self.count = 0

    def ok(self, condition, message: str) -> None:
        assert condition, message
        self.count += 1


# --- WCAG contrast -------------------------------------------------------------

def _rgb(color: str) -> tuple[float, float, float, float]:
    """Parse a computed CSS color into (r, g, b, a) with 0-255 channels."""
    m = re.match(r"rgba?\(([^)]+)\)", color)
    if m:
        parts = [float(p) for p in m.group(1).split(",")]
        return parts[0], parts[1], parts[2], parts[3] if len(parts) > 3 else 1.0
    m = re.match(r"color\(srgb ([^)]+)\)", color)
    if m:
        parts = m.group(1).split("/")
        r, g, b = (float(v) * 255 for v in parts[0].split())
        return r, g, b, float(parts[1]) if len(parts) > 1 else 1.0
    raise AssertionError(f"unexpected color {color!r}")


def _luminance(rgb) -> float:
    channels = []
    for value in rgb[:3]:
        s = value / 255
        channels.append(s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]


def contrast(fg, bg) -> float:
    a, b = _luminance(fg), _luminance(bg)
    light, dark = max(a, b), min(a, b)
    return (light + 0.05) / (dark + 0.05)


def composite(top, alpha: float, under) -> tuple:
    return tuple(top[i] * alpha + under[i] * (1 - alpha) for i in range(3))


def colors_of(page, selector: str, pseudo: str | None = None) -> dict:
    return page.evaluate("""([selector, pseudo]) => {
        const node = document.querySelector(selector);
        if (!node) return null;
        const style = getComputedStyle(node, pseudo || undefined);
        return {color: style.color, background: style.backgroundColor, border: style.borderTopColor,
            outline: style.outlineColor, opacity: style.opacity};
    }""", [selector, pseudo])


# --- the checks ----------------------------------------------------------------

def protocol_checks(page, h: Harness, c: Checks) -> None:
    c.ok(page.evaluate("window.__harness.select({kind:'question', questions:[{id:'db-ppt:1', detail:'{\"view\":'}]})") is False,
         "the chain declines another plugin's question")
    foreign = {"kind": "question", "questions": [{"id": "ppt-master-dsh:x:c:n", "detail": "plain markdown"}]}
    c.ok(page.evaluate("p => window.__harness.select(p)", foreign) is False, "declines a non-envelope detail")
    ours = {"kind": "question", "questions": [{"id": "ppt-master-dsh:x:c:n", "detail": '{"v":1,"nonce":"n"}'}]}
    c.ok(page.evaluate("p => window.__harness.select(p)", ours) is True, "selects its own envelope")
    c.ok(page.evaluate("window.__harness.inject()") == ["slots", "sidebarRight"], "client inject list")


def stage1_checks(page, h: Harness, c: Checks, stage1: dict, panel_item: dict) -> None:
    labels = stage1["model"]["labels"]
    core = stage1["model"]["prose"][3]
    h.mount(confirm_detail(stage1, "s1a"))
    page.wait_for_selector("[data-ppt-master-dsh-stage='1']")
    card = page.locator(".ppt-master-dsh")
    c.ok(page.locator(".ppt-master-dsh-h h2").inner_text() == "这份稿要达成什么目标？", "the title is the task, not the stage name")
    c.ok(page.locator(".ppt-master-dsh-kicker").inner_text() == labels["stage_anchors"], "the stage label stays as a kicker")
    c.ok(page.locator(".ppt-master-dsh-prose, [id^='ppt-master-dsh-prose-']").count() == 7, "all seven fields exist")
    visible = page.locator("#ppt-master-dsh-prose-core_message").is_visible()
    c.ok(visible and page.input_value(f"#ppt-master-dsh-prose-{core['key']}") == core["value"], "the core fields are prefilled and open")
    details = page.locator(".ppt-master-dsh-details")
    c.ok(details.count() == 1 and details.get_attribute("open") is None, "the remaining settings start folded")
    c.ok(page.locator("#ppt-master-dsh-prose-audience_outcome").input_value() == stage1["model"]["prose"][2]["value"],
         "a folded field keeps its recommended value")
    bar = page.locator(".ppt-master-dsh-bar .ppt-master-dsh-btn-primary")
    c.ok(bar.inner_text().strip() == "确认需求", "the primary action confirms the brief and template")
    c.ok(_on_screen(page, ".ppt-master-dsh-bar .ppt-master-dsh-btn-primary"), "the primary action is on the first screen")

    page.fill(f"#ppt-master-dsh-prose-{core['key']}", "先做试点再推广")
    c.ok("已修改 1 项" in page.locator(".ppt-master-dsh-bar-status").inner_text(), "the bar counts the edits")
    c.ok(page.locator("[data-featured-key], .ppt-master-dsh-style-grid img").count() == 0,
         "the brief starts on recommendations, with templates closed")
    c.ok("三套设计方案" in card.inner_text(), "the brief explains the next decision")
    page.locator("[data-project-mode]").click()
    featured = stage1["model"]["template"]["featured"]
    center = page.locator("[data-center=true]")
    center.focus()
    page.keyboard.press("End")
    c.ok(center.get_attribute("data-featured-key") == featured[-1]["key"], "keyboard browsing centers the actual candidate")
    c.ok("自由设计" in page.locator("[data-ppt-master-dsh-template-summary]").inner_text(), "browsing preserves free design")
    page.locator("[data-featured-details]").click()
    c.ok(page.locator(".ppt-master-dsh-detail h3").inner_text() == featured[-1]["label"], "details match the centered template")
    page.keyboard.press("Escape")
    c.ok(focused(page, "a.hasAttribute('data-featured-details')", "back to details"), "closing the preview restores focus")
    page.get_by_role("button", name="选用此模板", exact=True).click()
    c.ok(featured[-1]["label"] in page.locator(".ppt-master-dsh-bar-status").inner_text(), "quick selection updates the draft")
    page.locator("[data-use-free]").click()
    c.ok(focused(page, "a.hasAttribute('data-project-mode')", "back in brief"), "free design returns to the brief")
    page.locator("[data-project-mode]").click()
    page.get_by_role("button", name=re.compile("全部模板")).click()
    sent = h.answers()
    c.ok(sent[0]["action"] == "catalog" and sent[0]["kind"] == "all" and sent[0]["offset"] == 0, "opens the whole catalog")
    c.ok(sent[0]["draft"]["prose"][core["key"]] == "先做试点再推广", "the draft travels with the request")
    draft = sent[0]["draft"]

    key = "library:deck:中国电信"
    panel = {"kind": "deck", "query": "", "offset": 0, "limit": 12, "total": 1, "items": [panel_item]}
    h.mount(confirm_detail(stage1, "s1b", panel=panel, draft=draft))
    page.wait_for_selector("[data-ppt-master-dsh-template]")
    page.wait_for_function("document.querySelector('.ppt-master-dsh-gallery img')?.naturalWidth > 0")
    c.ok(page.locator(".ppt-master-dsh-gallery img").first.evaluate("img => img.naturalWidth") == 800, "a cover renders")
    c.ok(page.locator("[data-ppt-master-dsh-kind-select] option").all_text_contents() ==
         ["全部", "品牌规范", "风格模板", "页面版式", "整套模板"], "the category selector lists the available kinds")
    tile = page.locator(f"[data-ppt-master-dsh-template='{key}']")
    c.ok("整套模板" in tile.inner_text() and "Deck" not in tile.inner_text(), "a tile names its kind's purpose")
    tile.click()
    c.ok(page.locator(".ppt-master-dsh-h h2").inner_text() == "模板预览", "clicking a tile opens its preview")
    page.keyboard.press("Escape")
    c.ok(focused(page, "a.hasAttribute('data-ppt-master-dsh-template')", "back to tile"), "preview returns focus to the tile")
    c.ok(tile.get_attribute("data-selected") == "false", "preview alone leaves the template unselected")
    tile.click()
    page.locator("[data-choose-template]").click()
    c.ok(page.get_attribute(f"[data-ppt-master-dsh-template='{key}']", "data-selected") == "true", "the tile is selected")
    c.ok(opacity_settles(page, f"[data-ppt-master-dsh-template='{key}'] .ppt-master-dsh-check"), "and shows its check")
    c.ok("已选：中国电信" in page.locator(".ppt-master-dsh-bar-status").inner_text(), "the bar names what is selected")
    page.get_by_role("button", name="使用所选模板").click()
    sent = h.answers()
    c.ok(sent[0]["action"] == "back", "use returns to the card")
    c.ok(sent[0]["draft"]["template"]["selection_keys"] == [key], "and carries the choice")
    picked = sent[0]["draft"]

    h.mount(confirm_detail(stage1, "s1c", panel=panel, draft=picked))
    page.wait_for_selector("[data-ppt-master-dsh-template]")
    page.get_by_role("button", name="取消").click()
    c.ok(h.answers() == [{"nonce": "s1c", "action": "back", "restore": True, "draft": picked}], "cancel asks for the entry selection back")

    page.evaluate("document.body.style.setProperty('--card', '360px')")
    h.mount(confirm_detail(stage1, "s1d", panel=panel, draft=picked))
    page.wait_for_selector("[data-ppt-master-dsh-template]")
    c.ok(page.locator("[data-ppt-master-dsh-kind-select]").is_visible(),
         "the category selector fits a narrow gallery")
    page.select_option("[data-ppt-master-dsh-kind-select]", "style")
    c.ok(h.answers()[0]["kind"] == "style", "the selector still filters")
    page.evaluate("document.body.style.removeProperty('--card')")

    h.mount(confirm_detail(stage1, "s1e", panel={**panel, "query": "zzz", "items": [], "total": 0}, draft=picked))
    page.wait_for_selector("[data-ppt-master-dsh-clear-search]")
    c.ok("没有匹配" in page.locator(".ppt-master-dsh-note").inner_text(), "no match says so")
    page.get_by_role("button", name="清除搜索").click()
    c.ok(h.answers()[0]["query"] == "" and h.answers() == [], "clearing the search asks for the unfiltered page")

    matched = {**panel, "query": "电信"}
    h.mount(confirm_detail(stage1, "s1-query", panel=matched, draft=picked))
    page.get_by_role("searchbox").fill("")
    page.get_by_role("searchbox").press("Enter")
    c.ok(h.answers()[0]["query"] == "", "clearing a successful search restores the first page")
    h.mount(confirm_detail(stage1, "s1-kind", panel=matched, draft=picked))
    page.select_option("[data-ppt-master-dsh-kind-select]", "brand")
    c.ok(h.answers()[0]["query"] == "电信", "changing category retains the submitted term")

    h.mount(confirm_detail(stage1, "s1-old-empty", draft={**picked, "template": {"mode": "templates", "selection_keys": []}}))
    page.get_by_role("button", name="确认需求").click()
    c.ok(not h.answers() and page.locator("[data-ppt-master-dsh-template-error]").is_visible(),
         "legacy empty template mode is recoverable and cannot submit")
    page.locator("[data-use-free]").click()
    page.get_by_role("button", name="确认需求").click()
    c.ok(h.answers()[0]["selection"]["template"] == {"mode": "free_design", "selection_keys": []},
         "an explicit but empty template request can switch to free design")
    brand_key = "library:brand:old"
    with_brand = {**picked, "template": {"mode": "templates", "selection_keys": [brand_key, key],
                                         "labels": {brand_key: "Original brand", key: "中国电信"}}}
    new_brand = {**panel_item, "key": "library:brand:new", "label": "New brand", "kind": "brand"}
    h.mount(confirm_detail(stage1, "s1-replace", panel={**panel, "kind": "brand", "items": [new_brand]}, draft=with_brand))
    page.locator("[data-ppt-master-dsh-template='library:brand:new']").click()
    c.ok("Original brand" in page.locator(".ppt-master-dsh-detail").inner_text(), "preview names the item it will replace")
    page.locator("[data-choose-template]").click()
    page.get_by_role("button", name="使用所选模板").click()
    c.ok(h.answers()[0]["draft"]["template"]["selection_keys"] == [key, new_brand["key"]],
         "replacing one category preserves the other category")
    h.mount(confirm_detail(stage1, "s1-remove", draft=picked))
    page.get_by_role("button", name="移除 · 整套模板").click()
    page.get_by_role("button", name="确认需求").click()
    c.ok(h.answers()[0]["selection"]["template"] == {"mode": "free_design", "selection_keys": []},
         "removing the last template submits a valid free-design receipt")

    h.mount(confirm_detail(stage1, "s1f", draft=picked, focus="template:deck"))
    page.wait_for_selector("[data-ppt-master-dsh-selected-kind='deck'] strong")
    c.ok("中国电信" in page.locator("[data-ppt-master-dsh-selected-kind='deck']").inner_text(), "the choice is visible after returning")
    c.ok(focused(page, "a.hasAttribute('data-project-mode')", "focus lands on the template row the user left"),
         "focus lands on the template row the user left")
    page.get_by_role("button", name="确认需求").click()
    sent = h.answers()
    selection = sent[0]["selection"]
    c.ok(sent[0]["nonce"] == "s1f" and sent[0]["action"] == "submit", "submits on the card's nonce")
    c.ok(selection["template"] == {"mode": "templates", "selection_keys": [key]}, "template choice")
    c.ok(selection["prose"] == {core["key"]: "先做试点再推广"}, "only edited prose is sent")
    c.ok(selection["canvas"] == "ppt169", "canvas default")
    c.ok(not selection.get("preferred_visual_style"), "project browsing never sets a visual style")

    h.mount(confirm_detail(stage1, "s1g", draft=picked))
    page.get_by_role("button", name="保存并稍后继续").click()
    sent = h.answers()
    c.ok(sent[0]["action"] == "save" and sent[0]["draft"]["template"]["selection_keys"] == [key],
         "保存并稍后继续 sends the typed fields to be written into the project")

    h.mount(confirm_detail(stage1, "s1h", draft=picked, error="草稿没有保存成功，填写的内容还在卡片上。可以重试，或选择不保存、稍后继续。", errorKind="save_failed"))
    c.ok("没有保存成功" in page.locator("[data-ppt-master-dsh-error]").inner_text(), "a failed save is explained next to the action")
    c.ok(_on_screen(page, "[data-ppt-master-dsh-error]"), "without scrolling up")
    page.get_by_role("button", name="不保存，稍后继续").click()
    c.ok(h.answers() == [{"nonce": "s1h", "action": "later", "draft": picked}], "the user can still leave without saving")

    restored = {"edited": ["prose.audience"], "changed": ["prose.core_message"], "conflicts": [], "changedRecommendation": True}
    h.mount(confirm_detail(stage1, "s1i", draft={**picked, "prose": {**picked["prose"], "audience": "一线团队"}}, restored=restored, focus="resume"))
    banner = page.locator("[data-ppt-master-dsh-restored]")
    c.ok("已恢复你上次填写的内容" in banner.inner_text() and "受众" in banner.inner_text(), "a restored draft says what came back")
    c.ok("推荐在你保存草稿后有更新" in banner.inner_text() and "核心结论" in banner.inner_text(), "and what moved since")
    c.ok("请核对" not in banner.inner_text(), "an untouched field is not a conflict")
    c.ok(focused(page, "a.closest('[data-ppt-master-dsh-restored]') !== null", "focus lands on the restored draft"), "focus lands on the restored draft")
    conflict = confirm_detail(stage1, "s1j", draft={**picked, "prose": {**picked["prose"], "audience": "一线团队"}},
                              restored={**restored, "conflicts": ["prose.audience"], "changed": ["prose.audience"]}, focus="resume")
    h.mount(conflict)
    c.ok("请核对" in page.locator("[data-ppt-master-dsh-restored]").inner_text() and "受众" in page.locator("[data-ppt-master-dsh-restored]").inner_text(),
         "an edited field whose recommendation moved is named for checking")

    h.mount(confirm_detail(stage1, "s1k", draft=picked, error="Choose at most one workspace per kind.", errorKind="rejected"))
    c.ok("at most one workspace" in page.locator("[data-ppt-master-dsh-template-error]").inner_text(), "a template refusal lands on the template block")
    h.mount(confirm_detail(stage1, "s1l", draft=picked, error="selection.prose.core_message must be a string", errorKind="rejected"))
    c.ok("must be a string" in page.locator("[data-ppt-master-dsh-error]").inner_text(), "any other refusal lands next to the action")
    h.mount(confirm_detail(stage1, "s1m", projectionOk=False, projectionError="legacy"))
    c.ok(page.locator(".ppt-master-dsh-bar .ppt-master-dsh-btn-primary").is_disabled(), "a legacy recommendation cannot submit")

    quick_model = {**stage1["model"], "template": {**stage1["model"]["template"], "featured": [
        panel_item, {**new_brand, "cover": None},
    ]}}
    h.mount(confirm_detail(stage1, "s1-style-reset", draft={**with_brand, "preferred_visual_style": "ink-wash"}))
    page.get_by_role("button", name="跟随方案", exact=True).click()
    page.get_by_role("button", name="确认需求").click()
    cleared = h.answers()[0]["selection"]
    c.ok(not cleared.get("preferred_visual_style") and cleared["template"]["selection_keys"] == [brand_key, key],
         "resetting the aesthetic preserves both project template selections")
    h.mount(confirm_detail(stage1, "s1-short", model=quick_model, focus="quick-open:" + new_brand["key"], draft=with_brand))
    c.ok(page.locator("[data-featured-key]").count() == 2 and
         "暂无封面" in page.locator("[data-center=true]").inner_text(), "two actual candidates, with an honest missing-cover state")
    c.ok("Original brand" in page.locator(".ppt-master-dsh-basis-info").inner_text(), "quick pick identifies the replaced brand")
    page.get_by_role("button", name="选用此模板", exact=True).click()
    c.ok("中国电信" in page.locator(".ppt-master-dsh-bar-status").inner_text(), "quick replacement keeps the other category")
    page.keyboard.press("Escape")
    h.mount(confirm_detail(stage1, "s1-none", model={**quick_model, "template": {**quick_model["template"], "featured": []}}, focus="quick-open:"))
    c.ok(page.locator("[data-featured-key]").count() == 0 and page.get_by_role("button", name="确认需求").is_visible(),
         "empty catalog keeps a return path")


def stage2_checks(page, h: Harness, c: Checks, stage2_view: dict) -> None:
    model = stage2_view["model"]
    labels = model["labels"]
    h.mount(confirm_detail(stage2_view, "s2a"))
    directions = page.locator("[data-ppt-master-dsh-direction]")
    c.ok(directions.count() == 3 and all(item.is_visible() for item in directions.all()), "three directions open immediately")
    c.ok(not page.get_by_role("button", name="像素风", exact=True).is_visible(), "style adjustments start folded")
    fan = page.locator(".ppt-master-dsh-cover-fan")
    sample = fan.locator("[data-center=true] img")
    info = page.locator(".ppt-master-dsh-direction-info")
    styles = {entry["id"]: entry for entry in model["visual_styles"] if entry["cover"]}
    c.ok(model["directions"]["candidates"][1]["note"] in info.inner_text(), "the active rationale is visible")
    c.ok(fan.locator("img").count() == 3 and sample.get_attribute("src") == styles["dark-tech"]["cover"],
         "the default is the original cover named in the behavior")
    page.get_by_role("button", name="上一个方案").click()
    c.ok(sample.get_attribute("src") == styles["ink-wash"]["cover"], "explicit base wins over prose")
    page.get_by_role("button", name="下一个方案").click()
    gallery = page.get_by_role("button", name=re.compile("全部风格"))
    gallery.click()
    modal = page.locator(".ppt-master-dsh-style-dialog[open]")
    c.ok(modal.locator("button[aria-pressed=true] img").get_attribute("src") == sample.get_attribute("src"),
         "the default cover is checked when the gallery opens")
    c.ok(modal.locator("img").count() == len(styles), "the gallery offers every preset")
    page.get_by_role("button", name="像素风", exact=True).click()
    page.get_by_role("button", name="生成并使用", exact=True).click()
    page.get_by_label("目标页", exact=True).fill("4")
    page.wait_for_selector("[data-ppt-master-dsh-direction]")
    c.ok(page.locator(".ppt-master-dsh-h h2").inner_text() == "用什么方式呈现？", "stage 2 asks its own question")
    c.ok(not modal.count() and sample.get_attribute("src") == styles["pixel-art"]["cover"],
         "selecting closes the dialog and replaces the center cover")
    c.ok("像素风" in page.locator(".ppt-master-dsh-bar-status").inner_text(), "footer follows style")
    directions.nth(1).click()
    c.ok(sample.get_attribute("src") == styles["pixel-art"]["cover"], "reselecting the current direction keeps edits")
    c.ok(page.get_attribute("[data-ppt-master-dsh-direction='1']", "aria-checked") == "true", "recommended direction is applied first")
    c.ok("推荐" in page.locator("[data-ppt-master-dsh-direction='1']").inner_text(), "with the page's badge")
    c.ok(opacity_settles(page, "[data-ppt-master-dsh-direction='1'] .ppt-master-dsh-check"), "and a check")
    c.ok("恢复原方案" not in page.locator(".ppt-master-dsh").inner_text(), "the card no longer offers a control it does not have")
    c.ok(page.locator("#ppt-master-dsh-page-count").is_visible(), "page count is on the first screen")
    c.ok(page.locator(".ppt-master-dsh-options [role=radio]").count() > 0 and page.locator(".ppt-master-dsh-options").first.is_visible(),
         "reading mode follows the directions")
    c.ok(page.locator(".ppt-master-dsh-details").count() == 1 and not page.locator("#ppt-master-dsh-image-notes").is_visible(),
         "production options start folded")
    c.ok(_on_screen(page, ".ppt-master-dsh-bar .ppt-master-dsh-btn-primary"), "the primary action is on the first screen")
    c.ok(page.locator(".ppt-master-dsh-bar .ppt-master-dsh-btn-primary").inner_text().strip() == "确认方案并开始制作", "it names what happens next")

    # Keyboard: arrows move the direction and the focus with them.
    page.get_by_role("radio", name=re.compile("清晰有力")).focus()
    page.keyboard.press("ArrowRight")
    c.ok(page.get_attribute("[data-ppt-master-dsh-direction='2']", "aria-checked") == "true", "arrow key chooses the next direction")
    c.ok(sample.get_attribute("src") == styles["swiss-minimal"]["cover"], "switching restores the new direction artwork")
    c.ok("推荐" in directions.nth(1).inner_text() and "推荐" not in directions.nth(2).inner_text(),
         "the recommendation stays fixed")
    c.ok(page.evaluate("() => document.activeElement.dataset.pptMasterDshDirection") == "2", "focus follows the choice")
    page.get_by_role("radio", name=re.compile("大胆简洁")).focus()
    page.keyboard.press("ArrowDown")
    c.ok(page.get_attribute("[data-ppt-master-dsh-direction='0']", "aria-checked") == "true", "the group wraps")

    c.ok(sample.get_attribute("src") == styles["ink-wash"]["cover"], "wrapping restores the first cover")
    page.fill("#ppt-master-dsh-page-count", "10")
    page.locator(".ppt-master-dsh-summary").last.click()
    c.ok(page.locator("#ppt-master-dsh-image-notes").is_visible(), "the folded group opens")
    c.ok(page.input_value("#ppt-master-dsh-page-count") == "10", "folding and unfolding keep what was typed")
    split = next(o["label"] for o in model["production"]["generation_mode"]["options"] if o["id"] == "split")
    depths = {o["id"]: o["label"] for o in model["production"]["design_spec_depth"]["options"]}
    brief, complete = depths["brief"], depths["complete"]
    page.get_by_role("radio", name=re.compile(split)).click()
    c.ok(page.locator("[data-ppt-master-dsh-split-note]").count() == 1 and "先完成规划" in page.locator("[data-ppt-master-dsh-split-note]").inner_text(),
         "split mode says planning comes first")
    c.ok(page.locator(".ppt-master-dsh-bar .ppt-master-dsh-btn-primary").inner_text().strip() == "确认方案并开始规划",
         "and the action says so too")
    c.ok(page.get_by_role("radio", name=re.compile(brief)).is_disabled(), "brief is locked out under split")
    page.get_by_role("button", name="确认方案并开始规划").click()
    sent = h.answers()
    selection = sent[0]["selection"]
    c.ok(sent[0]["nonce"] == "s2a" and selection["direction"] == 0, "chosen direction")
    c.ok(selection["visual_style_override"] == "" and "palette_source" not in selection,
         "the old style and its palette are cleared in the submission")
    c.ok(selection["ai_requirement"] == "required" and selection["required_assets"][0]["page"] == 4,
         "required image page survives submission")
    c.ok(selection["page_count"] == "10" and selection["generation_mode"] == "split", "production choices")
    c.ok(selection["design_spec_depth"] == "complete", "depth follows split")
    c.ok(set(selection["image_usage"]) == {"ai", "provided"} and selection["image_ai_path"] == "auto", "image defaults")

    none = next(o["label"] for o in model["image"]["options"] if o["id"] == "none")
    h.mount(confirm_detail(stage2_view, "s2b"))
    page.locator(".ppt-master-dsh-summary").last.click()
    page.get_by_role("button", name=none, exact=True).click()
    c.ok(page.get_attribute(f"[data-ppt-master-dsh-option='none']", "aria-pressed") == "true", "a multiple choice keeps pressed state per option")
    page.get_by_role("button", name="确认方案并开始制作").click()
    selection = h.answers()[0]["selection"]
    c.ok(selection["image_usage"] == ["none"] and "image_ai_path" not in selection, "no images is exclusive")

    inherited = {**model, "preferred_visual_style": "ink-wash"}
    h.mount(confirm_detail(stage2_view, "s2-inherited", model=inherited))
    c.ok("水墨" in info.inner_text(),
         "design confirmation opens with the brief's chosen artwork")
    gallery.click()
    page.get_by_role("button", name="玻璃拟态", exact=True).click()
    page.get_by_role("button", name="跟随方案", exact=True).click()
    c.ok(sample.get_attribute("src") == styles["dark-tech"]["cover"], "following restores the original default")
    gallery.click()
    page.get_by_role("button", name="玻璃拟态", exact=True).click()
    page.get_by_role("button", name="确认方案并开始制作").click()
    c.ok(h.answers()[0]["selection"]["visual_style_override"] == "glassmorphism",
         "design confirmation may replace the brief's inherited style")

    h.mount(confirm_detail(stage2_view, "s2-glass"))
    gallery.click()
    page.keyboard.press("Escape")
    c.ok(not modal.count() and sample.get_attribute("src") == styles["dark-tech"]["cover"], "Escape keeps the choice")
    gallery.click()
    page.get_by_role("button", name="玻璃拟态", exact=True).click()
    body = sample.get_attribute("src")
    gallery.click()
    tile = modal.locator("[aria-pressed=true]")
    c.ok(body == tile.locator("img").get_attribute("src"), "selected sample is the original tile image")
    page.get_by_role("button", name="取消", exact=True).click()
    page.get_by_role("button", name="放大样张").click()
    c.ok(page.locator("dialog[open] img").get_attribute("src") == body, "enlargement uses the original preset")
    page.keyboard.press("Escape")
    page.get_by_role("button", name="保留方案配色", exact=True).click()
    c.ok(sample.get_attribute("src") == body, "production palette leaves the preset preview intact")
    page.get_by_role("button", name="样张配色", exact=True).click()
    c.ok(sample.get_attribute("src") == body, "sample color mode restores the original artwork")
    page.get_by_role("button", name="确认方案并开始制作").click()
    selection = h.answers()[0]["selection"]
    c.ok(selection["visual_style_override"] == "glassmorphism" and selection["palette_source"] == "sample"
         and selection["rendering_override"] == "", "the card submits the tile with automatic image pairing")


def preview_checks(page, h: Harness, c: Checks, slides: list) -> None:
    failed = [{"index": 4, "file": "P04.svg", "error": "XML parse error"}]
    h.mount(preview_detail("p1", slides, failed=failed))
    page.wait_for_selector(".ppt-master-dsh-thumb img")
    c.ok(page.locator(".ppt-master-dsh-h h2").inner_text() == "审阅整份演示稿", "the final review is named for what it is")
    c.ok(page.locator(".ppt-master-dsh-kicker").inner_text() == "整稿终审", "with its purpose as kicker")
    c.ok(page.locator(".ppt-master-dsh-thumb").count() == 3, "one thumbnail per rendered page")
    order = page.evaluate("() => ['.ppt-master-dsh-stage', '.ppt-master-dsh-film', '.ppt-master-dsh-requests', '.ppt-master-dsh-bar'].map(s => { const n = document.querySelector(s); return n ? n.getBoundingClientRect().top : -1 })")
    c.ok(order == sorted(order), f"page, thumbnails, requests, then the bar: {order}")
    page.wait_for_function("document.querySelector('.ppt-master-dsh-thumb img')?.naturalWidth > 0")
    c.ok(page.locator(".ppt-master-dsh-thumb img").first.evaluate("img => img.naturalWidth") == 1280, "a self-contained SVG renders through a Blob URL")
    c.ok(page.get_attribute(".ppt-master-dsh-thumb >> nth=0", "role") == "tab" and page.get_attribute(".ppt-master-dsh-thumb >> nth=0", "aria-selected") == "true",
         "thumbnails are tabs")
    c.ok("第 4 页" in page.locator(".ppt-master-dsh-note-warn").first.inner_text(), "a broken page is named by number")
    approve = page.locator("[data-ppt-master-dsh-approve]")
    c.ok(approve.inner_text().strip() == "批准整稿并导出" and approve.is_disabled(), "broken pages block approval")
    c.ok("ppt-master-dsh-btn-primary" in (approve.get_attribute("class") or ""), "and the one primary action is still the approval")

    page.click(".ppt-master-dsh-thumb >> nth=1")
    c.ok(page.get_attribute(".ppt-master-dsh-thumb >> nth=1", "aria-selected") == "true", "a thumbnail can be enlarged")
    page.get_by_role("button", name="在侧栏查看这页 SVG", exact=True).click()
    c.ok(h.opened() == ["dsh-resource://file/session/s1/projects/demo/.preview/live/P02.svg"], "the page button opens this page's SVG")

    # ---- the B1 scenario: a request typed on page 2 stays on page 2 -------------
    c.ok(page.get_by_role("button", name="修改第 2 页").count() == 1, "the add button names the page on screen")
    page.get_by_role("button", name="修改第 2 页").click()
    row = page.locator("[data-ppt-master-dsh-request='0']")
    c.ok(row.locator("select").input_value() == "2", "a new request is bound to the page on screen")
    c.ok(focused(page, "a.tagName === 'TEXTAREA'", "focus moves into the new request"), "focus moves into the new request")
    c.ok(row.get_attribute("aria-label") == "第 2 页的修改", "the request group names its target")
    page.get_by_role("textbox", name="第 2 页的修改要求").fill("请把这一页的标题放大")
    page.click(".ppt-master-dsh-thumb >> nth=2")
    c.ok(page.get_attribute(".ppt-master-dsh-thumb >> nth=2", "aria-selected") == "true", "browsing moves to page 3")
    c.ok(row.locator("select").input_value() == "2" and row.locator("textarea").input_value() == "请把这一页的标题放大",
         "browsing to another page never moves a request")
    c.ok(approve.is_disabled(), "a pending request blocks the approval")
    c.ok("1 条修改待提交" in page.locator(".ppt-master-dsh-bar-status").inner_text()
         and "先提交或删除" in page.locator(".ppt-master-dsh-bar-status").inner_text(), "the bar says why")
    c.ok(approve.get_attribute("aria-describedby") is not None, "and the blocked button points at the reason")
    revise = page.locator("[data-ppt-master-dsh-revise]")
    c.ok("ppt-master-dsh-btn-primary" in (revise.get_attribute("class") or ""), "with a request, sending it is the primary action")
    c.ok(page.locator(".ppt-master-dsh-bar .ppt-master-dsh-btn-primary").count() == 1, "exactly one primary at a time")

    # A double click sends once: the second click lands on a disabled button.
    h.service(answerDelay=400)
    box = revise.bounding_box()
    page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    c.ok(revise.is_disabled() and revise.get_attribute("aria-busy") == "true", "the button is busy after the first click")
    c.ok(revise.inner_text().strip() == "正在提交修改…", "and says what it is doing")
    page.wait_for_function("() => window.__harness.answers.length === 1")
    sent = h.answers()
    c.ok(len(sent) == 1, "a second click during a send changes nothing")
    c.ok(sent[0]["action"] == "revise" and sent[0]["nonce"] == "p1", "sends change requests on the card's nonce")
    c.ok(sent[0]["requests"] == [{"index": 2, "file": "P02.svg", "text": "请把这一页的标题放大"}],
         "B1: typed on page 2, browsed to page 3, sent for page 2 and its file with the words as typed")
    h.service(answerDelay=0)

    # A failed send keeps the words and the target, and the user can try again.
    kept = {"page": 2, "requests": [{"index": 2, "file": "P02.svg", "text": "请把这一页的标题放大"}]}
    h.mount(preview_detail("p1b", slides, failed=failed, draft=kept))
    row = page.locator("[data-ppt-master-dsh-request='0']")
    revise = page.locator("[data-ppt-master-dsh-revise]")
    h.service(answerFail=True)
    revise.click()
    page.wait_for_selector("[data-ppt-master-dsh-view='preview'] [role=alert]")
    c.ok("settlement failed" in page.locator("[data-ppt-master-dsh-view='preview'] [role=alert]").inner_text(), "the failure is visible")
    c.ok(row.locator("textarea").input_value() == "请把这一页的标题放大" and row.locator("select").input_value() == "2", "the words and the target stay")
    c.ok(not revise.is_disabled(), "and the user can try again")
    page.get_by_role("button", name="提交修改要求").click()
    page.wait_for_function("() => window.__harness.answers.length === 1")
    sent = h.answers()
    c.ok(sent[0]["requests"] == [{"index": 2, "file": "P02.svg", "text": "请把这一页的标题放大"}], "the retry sends the same request")

    # ---- whole deck, removal, save, restore ------------------------------------
    h.mount(preview_detail("p2", slides))
    page.get_by_role("button", name="修改第 1 页").click()
    page.locator("[data-ppt-master-dsh-request='0'] select").select_option("")
    page.get_by_role("textbox", name="整份稿子的修改要求").fill("配色再暖一点")
    page.get_by_role("button", name="提交修改要求").click()
    c.ok(h.answers()[0]["requests"] == [{"index": None, "file": None, "text": "配色再暖一点"}], "an explicit whole-deck request still passes")

    h.mount(preview_detail("p3", slides))
    add = page.get_by_role("button", name="修改第 1 页")
    add.click()
    page.get_by_role("button", name="删除这条修改").click()
    c.ok(page.locator("[data-ppt-master-dsh-request]").count() == 0, "a request can be removed")
    c.ok(focused(page, "a.hasAttribute('data-ppt-master-dsh-add')", "focus returns to the add button"), "focus returns to the add button")
    c.ok(not approve.is_disabled(), "removing it unblocks the approval")
    c.ok(page.locator(".ppt-master-dsh-bar .ppt-master-dsh-btn-primary").inner_text().strip() == "批准整稿并导出", "the approval is primary again")
    add.click()
    page.get_by_role("textbox", name="第 1 页的修改要求").fill("   ")
    c.ok(not approve.is_disabled(), "an empty line does not block a legitimate approval")
    page.click(".ppt-master-dsh-thumb >> nth=1")
    page.get_by_role("button", name="保存并稍后继续").click()
    c.ok(h.answers() == [{"nonce": "p3", "action": "save", "draft": {"page": 2, "requests": [{"index": 1, "file": "P01.svg", "text": "   "}]}}],
         "保存并稍后继续 sends the batch position and the requests")

    h.mount(preview_detail("p4", slides, error="修改要求没有送到：目标页与文件名对不上。请核对每条修改的目标页后再提交。",
                           errorDetail="target_mismatch", errorKind="target_mismatch", focus="error"))
    alert = page.locator("[data-ppt-master-dsh-view='preview'] [role=alert]")
    c.ok("对不上" in alert.inner_text() and "target_mismatch" in alert.inner_text(), "a refused request is explained with the host's detail")
    c.ok(focused(page, "a.closest('[role=alert]') !== null", "focus lands on the reason"), "focus lands on the reason")
    c.ok(_on_screen(page, "[data-ppt-master-dsh-view='preview'] [role=alert]"), "next to the action, in view")

    restored = {"page": 3, "requests": [{"index": 2, "file": "P02.svg", "text": "放大标题"}, {"index": 3, "file": "P03.svg", "text": "换张图"}],
                "diff": {"changed": [2], "removed": [4], "flagged": 1}}
    h.mount(preview_detail("p5", slides, draft=restored, focus="resume"))
    c.ok(page.locator(".ppt-master-dsh-thumb >> nth=2").get_attribute("aria-selected") == "true", "the review reopens on the saved page")
    c.ok("已恢复上次未提交的 2 条修改" in page.locator("[data-ppt-master-dsh-view='preview'] .ppt-master-dsh-note-status").inner_text(), "the restored requests are announced")
    flagged = page.locator("[data-ppt-master-dsh-request='0']")
    c.ok("请核对" in flagged.inner_text() and "ppt-master-dsh-req-flag" in (flagged.get_attribute("class") or ""), "a request on a redone page is flagged")
    c.ok("第 2 页" in page.locator("[data-ppt-master-dsh-view='preview'] .ppt-master-dsh-note-status").inner_text(), "the changed page is named")
    c.ok(focused(page, "a.textContent.trim() === '核对变更'", "focus lands on 核对变更"), "focus lands on 核对变更")
    page.keyboard.press("Enter")
    c.ok(focused(page, "a.tagName === 'TEXTAREA' && a.closest('[data-ppt-master-dsh-request]')?.dataset.pptMasterDshRequest === '0'",
         "核对变更 moves to the first request to check"), "核对变更 moves to the first request to check")
    c.ok(approve.is_disabled(), "restored requests block the approval like typed ones")

    # ---- a stage preview: skip, pause, and the countdown -------------------------
    h.service(countdown={"remainingMs": 90_000, "running": True})
    h.mount(preview_detail("p6", slides, purpose="stage", budget_s=90, failed=[]))
    page.wait_for_selector("[data-ppt-master-dsh-countdown]")
    c.ok("秒后自动继续" in page.locator("[data-ppt-master-dsh-countdown]").inner_text(), "the countdown is shown")
    go = page.locator("[data-ppt-master-dsh-approve]")
    c.ok(go.inner_text().strip() == "继续制作" and "ppt-master-dsh-btn-primary" in (go.get_attribute("class") or ""), "a stage preview offers to continue")
    c.ok(page.locator(".ppt-master-dsh-h h2").inner_text() == "预览演示页面" and page.locator(".ppt-master-dsh-kicker").inner_text() == "阶段预览", "named as a stage preview")
    page.get_by_role("button", name="修改第 1 页").click()
    # Adding the request engages the carrier, and focusing its textarea keeps it engaged.
    c.ok(len(page.evaluate("() => window.__harness.engaged.splice(0)")) >= 1, "adding a request freezes the countdown")
    c.ok("倒计时已暂停" in page.locator("[data-ppt-master-dsh-countdown]").inner_text(), "and says so")
    c.ok(not go.is_disabled(), "an empty request row blocks nothing")
    page.get_by_role("textbox", name="第 1 页的修改要求").fill("标题太长")
    c.ok(go.is_disabled(), "a pending request blocks skipping too")
    page.get_by_role("button", name="提交修改要求").click()
    c.ok(h.answers()[0]["requests"] == [{"index": 1, "file": "P01.svg", "text": "标题太长"}], "a stage preview can still ask for changes")
    h.mount(preview_detail("p7", slides, purpose="stage", budget_s=90, failed=[]))
    page.get_by_role("button", name="继续制作").click()
    c.ok(h.answers() == [{"nonce": "p7", "action": "skip"}], "继续制作 skips the round")
    h.mount(preview_detail("p8", slides, purpose="stage", failed=[]))
    page.get_by_role("button", name="保存并稍后继续").click()
    c.ok(h.answers()[0]["action"] == "save", "a stage preview can be paused")

    # ---- more batches ------------------------------------------------------------
    # The restored card above was left without acting, so its requests are still
    # staged for this preview; start the next scenario from a clean profile.
    page.evaluate("() => localStorage.clear()")
    page.reload()
    h.ready()
    h.mount(preview_detail("p9", slides, more=True, batch={"from": 1, "to": 3, "of": 25}, failed=[]))
    nxt = page.locator("[data-ppt-master-dsh-approve]")
    c.ok(nxt.inner_text().strip() == "下一批" and "最后一批" in page.locator(".ppt-master-dsh-bar-status").inner_text(), "a multi-batch review offers the next batch")
    page.get_by_role("button", name="修改第 1 页").click()
    page.get_by_role("textbox", name="第 1 页的修改要求").fill("改一下")
    c.ok(nxt.is_disabled() and "ppt-master-dsh-btn-primary" in (page.locator("[data-ppt-master-dsh-revise]").get_attribute("class") or ""),
         "a pending request blocks the next batch as well")
    h.service(countdown=None)

    # ---- local staging survives a reload ---------------------------------------
    # The card above was left with a typed request, so it is still staged for
    # this preview; the reload scenario starts from a clean profile.
    page.evaluate("() => localStorage.clear()")
    page.reload()
    h.ready()
    h.mount(preview_detail("p10", slides, failed=[]))
    page.wait_for_selector(".ppt-master-dsh-thumb")
    page.click(".ppt-master-dsh-thumb >> nth=2")
    page.get_by_role("button", name="修改第 3 页").click()
    page.get_by_role("textbox", name="第 3 页的修改要求").fill("这一页换个图表")
    page.wait_for_function("""() => Object.keys(localStorage).some(k => k.startsWith('ppt-master-dsh:draft:v1:')
        && JSON.parse(localStorage.getItem(k)).draft.requests?.[0]?.text === '这一页换个图表')""")
    page.reload()
    h.ready()
    h.mount(preview_detail("p10", slides, failed=[]))
    page.wait_for_selector("[data-ppt-master-dsh-request='0']")
    c.ok(page.locator("[data-ppt-master-dsh-request='0'] textarea").input_value() == "这一页换个图表", "typed requests survive a reload")
    c.ok(page.locator("[data-ppt-master-dsh-request='0'] select").input_value() == "3", "with their target")
    c.ok("已恢复" in page.locator("[data-ppt-master-dsh-view='preview'] .ppt-master-dsh-note-status").inner_text(), "and the card says so")
    page.get_by_role("button", name="提交修改要求").click()
    page.wait_for_function("() => window.__harness.answers.length === 1")
    c.ok(h.answers()[0]["requests"] == [{"index": 3, "file": "P03.svg", "text": "这一页换个图表"}], "the staged request is what gets sent")
    c.ok(page.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('ppt-master-dsh:draft:v1:')).length") == 0, "sending clears the staging")


def delivered_checks(page, h: Harness, c: Checks, slides: list) -> None:
    delivered = {"path": "/w/projects/demo/exports/demo_20261201.pptx", "openable": "projects/demo/exports/demo_20261201.pptx"}
    h.mount(preview_detail("d1", slides, purpose="delivered", delivered=delivered, failed=[]))
    page.wait_for_function("() => document.querySelector('[data-ppt-master-dsh-view=preview] .ppt-master-dsh-h h2')?.textContent === '成稿已导出'")
    c.ok(page.locator(".ppt-master-dsh-h h2").inner_text() == "成稿已导出", "the delivered view says so first")
    c.ok("demo_20261201.pptx" in page.locator(".ppt-master-dsh-meta").inner_text(), "and names the file")
    c.ok(page.locator("[data-ppt-master-dsh-file]").inner_text() == delivered["path"], "with its location")
    c.ok("SVG" in page.locator(".ppt-master-dsh-note").first.inner_text(), "the in-card preview names its source")
    c.ok(page.get_by_role("button", name="批准整稿并导出").count() == 0, "a delivered view has nothing to approve")
    opener = page.get_by_role("button", name="打开 PPTX 成稿")
    c.ok("ppt-master-dsh-btn-primary" in (opener.get_attribute("class") or ""), "opening the deck is the primary action")
    opener.click()
    c.ok(h.opened() == ["dsh-resource://file/session/s1/projects/demo/exports/demo_20261201.pptx"], "it opens the exported deck")

    h.service(sidebar="sync-throw")
    opener.click()
    page.wait_for_selector("[data-ppt-master-dsh-retry]")
    c.ok(h.opened() == [], "a synchronous host failure is caught")
    notice = page.locator("[data-ppt-master-dsh-view='preview'] [role=alert]")
    c.ok("没有打开成功" in notice.inner_text() and "no registered tab type" in notice.inner_text(), "the reason is shown")
    c.ok("demo_20261201.pptx" in notice.inner_text(), "with the file location")
    c.ok(_on_screen(page, "[data-ppt-master-dsh-retry]"), "the retry is next to the action")
    h.service(sidebar="async-reject")
    page.get_by_role("button", name="重试").click()
    page.wait_for_function("() => document.querySelector('[role=alert]')?.textContent.includes('viewer unavailable')")
    c.ok("viewer unavailable" in notice.inner_text(), "an async rejection is awaited and shown")
    h.service(sidebar="resolve")
    page.get_by_role("button", name="重试").click()
    c.ok(len(h.opened()) == 1, "a retry after the host recovers opens the deck")

    page.get_by_role("button", name="反馈问题").click()
    c.ok(page.get_by_role("textbox", name="第 1 页的修改要求").count() == 1, "feedback is a request on the page shown")
    page.get_by_role("textbox", name="第 1 页的修改要求").fill("数字改成最新口径")
    send = page.get_by_role("button", name="提交修改要求")
    c.ok("ppt-master-dsh-btn-primary" in (send.get_attribute("class") or ""), "sending feedback becomes the primary action")
    page.get_by_role("button", name="提交修改要求").click()
    c.ok(h.answers()[-1] == {"nonce": "d1", "action": "revise", "requests": [{"index": 1, "file": "P01.svg", "text": "数字改成最新口径"}]},
         "feedback goes out as change requests")
    h.mount(preview_detail("d2", slides, purpose="delivered", delivered=delivered, failed=[]))
    page.get_by_role("button", name="结束查看").click()
    c.ok(h.answers() == [{"nonce": "d2", "action": "close"}], "ending the view only closes it")


def material_checks(page, h: Harness, c: Checks, stage1: dict, slides: list) -> None:
    detail = confirm_detail(stage1, "m1")
    h.mount(detail)
    page.wait_for_selector("[data-ppt-master-dsh-stage='1']")
    c.ok(page.get_attribute(".ppt-master-dsh", "data-ppt-master-dsh-material") == "solid", "without a host theme signal the card is solid")
    c.ok(_bar_backdrop(page) == "none", "and has no backdrop filter")

    # The host's theme boot script sets this attribute on <html>.
    page.evaluate("() => { document.documentElement.dataset.dsThemeSource = 'system' }")
    page.wait_for_function("() => document.querySelector('.ppt-master-dsh').dataset.pptMasterDshMaterial === 'glass'")
    c.ok("blur" in _bar_backdrop(page), "a host that exposes a theme earns the material on its bar")
    bar = colors_of(page, ".ppt-master-dsh-footer")
    alpha = _rgb(bar["background"])[3]
    c.ok(abs(alpha - 0.92) < 0.01, f"the bar keeps 92% of the surface: {bar['background']}")

    emulate(page, {"prefers-reduced-transparency": "reduce"})
    page.wait_for_function("() => document.querySelector('.ppt-master-dsh')?.dataset.pptMasterDshMaterial === 'solid'")
    c.ok(_bar_backdrop(page) == "none", "reduce transparency: the bar is opaque at once")
    emulate(page, {"prefers-contrast": "more"})
    page.wait_for_function("() => document.querySelector('.ppt-master-dsh')?.dataset.pptMasterDshMaterial === 'solid'")
    c.ok(colors_of(page, ".ppt-master-dsh-btn")["border"].startswith("rgb") and _border_width(page, ".ppt-master-dsh-btn") == "2px",
         "increase contrast: controls get a solid 2px outline")
    c.ok(colors_of(page, ".ppt-master-dsh-input")["border"].startswith("rgb") and _border_width(page, ".ppt-master-dsh-input") == "2px",
         "increase contrast: inputs get the outline too")
    emulate(page, {"prefers-reduced-motion": "reduce"})
    c.ok(_transition(page, ".ppt-master-dsh-btn") == "0s", "reduce motion: no transitions")
    emulate(page, {})
    page.wait_for_function("() => document.querySelector('.ppt-master-dsh')?.dataset.pptMasterDshMaterial === 'glass'")
    c.ok("blur" in _bar_backdrop(page), "removing the preference restores the material")

    # The edge shows only while content passes under the bar.
    h.mount(confirm_detail(stage1, "m-short", model={**stage1["model"], "prose": [], "visual_styles": [],
                                                      "template": {"featured": []}}))
    page.wait_for_selector("[data-ppt-master-dsh-stage='1']")
    c.ok(page.get_attribute(".ppt-master-dsh-footer", "data-under") == "0", "short content: no edge under the bar")
    long_detail = preview_detail("m2", slides, failed=[], draft={"page": 1, "requests": [{"index": i % 3 + 1, "file": f"P0{i % 3 + 1}.svg", "text": f"改{i}"} for i in range(8)]})
    h.mount(long_detail)
    page.wait_for_selector("[data-ppt-master-dsh-request='7']")
    card = page.locator(".ppt-master-dsh")
    card.evaluate("n => { n.scrollTop = 0 }")
    c.ok(page.get_attribute(".ppt-master-dsh-footer", "data-under") == "1", "content under the bar: the edge shows")
    c.ok(_on_screen(page, ".ppt-master-dsh-bar .ppt-master-dsh-btn-primary"), "the bar stays reachable while the body scrolls")
    card.evaluate("n => { n.scrollTop = n.scrollHeight }")
    page.wait_for_function("() => document.querySelector('.ppt-master-dsh-footer')?.dataset.under === '0'")
    c.ok(_on_screen(page, "[data-ppt-master-dsh-request='7'] textarea"), "the last request is fully reachable above the bar")

    page.evaluate("() => { delete document.documentElement.dataset.dsThemeSource }")


def contrast_checks(page, h: Harness, c: Checks, stage1: dict, slides: list) -> None:
    detail = confirm_detail(stage1, "c1")
    h.mount(detail)
    page.wait_for_selector("[data-ppt-master-dsh-stage='1']")
    for theme in ("light", "dark"):
        page.evaluate("t => { if (t === 'dark') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme }", theme)
        # Read the final theme colors after the button's CSS transitions finish.
        page.locator(".ppt-master-dsh-btn-primary").first.evaluate(
            "button => Promise.all(button.getAnimations().map(animation => animation.finished))")
        bg = _rgb(colors_of(page, ".ppt-master-dsh")["background"])
        text = _rgb(colors_of(page, ".ppt-master-dsh-h h2")["color"])
        muted = _rgb(colors_of(page, ".ppt-master-dsh-meta")["color"])
        c.ok(contrast(text, bg) >= 4.5, f"{theme}: title text {contrast(text, bg):.2f}:1")
        c.ok(contrast(muted, bg) >= 4.5, f"{theme}: caption text {contrast(muted, bg):.2f}:1")
        primary = colors_of(page, ".ppt-master-dsh-btn-primary")
        expected = (34, 34, 34) if theme == "light" else (238, 238, 238)
        c.ok(_rgb(primary["background"])[:3] == expected, f"{theme}: primary uses the approved neutral palette")
        c.ok(contrast(_rgb(primary["color"]), _rgb(primary["background"])) >= 4.5,
             f"{theme}: primary button {contrast(_rgb(primary['color']), _rgb(primary['background'])):.2f}:1")
        page.locator(".ppt-master-dsh-summary").focus()
        focus = colors_of(page, ".ppt-master-dsh-summary", "focus-visible") or colors_of(page, ".ppt-master-dsh-summary")
        c.ok(contrast(_rgb(focus["outline"]), bg) >= 3, f"{theme}: focus ring {contrast(_rgb(focus['outline']), bg):.2f}:1")
        h.mount(confirm_detail(stage1, "c1e", draft={"canvas": "x"}, error="selection.canvas must be a canvas id", errorKind="rejected"))
        error = colors_of(page, "[data-ppt-master-dsh-error]")
        c.ok(contrast(_rgb(error["color"])[:3], bg) >= 4.5, f"{theme}: error text {contrast(_rgb(error['color'])[:3], bg):.2f}:1")
        h.mount(detail)
        page.wait_for_selector("[data-ppt-master-dsh-stage='1']")

    # The material on the worst backdrop: a black, a white and a saturated page
    # passing under the bar. The bar keeps 92% of the surface; the caption on
    # it must still clear 4.5:1 in both themes.
    page.evaluate("() => { document.documentElement.dataset.dsThemeSource = 'system' }")
    for theme in ("light", "dark"):
        page.evaluate("t => { if (t === 'dark') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme }", theme)
        h.mount(confirm_detail(stage1, f"c2{theme}"))
        page.wait_for_function("() => document.querySelector('.ppt-master-dsh').dataset.pptMasterDshMaterial === 'glass'")
        bar = colors_of(page, ".ppt-master-dsh-footer")
        top, alpha = _rgb(bar["background"])[:3], _rgb(bar["background"])[3]
        caption = _rgb(colors_of(page, ".ppt-master-dsh-bar-status")["color"])[:3]
        for under in ((0, 0, 0), (255, 255, 255), (255, 0, 0), (0, 0, 255)):
            worst = composite(top, alpha, under)
            c.ok(contrast(caption, worst) >= 4.5, f"{theme}: caption over {under} {contrast(caption, worst):.2f}:1")
    page.evaluate("() => { delete document.documentElement.dataset.dsThemeSource; delete document.documentElement.dataset.theme }")


def layout_checks(page, h: Harness, c: Checks, stage1: dict, stage2_view: dict, slides: list) -> None:
    for width, font, lang in ((688, 14, "zh"), (520, 22, "en"), (360, 14, "en")):
        page.evaluate("([w,f]) => {document.body.style.setProperty('--card',w+'px'); document.body.style.setProperty('--harness-fs',f+'px')}", [width, font])
        h.mount(confirm_detail(stage1, f"basis-{width}", lang=lang))
        card = page.locator(".ppt-master-dsh")
        c.ok(card.evaluate("n => n.scrollWidth <= n.clientWidth + 1"), f"foundation at {width}/{font}/{lang}: fits the card")
        cards = page.locator("[data-featured-key]:visible")
        c.ok(cards.count() == 0, f"{width}: project candidates stay behind the explicit browser action")
        page.locator("[data-project-mode]").click()
        expected = len(stage1["model"]["template"]["featured"])
        c.ok(cards.count() == (1 if width == 360 else expected), f"{width}: project covers adapt to the available width")
    page.evaluate("document.body.style.removeProperty('--harness-fs')")
    for width in (360, 520, 720):
        page.evaluate("w => document.body.style.setProperty('--card', w + 'px')", width)
        for name, detail in (
            ("stage1", confirm_detail(stage1, f"w{width}a")),
            ("stage2", confirm_detail(stage2_view, f"w{width}b")),
            ("preview", preview_detail(f"w{width}c", slides, failed=[{"index": 4, "file": "P04.svg", "error": "XML parse error"}])),
        ):
            h.mount(detail)
            page.wait_for_selector(f".ppt-master-dsh[data-ppt-master-dsh-view='{ 'confirm' if name != 'preview' else 'preview' }']")
            card = page.locator(".ppt-master-dsh")
            card.evaluate("n => { n.scrollTop = 0 }")
            box = card.bounding_box()
            c.ok(abs(box["width"] - width) < 1.5, f"{name} at {width}: the card is {width}px wide ({box['width']})")
            c.ok(card.evaluate("n => n.scrollWidth <= n.clientWidth + 1"), f"{name} at {width}: no horizontal overflow")
            c.ok(_on_screen(page, ".ppt-master-dsh-bar .ppt-master-dsh-btn-primary"), f"{name} at {width}: the primary action is visible without scrolling")
            c.ok(page.locator(".ppt-master-dsh-bar .ppt-master-dsh-btn-primary").is_visible(), f"{name} at {width}: and not clipped")
        # Directions: three side by side when wide, a vertical list when narrow.
        h.mount(confirm_detail(stage2_view, f"w{width}d"))
        page.wait_for_selector("[data-ppt-master-dsh-direction]")
        tops = page.evaluate("() => [...document.querySelectorAll('[data-ppt-master-dsh-direction]')].map(n => Math.round(n.getBoundingClientRect().top))")
        if width >= 720:
            c.ok(len(set(tops)) == 1, f"{width}: three directions side by side")
        else:
            c.ok(len(set(tops)) == 3, f"{width}: directions stack vertically")
    page.evaluate("document.body.style.removeProperty('--card')")

    # The host's largest content font size (22px) on a 520px card: the same
    # guarantees hold, which is what a 200% text zoom amounts to in the
    # conversation column.
    page.evaluate("() => { document.body.style.setProperty('--card', '520px'); document.body.style.setProperty('--harness-fs', '22px') }")
    h.mount(confirm_detail(stage2_view, "z1"))
    page.wait_for_selector(".ppt-master-dsh-cover-fan")
    card = page.locator(".ppt-master-dsh")
    c.ok(card.evaluate("n => n.scrollWidth <= n.clientWidth + 1"), "22px text: no horizontal overflow")
    c.ok(_on_screen(page, ".ppt-master-dsh-bar .ppt-master-dsh-btn-primary"), "22px text: the primary action is visible")
    c.ok(page.locator(".ppt-master-dsh-h h2").evaluate("n => parseFloat(getComputedStyle(n).fontSize)") >= 27, "22px text: the title scales with it")
    # A 200% browser zoom on a 760px window leaves a 380px CSS viewport.
    page.set_viewport_size({"width": 380, "height": 450})
    page.evaluate("() => { document.body.style.removeProperty('--card'); document.body.style.setProperty('--harness-fs', '14px'); document.body.style.padding = '10px' }")
    h.mount(preview_detail("z2", slides, failed=[]))
    page.wait_for_selector(".ppt-master-dsh-thumb")
    c.ok(card.evaluate("n => n.scrollWidth <= n.clientWidth + 1"), "200% zoom: no horizontal overflow")
    c.ok(_on_screen(page, ".ppt-master-dsh-bar .ppt-master-dsh-btn-primary"), "200% zoom: the primary action is visible")
    page.set_viewport_size({"width": 760, "height": 900})
    page.evaluate("() => { document.body.style.padding = ''; document.body.style.removeProperty('--harness-fs') }")


def keyboard_checks(page, h: Harness, c: Checks, slides: list) -> None:
    """Choose a template, choose a plan, change page 2, send: keyboard only."""
    h.mount(preview_detail("k1", slides, failed=[]))
    page.wait_for_selector(".ppt-master-dsh-thumb")
    page.locator(".ppt-master-dsh-thumb >> nth=0").focus()
    c.ok(page.evaluate("() => document.activeElement.getAttribute('role')") == "tab", "thumbnails take focus as tabs")
    c.ok(page.locator(".ppt-master-dsh-thumb[tabindex='0']").count() == 1, "one tab stop for the whole strip")
    page.keyboard.press("ArrowRight")
    c.ok(page.get_attribute(".ppt-master-dsh-thumb >> nth=1", "aria-selected") == "true", "arrow key moves to page 2")
    c.ok(page.evaluate("() => document.activeElement.textContent.trim()") == "第 2 页", "and the focus is on page 2's tab")
    c.ok("第 2 页" in page.locator(".ppt-master-dsh-stage img").get_attribute("alt"), "the main preview follows")
    page.keyboard.press("Shift+Tab")
    c.ok(page.evaluate("() => document.activeElement.hasAttribute('data-ppt-master-dsh-open-page')"), "the page action is one step back from the strip")
    # Forward from the strip: the next stop is 修改第 N 页 (one tab stop for the whole strip).
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    c.ok(page.evaluate("() => document.activeElement.hasAttribute('data-ppt-master-dsh-add')"), "tab reaches 修改第 2 页")
    page.keyboard.press("Enter")
    c.ok(focused(page, "a.tagName === 'TEXTAREA'", "Enter on 修改第 2 页 lands in the request"), "Enter on 修改第 2 页 lands in the request")
    c.ok(page.locator("[data-ppt-master-dsh-request='0'] select").input_value() == "2", "bound to the page that was selected")
    page.keyboard.type("放大标题")
    # Forward through the row's remove button, the add button and 保存并稍后继续.
    for _ in range(6):
        page.keyboard.press("Tab")
        if page.evaluate("() => document.activeElement.hasAttribute('data-ppt-master-dsh-revise')"):
            break
    c.ok(page.evaluate("() => document.activeElement.hasAttribute('data-ppt-master-dsh-revise')"), "tab reaches 提交修改要求")
    page.keyboard.press("Enter")
    page.wait_for_function("() => window.__harness.answers.length === 1")
    c.ok(h.answers()[0]["requests"] == [{"index": 2, "file": "P02.svg", "text": "放大标题"}], "keyboard only: page 2's request reaches the host as typed")
    c.ok(len(page.evaluate("() => window.__harness.engaged.splice(0)")) >= 1, "editing froze the countdown carrier")


_CDP_SESSIONS: dict = {}


def emulate(page, features: dict) -> None:
    """Emulate OS accessibility preferences the way Chromium reads them. Playwright's
    own emulate_media lacks reduced transparency, so this goes through CDP. The
    emulation lives only as long as the session, so one session is kept per page."""
    session = _CDP_SESSIONS.get(page)
    if session is None:
        session = _CDP_SESSIONS[page] = page.context.new_cdp_session(page)
    session.send("Emulation.setEmulatedMedia", {
        "media": "",
        "features": [{"name": name, "value": value} for name, value in features.items()],
    })


def opacity_settles(page, selector: str) -> bool:
    """Whether a check mark finished fading in (it has a short transition)."""
    try:
        page.wait_for_function(f"() => getComputedStyle(document.querySelector({json.dumps(selector)})).opacity === '1'", timeout=2000)
        return True
    except Exception:
        return False


def _on_screen(page, selector: str) -> bool:
    """Inside the card's visible box (the card itself scrolls), and in the viewport."""
    return page.evaluate("""selector => {
        const node = document.querySelector(selector);
        if (!node) return false;
        const box = node.getBoundingClientRect();
        const card = node.closest('.ppt-master-dsh').getBoundingClientRect();
        return box.top >= card.top - 1 && box.bottom <= Math.min(card.bottom, window.innerHeight) + 1 && box.height > 0;
    }""", selector)


def focused(page, predicate: str, what: str) -> bool:
    """Whether focus has landed where a card moves it (it moves on the next frame)."""
    try:
        page.wait_for_function(f"() => {{ const a = document.activeElement; return Boolean(a) && ({predicate}); }}", timeout=2000)
        return True
    except Exception:
        return False


def _bar_backdrop(page) -> str:
    return page.evaluate("() => { const s = getComputedStyle(document.querySelector('.ppt-master-dsh-footer')); return s.backdropFilter || s.webkitBackdropFilter || 'none' }")


def _border_width(page, selector: str) -> str:
    return page.evaluate("s => getComputedStyle(document.querySelector(s)).borderTopWidth", selector)


def _transition(page, selector: str) -> str:
    return page.evaluate("s => getComputedStyle(document.querySelector(s)).transitionDuration", selector)


def run(page) -> int:
    c = Checks()
    with tempfile.TemporaryDirectory() as temporary:
        project = Path(temporary) / "projects" / "demo"
        stage1, stage2_view, slides = real_models(project)
        h = Harness(page)
        page.evaluate("() => localStorage.clear()")
        protocol_checks(page, h, c)
        panel_item = {"key": "library:deck:中国电信", "kind": "deck", "id": "中国电信", "label": "中国电信",
                      "summary": "政企数字化方案", "source": "library", "cover": cover_data_url()}
        stage1_checks(page, h, c, stage1, panel_item)
        stage2_checks(page, h, c, stage2_view)
        preview_checks(page, h, c, slides)
        delivered_checks(page, h, c, slides)
        material_checks(page, h, c, stage1, slides)
        contrast_checks(page, h, c, stage1, slides)
        layout_checks(page, h, c, stage1, stage2_view, slides)
        # Cards above were left with typed requests, which stay staged for their
        # preview; the keyboard walk starts from a clean profile.
        page.evaluate("() => localStorage.clear()")
        page.reload()
        h.ready()
        keyboard_checks(page, h, c, slides)
    return c.count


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
        page.set_default_timeout(8000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        try:
            checks = run(page)
        finally:
            browser.close()
    if errors:
        raise SystemExit(f"page errors: {sorted(set(errors))}")
    print(f"cards_test: {checks} checks passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
