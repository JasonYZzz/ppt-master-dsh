#!/usr/bin/env python3
"""
PPT Master - Confirmation View Models

Build the data a native host card needs for one confirmation stage: the
Strategist's recommendations, the catalogs they select from, and the page's
own translated labels. The card never reads recommendation files itself.

Every default the view shows is taken from the projection itself
(``surface.selection`` with an empty selection), so what the card pre-selects
is exactly what an untouched submit would persist.

Usage:
    from surface.confirm_view import view

    model = view(project_path, lang="zh")

Dependencies:
    The confirm_ui server runtime (it imports Flask).
"""

from __future__ import annotations

import base64
import sys
from xml.etree import ElementTree as ET
from pathlib import Path
from typing import Optional

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from confirm_ui import server as confirm_server  # noqa: E402
from surface import covers, messages, themes  # noqa: E402
from surface._io import CommandError  # noqa: E402
from surface.selection import (  # noqa: E402
    PROSE_FIELDS,
    SelectionError,
    _is_ppt_canvas,
    _lang_field,
    _localized,
    _norm_palette,
    theme_locks, theme_preference,
    stage1_payload,
    stage2_payload,
)

# Field label and placeholder keys in the page's MESSAGES table.
PROSE_LABEL_KEYS = {
    'audience': ('sec_audience', 'placeholder_audience'),
    'communication_intent': (
        'communication_intent', 'placeholder_communication_intent',
    ),
    'audience_outcome': ('audience_outcome', 'placeholder_audience_outcome'),
    'core_message': ('core_message', 'placeholder_core_message'),
    'delivery_context': ('delivery_context', 'placeholder_delivery_context'),
    'artifact_afterlife': (
        'artifact_afterlife', 'placeholder_artifact_afterlife',
    ),
    'content_divergence': ('sub_divergence', 'placeholder_divergence'),
}
STAGE1_LABEL_KEYS = (
    'stage_anchors', 'btn_confirm_contract', 'sec_canvas', 'sec_template_choice',
    'template_choice_hint', 'template_free_title', 'template_free_desc',
    'template_use_title', 'template_use_desc', 'template_library_hint',
    'template_explicit_hint', 'template_kind_brand', 'template_kind_style',
    'template_kind_layout', 'template_kind_deck', 'template_source_explicit',
    'template_select_none', 'template_selection_required',
    'template_selection_conflict', 'stage1_current_value_hint', 'error_retry',
)
STAGE2_LABEL_KEYS = (
    'stage_final_plan', 'btn_confirm_final_plan', 'sec_design_directions', 'preview_big_title',
    'design_directions_hint', 'direction_apply_hint', 'recommended',
    'delivery_purpose', 'delivery_purpose_hint', 'sec_pages', 'placeholder_pages',
    'sec_images', 'image_usage_notes', 'image_usage_notes_placeholder',
    'image_usage_required', 'image_usage_none_exclusive', 'image_ai_path',
    'sec_proactive_execution', 'proactive_execution_hint',
    'proactive_speaker_notes', 'proactive_speaker_notes_desc',
    'proactive_custom_animations', 'proactive_custom_animations_desc',
    'proactive_narration_audio', 'proactive_narration_audio_desc',
    'sec_mode', 'mode_continuous_desc', 'mode_split_desc', 'sec_refine',
    'refine_off_desc', 'refine_on_desc', 'sec_design_spec_depth',
    'design_spec_depth_brief', 'design_spec_depth_brief_desc',
    'design_spec_depth_complete', 'design_spec_depth_complete_desc',
    'design_spec_depth_locked', 'sec_template_application',
    'template_application_hint', 'error_retry',
)
TEMPLATE_KINDS = ('brand', 'style', 'layout', 'deck')


def _label(obj: object, lang: str, base: str = 'label') -> str:
    """Read a four-language catalog label (``label_zh`` … ``label``)."""
    if not isinstance(obj, dict):
        return ''
    order = messages._FALLBACK.get(lang, (lang,))
    for key in (f'{base}_{_lang_field(lang)}', base, *(f'{base}_{k}' for k in order)):
        value = obj.get(key)
        if isinstance(value, str) and value.strip():
            return value
    return ''


