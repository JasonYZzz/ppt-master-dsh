#!/usr/bin/env python3
"""
PPT Master - Compact Selection Projection

Project the small selection a host card captures into the complete
confirmation payload the Confirm UI page builds in the browser, then hand it
to the unchanged server validation.

Usage:
    from surface.selection import SelectionError, submit

    status, body = submit(project_path, 2, {"direction": 1}, via="host")

Scope:
    Only the canonical recommendation shape is projected, which is exactly the
shape the server's Stage-2 gate already requires (``confirm_ui.md``): three
complete ``design_directions`` candidates and ``recommend.*`` ids. Legacy
shapes stay readable by the page and are refused here with ``SelectionError``
so the caller falls back to the page branch.

Dependencies:
    The confirm_ui server runtime (it imports Flask).
"""

from __future__ import annotations

import math
import re
import sys
from pathlib import Path
from typing import Optional

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from confirm_ui import server as confirm_server  # noqa: E402
from surface import themes


class SelectionError(ValueError):
    """The selection cannot be projected. The message is shown to the user."""


PROSE_FIELDS = (
    'audience',
    'communication_intent',
    'audience_outcome',
    'core_message',
    'delivery_context',
    'artifact_afterlife',
    'content_divergence',
)
STAGE1_KEYS = frozenset({'canvas', 'primary_language', 'prose', 'template', 'preferred_visual_style'})
STAGE2_KEYS = frozenset({
    'direction', 'delivery_purpose', 'page_count', 'image_usage',
    'image_notes', 'image_ai_path', 'proactive_speaker_notes',
    'proactive_custom_animations', 'proactive_narration_audio',
    'generation_mode', 'refine_spec', 'design_spec_depth',
    'template_application', 'visual_style_override', 'rendering_override',
    'ai_requirement', 'required_assets', 'image_notes_origin', 'palette_source',
})
PROACTIVE_DEFAULTS = {
    'proactive_speaker_notes': True,
    'proactive_custom_animations': False,
    'proactive_narration_audio': False,
}
PALETTE_ROLES = {
    'background': ('background', 'bg'),
    'secondary_bg': (
        'secondary_bg', 'secondary_background', 'card_bg', 'card_background',
    ),
    'primary': ('primary',),
    'accent': ('accent',),
    'secondary_accent': ('secondary_accent', 'secondary'),
    'body_text': ('body_text', 'text'),
}
SIZE_ROLES = ('title', 'subtitle', 'annotation')
SIZE_RATIO = {'title': 1.75, 'subtitle': 1.35, 'annotation': 0.78}
_UI_LANGUAGES = ('zh', 'zh-TW', 'en', 'ja')
# Mirrors app.js: entries are field suffixes, not BCP-47 tags.
_LANG_FALLBACK = {
    'zh': ('zh', 'en', 'ja', 'zh_tw'),
    'en': ('en', 'zh', 'ja', 'zh_tw'),
    'ja': ('ja', 'en', 'zh', 'zh_tw'),
    'zh-TW': ('zh_tw', 'zh', 'en', 'ja'),
}
# Legacy id aliases the page resolves before submitting (app.js REC_ALIASES).
_REC_ALIASES = {
    'icons': {'line': 'tabler-outline', 'filled': 'tabler-filled',
              'monochrome': 'chunk-filled'},
    'image_usage': {'search': 'web'},
    'image_ai_path': {'default': 'auto', 'builtin': 'host-native'},
}
_ENGLISH_LANGUAGE = re.compile(r'^en(?:-|$)', re.IGNORECASE)
_DIMENSION = re.compile(r'(\d{2,5})\s*[×xX*]\s*(\d{2,5})')


# --- small helpers -----------------------------------------------------------


def _js_round(value: float) -> int:
    """Round half up like JavaScript's ``Math.round``."""
    return math.floor(value + 0.5)


def _ui_language(rec: dict) -> str:
    lang = rec.get('lang')
    return lang if lang in _UI_LANGUAGES else 'en'


def _lang_field(lang: str) -> str:
    return {'zh-TW': 'zh_tw'}.get(lang, lang)


