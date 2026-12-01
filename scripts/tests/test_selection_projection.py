#!/usr/bin/env python3
"""PPT Master - Compact Selection Projection Tests

The projection must persist, through the unchanged server validation, exactly
what the Confirm UI page persists for an untouched form with the same choice.

Usage:
    PYTHONPATH=skills/ppt-master-dsh/scripts python3 -m unittest tests.test_selection_projection

Dependencies:
    The confirm_ui server runtime. Playwright with a Chromium or Chrome install
    is optional and enables the page-equivalence tests.
"""

from __future__ import annotations

import copy
import json
import socket
import threading
import time
import unittest
import urllib.request
from pathlib import Path

try:
    import surface_fixtures
except ImportError:  # python -m unittest tests.<module> from scripts/
    from tests import surface_fixtures
from confirm_ui import server
from surface import selection

try:
    from playwright.sync_api import sync_playwright
    _PLAYWRIGHT = True
except ImportError:  # pragma: no cover - optional dependency
    _PLAYWRIGHT = False

SCRIPTS = Path(__file__).resolve().parent.parent


def _assert_subset(test: unittest.TestCase, expected: object, actual: object, path: str = '') -> None:
    """Every value in ``expected`` must be present and equal inside ``actual``."""
    if isinstance(expected, dict):
        test.assertIsInstance(actual, dict, path)
        for key, value in expected.items():
            test.assertIn(key, actual, f'{path}.{key}')
            _assert_subset(test, value, actual[key], f'{path}.{key}')
    elif isinstance(expected, list):
        test.assertIsInstance(actual, list, path)
        test.assertEqual(expected, actual, path)
    else:
        test.assertEqual(expected, actual, path)


def _to_stage2(p: surface_fixtures.Project, **overrides) -> None:
    status, body, _payload = selection.submit(p.project, 1, {'template': {
        'mode': 'free_design', 'selection_keys': [],
    }}, via='host')
    assert status == 200, body
    receipt = p.read('template_selection.json')
    p.write_stage2(surface_fixtures.stage2_recommendation(
        receipt['selection_sha256'], **overrides,
    ))


class Stage1ProjectionTests(unittest.TestCase):
    def test_untouched_selection_persists_the_recommendation(self) -> None:
        with surface_fixtures.project() as p:
            digest = p.client.get('/api/recommendations').get_json()\
                ['template_options']['options_sha256']
            status, body, payload = selection.submit(p.project, 1, {}, via='host')
            self.assertEqual((status, body), (200, {'status': 'ok'}))
            result = p.read('result.json')
            for field, value in surface_fixtures.PROSE.items():
                self.assertEqual(result[field], value, field)
            self.assertEqual(result['canvas'], 'ppt169')
            self.assertEqual(result['primary_language'], 'zh-CN')
            self.assertEqual(result['stage'], 'stage1')
            self.assertEqual(p.read('template_selection.json')['mode'], 'free_design')
            self.assertEqual(p.read('confirmation.json')['via'], 'host')
            self.assertEqual(payload['options_sha256'], digest)

    def test_overrides_and_template_mode(self) -> None:
        with surface_fixtures.project() as p:
            p.add_template('deck', 'personal')
            key = 'library:local:deck:personal'
            status, body, _ = selection.submit(p.project, 1, {
                'prose': {'core_message': 'Ship the pilot first'},
                'canvas': 'ppt43',
                'template': {'mode': 'templates', 'selection_keys': [key]},
            }, via='host')
            self.assertEqual(status, 200, body)
            result = p.read('result.json')
            self.assertEqual(result['core_message'], 'Ship the pilot first')
            self.assertEqual(result['audience'], surface_fixtures.PROSE['audience'])
            self.assertEqual(result['canvas'], 'ppt43')
            receipt = p.read('template_selection.json')
            self.assertEqual(receipt['mode'], 'templates')
            self.assertEqual([item['id'] for item in receipt['selections']], ['personal'])

    def test_locked_prose_cannot_be_overridden(self) -> None:
        with surface_fixtures.project() as p:
            p.write_stage1(surface_fixtures.stage1_recommendation(
                content_divergence={'value': 'keep verbatim', 'locked': True},
            ))
            selection.submit(p.project, 1, {
                'prose': {'content_divergence': 'rewrite freely'},
            }, via='host')
            self.assertEqual(p.read('result.json')['content_divergence'], 'keep verbatim')

    def test_selection_mistakes_are_refused_before_the_server(self) -> None:
        with surface_fixtures.project() as p:
            for bad in (
                {'nope': 1},
                {'template': {'mode': 'whatever'}},
                {'template': {'mode': 'templates', 'selection_keys': 'x'}},
                {'prose': {'not_a_field': 'x'}},
                {'prose': {'audience': 5}},
            ):
                with self.subTest(selection=bad):
                    with self.assertRaises(selection.SelectionError):
                        selection.submit(p.project, 1, bad, via='host')
            self.assertFalse((p.confirm / 'result.json').exists())

    def test_server_rejections_surface_with_their_message(self) -> None:
        with surface_fixtures.project() as p:
            p.add_template('deck', 'one')
            p.add_template('deck', 'two')
            status, body, _ = selection.submit(p.project, 1, {'template': {
                'mode': 'templates',
                'selection_keys': ['library:local:deck:one', 'library:local:deck:two'],
            }}, via='host')
            self.assertNotEqual(status, 200)
            self.assertIn('kind', body['error'])
            self.assertFalse((p.confirm / 'result.json').exists())