def _options(catalogs: dict, key: str, lang: str, *, desc: bool = True) -> list[dict]:
    out: list[dict] = []
    for item in catalogs.get(key) or []:
        subs = item.get('items') if isinstance(item, dict) and isinstance(item.get('items'), list) \
            else [item]
        for sub in subs:
            if not isinstance(sub, dict) or not sub.get('id'):
                continue
            entry = {'id': str(sub['id']), 'label': _label(sub, lang) or str(sub['id'])}
            if desc:
                entry['desc'] = _label(sub, lang, 'desc')
            if sub.get('dim'):
                entry['dim'] = str(sub['dim'])
            out.append(entry)
    return out


def _text(value: object) -> str:
    return '' if value is None else str(value)


def _stage1_model(
    project_path: Path,
    confirm_dir: Path,
    rec: dict,
    lang: str,
    defaults: dict,
) -> dict:
    prose = []
    for field in PROSE_FIELDS:
        spec = rec.get(field)
        locked = isinstance(spec, dict) and spec.get('locked') is True
        label_key, placeholder_key = PROSE_LABEL_KEYS[field]
        prose.append({
            'key': field,
            'label': messages.t(label_key, lang),
            'placeholder': messages.t(placeholder_key, lang),
            'value': _text(defaults.get(field)),
            'locked': locked,
        })
    catalogs = confirm_server._build_catalogs()
    options = rec.get('template_options') if isinstance(rec.get('template_options'), dict) else {}
    library = options.get('library') if isinstance(options.get('library'), dict) else {}
    explicit = [
        {
            'key': str(item.get('key')),
            'kind': str(item.get('kind')),
            'label': str(item.get('label')),
            'path': str(item.get('workspace_root')),
        }
        for item in options.get('explicit') or [] if isinstance(item, dict)
    ]
    template = {
        'mode': str(options.get('default_mode') or 'free_design'),
        'counts': {kind: len(library.get(kind) or []) for kind in TEMPLATE_KINDS},
        'explicit': explicit,
        'featured': covers.featured(options, options.get('preselected_keys', [])),
        'preselected_keys': [str(k) for k in options.get('preselected_keys') or []],
    }
    return {
        'prose': prose,
        'primary_language': _text(defaults.get('primary_language')),
        'canvas': {
            'value': _text(defaults.get('canvas')),
            'options': _options(catalogs, 'canvas', lang),
        },
        'template': template,
        'visual_styles': _style_previews(catalogs, lang, overview=True),
        'labels': messages.labels(STAGE1_LABEL_KEYS, lang),
    }


def _direction_view(candidate: object, index: int, recommended: bool, lang: str) -> dict:
    candidate = candidate if isinstance(candidate, dict) else {}
    color = candidate.get('color') if isinstance(candidate.get('color'), dict) else {}
    typography = candidate.get('typography') if isinstance(candidate.get('typography'), dict) else {}
    heading = typography.get('heading') if isinstance(typography.get('heading'), dict) else {}
    body = typography.get('body') if isinstance(typography.get('body'), dict) else {}
    strategy = candidate.get('image_strategy') if isinstance(candidate.get('image_strategy'), dict) else {}
    return {
        'index': index,
        'id': str(candidate.get('id') or f'direction-{index + 1}'),
        'name': _localized(candidate, 'name', lang)
        or f'{messages.t("option_prefix", lang)} {index + 1}',
        'note': _localized(candidate, 'note', lang),
        'recommended': recommended,
        'palette': _norm_palette(color),
        'color_name': _localized(color, 'name', lang) or _text(color.get('name')),
        'typography': {
            'name': _localized(typography, 'name', lang) or _text(typography.get('name')),
            'heading': _text(heading.get('primary')),
            'heading_english': _text(heading.get('english')),
            'heading_css': _text(heading.get('css')) or 'sans-serif',
            'body': _text(body.get('primary')),
            'body_english': _text(body.get('english')),
            'body_css': _text(body.get('css')) or 'sans-serif',
            'body_size': typography.get('body_size'),
        },
        'icons': _text(candidate.get('icons')),
        'mode_behavior': _localized(candidate, 'mode_behavior', lang),
        'visual_style_behavior': _localized(candidate, 'visual_style_behavior', lang),
        'image_strategy': {
            'name': _localized(strategy, 'name', lang) or _text(strategy.get('name')),
            'rendering': _text(strategy.get('rendering')),
            'visual': _localized(strategy, 'visual', lang),
            'mood': _localized(strategy, 'mood', lang),
            'behavior': _localized(strategy, 'behavior', lang)
            or _text(strategy.get('behavior')),
        },
    }