def _localized(obj: object, base: str, lang: str) -> str:
    """Read one display string written once in the confirmed UI language."""
    if not isinstance(obj, dict):
        return ''
    value = obj.get(f'{base}_{_lang_field(lang)}')
    if value is not None:
        return str(value)
    value = obj.get(base)
    if value is not None:
        if isinstance(value, dict):
            for key in _LANG_FALLBACK.get(lang, _LANG_FALLBACK['en']):
                if value.get(key):
                    return str(value[key])
            return ''
        return str(value)
    for key in _LANG_FALLBACK.get(lang, _LANG_FALLBACK['en']):
        suffixed = obj.get(f'{base}_{key}')
        if suffixed:
            return str(suffixed)
    return ''


def _check_keys(selection: object, allowed: frozenset, label: str) -> dict:
    if not isinstance(selection, dict):
        raise SelectionError(f'{label} selection must be an object')
    unknown = sorted(set(selection) - allowed)
    if unknown:
        raise SelectionError(
            f'{label} selection has unknown fields: {", ".join(unknown)}'
        )
    return selection


def _value_of(spec: object) -> object:
    """Unwrap ``{"value": x}`` recommendation fields; pass raw values through."""
    if isinstance(spec, dict) and 'value' in spec:
        return spec['value']
    return spec if not isinstance(spec, dict) else None


def _recommend_id(rec: dict, field: str) -> Optional[str]:
    """Return the recommended catalog id from ``recommend`` or a legacy field."""
    recommend = rec.get('recommend')
    value = recommend.get(field) if isinstance(recommend, dict) else None
    if value is None or value == '':
        legacy = rec.get(field)
        if isinstance(legacy, dict):
            value = legacy.get('value')
    if value is None or value == '':
        return None
    if isinstance(value, list):
        value = value[0] if value else None
    if value is None:
        return None
    aliases = _REC_ALIASES.get(field, {})
    value = aliases.get(value, value)
    return None if value == '' else str(value)


def _recommend_value(rec: dict, field: str) -> object:
    """Return a recommendation value that may be a list (``image_usage``)."""
    recommend = rec.get('recommend')
    value = recommend.get(field) if isinstance(recommend, dict) else None
    if value is None:
        legacy = rec.get(field)
        if isinstance(legacy, dict):
            value = legacy.get('value')
    return value


def _normalize_ids(field: str, value: object) -> list[str]:
    if value is None:
        return []
    items = value if isinstance(value, list) else [value]
    aliases = _REC_ALIASES.get(field, {})
    out: list[str] = []
    for item in items:
        if item is None or item == '':
            continue
        item = aliases.get(item, item)
        if item and item not in out:
            out.append(str(item))
    return out


def _catalog_ids(catalogs: dict, key: str) -> list[str]:
    ids: list[str] = []
    for item in catalogs.get(key) or []:
        if not isinstance(item, dict):
            continue
        if isinstance(item.get('items'), list):
            ids.extend(
                str(sub.get('id')) for sub in item['items']
                if isinstance(sub, dict) and sub.get('id')
            )
        elif item.get('id'):
            ids.append(str(item['id']))
    return ids


def _is_ppt_canvas(canvas: object) -> bool:
    return str(canvas or '').lower() in ('ppt169', 'ppt43')


def _canvas_dimensions(canvas: object, catalogs: dict) -> Optional[tuple[int, int]]:
    dim = next(
        (item.get('dim') for item in catalogs.get('canvas') or []
         if isinstance(item, dict) and item.get('id') == canvas),
        None,
    )
    match = _DIMENSION.search(str(dim or canvas or ''))
    return (int(match.group(1)), int(match.group(2))) if match else None


def _default_body_size(canvas: object, purpose: object, catalogs: dict) -> int:
    """Mirror app.js ``defaultBodySizeForCanvas`` (px, per canvas-formats.md)."""
    if _is_ppt_canvas(canvas):
        return {'text': 20, 'presentation': 32}.get(str(purpose), 24)
    dims = _canvas_dimensions(canvas, catalogs)
    if not dims:
        return 40  # legacy invalid-custom fallback
    short, long_ = min(dims), max(dims)
    span = min(long_, 3 * short)
    return _js_round(span * 0.029)


