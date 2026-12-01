#!/usr/bin/env python3
"""
PPT Master - Host Surface Command Entry

One JSON request on stdin (or as the first argument), one JSON response line
on stdout, diagnostics on stderr. A host adapter such as the DSH plugin runs
this instead of starting the Confirm UI or live-preview servers.

Usage:
    echo '{"cmd":"status","project":"projects/demo"}' | \\
        python3 scripts/surface/cli.py

Commands:
    confirm.view     view model for the active confirmation stage
    confirm.submit   project a compact selection and persist the receipts
    catalog.covers   one page of Stage-1 template candidates with covers
    preview.slides   list the pages under svg_output/
    preview.slide    self-contained SVG for the named pages
    status           confirmation, template installation and page state

Exit codes:
    0 served, 3 the request was refused (see ``error``), 1 unexpected failure

Dependencies:
    Depends on the command; confirm.* need the confirm_ui runtime.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Optional

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from surface._io import CommandError, project_of, run  # noqa: E402

PROTOCOL_VERSION = 1
MAX_PREVIEW_PAGES = 24
_SUBMIT_VIAS = ('host', 'chat', 'delegated')


def _int(request: dict, key: str, default, lo: int, hi: int) -> int:
    value = request.get(key, default)
    if value is None:
        value = default
    if isinstance(value, bool) or not isinstance(value, int) or not lo <= value <= hi:
        raise CommandError('bad_request', f'{key} must be an integer between {lo} and {hi}')
    return value


def _opt_str(request: dict, key: str) -> Optional[str]:
    value = request.get(key)
    if value is None:
        return None
    if not isinstance(value, str):
        raise CommandError('bad_request', f'{key} must be a string')
    return value


def _confirm(request: dict):
    """Import the confirm runtime after the project is known for the transcript."""
    project = project_of(request)
    import os
    os.environ.setdefault('PPT_MASTER_PROJECT_PATH', str(project))
    from confirm_ui import server as confirm_server
    return project, project / confirm_server.CONFIRM_DIR_NAME, confirm_server


def cmd_confirm_view(request: dict) -> dict:
    from surface import confirm_view
    project, _confirm_dir, _server = _confirm(request)
    return confirm_view.view(project, _opt_str(request, 'lang'))


def cmd_confirm_submit(request: dict) -> dict:
    from surface import selection
    project, confirm_dir, confirm_server = _confirm(request)
    from spec_review.store import file_mutex
    with file_mutex(confirm_dir / '.submission.lock'):
        return _submit_locked(request, project, confirm_dir, confirm_server, selection)


def _submit_locked(request, project, confirm_dir, confirm_server, selection):
    stage = request.get('stage')
    if isinstance(stage, bool) or stage not in (1, 2):
        raise CommandError('bad_request', 'stage must be 1 or 2')
    selection_value = request.get('selection')
    if selection_value is None:
        selection_value = {}
    if not isinstance(selection_value, dict):
        raise CommandError('bad_request', 'selection must be an object')
    via = request.get('via') or 'host'
    if via not in _SUBMIT_VIAS:
        raise CommandError(
            'bad_request',
            f'via must be one of: {", ".join(_SUBMIT_VIAS)}; the page owns "ui"',
        )
    evidence = request.get('evidence')
    if evidence is not None and not isinstance(evidence, dict):
        raise CommandError('bad_request', 'evidence must be an object')
    try:
        status, body, _payload = selection.submit(
            project, stage, selection_value, via=via, evidence=evidence,
            expected_revision=_opt_str(request, 'revision'),
        )
    except selection.SelectionError as exc:
        raise CommandError('selection', str(exc)) from exc
    if status != 200:
        raise CommandError(
            body.get('code', 'rejected'), str(body.get('error') or 'the confirmation was rejected'), status,
        )
    result = confirm_server._read_result_object(confirm_dir / confirm_server.RESULT_NAME)
    selection_receipt = None
    if stage == 1:
        selection_receipt = confirm_server._read_template_selection(
            confirm_dir / confirm_server.TEMPLATE_SELECTION_NAME,
        )
    confirmation = confirm_server._read_json_object(
        confirm_dir / confirm_server.CONFIRMATION_NAME,
    )
    return {
        'status': 'confirmed',
        'stage': stage,
        'via': via,
        'result': result,
        'template_selection': selection_receipt,
        'confirmation': confirmation,
        'next': (
            'Stage 1 is intermediate. Install the selected roots when template mode '
            'is "templates", author recommendations.stage2.json bound to the returned '
            'selection_sha256, then call the host confirm tool again for Stage 2.'
            if stage == 1 else
            'Final plan confirmed. Consume result once into design_spec.md exactly as '
            'the page branch does; do not reopen result.json.'
        ),
    }


def cmd_catalog_covers(request: dict) -> dict:
    from surface import covers
    return covers.page(
        project_of(request),
        kind=_opt_str(request, 'kind') or 'all',
        query=_opt_str(request, 'query') or '',
        offset=_int(request, 'offset', 0, 0, 10**6),
        limit=_int(request, 'limit', covers.DEFAULT_LIMIT, 1, covers.MAX_LIMIT),
    )


def cmd_preview_slides(request: dict) -> dict:
    from surface import slide_preview
    return slide_preview.list_slides(project_of(request))


def cmd_preview_slide(request: dict) -> dict:
    from surface import slide_preview
    names = request.get('names')
    if not isinstance(names, list) or not names \
            or not all(isinstance(name, str) for name in names):
        raise CommandError('bad_request', 'names must be a non-empty string array')
    if len(names) > MAX_PREVIEW_PAGES:
        raise CommandError(
            'bad_request', f'names carries at most {MAX_PREVIEW_PAGES} pages per request',
        )
    cwd = _opt_str(request, 'cwd')
    project = project_of(request)
    slides = []
    for name in names:
        try:
            slides.append(slide_preview.slide(
                project, name,
                max_dimension=_int(
                    request, 'max_dimension',
                    slide_preview.DEFAULT_MAX_DIMENSION, 320, 4096,
                ),
                write=bool(request.get('write')),
                cwd=Path(cwd) if cwd else None,
            ))
        except CommandError as exc:
            slides.append({'file': name, 'error': exc.message, 'svg': None})
    return {'project': str(project), 'slides': slides}


def cmd_status(request: dict) -> dict:
    project, confirm_dir, confirm_server = _confirm(request)
    from surface import slide_preview
    session = confirm_server._build_session_state(confirm_dir)
    result_file = confirm_dir / confirm_server.RESULT_NAME
    install_file = project / 'template_install.json'
    return {
        'project': str(project),
        'project_name': project.name,
        'confirm': {
            'status': session.get('status'),
            'stage': session.get('current_stage'),
            'expected_stage': session.get('expected_stage'),
            'result_stage': session.get('result_stage'),
            'recommendation_file': session.get('recommendation_file'),
            'recommendation_error': session.get('recommendation_error'),
            'template_status': session.get('template_status'),
            'template_error': session.get('template_error'),
            'template_selection': confirm_server._read_template_selection(
                confirm_dir / confirm_server.TEMPLATE_SELECTION_NAME,
            ) if (confirm_dir / confirm_server.TEMPLATE_SELECTION_NAME).is_file() else None,
            'confirmation': confirm_server._read_json_object(
                confirm_dir / confirm_server.CONFIRMATION_NAME,
            ) if (confirm_dir / confirm_server.CONFIRMATION_NAME).is_file() else None,
            'result_present': result_file.is_file(),
        },
        'template_install_present': install_file.is_file(),
        'design_spec_present': (project / 'design_spec.md').is_file(),
        'spec_lock_present': (project / 'spec_lock.md').is_file(),
        'slides': slide_preview.list_slides(project)['slides'],
        'exports': sorted(
            path.name for path in (project / 'exports').glob('*.pptx')
        ) if (project / 'exports').is_dir() else [],
        'protocol': PROTOCOL_VERSION,
    }


def main(argv: Optional[list[str]] = None) -> int:
    argv = sys.argv if argv is None else argv
    if argv[1:] in (['--help'], ['-h']):
        print(__doc__.strip())
        return 0
    if argv[1:] in (['--protocol'], ['--version']):
        print(json.dumps({'protocol': PROTOCOL_VERSION}))
        return 0
    handlers = {
        'confirm.view': cmd_confirm_view,
        'confirm.submit': cmd_confirm_submit,
        'catalog.covers': cmd_catalog_covers,
        'preview.slides': cmd_preview_slides,
        'preview.slide': cmd_preview_slide,
        'status': cmd_status,
    }
    return run(handlers, argv)


if __name__ == '__main__':
    raise SystemExit(main())