class Stage2ProjectionTests(unittest.TestCase):
    def test_each_direction_persists_its_complete_bundle(self) -> None:
        for index, candidate in enumerate(
            surface_fixtures.stage2_recommendation('x')['design_directions']['candidates']
        ):
            with self.subTest(direction=index), surface_fixtures.project() as p:
                _to_stage2(p)
                status, body, _ = selection.submit(p.project, 2, {'direction': index}, via='host')
                self.assertEqual(status, 200, body)
                result = p.read('result.json')
                self.assertEqual(result['stage'], 'final')
                self.assertEqual(result['status'], 'confirmed')
                self.assertEqual(result['mode'], 'custom')
                self.assertEqual(result['mode_behavior'], candidate['mode_behavior'])
                self.assertEqual(result['visual_style_behavior'],
                                 candidate['visual_style_behavior'])
                self.assertEqual(result['color']['palette'], candidate['color']['palette'])
                self.assertEqual(result['color']['name'], candidate['color']['name'])
                self.assertEqual(result['icons'], 'tabler-outline')
                typography = result['typography']
                self.assertEqual(typography['body_size'], 24)
                self.assertEqual(typography['sizes'], {
                    'title': 42, 'subtitle': 32, 'annotation': 18,
                })
                self.assertEqual(typography['heading']['primary'], 'Microsoft YaHei')
                self.assertEqual(typography['heading']['english'], 'Arial')
                self.assertEqual(result['image_strategy']['behavior'],
                                 candidate['image_strategy']['behavior'])
                self.assertEqual(result['image_strategy']['rendering'], 'custom')
                self.assertEqual(result['image_usage'], ['ai', 'provided'])
                self.assertEqual(result['image_ai_path'], 'auto')
                self.assertEqual(result['page_count'], '12-15')
                self.assertEqual(result['generation_mode'], 'continuous')
                self.assertEqual(result['refine_spec'], False)
                self.assertEqual(result['design_spec_depth'], 'brief')
                self.assertTrue(result['proactive_speaker_notes'])
                self.assertFalse(result['proactive_narration_audio'])
                self.assertEqual(p.read('confirmation.json')['via'], 'host')

    def test_the_default_direction_is_the_recommended_one(self) -> None:
        with surface_fixtures.project() as p:
            _to_stage2(p)
            selection.submit(p.project, 2, {}, via='host')
            self.assertEqual(p.read('result.json')['mode_behavior'],
                             surface_fixtures.stage2_recommendation('x')
                             ['design_directions']['candidates'][1]['mode_behavior'])

    def test_overrides_and_the_split_depth_coupling(self) -> None:
        with surface_fixtures.project() as p:
            _to_stage2(p)
            status, body, _ = selection.submit(p.project, 2, {
                'direction': 2, 'delivery_purpose': 'presentation', 'page_count': '9',
                'image_usage': ['provided'], 'image_notes': 'Use only supplied photos',
                'generation_mode': 'split', 'design_spec_depth': 'brief',
                'refine_spec': False, 'proactive_custom_animations': True,
            }, via='host')
            self.assertEqual(status, 200, body)
            result = p.read('result.json')
            self.assertEqual(result['mode_behavior'],
                             surface_fixtures.stage2_recommendation('x')
                             ['design_directions']['candidates'][2]['mode_behavior'])
            self.assertEqual(result['delivery_purpose'], 'presentation')
            self.assertEqual(result['page_count'], '9')
            self.assertEqual(result['image_usage'], ['provided'])
            self.assertNotIn('image_strategy', result)
            self.assertNotIn('image_ai_path', result)
            self.assertEqual(result['image_notes'], 'Use only supplied photos')
            self.assertEqual(result['generation_mode'], 'split')
            self.assertEqual(result['design_spec_depth'], 'complete')
            self.assertTrue(result['proactive_custom_animations'])
            self.assertEqual(result['typography']['body_size'], 24)

    def test_refine_spec_forces_a_complete_spec(self) -> None:
        with surface_fixtures.project() as p:
            _to_stage2(p)
            selection.submit(p.project, 2, {'refine_spec': True}, via='host')
            result = p.read('result.json')
            self.assertTrue(result['refine_spec'])
            self.assertEqual(result['design_spec_depth'], 'complete')

    def test_bad_selections_are_refused_with_a_reason(self) -> None:
        with surface_fixtures.project() as p:
            _to_stage2(p)
            for bad in (
                {'direction': 3}, {'direction': 'B'}, {'direction': True},
                {'nope': 1}, {'refine_spec': 'yes'},
                {'design_spec_depth': 'summary'},
                {'image_usage': ['none', 'ai']},
            ):
                with self.subTest(selection=bad):
                    with self.assertRaises(selection.SelectionError):
                        selection.build_payload(p.project, p.confirm, 2, bad)
            # Nothing advanced: the Stage-1 receipt is untouched.
            self.assertEqual(p.read('result.json')['stage'], 'stage1')

    def test_stage2_needs_a_confirmed_stage1(self) -> None:
        with surface_fixtures.project() as p:
            p.write_stage2(surface_fixtures.stage2_recommendation('x'))
            with self.assertRaises(selection.SelectionError):
                selection.build_payload(p.project, p.confirm, 2, {})

    def test_legacy_shapes_are_refused_not_guessed(self) -> None:
        with surface_fixtures.project() as p:
            _to_stage2(p)
            legacy = json.loads(
                (p.confirm / 'recommendations.stage2.json').read_text(encoding='utf-8')
            )
            legacy['design_directions']['candidates'] = \
                legacy['design_directions']['candidates'][:2]
            p.write_stage2(legacy)
            with self.assertRaises(selection.SelectionError) as raised:
                selection.build_payload(p.project, p.confirm, 2, {})
            self.assertIn('exactly 3 candidates', str(raised.exception))