def _derive_size(role: str, body: float, ppt: bool) -> int:
    raw = body * SIZE_RATIO.get(role, 1)
    return _js_round(raw / 2) * 2 if ppt else _js_round(raw)


# --- typography and color ----------------------------------------------------


def _font_css(primary: object, catalogs: dict) -> str:
    target = str(primary or '').strip().lower()
    for entry in catalogs.get('fonts') or []:
        if not isinstance(entry, dict):
            continue
        if str(entry.get('id') or '').strip().lower() == target:
            return str(entry.get('css') or 'sans-serif').strip() or 'sans-serif'
    return 'sans-serif'


def _norm_font(font: object, english_primary: bool, catalogs: dict) -> dict:
    font = dict(font) if isinstance(font, dict) else {}
    primary = font.get('primary')
    english = font.get('english')
    if english_primary:
        primary = primary or font.get('latin') or font.get('cjk') or ''
    else:
        primary = primary or font.get('cjk') or ''
        english = english or font.get('latin') or ''
    out = {'primary': str(primary or '')}
    if not english_primary:
        out['english'] = str(english or '')
    out['css'] = (
        str(font.get('css') or '').strip()
        or _font_css(primary, catalogs)
    )
    return out


def _authored_body_size(candidate: dict) -> Optional[float]:
    body = candidate.get('body')
    sizes = candidate.get('sizes')
    size = candidate.get('size')
    value = (
        candidate.get('body_size') or candidate.get('body_baseline')
        or candidate.get('body_px')
        or (sizes.get('body') if isinstance(sizes, dict) else None)
        or (size.get('body') if isinstance(size, dict) else None)
        or (body.get('size') if isinstance(body, dict) else None)
        or (body.get('font_size') if isinstance(body, dict) else None)
    )
    if value is None:
        return None
    match = re.fullmatch(
        r'\s*([0-9]*\.?[0-9]+)\s*(?:px)?\s*', str(value), re.IGNORECASE,
    )
    if not match:
        return None
    number = float(match.group(1))
    return number if number > 0 else None


def _project_typography(
    candidate: object,
    *,
    canvas: object,
    purpose: object,
    english_primary: bool,
    lang: str,
    catalogs: dict,
) -> dict:
    candidate = candidate if isinstance(candidate, dict) else {}
    heading = candidate.get('heading')
    body = candidate.get('body')
    if not (isinstance(heading, dict) and isinstance(body, dict)):
        raise SelectionError(
            'the selected design direction has no complete typography '
            '(heading and body are required); use the Confirm UI page'
        )
    ppt = _is_ppt_canvas(canvas)
    body_size = _authored_body_size(candidate)
    if body_size is None:
        body_size = _default_body_size(canvas, purpose, catalogs)
    return {
        'name': _localized(candidate, 'name', lang) or str(candidate.get('name') or ''),
        'heading': _norm_font(heading, english_primary, catalogs),
        'body': _norm_font(body, english_primary, catalogs),
        'body_size': _js_round(body_size * 100) / 100,
        'body_size_unit': 'px',
        'sizes': {role: _derive_size(role, body_size, ppt) for role in SIZE_ROLES},
    }


def _norm_palette(candidate: object) -> dict:
    if not isinstance(candidate, dict):
        return {}
    source = candidate.get('palette') if isinstance(candidate.get('palette'), dict) \
        else candidate
    palette = {}
    for role, keys in PALETTE_ROLES.items():
        value = next((source.get(key) for key in keys if source.get(key) is not None), None)
        if value is not None:
            palette[role] = value
    return palette


def _norm_image_strategy(candidate: object, lang: str) -> dict:
    candidate = candidate if isinstance(candidate, dict) else {}
    out = {
        'name': _localized(candidate, 'name', lang) or str(candidate.get('name') or ''),
        'rendering': str(candidate.get('rendering') or ''),
        'visual': _localized(candidate, 'visual', lang),
        'mood': _localized(candidate, 'mood', lang),
    }
    behavior = (
        _localized(candidate, 'behavior', lang)
        or candidate.get('behavior') or candidate.get('custom') or ''
    )
    if behavior:
        out['behavior'] = behavior
    return out


