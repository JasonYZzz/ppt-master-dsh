#!/usr/bin/env python3
"""
PPT Master - Slide Preview for Host Surfaces

Turn one authored page under ``svg_output/`` into a self-contained SVG that an
``<img>`` can render anywhere: icons inlined and raster images embedded as
data URIs, exactly the materialization the live-preview editor serves, minus
the server. Vector and Office-embedded images cannot be embedded for an
``<img>`` context and are reported as warnings instead.

Usage:
    from surface.slide_preview import list_slides, slide

    listing = list_slides(project_path)
    one = slide(project_path, "P03.svg")

Dependencies:
    The svg_editor runtime (it imports Flask) and Pillow (optional)
"""

from __future__ import annotations

import base64
import html
import os
import re
import sys
from pathlib import Path
from typing import Optional
from xml.etree import ElementTree as ET

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from resource_paths import icon_dir_for_project  # noqa: E402
from slide_roster import discover_slide_svgs  # noqa: E402
from svg_editor.server import (  # noqa: E402
    _inline_icons,
    _normalize_preview_hrefs,
    _register_svg_namespaces,
)
from svg_finalize.embed_images import _optimize_image_bytes, get_mime_type  # noqa: E402
from svg_to_pptx.geometry_properties import (  # noqa: E402
    GeometryStyleError,
    materialize_inline_geometry_properties,
)
from surface._io import CommandError  # noqa: E402

MAX_BYTES = 400_000
DEFAULT_MAX_DIMENSION = 1280
SMALL_MAX_DIMENSION = 960
PREVIEW_DIR_NAME = '.preview/live'
_RASTER_HREF = re.compile(r'href="(?!data:)([^"]+\.(?:png|jpe?g|gif|webp))"', re.IGNORECASE)
_OTHER_HREF = re.compile(r'<image\b[^>]*\bhref="(?!data:)([^"]+)"', re.IGNORECASE)


def _svg_dir(project_path: Path) -> Path:
    return Path(project_path).resolve() / 'svg_output'


def list_slides(project_path: Path) -> dict:
    """Return every page under ``svg_output/`` in roster order with its parse state."""
    svg_dir = _svg_dir(project_path)
    slides: list[dict] = []
    if svg_dir.is_dir():
        for index, path in enumerate(discover_slide_svgs(svg_dir), start=1):
            try:
                mtime = path.stat().st_mtime
            except OSError as exc:
                slides.append({
                    'index': index, 'file': path.name, 'mtime': None,
                    'ok': False, 'error': str(exc),
                })
                continue
            ok, error = True, None
            try:
                ET.parse(path)
            except (ET.ParseError, OSError) as exc:
                ok, error = False, f'XML parse error: {exc}'
            slides.append({
                'index': index, 'file': path.name, 'mtime': mtime,
                'ok': ok, 'error': error,
            })
    return {
        'project': str(Path(project_path).resolve()),
        'svg_output': str(svg_dir),
        'total': len(slides),
        'slides': slides,
    }


def _find(project_path: Path, name: str) -> Path:
    svg_dir = _svg_dir(project_path)
    if svg_dir.is_dir():
        for path in discover_slide_svgs(svg_dir):
            if path.name == name:
                return path
    raise CommandError('not_found', f'slide not found: {name}', 404)


def _embed_images(content: str, svg_dir: Path, max_dimension: int) -> tuple[str, list[dict]]:
    """Replace raster image hrefs with data URIs; keep everything else."""
    warnings: list[dict] = []
    project_root = svg_dir.parent.resolve()

    def replace(match: re.Match) -> str:
        raw = html.unescape(match.group(1))
        target = Path(raw) if os.path.isabs(raw) else svg_dir / raw
        try:
            resolved = target.resolve()
            resolved.relative_to(project_root)
        except (OSError, ValueError):
            warnings.append({'image': raw, 'reason': 'image path escapes the project'})
            return match.group(0)
        if not resolved.is_file():
            warnings.append({'image': raw, 'reason': 'image not found'})
            return match.group(0)
        try:
            data = resolved.read_bytes()
            mime = get_mime_type(str(resolved), data)
            data = _optimize_image_bytes(
                data, mime, compress=True, max_dimension=max_dimension,
            )
        except (OSError, ValueError) as exc:
            warnings.append({'image': raw, 'reason': f'{type(exc).__name__}: {exc}'})
            return match.group(0)
        encoded = base64.b64encode(data).decode('ascii')
        return f'href="data:{mime};base64,{encoded}"'

    return _RASTER_HREF.sub(replace, content), warnings


def _warn_unembedded(content: str) -> list[dict]:
    out: list[dict] = []
    for href in _OTHER_HREF.findall(content):
        out.append({
            'image': html.unescape(href),
            'reason': 'vector or Office image is not embedded; it may render blank',
        })
    return out


def _build(path: Path, project_path: Path, max_dimension: int) -> tuple[str, list[dict], bool]:
    root = ET.parse(path).getroot()
    materialize_inline_geometry_properties(root)
    _normalize_preview_hrefs(root)
    _register_svg_namespaces()
    content = ET.tostring(root, encoding='unicode', xml_declaration=False)
    content, warnings = _inline_icons(
        content, icon_dir_for_project(project_path), path.parent,
    )
    embedded, image_warnings = _embed_images(content, path.parent, max_dimension)
    warnings.extend(image_warnings)
    downscaled = False
    if len(embedded.encode('utf-8')) > MAX_BYTES and max_dimension > SMALL_MAX_DIMENSION:
        embedded, image_warnings = _embed_images(
            content, path.parent, SMALL_MAX_DIMENSION,
        )
        warnings.extend(image_warnings)
        downscaled = True
    warnings.extend(_warn_unembedded(embedded))
    return embedded, warnings, downscaled


def slide(
    project_path: Path,
    name: str,
    *,
    max_dimension: int = DEFAULT_MAX_DIMENSION,
    write: bool = False,
    cwd: Optional[Path] = None,
) -> dict:
    """Return one self-contained slide preview.

    With ``write`` the preview is also published under
    ``<project>/.preview/live/`` so a host document viewer can open the file.
    """
    project_path = Path(project_path).resolve()
    path = _find(project_path, name)
    try:
        svg, warnings, downscaled = _build(
            path, project_path, max(320, min(int(max_dimension or DEFAULT_MAX_DIMENSION), 4096)),
        )
    except ET.ParseError as exc:
        raise CommandError('bad_slide', f'XML parse error: {exc}', 409) from exc
    except GeometryStyleError as exc:
        raise CommandError('bad_slide', f'Invalid inline geometry: {exc}', 409) from exc
    try:
        mtime = path.stat().st_mtime
    except OSError:
        mtime = None
    result = {
        'file': path.name,
        'mtime': mtime,
        'svg': svg,
        'bytes': len(svg.encode('utf-8')),
        'warnings': warnings,
        'downscaled': downscaled,
        'openable': None,
    }
    if write:
        target = project_path / PREVIEW_DIR_NAME / path.name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(svg, encoding='utf-8')
        result['openable'] = _workspace_relative(target, cwd)
    return result


def _workspace_relative(path: Path, cwd: Optional[Path]) -> Optional[str]:
    if cwd is None:
        return None
    try:
        relative = os.path.relpath(path, Path(cwd).resolve())
    except ValueError:  # different drives on Windows
        return None
    return None if relative.startswith('..') else relative.replace(os.sep, '/')
