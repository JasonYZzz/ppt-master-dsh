#!/usr/bin/env python3
"""
PPT Master - Host-Surface Drafts

Unsubmitted card input, saved by a host adapter when the user chooses to
continue later. A draft is kept apart from every receipt: the files under
``confirm_ui/`` are written only by the server's validation after a submit,
while a draft under ``.surface-drafts/`` is the user's own unfinished typing
and nothing reads it as a decision. A successful submit closes the draft of
its kind, so a receipt always wins over whatever was typed before it.

A kind holds one draft, or one per ``key`` when several can coexist: a review
draft is keyed by the preview it belongs to, so pausing a stage preview never
overwrites what was typed for the final review.

Every write carries the version its writer last saw. A write whose version is
not the stored one is refused with the current document, so an older session
can never overwrite what a newer one saved.

Usage:
    from surface import drafts

    drafts.write(project_path, "review", {...}, key="a1b2c3d4", base_version=1)
    stored = drafts.read(project_path, "review", key="a1b2c3d4")

Dependencies:
    None beyond the standard library (the lock and the atomic replace come
    from ``spec_review.store``).
"""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from surface._io import CommandError  # noqa: E402

DRAFT_DIR_NAME = '.surface-drafts'
KINDS = ('confirm', 'review')
MAX_BYTES = 64 * 1024
MAX_KEY_LENGTH = 40
_KEY = re.compile(r'^[A-Za-z0-9_-]{1,%d}$' % MAX_KEY_LENGTH)


def draft_dir(project_path: Path) -> Path:
    return Path(project_path).resolve() / DRAFT_DIR_NAME


def kind_of(request: dict) -> str:
    """The draft kind a request names, or a refusal."""
    kind = request.get('kind')
    if kind not in KINDS:
        raise CommandError('bad_request', f'kind must be one of: {", ".join(KINDS)}')
    return str(kind)


def key_of(request: dict) -> Optional[str]:
    """The optional key inside a kind, or a refusal when it is malformed."""
    value = request.get('key')
    if value is None:
        return None
    if not isinstance(value, str) or not _KEY.match(value):
        raise CommandError(
            'bad_request',
            f'key must be 1-{MAX_KEY_LENGTH} letters, digits, "-" or "_"',
        )
    return value


def _path(project_path: Path, kind: str, key: Optional[str]) -> Path:
    base = draft_dir(project_path)
    return base / kind / f'{key}.json' if key else base / f'{kind}.json'


def _lock(project_path: Path):
    from spec_review.store import file_mutex
    return file_mutex(draft_dir(project_path) / '.lock')


def _read(path: Path) -> Optional[dict]:
    try:
        document = json.loads(path.read_text(encoding='utf-8'))
    except FileNotFoundError:
        return None
    except (OSError, ValueError):
        return None
    if not isinstance(document, dict) or not isinstance(document.get('draft'), dict):
        return None
    version = document.get('version')
    if isinstance(version, bool) or not isinstance(version, int):
        return None
    return document


def read(project_path: Path, kind: str, *, key: Optional[str] = None) -> Optional[dict]:
    """One stored draft document, or ``None`` when there is none.

    A file that cannot be read or parsed counts as absent: an unreadable
    draft must never keep the user out of the card.
    """
    return _read(_path(project_path, kind, key))


def read_all(project_path: Path, kind: str) -> dict:
    """Every keyed draft of a kind, by key, so a caller can pick its own."""
    folder = draft_dir(project_path) / kind
    out: dict = {}
    if folder.is_dir():
        for path in sorted(folder.glob('*.json')):
            document = _read(path)
            if document is not None:
                out[path.stem] = document
    return out