# --- stage 1 -----------------------------------------------------------------


def stage1_payload(
    project_path: Path,
    confirm_dir: Path,
    selection: dict,
    rec: Optional[dict] = None,
) -> dict:
    """Return the Stage-1 payload the page submits, projected from ``selection``."""
    _check_keys(selection, STAGE1_KEYS, 'Stage 1')
    if rec is None:
        status, rec = confirm_server.build_recommendations_payload(
            project_path, confirm_dir,
        )
        if status != 200:
            raise SelectionError(str(rec.get('error') or 'Stage 1 is not ready'))

    prose = selection.get('prose') or {}
    if not isinstance(prose, dict):
        raise SelectionError('selection.prose must be an object')
    unknown = sorted(set(prose) - set(PROSE_FIELDS))
    if unknown:
        raise SelectionError(f'selection.prose has unknown fields: {", ".join(unknown)}')

    payload: dict = {}
    for field in PROSE_FIELDS:
        spec = rec.get(field)
        locked = isinstance(spec, dict) and spec.get('locked') is True
        value = spec.get('value') if isinstance(spec, dict) else spec
        text = '' if value is None else str(value)
        if field in prose and not locked:
            override = prose[field]
            if not isinstance(override, str):
                raise SelectionError(f'selection.prose.{field} must be a string')
            text = override
        payload[field] = text

    canvas = selection.get('canvas') or _recommend_id(rec, 'canvas')
    if not canvas:
        catalogs = confirm_server._build_catalogs()
        ids = _catalog_ids(catalogs, 'canvas')
        canvas = ids[0] if ids else None
    if not isinstance(canvas, str) or not canvas.strip():
        raise SelectionError('selection.canvas must be a non-empty canvas id')
    payload['canvas'] = canvas

    language = selection.get('primary_language') or rec.get('primary_language')
    if language and str(language) != 'und':
        payload['primary_language'] = str(language)

    options = rec.get('template_options')
    digest = options.get('options_sha256') if isinstance(options, dict) else None
    if not digest:
        raise SelectionError('Stage 1 recommendations carry no template options')
    payload['options_sha256'] = digest

    # An omitted choice is the page's initial state: the recommended default
    # mode, with a sole supplied root preselected.
    template = selection.get('template')
    if template is None:
        template = {
            'mode': str(options.get('default_mode') or 'free_design'),
            'selection_keys': list(options.get('preselected_keys') or []),
        }
    if not isinstance(template, dict) or template.get('mode') not in (
        'free_design', 'templates',
    ):
        raise SelectionError(
            'selection.template.mode must be free_design or templates'
        )
    keys = template.get('selection_keys')
    if keys is None:
        keys = list(options.get('preselected_keys') or []) \
            if template['mode'] == 'templates' else []
    if not isinstance(keys, list) or not all(isinstance(key, str) for key in keys):
        raise SelectionError('selection.template.selection_keys must be a string array')
    payload['template_selection'] = {
        'mode': template['mode'],
        'selection_keys': [] if template['mode'] == 'free_design' else list(keys),
    }
    style = selection.get('preferred_visual_style', '')
    if not isinstance(style, str) or (style and style not in themes.SAMPLES):
        raise SelectionError('Unknown visual style')
    if style:
        payload['preferred_visual_style'] = style
    payload['stage'] = 'stage1'
    return payload


# --- stage 2 -----------------------------------------------------------------


def _stage1_result(confirm_dir: Path) -> dict:
    result_file = confirm_dir / confirm_server.RESULT_NAME
    try:
        return confirm_server._read_result_object(result_file)
    except (OSError, ValueError) as exc:
        raise SelectionError(f'Stage 1 is not confirmed yet: {exc}') from exc


def _bool_value(spec: object, fallback: bool) -> bool:
    if spec is None:
        return fallback
    value = spec.get('value') if isinstance(spec, dict) else spec
    return value if isinstance(value, bool) else fallback


