#!/usr/bin/env python3
"""
PPT Master - Host Surface Command Protocol

Shared request/response handling for the JSON-over-stdio commands a host
adapter (the DSH plugin) runs.

Usage:
    from surface._io import CommandError, run

Dependencies:
    None (only uses the standard library)
"""

from __future__ import annotations

import contextlib
import io
import json
import sys
import traceback
from pathlib import Path
from typing import Callable, Optional

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

EXIT_OK = 0
EXIT_ERROR = 3
EXIT_CRASH = 1


class CommandError(Exception):
    """A request the surface cannot serve. ``message`` is shown to the user.

    ``details`` is optional structured data a caller branches on, such as the
    document that caused a conflict.
    """

    def __init__(self, code: str, message: str, status: int = 400,
                 details: Optional[dict] = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.details = details


def _error(exc: CommandError) -> dict:
    body = {'code': exc.code, 'message': exc.message, 'status': exc.status}
    if exc.details is not None:
        body['details'] = exc.details
    return body


def _read_request(argv: list[str]) -> dict:
    if len(argv) > 1:
        raw = Path(argv[1]).read_text(encoding='utf-8') if Path(argv[1]).is_file() \
            else argv[1]
    else:
        raw = sys.stdin.read()
    try:
        request = json.loads(raw or '{}')
    except json.JSONDecodeError as exc:
        raise CommandError('bad_request', f'request is not valid JSON: {exc}') from exc
    if not isinstance(request, dict):
        raise CommandError('bad_request', 'request must be a JSON object')
    return request


def _write(body: dict) -> None:
    stream = sys.stdout
    try:
        stream.write(json.dumps(body, ensure_ascii=False) + '\n')
        stream.flush()
    except BrokenPipeError:
        pass


def _string(request: dict, key: str) -> Optional[str]:
    value = request.get(key)
    if value is None:
        return None
    if not isinstance(value, str):
        raise CommandError('bad_request', f'{key} must be a string')
    return value


def project_of(request: dict) -> Path:
    """Return the resolved project directory named by a request."""
    raw = _string(request, 'project')
    if not raw or not raw.strip():
        raise CommandError('bad_request', 'project is required')
    project = Path(raw).expanduser().resolve()
    if not project.is_dir():
        raise CommandError('not_found', f'project directory does not exist: {project}', 404)
    return project


def run(handlers: dict[str, Callable[[dict], dict]], argv: Optional[list[str]] = None) -> int:
    """Serve one request and write exactly one JSON line to stdout."""
    argv = sys.argv if argv is None else argv
    try:
        request = _read_request(argv)
    except CommandError as exc:
        _write({'ok': False, 'error': _error(exc)})
        return EXIT_ERROR
    except OSError as exc:
        print(f'request could not be read: {exc}', file=sys.stderr)
        return EXIT_CRASH

    name = request.get('cmd')
    handler = handlers.get(name) if isinstance(name, str) else None
    if handler is None:
        known = ', '.join(sorted(handlers))
        _write({'ok': False, 'error': {
            'code': 'unknown_command',
            'message': f'unknown cmd {name!r}; expected one of: {known}',
            'status': 404,
        }})
        return EXIT_ERROR

    try:
        # Libraries reached through the confirm server print progress lines;
        # stdout belongs to the response, so capture and log them on stderr.
        noise = io.StringIO()
        with contextlib.redirect_stdout(noise):
            data = handler(request)
    except CommandError as exc:
        _write({'ok': False, 'error': _error(exc)})
        return EXIT_ERROR
    except ModuleNotFoundError as exc:
        # A host adapter branches on this code: it tells the user to install
        # requirements.txt (or point the adapter at another interpreter).
        message = (
            f"Python 环境缺少依赖 {exc.name}。"
            "请在技能环境执行 pip install -r requirements.txt，或改用已装好依赖的解释器。"
        )
        print(f'{name} failed: {type(exc).__name__}: {exc}', file=sys.stderr)
        traceback.print_exc(file=sys.stderr)
        _write({'ok': False, 'error': {
            'code': 'python_missing_deps', 'message': message, 'status': 500,
        }})
        return EXIT_CRASH
    except Exception as exc:  # unexpected: report, never emit a partial line
        print(f'{name} failed: {type(exc).__name__}: {exc}', file=sys.stderr)
        traceback.print_exc(file=sys.stderr)
        _write({'ok': False, 'error': {
            'code': 'internal_error',
            'message': f'{type(exc).__name__}: {exc}',
            'status': 500,
        }})
        return EXIT_CRASH
    finally:
        if noise.getvalue().strip():
            print(noise.getvalue().rstrip(), file=sys.stderr)

    _write({'ok': True, 'data': data})
    return EXIT_OK
