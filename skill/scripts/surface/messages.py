#!/usr/bin/env python3
"""
PPT Master - Confirm UI Translations for Host Surfaces

Read the page's own ``MESSAGES`` table (``confirm_ui/static/app.js``) so a host
card shows exactly the strings the Confirm UI shows, in the same four
languages, without a second copy that can drift.

Usage:
    from surface.messages import t, ui_language

    t("btn_confirm_final_plan", "zh")

Dependencies:
    None (only uses the standard library)
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Optional

_MESSAGES_PATH = Path(__file__).resolve().parent.parent / 'confirm_ui' / 'static' / 'app.js'
_UI_LANGUAGES = ('zh', 'zh-TW', 'en', 'ja')
_FALLBACK = {
    'zh': ('zh', 'en', 'ja', 'zh-TW'),
    'en': ('en', 'zh', 'ja', 'zh-TW'),
    'ja': ('ja', 'en', 'zh', 'zh-TW'),
    'zh-TW': ('zh-TW', 'zh', 'en', 'ja'),
}
_STRING = re.compile(r'"(?:[^"\\]|\\.)*"')
_BARE_KEY = re.compile(r'([{,]\s*)([A-Za-z_$][\w$]*)(\s*:)')

_cache: Optional[dict] = None


def _load() -> dict:
    text = _MESSAGES_PATH.read_text(encoding='utf-8')
    start = text.index('var MESSAGES = {')
    end = text.index('\n    };', start)
    literal = text[start + len('var MESSAGES = '):end] + '\n}'
    # Quote bare keys only outside string literals.
    parts: list[str] = []
    cursor = 0
    for match in _STRING.finditer(literal):
        parts.append(_BARE_KEY.sub(r'\1"\2"\3', literal[cursor:match.start()]))
        parts.append(match.group(0))
        cursor = match.end()
    parts.append(_BARE_KEY.sub(r'\1"\2"\3', literal[cursor:]))
    table = json.loads(''.join(parts))
    return table if isinstance(table, dict) else {}


def messages() -> dict:
    """Return the parsed ``MESSAGES`` table, keyed by UI language."""
    global _cache
    if _cache is None:
        try:
            _cache = _load()
        except (OSError, ValueError, json.JSONDecodeError):
            _cache = {}
    return _cache


def ui_language(value: object) -> str:
    """Return the UI language to use for ``value`` or ``"en"``."""
    return value if value in _UI_LANGUAGES else 'en'


def t(key: str, lang: object) -> str:
    """Return one translated string, falling back across languages then the key."""
    lang = ui_language(lang)
    table = messages()
    for candidate in _FALLBACK.get(lang, (lang,)):
        value = (table.get(candidate) or {}).get(key)
        if isinstance(value, str) and value:
            return value
    return key


def labels(keys, lang: object) -> dict:
    """Return ``{key: translation}`` for several keys at once."""
    return {key: t(key, lang) for key in keys}