def _requested_bool(selection: dict, key: str, rec: dict, fallback: bool) -> bool:
    if key in selection:
        if not isinstance(selection[key], bool):
            raise SelectionError(f'selection.{key} must be a boolean')
        return selection[key]
    return _bool_value(rec.get(key), fallback)


def theme_locks(rec, stage1):
    locks = dict(stage1.get('_locked_recommendations') or {})
    for field in ('color', 'image_strategy'):
        spec = rec.get(field)
        if isinstance(spec, dict) and spec.get('locked') is True and isinstance(spec.get('value'), dict):
            locks[field] = spec['value']
    return {key: value for key, value in locks.items() if isinstance(value, dict)}


def theme_preference(candidate, field):
    # The strategist records an explicit brief constraint on each affected candidate.
    spec = candidate.get(field)
    return isinstance(spec, dict) and spec.get('locked') is True


def stage2_payload(
    project_path: Path,
    confirm_dir: Path,
    selection: dict,
    rec: Optional[dict] = None,
) -> dict:
    """Return the final payload the page submits, projected from ``selection``.

    Every omitted field takes the value the page would initialize from the
    recommendation for an untouched form with ``direction`` selected.
    """
    _check_keys(selection, STAGE2_KEYS, 'Stage 2')
    if rec is None:
        status, rec = confirm_server.build_recommendations_payload(
            project_path, confirm_dir,
        )
        if status != 200:
            raise SelectionError(str(rec.get('error') or 'Stage 2 is not ready'))
    catalogs = confirm_server._build_catalogs()
    lang = _ui_language(rec)
    stage1 = _stage1_result(confirm_dir)

    directions = rec.get('design_directions')
    candidates = directions.get('candidates') if isinstance(directions, dict) else None
    if not isinstance(candidates, list) or len(candidates) != 3:
        raise SelectionError(
            'design_directions must carry exactly three candidates; this '
            'recommendation uses a legacy shape, use the Confirm UI page'
        )
    index = selection.get('direction', directions.get('selected', 0))
    if isinstance(index, bool) or not isinstance(index, int) \
            or not 0 <= index < len(candidates):
        raise SelectionError('selection.direction must be an integer 0, 1 or 2')
    candidate = candidates[index]
    if not isinstance(candidate, dict):
        raise SelectionError('the selected design direction is malformed')

    canvas = stage1.get('canvas') or payload_canvas(rec)
    language = stage1.get('primary_language') or rec.get('primary_language') or ''
    english_primary = bool(_ENGLISH_LANGUAGE.match(str(language)))
    ppt = _is_ppt_canvas(canvas)
    purpose = (
        selection.get('delivery_purpose')
        or _recommend_id(rec, 'delivery_purpose')
        or candidate.get('delivery_purpose')
        or 'balanced'
    )

    payload: dict = {}
    for field in PROSE_FIELDS:
        payload[field] = str(stage1.get(field) or '')
    payload['canvas'] = canvas
    if language and str(language) != 'und':
        payload['primary_language'] = str(language)
    if ppt:
        payload['delivery_purpose'] = str(purpose)

    for field in ('mode', 'visual_style'):
        value = candidate.get(field)
        if not value:
            raise SelectionError(
                f'the selected design direction has no {field}; '
                'use the Confirm UI page'
            )
        payload[field] = str(value)
        payload[f'{field}_behavior'] = (
            _behavior(candidate, field, lang) if value == 'custom' else ''
        )

    preferred_style = stage1.get('preferred_visual_style')
    style = selection.get('visual_style_override', preferred_style)
    if style:
        if style not in _catalog_ids(catalogs, 'visual_styles') or style == 'custom':
            raise SelectionError('Unknown visual style')
        payload['visual_style'] = style
        payload['visual_style_override'] = style
        payload.pop('visual_style_behavior', None)

    locked = theme_locks(rec, stage1)
    color = locked.get('color') or candidate.get('color')
    payload['color'] = {
        'name': _localized(color, 'name', lang) or str(
            (color or {}).get('name') if isinstance(color, dict) else ''
        ),
        'palette': _norm_palette(color),
    }
    source = selection.get('palette_source')
    if source is None and 'visual_style_override' not in selection and style in themes.SAMPLES:
        keep_palette = (locked.get('color') or theme_preference(candidate, 'color')
                        or confirm_server._template_confirmation_required(project_path))
        source = 'direction' if keep_palette else 'sample'
    if source is not None:
        if style not in themes.SAMPLES or source not in ('sample', 'direction'):
            raise SelectionError('Choose a catalog sample and a valid palette source')
        if source == 'sample':
            if locked.get('color') or theme_preference(candidate, 'color') or confirm_server._template_confirmation_required(project_path):
                raise SelectionError('This design uses the specified or template palette')
            entries = (entry for group in catalogs['visual_styles'] for entry in group.get('items', [group]))
            entry = next(item for item in entries if item.get('id') == style)
            payload['color'] = {'name': _localized(entry, 'label', lang) or style, 'palette': themes.palette(style)}
        payload['palette_source'] = source
    payload['typography'] = _project_typography(
        candidate.get('typography'),
        canvas=canvas,
        purpose=purpose,
        english_primary=english_primary,
        lang=lang,
        catalogs=catalogs,
    )
    icons = _normalize_ids('icons', candidate.get('icons'))
    if not icons:
        raise SelectionError(
            'the selected design direction has no icons; use the Confirm UI page'
        )
    payload['icons'] = icons[0]

    page_count = selection.get('page_count')
    if page_count is None:
        page_count = _value_of(rec.get('page_count'))
    payload['page_count'] = '' if page_count is None else str(page_count)

    usage = _normalize_ids(
        'image_usage',
        selection.get('image_usage')
        if selection.get('image_usage') is not None
        else _recommend_value(rec, 'image_usage'),
    )
    valid_usage = _catalog_ids(catalogs, 'image_usage')
    usage = [item for item in usage if item in valid_usage]
    if not usage:
        usage = valid_usage[:1]
    if 'none' in usage and len(usage) > 1:
        raise SelectionError('"none" cannot be combined with other image sources')
    payload['image_usage'] = usage

    notes = selection.get('image_notes')
    if notes is None:
        notes = _value_of(rec.get('image_notes'))
    notes = '' if notes is None else str(notes)
    origin = selection.get('image_notes_origin')
    if origin is not None:
        if origin not in ('recommended', 'user'):
            raise SelectionError('Invalid image notes origin')
        payload['image_notes_origin'] = origin
        if origin == 'recommended' and set(usage) != set(_normalize_ids(
                'image_usage', _recommend_value(rec, 'image_usage'))):
            notes = ''
    if notes.strip():
        payload['image_notes'] = notes

    if 'ai' in usage:
        path = (
            selection.get('image_ai_path')
            or _recommend_id(rec, 'image_ai_path')
        )
        if not path:
            paths = _catalog_ids(catalogs, 'image_ai_path')
            path = paths[0] if paths else None
        if not path:
            raise SelectionError('no AI acquisition path is available')
        payload['image_ai_path'] = str(path)
        payload['image_strategy'] = _norm_image_strategy(
            locked.get('image_strategy') or candidate.get('image_strategy'), lang,
        )

    requirement = selection.get('ai_requirement')
    assets = selection.get('required_assets', [])
    if requirement is not None:
        if 'ai' not in usage or requirement not in ('allowed', 'required'):
            raise SelectionError('AI 配图意图与来源不一致')
        payload['ai_requirement'] = requirement
    if requirement == 'required':
        if not isinstance(assets, list) or not 1 <= len(assets) <= 100:
            raise SelectionError('请为必需配图指定目标页及用途')
        seen = set()
        rows = []
        for row in assets:
            if not isinstance(row, dict):
                raise SelectionError('Invalid required asset')
            key, page, purpose = (row.get(k) for k in ('id', 'page', 'purpose'))
            if not isinstance(key, str) or not re.fullmatch(r'ai-[a-z0-9-]{1,64}', key) or key in seen:
                raise SelectionError('Invalid or duplicate AI asset ID')
            if type(page) is not int or page < 1 or (str(page_count).strip().isdecimal() and page > int(page_count)):
                raise SelectionError('必需配图的页号超出本稿范围')
            if not isinstance(purpose, str) or not purpose.strip():
                raise SelectionError('请填写配图用途')
            seen.add(key)
            rows.append({'id': key, 'page': page, 'purpose': purpose.strip(), 'filename': key + '.png'})
        payload['required_assets'] = rows
    elif assets:
        raise SelectionError('必需配图必须启用“生成并使用”')
    rendering = selection.get('rendering_override')
    if source and rendering == 'direction':
        rendering = None
    elif source and not rendering and 'ai' in usage and not (
            locked.get('image_strategy') or theme_preference(candidate, 'image_strategy')):
        rendering = themes.SAMPLES[style][1]
    if rendering:
        if locked.get('image_strategy') and rendering != locked['image_strategy'].get('rendering'):
            raise SelectionError('This design uses a locked image rendering')
        if 'ai' not in usage or rendering not in confirm_server._ai_rendering_ids():
            raise SelectionError('Invalid AI rendering preset')
        payload['image_strategy'] = {'rendering': rendering, 'name': rendering}

    for key, fallback in PROACTIVE_DEFAULTS.items():
        payload[key] = _requested_bool(selection, key, rec, fallback)

    generation_mode = (
        selection.get('generation_mode')
        or _recommend_id(rec, 'generation_mode')
    )
    if not generation_mode:
        modes = _catalog_ids(catalogs, 'generation_mode')
        generation_mode = modes[0] if modes else None
    if not generation_mode:
        raise SelectionError('no generation mode is available')
    payload['generation_mode'] = str(generation_mode)

    refine = _requested_bool(selection, 'refine_spec', rec, False)
    depth = (
        selection.get('design_spec_depth')
        or _value_of(rec.get('design_spec_depth'))
        or 'brief'
    )
    if depth not in ('brief', 'complete'):
        raise SelectionError('selection.design_spec_depth must be brief or complete')
    if generation_mode == 'split' or refine:
        depth = 'complete'
    payload['refine_spec'] = refine
    payload['design_spec_depth'] = depth

    application = selection.get('template_application')
    if application is None:
        application = _value_of(rec.get('template_application'))
    if isinstance(application, str) and application.strip():
        payload['template_application'] = application

    payload['stage'] = 'final'
    return payload


