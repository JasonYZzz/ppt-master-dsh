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
    confirm.view     view model for the active confirmation stage, plus its saved draft
    confirm.submit   project a compact selection and persist the receipts
    catalog.covers   one page of Stage-1 template candidates with covers
    preview.slides   list the pages under svg_output/, plus every saved review draft
    preview.slide    self-contained SVG for the named pages
    draft.read       one stored host draft (a kind, optionally a key), or null
    draft.write      atomically store a host draft; refuses a stale version
    draft.clear      remove one host draft, or every draft of a kind with all=true
    status           confirmation, drafts, template installation and page state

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
    from surface import confirm_view, drafts
    project, _confirm_dir, _server = _confirm(request)
    return {
        **confirm_view.view(project, _opt_str(request, 'lang')),
        'draft': drafts.read(project, 'confirm'),
    }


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
    if stage == 2 and request.get('design_version', 1) < 3:
        from surface import drafts
        saved = drafts.read(project, 'confirm') or {}
        fields = (saved.get('draft') or {}).get('fields') or {}
        if fields.get('palette_source') or (request.get('design_version', 1) < 2 and (
                fields.get('ai_requirement') == 'required' or fields.get('visual_style_override') or fields.get('rendering_override'))):
            raise CommandError('version_mismatch', '此草稿含新版设置，请更新桌面插件后继续', 409)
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
    if (confirmation.get('evidence') or {}).get('host') == 'dsh':
        from spec_review.store import atomic_write
        marker = confirm_dir / 'dsh_project.json'
        if not marker.exists():
            atomic_write(marker, b'{"version": 2}')
    # The receipt is written: whatever the user had typed on a host card
    # before confirming is closed, whichever channel carried the submit.
    from surface import drafts
    drafts.clear(project, 'confirm')
    style_note = ''
    if stage == 2 and result.get('visual_style_override'):
        from surface.confirm_view import confirmed_style
        preset = confirmed_style(result['visual_style_override'])
        if preset:
            style_note = (f" 用户明确选定整稿风格 {preset['id']}（{preset['desc']}）。"
                          f"按 references/visual-styles/{preset['id']}.md 和已选样张"
                          f" scripts/confirm_ui/static/style_previews/{preset['id']}.svg 制作实际页面。"
                          "用 result.color.palette 的六个角色贯穿封面和正文，把材质落实到可编辑背景和形状。配图使用 image_strategy.rendering。")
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
            'the page branch does; do not reopen result.json.' + style_note
        ),
    }


def cmd_catalog_covers(request: dict) -> dict:
    from surface import covers
    selected_keys = request.get('selected_keys', [])
    if not isinstance(selected_keys, list) or not all(isinstance(k, str) for k in selected_keys):
        raise CommandError('bad_request', 'selected_keys must be an array of template keys')
    return covers.page(
        project_of(request),
        kind=_opt_str(request, 'kind') or 'all',
        query=_opt_str(request, 'query') or '',
        offset=_int(request, 'offset', 0, 0, 10**6),
        limit=_int(request, 'limit', covers.DEFAULT_LIMIT, 1, covers.MAX_LIMIT),
        selected_keys=selected_keys, lang=_opt_str(request, 'lang') or 'zh',
    )


def cmd_preview_slides(request: dict) -> dict:
    """The pages plus every saved review draft, by key: the host adapter
    picks the one that belongs to the preview it is about to show."""
    from surface import delivery, drafts, slide_preview
    project = project_of(request)
    listing = slide_preview.list_slides(project)
    review = {}
    style = None
    if request.get('purpose') == 'final' and listing['slides']:
        from surface.confirm_view import confirmed_style
        plan = delivery.read_object(project / 'confirm_ui/result.json')
        style_id = plan.get('visual_style_override')
        if style_id:
            style = confirmed_style(style_id, colors=(plan.get('color') or {}).get('palette')
                                    if plan.get('palette_source') == 'direction' else None)
        if 'publish' in request:
            _publication_options(request)
        review = delivery.begin_review(project, resume_approved='publish' in request)
    return {
        **listing, 'revision': review.get('review_revision'), 'review_id': review.get('review_id'),
        'approved': review.get('approved', False),
        'confirmed_style': style,
        'assets': delivery.assets(project),
        'review_drafts': drafts.read_all(project, 'review'),
    }


def _publication_options(request: dict) -> dict:
    options = request.get('publish')
    keys = {'speaker_notes', 'native_charts_and_tables', 'display_sized_images'}
    if (not isinstance(options, dict) or 'speaker_notes' not in options or options.keys() - keys
            or any(type(value) is not bool for value in options.values())):
        raise CommandError('bad_request', 'publish requires boolean speaker_notes and supported export options')
    return {key: options.get(key, False) for key in sorted(keys)}