def _image_url(svg):
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode()).decode()


def _title_sample(svg, label, palette):
    # Reuse the artwork and material of the body illustration on the title page.
    root = ET.fromstring(svg)
    ns = '{http://www.w3.org/2000/svg}'
    for group in root.iter():
        for node in list(group):
            if node.tag == ns + 'text':
                group.remove(node)
    ET.SubElement(root, ns + 'rect', x='0', y='0', width='740', height='720',
                  fill=palette['background'], opacity='0.94')
    ET.SubElement(root, ns + 'rect', x='82', y='290', width='90', height='8', fill=palette['accent'])
    title = ET.SubElement(root, ns + 'text', x='80', y='402', fill=palette['primary'],
                          attrib={'font-size': '64', 'font-weight': '700', 'font-family': 'sans-serif'})
    title.text = label
    return ET.tostring(root, encoding='unicode')


def _style_previews(catalogs: dict, lang: str, selected: str | None = None, *, overview: bool = False) -> list[dict]:
    directory = _SCRIPTS_DIR / 'confirm_ui' / 'static' / 'style_previews'
    entries = _options(catalogs, 'visual_styles', lang)
    if selected is not None:
        entries = [item for item in entries if item['id'] == selected]
    if overview:
        entries = [item for item in entries if item['id'] in themes.SAMPLES]
    for item in entries:
        sample = directory / (item['id'] + '.svg')
        item['cover'] = None
        if sample.is_file():
            svg = sample.read_text(encoding='utf-8')
            item['cover'] = _image_url(svg)
            if not overview and item['id'] in themes.SAMPLES:
                anchors = themes.palette(item['id'])
                title = _title_sample(svg, item['label'], anchors)
                item.update(palette=anchors, rendering=themes.SAMPLES[item['id']][1],
                            title_cover=_image_url(title), paint_roles=themes.color_roles(svg, anchors))
    return entries


def confirmed_style(style_id: str, lang: str = 'zh', colors=None) -> dict | None:
    entries = _style_previews(confirm_server._build_catalogs(), lang, style_id)
    if not entries:
        return None
    item = entries[0]
    if colors and item.get('paint_roles'):
        svg = base64.b64decode(item['cover'].split(',', 1)[1]).decode()
        item['cover'] = _image_url(themes.recolor(svg, item['paint_roles'], colors))
    return {key: item[key] for key in ('id', 'label', 'desc', 'cover')}