def write(
    project_path: Path,
    kind: str,
    draft: dict,
    *,
    key: Optional[str] = None,
    base_version: Optional[int] = None,
    session: Optional[str] = None,
) -> dict:
    """Atomically store one draft and return the stored document.

    ``base_version`` is the version the writer last saw: ``None`` when it
    saw no draft at all. Any other stored state is a conflict.
    """
    if kind not in KINDS:
        raise CommandError('bad_request', f'kind must be one of: {", ".join(KINDS)}')
    if not isinstance(draft, dict):
        raise CommandError('bad_request', 'draft must be an object')
    if isinstance(base_version, bool) or not (
        base_version is None or (isinstance(base_version, int) and base_version >= 1)
    ):
        raise CommandError('bad_request', 'base_version must be a positive integer or null')
    try:
        payload = json.dumps(draft, ensure_ascii=False)
    except (TypeError, ValueError) as exc:
        raise CommandError('bad_request', f'draft is not serializable: {exc}') from exc
    if len(payload.encode('utf-8')) > MAX_BYTES:
        raise CommandError('bad_request', f'draft exceeds {MAX_BYTES // 1024} KB')
    path = _path(project_path, kind, key)
    with _lock(project_path):
        current = _read(path)
        stored = current.get('version') if current is not None else None
        if stored != base_version:
            raise CommandError(
                'draft_conflict',
                '另一个会话保存了更新的草稿，这次没有覆盖它。',
                409,
                details={'current': current},
            )
        document = {
            'kind': kind,
            'version': 1 if current is None else current['version'] + 1,
            'saved_at': datetime.now(timezone.utc).isoformat(timespec='seconds'),
            'session': session,
            'draft': draft,
        }
        from spec_review.store import atomic_write
        path.parent.mkdir(parents=True, exist_ok=True)
        atomic_write(path, json.dumps(document, ensure_ascii=False, indent=2).encode('utf-8'))
    return document


def clear(
    project_path: Path, kind: str, *, key: Optional[str] = None,
    version: Optional[int] = None,
) -> bool:
    """Remove one draft; ``version`` limits the removal to that exact document."""
    if kind not in KINDS:
        raise CommandError('bad_request', f'kind must be one of: {", ".join(KINDS)}')
    path = _path(project_path, kind, key)
    with _lock(project_path):
        current = _read(path)
        if current is None:
            return False
        if version is not None and current.get('version') != version:
            return False
        try:
            path.unlink(missing_ok=True)
        except OSError as exc:
            raise CommandError('io_error', f'草稿没有删除成功：{exc}', 500) from exc
    return True


def clear_kind(project_path: Path, kind: str) -> int:
    """Remove every draft of a kind; returns how many were removed."""
    if kind not in KINDS:
        raise CommandError('bad_request', f'kind must be one of: {", ".join(KINDS)}')
    root = draft_dir(project_path)
    paths = [root / f'{kind}.json']
    folder = root / kind
    if folder.is_dir():
        paths.extend(sorted(folder.glob('*.json')))
    removed = 0
    with _lock(project_path):
        for path in paths:
            try:
                path.unlink()
            except FileNotFoundError:
                continue
            except OSError:
                continue
            removed += 1
    return removed


def _count_requests(draft: dict) -> int:
    requests = draft.get('requests')
    if not isinstance(requests, list):
        return 0
    return sum(
        1 for item in requests
        if isinstance(item, dict) and isinstance(item.get('text'), str) and item['text'].strip()
    )


def _edited_fields(draft: dict) -> int:
    """Top-level entries of ``fields`` the user changed away from the baseline.

    Prose is counted one field at a time, the way the host adapter's own
    ``editedKeys`` counts it.
    """
    fields = draft.get('fields')
    baseline = draft.get('baseline')
    if not isinstance(fields, dict):
        return 0
    baseline = baseline if isinstance(baseline, dict) else {}
    count = 0
    for key, value in fields.items():
        if key == 'prose':
            prose = value if isinstance(value, dict) else {}
            base = baseline.get('prose') if isinstance(baseline.get('prose'), dict) else {}
            count += sum(1 for name, text in prose.items()
                         if json.dumps(text, sort_keys=True) != json.dumps(base.get(name), sort_keys=True))
        elif json.dumps(value, sort_keys=True) != json.dumps(baseline.get(key), sort_keys=True):
            count += 1
    return count


def _summary(document: dict, key: Optional[str]) -> dict:
    """What a status reader needs to recognise a draft without its full text."""
    draft = document.get('draft') or {}
    out = {
        'kind': document.get('kind'),
        'version': document.get('version'),
        'saved_at': document.get('saved_at'),
    }
    if key:
        out['key'] = key
    if document.get('kind') == 'confirm':
        out['stage'] = draft.get('stage')
        out['edited_fields'] = _edited_fields(draft)
    elif document.get('kind') == 'review':
        out['purpose'] = draft.get('purpose')
        out['page'] = draft.get('page')
        out['pending_requests'] = _count_requests(draft)
        pages = draft.get('requested')
        out['pages'] = len(pages) if isinstance(pages, list) else 0
    return out


def summarize(project_path: Path) -> list:
    """One summary per stored draft, for the ``status`` command."""
    out: list = []
    for kind in KINDS:
        single = read(project_path, kind)
        if single is not None:
            out.append(_summary(single, None))
        for key, document in read_all(project_path, kind).items():
            out.append(_summary(document, key))
    return out
