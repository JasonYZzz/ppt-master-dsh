"""PPT Master host surfaces.

In-process, host-agnostic building blocks for agents that show the Strategist
confirmation and the Executor preview inside their own conversation UI
(DSH cards, MCP widgets, chat transcription) instead of the browser page.

Modules:
    selection       compact user selection -> full confirmation payload
    confirm_view    Stage-1 / Stage-2 view models for a native card
    slide_preview   one self-contained slide SVG for an ``<img>``
    covers          template cover lookup and downscaling
    cli             JSON-over-stdio command entry

Nothing here starts a server. Validation and receipts stay with
``confirm_ui/server.py``: :func:`selection.submit` calls the very function the
``POST /api/confirm`` route uses.
"""