def _stage2_model(
    project_path: Path,
    confirm_dir: Path,
    rec: dict,
    lang: str,
    defaults: dict,
) -> dict:
    catalogs = confirm_server._build_catalogs()
    spec = rec.get('design_directions') if isinstance(rec.get('design_directions'), dict) else {}
    candidates = spec.get('candidates') if isinstance(spec.get('candidates'), list) else []
    selected = spec.get('selected', 0)
    if isinstance(selected, bool) or not isinstance(selected, int) \
            or not 0 <= selected < max(len(candidates), 1):
        selected = 0
    directions = [
        _direction_view(candidate, index, index == selected, lang)
        for index, candidate in enumerate(candidates)
    ]
    ppt = _is_ppt_canvas(defaults.get('canvas'))
    try:
        template_required = confirm_server._template_confirmation_required(project_path)
    except (OSError, ValueError):
        template_required = False
    stage1 = confirm_server._read_result_object(confirm_dir / confirm_server.RESULT_NAME)
    locks = theme_locks(rec, stage1)
    for direction, candidate in zip(directions, candidates):
        candidate = candidate if isinstance(candidate, dict) else {}
        direction['keep_palette'] = bool(template_required or locks.get('color') or theme_preference(candidate, 'color'))
        direction['keep_rendering'] = bool(locks.get('image_strategy') or theme_preference(candidate, 'image_strategy'))
        direction['locked_rendering'] = bool(locks.get('image_strategy'))
        if locks.get('color'):
            direction['palette'] = _norm_palette(locks['color'])
            direction['color_name'] = _localized(locks['color'], 'name', lang)
        if locks.get('image_strategy'):
            direction['image_strategy'] = _direction_view({'image_strategy': locks['image_strategy']}, 0, False, lang)['image_strategy']
    return {
        'design_version': 3,
        'preferred_visual_style': stage1.get('preferred_visual_style', ''),
        'visual_styles': _style_previews(catalogs, lang),
        'renderings': [dict(id=item['id'], label=item['label'],
                            cover=covers.cover_data_url(confirm_server._AI_IMAGE_COMPARISON_DIR /
                                                       'rendering' / item['filename'], max_width=128))
                       for item in confirm_server._ai_comparison_items('rendering')],
        'directions': {'selected': selected, 'candidates': directions},
        'delivery_purpose': {
            'visible': ppt,
            'value': _text(defaults.get('delivery_purpose')) or 'balanced',
            'options': _options(catalogs, 'delivery_purpose', lang),
        },
        'page_count': {'value': _text(defaults.get('page_count'))},
        'image': {
            'usage': list(defaults.get('image_usage') or []),
            'options': _options(catalogs, 'image_usage', lang),
            'notes': _text(defaults.get('image_notes')),
            'ai_path': {
                'value': _text(defaults.get('image_ai_path')),
                'options': _options(catalogs, 'image_ai_path', lang),
            },
        },
        'production': {
            'proactive_speaker_notes': bool(defaults.get('proactive_speaker_notes', True)),
            'proactive_custom_animations': bool(
                defaults.get('proactive_custom_animations', False)
            ),
            'proactive_narration_audio': bool(
                defaults.get('proactive_narration_audio', False)
            ),
            'generation_mode': {
                'value': _text(defaults.get('generation_mode')),
                'options': _options(catalogs, 'generation_mode', lang),
            },
            'refine_spec': bool(defaults.get('refine_spec', False)),
            'design_spec_depth': {
                'value': _text(defaults.get('design_spec_depth')) or 'brief',
                'options': _options(catalogs, 'design_spec_depth', lang),
            },
        },
        'template_application': {
            'visible': bool(template_required),
            'value': _text(defaults.get('template_application')),
        },
        'labels': messages.labels(STAGE2_LABEL_KEYS, lang),
    }


def active_stage(project_path: Path, confirm_dir: Path) -> tuple[int, dict]:
    """Return ``(stage, recommendation payload)`` for the unconfirmed stage."""
    status, rec = confirm_server.build_recommendations_payload(project_path, confirm_dir)
    if status != 200:
        raise CommandError(
            'not_ready', str(rec.get('error') or 'confirmation is not ready'), status,
        )
    stage = confirm_server._recommendation_stage(rec)
    if stage not in (1, 2):
        raise CommandError('not_ready', 'no active confirmation stage was found', 409)
    return stage, rec


def view(project_path: Path, lang: Optional[str] = None) -> dict:
    """Return the view model for the project's active confirmation stage."""
    project_path = Path(project_path).resolve()
    confirm_dir = project_path / confirm_server.CONFIRM_DIR_NAME
    stage, rec = active_stage(project_path, confirm_dir)
    lang = messages.ui_language(lang or rec.get('lang'))
    result: dict = {
        'stage': stage,
        'lang': lang,
        'project': str(project_path),
        'project_name': project_path.name,
        'revision': confirm_server._json_sha256(rec),
        'projection_ok': True,
        'projection_error': None,
    }
    try:
        defaults = (
            stage1_payload(project_path, confirm_dir, {}, rec) if stage == 1
            else stage2_payload(project_path, confirm_dir, {}, rec)
        )
    except SelectionError as exc:
        # A legacy-shaped recommendation still renders; the card then only
        # offers the page fallback because the projection cannot serve it.
        result['projection_ok'] = False
        result['projection_error'] = str(exc)
        defaults = {}
    if stage == 1:
        result['model'] = _stage1_model(project_path, confirm_dir, rec, lang, defaults)
    else:
        result['model'] = _stage2_model(project_path, confirm_dir, rec, lang, defaults)
    return result