def cmd_publish(request: dict) -> dict:
    import contextlib
    import io
    from spec_review.store import file_mutex
    from surface import delivery
    from svg_to_pptx import main as export
    from spec_review.store import atomic_write

    project = project_of(request)
    options = _publication_options(request)
    with file_mutex(project / 'confirm_ui' / 'publication.lock'):
        try:
            approved = delivery.check_approval(project)
        except ValueError as exc:
            raise CommandError('review', str(exc), 409) from exc
        if request.get('revision') != approved:
            raise CommandError('review', '已审阅版本发生变化，请检查当前版本', 409)
        # The exporter's own postflight report remains the authority. Keep
        # host retry metadata separately from the native project inputs.
        cache = project / 'confirm_ui' / 'publication.json'
        previous = delivery.read_object(cache)
        if previous.get('revision') == approved and previous.get('options') == options:
            existing = delivery.current_export(project, approved, name=previous['filename'])
            if existing and delivery.file_hash(Path(existing['path'])).hex() == previous['sha256']:
                return existing
        args = [str(project)]
        if not options['speaker_notes']:
            args.append('--no-notes')
        if options['native_charts_and_tables']:
            args.append('--native-charts-and-tables')
        if options['display_sized_images']:
            args.extend(['--image-sizing', 'display'])
        log = io.StringIO()
        with contextlib.redirect_stdout(log), contextlib.redirect_stderr(log):
            code = export(args)
        print(log.getvalue(), file=sys.stderr)
        if code:
            raise CommandError('export_failed', log.getvalue()[-2000:])
        filename = next((Path(line.strip().removeprefix('[PPTX] ')).name
                         for line in reversed(log.getvalue().splitlines()) if line.strip().startswith('[PPTX] ')), '')
        published = delivery.current_export(project, approved, name=filename)
        if not published or delivery.revision(project) != approved:
            raise CommandError('review', '导出回执与本次终审版本不匹配，请检查项目状态', 409)
        record = {'revision': approved, 'options': options, 'filename': filename,
                  'sha256': delivery.file_hash(Path(published['path'])).hex()}
        atomic_write(cache, json.dumps(record).encode())
        return published


def cmd_asset_job(request: dict) -> dict:
    from surface import asset_jobs
    try:
        return asset_jobs.change(project_of(request), request, finish=request['cmd'] == 'assets.finish')
    except (ValueError, OSError, KeyError) as exc:
        raise CommandError('asset_job', str(exc), 409) from exc


def cmd_preview_approve(request: dict) -> dict:
    from surface import delivery
    try:
        delivery.approve(project_of(request), request.get('revision'), request.get('receipt'), request.get('pages'), request.get('review_id'))
    except (ValueError, OSError) as exc:
        raise CommandError('review', str(exc), 409) from exc
    return {'approved': True}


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


def _base_version(request: dict) -> Optional[int]:
    value = request.get('base_version')
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int):
        raise CommandError('bad_request', 'base_version must be a positive integer or null')
    return value


def cmd_draft_read(request: dict) -> dict:
    from surface import drafts
    project = project_of(request)
    kind = drafts.kind_of(request)
    key = drafts.key_of(request)
    return {'kind': kind, 'key': key, 'draft': drafts.read(project, kind, key=key)}


def cmd_draft_write(request: dict) -> dict:
    from surface import drafts
    project = project_of(request)
    kind = drafts.kind_of(request)
    key = drafts.key_of(request)
    draft = request.get('draft')
    if not isinstance(draft, dict):
        raise CommandError('bad_request', 'draft must be an object')
    document = drafts.write(
        project, kind, draft, key=key,
        base_version=_base_version(request), session=_opt_str(request, 'session'),
    )
    return {
        'kind': kind, 'key': key, 'version': document['version'], 'saved_at': document['saved_at'],
    }


def cmd_draft_clear(request: dict) -> dict:
    """Remove one draft (only that exact document with ``base_version``), or
    every draft of the kind with ``all``."""
    from surface import drafts
    project = project_of(request)
    kind = drafts.kind_of(request)
    if request.get('all') is True:
        return {'kind': kind, 'cleared': drafts.clear_kind(project, kind)}
    return {
        'kind': kind, 'key': drafts.key_of(request),
        'cleared': drafts.clear(project, kind, key=drafts.key_of(request), version=_base_version(request)),
    }


def cmd_status(request: dict) -> dict:
    project, confirm_dir, confirm_server = _confirm(request)
    from surface import delivery, drafts, slide_preview
    session = confirm_server._build_session_state(confirm_dir)
    result_file = confirm_dir / confirm_server.RESULT_NAME
    install_file = project / 'template_install.json'
    review = delivery.read_object(confirm_dir / delivery.REVIEW_FILE)
    handoff = None
    if review.get('revision') and review['revision'] == delivery.revision(project):
        published = delivery.current_export(project, review['revision'])
        handoff = {'next': 'delivered' if published else 'export', 'publication': published}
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
        'assets': delivery.assets(project),
        'delivery': handoff,
        'template_install_present': install_file.is_file(),
        'design_spec_present': (project / 'design_spec.md').is_file(),
        'spec_lock_present': (project / 'spec_lock.md').is_file(),
        'slides': slide_preview.list_slides(project)['slides'],
        'exports': sorted(
            path.name for path in (project / 'exports').glob('*.pptx')
        ) if (project / 'exports').is_dir() else [],
        'drafts': drafts.summarize(project),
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
        'assets.claim': cmd_asset_job,
        'assets.finish': cmd_asset_job,
        'preview.approve': cmd_preview_approve,
        'delivery.publish': cmd_publish,
        'preview.slide': cmd_preview_slide,
        'draft.read': cmd_draft_read,
        'draft.write': cmd_draft_write,
        'draft.clear': cmd_draft_clear,
        'status': cmd_status,
    }
    return run(handlers, argv)


if __name__ == '__main__':
    raise SystemExit(main())