@unittest.skipUnless(_PLAYWRIGHT, 'Playwright is not installed')
class PageEquivalenceTests(unittest.TestCase):
    """Drive the real Confirm UI page and compare what it persists."""

    @classmethod
    def setUpClass(cls) -> None:
        try:
            cls._pw = sync_playwright().start()
            cls.browser = cls._pw.chromium.launch(channel='chrome')
        except Exception as exc:  # no Chrome: skip the whole class
            raise unittest.SkipTest(f'no Chromium/Chrome for Playwright: {exc}') from exc

    @classmethod
    def tearDownClass(cls) -> None:
        browser = getattr(cls, 'browser', None)
        if browser is not None:
            browser.close()
        pw = getattr(cls, '_pw', None)
        if pw is not None:
            pw.stop()

    def _serve(self, project: Path) -> int:
        app = server.create_app(str(project), idle_timeout=0)
        probe = socket.socket()
        probe.bind(('127.0.0.1', 0))
        port = probe.getsockname()[1]
        probe.close()
        threading.Thread(
            target=lambda: app.run(
                host='127.0.0.1', port=port, threaded=True, use_reloader=False,
            ),
            daemon=True,
        ).start()
        deadline = time.time() + 15
        while time.time() < deadline:
            try:
                with urllib.request.urlopen(
                    f'http://127.0.0.1:{port}/api/health', timeout=1,
                ) as response:
                    if response.status == 200:
                        return port
            except OSError:
                time.sleep(0.1)
        self.fail('confirm server did not start')

    def _page_submit(self, project: Path, act) -> dict:
        """Return the payload the page posts when ``act`` drives it."""
        port = self._serve(project)
        captured: list[dict] = []
        page = self.browser.new_page()
        self.addCleanup(page.close)
        # The page shuts its own server down after the final submit; that would
        # end the test process, so answer the shutdown locally instead.
        page.route('**/api/shutdown', lambda route: route.fulfill(
            status=200, content_type='application/json', body='{"status":"ok"}',
        ))
        page.on('request', lambda request: captured.append(
            json.loads(request.post_data)
        ) if request.method == 'POST' and request.url.endswith('/api/confirm') else None)
        page.goto(f'http://127.0.0.1:{port}/')
        page.wait_for_selector('#btn-confirm', state='visible', timeout=20000)
        with page.expect_response(
            lambda response: response.request.method == 'POST'
            and response.url.endswith('/api/confirm'),
            timeout=20000,
        ) as confirmation:
            act(page)
        response = confirmation.value
        response.finished()
        self.assertTrue(response.ok, response.text())
        self.assertTrue(captured, 'the page never posted /api/confirm')
        return captured[0]

    def test_stage1_page_payload_equals_the_projection(self) -> None:
        with surface_fixtures.project() as page_project, surface_fixtures.project() as host:
            payload = self._page_submit(
                page_project.project, lambda page: page.click('#btn-confirm'),
            )
            projected = selection.build_payload(host.project, host.confirm, 1, {})
            _assert_subset(self, projected, payload)
            status, body, _ = selection.submit(host.project, 1, {}, via='host')
            self.assertEqual(status, 200, body)
            left = dict(page_project.read('result.json'), confirmed_at=None)
            right = dict(host.read('result.json'), confirmed_at=None)
            self.assertEqual(left, right)

    def test_stage2_page_result_contains_the_projection_for_every_direction(self) -> None:
        for index in range(3):
            with self.subTest(direction=index):
                with surface_fixtures.project() as page_project, surface_fixtures.project() as host:
                    _to_stage2(page_project)
                    _to_stage2(host)
                    self._page_submit(page_project.project, lambda page, i=index: (
                        page.click(f'.design-direction-card >> nth={i}'),
                        page.click('#btn-confirm'),
                    ))
                    status, body, _ = selection.submit(host.project, 2, {'direction': index}, via='host')
                    self.assertEqual(status, 200, body)
                    page_result = page_project.read('result.json')
                    host_result = host.read('result.json')
                    self.assertEqual(page_result['stage'], 'final')
                    for key in ('confirmed_at',):
                        page_result.pop(key, None)
                        host_result.pop(key, None)
                    _assert_subset(self, host_result, page_result)


if __name__ == '__main__':
    unittest.main()
