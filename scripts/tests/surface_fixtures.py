#!/usr/bin/env python3
"""PPT Master - Shared Fixtures for Host-Surface Tests

Not a test module. Builds an isolated template library and a project whose
recommendations use the canonical shape from ``scripts/docs/confirm_ui.md``,
so the surface projection and the Confirm UI page can be exercised on the
same inputs.

Usage:
    import surface_fixtures

    with surface_fixtures.project() as p:
        p.client.get("/api/recommendations")

Dependencies:
    The confirm_ui server runtime.
"""

from __future__ import annotations

import json
import tempfile
from pathlib import Path
from unittest.mock import patch

import register_template
from confirm_ui import server

KINDS = ('brand', 'style', 'layout', 'deck')
PROSE = {
    'audience': 'Company leadership, including finance and product owners',
    'communication_intent': (
        'Report progress and expose delivery risk first, '
        'then secure an investment decision for the next phase'
    ),
    'audience_outcome': (
        'The committee compares three options, accepts the risk judgement, '
        'and selects one funded path'
    ),
    'core_message': 'Fund option B now to protect the launch date',
    'delivery_context': (
        'Primary: presenter-led 20-minute leadership review; '
        'secondary: reader-led approval copy shared afterwards'
    ),
    'artifact_afterlife': 'Approval record, hand-off reference, and audit trail',
    'content_divergence': '',
}
PALETTES = (
    ('Calm professional', {
        'background': '#FFFFFF', 'secondary_bg': '#F4F6F8', 'primary': '#1A3A6B',
        'accent': '#E8A317', 'secondary_accent': '#4A7BB5', 'body_text': '#1D2430',
    }),
    ('Clear and forceful', {
        'background': '#0F172A', 'secondary_bg': '#1E293B', 'primary': '#F8FAFC',
        'accent': '#38BDF8', 'secondary_accent': '#A78BFA', 'body_text': '#E2E8F0',
    }),
    ('Bold minimal', {
        'background': '#FAFAF7', 'secondary_bg': '#EFEFEA', 'primary': '#111111',
        'accent': '#FF4D00', 'secondary_accent': '#111111', 'body_text': '#222222',
    }),
)
DIRECTION_NAMES = ('Steady professional', 'Clear and forceful', 'Bold minimal')


def _write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def _candidate(index: int) -> dict:
    color_name, palette = PALETTES[index]
    return {
        'id': f'direction-{index + 1}',
        'name': DIRECTION_NAMES[index],
        'note': f'{color_name}: an evidence-led executive review with a calm grid.',
        'mode': 'custom',
        'mode_behavior': f'Pyramid base with {index + 1} conclusion gates per chapter.',
        'visual_style': 'custom',
        'visual_style_behavior': 'Swiss grid, soft key containers, editorial rules.',
        'icons': 'tabler-outline',
        'color': {'name': color_name, 'palette': palette},
        'typography': {
            'name': 'Microsoft YaHei + Arial',
            'heading': {'primary': 'Microsoft YaHei', 'english': 'Arial', 'css': 'sans-serif'},
            'body': {'primary': 'Microsoft YaHei', 'english': 'Arial', 'css': 'sans-serif'},
            'body_size': 24,
        },
        'image_strategy': {
            'name': f'Evidence illustration {index + 1}',
            'rendering': 'custom',
            'visual': 'Simplified vector subjects with editorial annotation',
            'mood': 'Careful and credible, like evidence in investigative reporting',
            'behavior': (
                'vector-illustration owns clean contours; minimalist-swiss owns '
                f'composition; screen-print owns restrained halftone (variant {index + 1}).'
            ),
        },
    }


def stage1_recommendation(**overrides) -> dict:
    data = {
        'stage': 'stage1',
        'lang': 'zh',
        'primary_language': 'zh-CN',
        'recommend': {'canvas': 'ppt169'},
        **{field: {'value': value} for field, value in PROSE.items()},
        'template_options': {
            'schema_version': 1,
            'phase': 'template',
            'lang': 'zh',
            'default_mode': 'free_design',
            'explicit_workspace_roots': [],
        },
    }
    data.update(overrides)
    return data


def stage2_recommendation(selection_sha256: str, **overrides) -> dict:
    data = {
        'stage': 'stage2',
        'selection_sha256': selection_sha256,
        'lang': 'zh',
        'recommend': {
            'delivery_purpose': 'balanced',
            'mode': 'custom',
            'visual_style': 'custom',
            'image_strategy': 'custom',
            'image_usage': ['ai', 'provided'],
            'image_ai_path': 'auto',
            'generation_mode': 'continuous',
        },
        'page_count': {'value': '12-15'},
        'image_notes': {'value': 'Cover and chapter pages use AI key visuals.'},
        'proactive_speaker_notes': {'value': True},
        'proactive_custom_animations': {'value': False},
        'proactive_narration_audio': {'value': False},
        'refine_spec': {'value': False},
        'design_spec_depth': {'value': 'brief'},
        'design_directions': {
            'selected': 1,
            'candidates': [_candidate(index) for index in range(3)],
        },
    }
    data.update(overrides)
    return data


class Project:
    """One isolated library plus one project with a Stage-1 recommendation."""

    def __init__(self) -> None:
        self._temporary: tempfile.TemporaryDirectory | None = None
        self._patches: list = []

    def __enter__(self) -> 'Project':
        self._temporary = tempfile.TemporaryDirectory()
        self.root = Path(self._temporary.name)
        self.library = self.root / 'templates'
        config = {}
        for kind, original in register_template.KIND_CONFIG.items():
            directory = self.library / original['dir'].name
            index = directory / original['index'].name
            config[kind] = {**original, 'dir': directory, 'index': index}
            _write_json(index, {})
        for target in (
            patch.dict(register_template.KIND_CONFIG, config),
            patch.object(server, '_TEMPLATES_DIR', self.library),
        ):
            target.start()
            self._patches.append(target)
        self.project = self.root / 'project'
        self.confirm = self.project / 'confirm_ui'
        self.write_stage1(stage1_recommendation())
        self.client = server.create_app(str(self.project), idle_timeout=0).test_client()
        return self

    def __exit__(self, *exc) -> None:
        while self._patches:
            self._patches.pop().stop()
        if self._temporary is not None:
            self._temporary.cleanup()

    # -- fixture helpers ----------------------------------------------------

    def write_stage1(self, recommendation: dict) -> None:
        _write_json(self.confirm / 'recommendations.stage1.json', recommendation)

    def write_stage2(self, recommendation: dict) -> None:
        _write_json(self.confirm / 'recommendations.stage2.json', recommendation)

    def add_template(self, kind: str, template_id: str, scope: str = 'local') -> Path:
        directory, index = register_template.get_library_paths(kind, scope)
        root = directory / template_id
        spec = root / 'templates' / 'design_spec.md'
        spec.parent.mkdir(parents=True, exist_ok=True)
        spec.write_text(
            f'---\nkind: {kind}\n{kind}_id: {template_id}\n---\n# {template_id}\n',
            encoding='utf-8',
        )
        if kind in {'deck', 'layout'}:
            (spec.parent / '01.svg').write_text('<svg/>', encoding='utf-8')
        data = json.loads(index.read_text(encoding='utf-8')) if index.exists() else {}
        data[template_id] = {'summary': f'{scope} {kind}', 'page_count': 1}
        _write_json(index, data)
        return root

    def read(self, name: str) -> dict:
        return json.loads((self.confirm / name).read_text(encoding='utf-8'))


def project() -> Project:
    return Project()