def payload_canvas(rec: dict) -> Optional[str]:
    return _recommend_id(rec, 'canvas')


def _behavior(candidate: dict, field: str, lang: str) -> str:
    return str(
        _localized(candidate, f'{field}_behavior', lang)
        or candidate.get(f'{field}_behavior') or ''
    )


# --- entry -------------------------------------------------------------------


def build_payload(
    project_path: Path,
    confirm_dir: Path,
    stage: int,
    selection: dict,
    rec: Optional[dict] = None,
) -> dict:
    if stage == 1:
        return stage1_payload(project_path, confirm_dir, selection, rec)
    if stage == 2:
        return stage2_payload(project_path, confirm_dir, selection, rec)
    raise SelectionError('stage must be 1 or 2')


def submit(
    project_path: Path,
    stage: int,
    selection: dict,
    *,
    via: str,
    evidence: Optional[dict] = None,
    expected_revision: Optional[str] = None,
) -> tuple[int, dict, Optional[dict]]:
    """Project ``selection`` and persist it through the unchanged validation.

    Returns ``(status, body, payload)``. ``payload`` is the projected
    confirmation payload regardless of the outcome, for diagnostics.
    """
    project_path = Path(project_path).resolve()
    confirm_dir = project_path / confirm_server.CONFIRM_DIR_NAME
    status, rec = confirm_server.build_recommendations_payload(project_path, confirm_dir)
    if status != 200:
        raise SelectionError(str(rec.get('error') or 'no active recommendation'))
    if expected_revision and confirm_server._json_sha256(rec) != expected_revision:
        return 409, {'code': 'stale_view', 'error': 'The recommendation changed.'}, None
    payload = build_payload(project_path, confirm_dir, stage, selection, rec)
    status, body = confirm_server.apply_confirmation(
        project_path,
        confirm_dir,
        payload,
        via=via,
        evidence=evidence,
        expected_revision=expected_revision,
    )
    return status, body, payload
