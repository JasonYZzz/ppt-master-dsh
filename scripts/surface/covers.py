#!/usr/bin/env python3
"""
PPT Master - Template Covers for Host Surfaces

Resolve a cover image for a template candidate and return one browsable page
of the Stage-1 catalog with small inline covers, so a host card can show a
visual gallery without serving files.

Cover sources, in order:
    1. The workspace's own ``exports/*_cover.webp``.
    2. A cover library laid out like the team library
       ``<root>/<kind>/<id>/cover.webp``, from ``PPT_MASTER_DSH_COVER_LIBRARY``.
    3. Nothing: the card draws a placeholder tile.

Usage:
    from surface.covers import page

    result = page(project_path, kind="deck", offset=0, limit=12)

Dependencies:
    Pillow (optional; without it no cover is embedded)
"""

from __future__ import annotations

import base64
import io
import os
import sys
from collections import deque
from pathlib import Path
from typing import Optional

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from confirm_ui import server as confirm_server  # noqa: E402
from surface._io import CommandError  # noqa: E402

COVER_LIBRARY_ENV = 'PPT_MASTER_DSH_COVER_LIBRARY'
KINDS = ('brand', 'style', 'layout', 'deck')
COVER_WIDTH = 400
COVER_QUALITY = 78
DEFAULT_LIMIT = 12
MAX_LIMIT = 24


def library_root() -> Optional[Path]:
    raw = os.environ.get(COVER_LIBRARY_ENV, '').strip()
    if not raw:
        return None
    root = Path(raw).expanduser()
    return root if root.is_dir() else None


def _library_cover(kind: str, template_id: str) -> Optional[Path]:
    root = library_root()
    if root is None:
        return None
    for folder in (kind, f'{kind}s'):
        for name in ('cover.webp', 'cover.png', 'cover.jpg'):
            candidate = root / folder / template_id / name
            if candidate.is_file():
                return candidate
    return None


def _workspace_cover(workspace_root: Path) -> Optional[Path]:
    exports = workspace_root / 'exports'
    if not exports.is_dir():
        return None
    return next(
        (path for path in sorted(exports.iterdir())
         if path.is_file() and path.name.endswith('_cover.webp')),
        None,
    )


def cover_data_url(path: Path, *, max_width: int = COVER_WIDTH) -> Optional[str]:
    """Return a downscaled JPEG data URL, or ``None`` when Pillow is missing."""
    try:
        from PIL import Image
    except ImportError:
        return None
    try:
        with Image.open(path) as image:
            image.load()
            if image.width > max_width and image.width > 0:
                height = max(1, round(image.height * max_width / image.width))
                image = image.resize((max_width, height), Image.LANCZOS)
            if image.mode not in ('RGB', 'RGBA'):
                image = image.convert('RGBA' if 'A' in image.mode else 'RGB')
            buffer = io.BytesIO()
            image.convert('RGB').save(buffer, 'JPEG', quality=COVER_QUALITY)
    except (OSError, ValueError):
        return None
    return 'data:image/jpeg;base64,' + base64.b64encode(buffer.getvalue()).decode('ascii')


def _card_item(item: dict, builtin_keys: set[str]) -> dict:
    key = item['key']
    kind = item['kind']
    template_id = item.get('id') or ''
    workspace = Path(item['workspace_root']) if item.get('workspace_root') else None
    path = _workspace_cover(workspace) if workspace else None
    # Explicit and same-ID local workspaces must never borrow another template's cover.
    if template_id and (key in builtin_keys or f'library:{kind}:{template_id}' not in builtin_keys):
        path = path or _library_cover(kind, template_id)
    return {
        'key': key, 'kind': kind, 'id': template_id or item.get('label', ''),
        'label': item.get('label') or template_id, 'summary': item.get('summary') or '',
        'source': item.get('source') or 'library',
        'cover': cover_data_url(path) if path else None,
    }


