#!/usr/bin/env python3
"""
PPT Master - Template Covers for Host Surfaces

Resolve a cover image for a template candidate and return one browsable page
of the Stage-1 catalog with small inline covers, so a host card can show a
visual gallery without serving files.

Cover sources, in order:
    1. A cover library laid out like the team library
       ``<root>/<kind>/<id>/cover.webp``, from ``PPT_MASTER_DSH_COVER_LIBRARY``.
    2. The workspace's own ``exports/*_cover.webp`` (review evidence that
       never takes part in any selection digest).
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


def cover_for(kind: str, template_id: str, workspace_root: Path) -> Optional[str]:
    path = _library_cover(kind, template_id) or _workspace_cover(workspace_root)
    return cover_data_url(path) if path is not None else None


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
) -> dict:
    """Return one page of Stage-1 template candidates with inline covers."""
    if kind not in KINDS + ('all', 'explicit'):
        raise CommandError('bad_request', f'kind must be one of: {", ".join(KINDS + ("all", "explicit"))}')
    offset = max(0, int(offset or 0))
    limit = min(max(1, int(limit or DEFAULT_LIMIT)), MAX_LIMIT)
    query = (query or '').strip().casefold()
    project_path = Path(project_path).resolve()
    options, _ = _stage1_options(project_path)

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
        'items': [
            {
                'key': str(item.get('key')),
                'kind': str(item.get('kind')),
                'id': str(item.get('id') or item.get('label') or ''),
                'label': str(item.get('label') or item.get('id') or ''),
                'summary': str(item.get('summary') or ''),
                'source': str(item.get('source') or 'library'),
                'cover': cover_for(
                    str(item.get('kind')), str(item.get('id') or ''),
                    Path(str(item.get('workspace_root'))),
                ) if item.get('workspace_root') else None,
            }
            for item in window
        ],
    }