def featured(options: dict, selected_keys=()) -> list[dict]:
    """At most five actual candidates, including selected and explicitly specified roots."""
    library = options.get('library', {})
    groups = {kind: list(library.get(kind, [])) for kind in ('deck', 'style', 'layout', 'brand')}
    catalog = {item['key']: item for group in groups.values() for item in group}
    builtin = {key for key in catalog if not key.startswith('library:local:')}
    catalog.update((item['key'], item) for item in options.get('explicit', []))
    requested = options.get('specified_keys', [item['key'] for item in options.get('explicit', [])])
    result = []
    seen = set()
    counts = dict.fromkeys(groups, 0)
    for key in [*selected_keys, *requested]:
        if key in catalog and key not in seen:
            result.append(_card_item(catalog[key], builtin))
            seen.add(key)
            counts[catalog[key]['kind']] += 1
            if len(result) == 5:
                return result

    # Fill evenly across kinds, preferring local library entries and usable images.
    remaining = {kind: deque(sorted((i for i in group if i['key'] not in seen),
                                    key=lambda i: not i['key'].startswith('library:local:')))
                 for kind, group in groups.items()}
    missing = []
    while len(result) < 5 and any(remaining.values()):
        kind = min((k for k in groups if remaining[k]), key=counts.get)
        item = _card_item(remaining[kind].popleft(), builtin)
        if item['cover']:
            result.append(item)
            counts[kind] += 1
        else:
            missing.append(item)
    while len(result) < 5 and missing:
        index = min(range(len(missing)), key=lambda i: counts[missing[i]['kind']])
        item = missing.pop(index)
        result.append(item)
        counts[item['kind']] += 1
    return result


def _stage1_options(project_path: Path) -> tuple[dict, dict]:
    confirm_dir = project_path / confirm_server.CONFIRM_DIR_NAME
    rec_file = confirm_dir / confirm_server.RECOMMENDATION_STAGE_NAMES[1]
    if not rec_file.is_file():
        raise CommandError(
            'not_ready', 'Stage 1 recommendations were not found; the catalog is only browsable in Stage 1', 409,
        )
    try:
        rec = confirm_server._read_json_object(rec_file)
        options, candidates = confirm_server._build_template_options(
            confirm_dir, recommendation=rec,
        )
    except (OSError, ValueError) as exc:
        raise CommandError('not_ready', str(exc), 409) from exc
    return options, candidates


def page(
    project_path: Path,
    *,
    kind: str = 'all',
    query: str = '',
    offset: int = 0,
    limit: int = DEFAULT_LIMIT,
    selected_keys: tuple | list = (),
) -> dict:
    """Return one page of Stage-1 template candidates with inline covers."""
    if kind not in KINDS + ('all', 'explicit', 'featured'):
        raise CommandError('bad_request', f'kind must be one of: {", ".join(KINDS + ("all", "explicit", "featured"))}')
    offset = max(0, int(offset or 0))
    limit = min(max(1, int(limit or DEFAULT_LIMIT)), MAX_LIMIT)
    query = (query or '').strip().casefold()
    project_path = Path(project_path).resolve()
    options, candidates = _stage1_options(project_path)
    if kind == 'featured':
        items = featured(options, selected_keys)
        return {'kind': kind, 'query': '', 'offset': 0, 'limit': 5, 'total': len(items), 'items': items}
    builtin = {key for key in candidates if key.startswith('library:') and not key.startswith('library:local:')}

    items: list[dict] = []
    if kind == 'explicit':
        items.extend(options.get('explicit') or [])
    elif kind == 'all':
        for name in KINDS:
            items.extend((options.get('library') or {}).get(name) or [])
        items.extend(options.get('explicit') or [])
    else:
        items.extend((options.get('library') or {}).get(kind) or [])

    if query:
        items = [
            item for item in items
            if query in ' '.join((
                str(item.get('label') or ''), str(item.get('id') or ''),
                str(item.get('summary') or ''),
            )).casefold()
        ]

    total = len(items)
    window = items[offset:offset + limit]
    return {
        'kind': kind,
        'query': query,
        'offset': offset,
        'limit': limit,
        'total': total,
        'items': [_card_item(item, builtin) for item in window],
    }
