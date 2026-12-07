#!/usr/bin/env python3
"""PPT Master - Host Surface Command Tests

Run the JSON-over-stdio entry exactly as the DSH plugin does: one request on
stdin, one JSON line on stdout.

Usage:
    PYTHONPATH=skills/ppt-master-dsh/scripts python3 -m unittest tests.test_surface_cli

Dependencies:
    The confirm_ui server runtime.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

try:
    import surface_fixtures
except ImportError:  # python -m unittest tests.<module> from scripts/
    from tests import surface_fixtures

SCRIPTS = Path(__file__).resolve().parent.parent
CLI = SCRIPTS / 'surface' / 'cli.py'
ICON = SCRIPTS.parent / 'templates' / 'icons' / 'tabler-outline' / 'home.svg'


class SurfaceCliTests(unittest.TestCase):
    def setUp(self) -> None:
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.project = self.root / 'projects' / 'demo'
        self.confirm = self.project / 'confirm_ui'
        self._write(self.confirm / 'recommendations.stage1.json',
                    surface_fixtures.stage1_recommendation())

    @staticmethod
    def _write(path: Path, data: object) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(data, str):
            path.write_text(data, encoding='utf-8')
        else:
            path.write_text(json.dumps(data, ensure_ascii=False) + '\n', encoding='utf-8')

    def _run(self, request: object, *, raw: str | None = None) -> tuple[int, dict, str]:
        completed = subprocess.run(
            [sys.executable, '-B', str(CLI)],
            input=raw if raw is not None else json.dumps(request, ensure_ascii=False),
            capture_output=True, text=True, encoding='utf-8', timeout=120,
        )
        lines = [line for line in completed.stdout.splitlines() if line.strip()]
        self.assertEqual(len(lines), 1, completed.stdout + completed.stderr)
        return completed.returncode, json.loads(lines[0]), completed.stderr

    def _ok(self, request: dict) -> dict:
        code, response, stderr = self._run(request)
        self.assertEqual(code, 0, f'{response} \n{stderr}')
        self.assertTrue(response['ok'], response)
        return response['data']

    def _refused(self, request: dict, code_name: str) -> dict:
        code, response, _stderr = self._run(request)
        self.assertEqual(code, 3, response)
        self.assertFalse(response['ok'])
        self.assertEqual(response['error']['code'], code_name)
        return response['error']

    # -- protocol -------------------------------------------------------------

    def test_invalid_json_and_unknown_command_are_refused(self) -> None:
        code, response, _ = self._run(None, raw='{not json')
        self.assertEqual(code, 3)
        self.assertEqual(response['error']['code'], 'bad_request')
        self._refused({'cmd': 'nope', 'project': str(self.project)}, 'unknown_command')
        self._refused({'cmd': 'status'}, 'bad_request')
        self._refused({'cmd': 'status', 'project': str(self.root / 'missing')}, 'not_found')

    def test_protocol_flag_is_machine_readable(self) -> None:
        completed = subprocess.run(
            [sys.executable, '-B', str(CLI), '--protocol'],
            capture_output=True, text=True, encoding='utf-8', timeout=60,
        )
        self.assertEqual(completed.returncode, 0, completed.stderr)
        self.assertEqual(json.loads(completed.stdout)['protocol'], 1)

    # -- confirmation ---------------------------------------------------------

    def test_stage1_view_submit_then_stage2_view_submit(self) -> None:
        view = self._ok({'cmd': 'confirm.view', 'project': str(self.project)})
        self.assertEqual(view['stage'], 1)
        self.assertTrue(view['projection_ok'])
        model = view['model']
        self.assertEqual([field['key'] for field in model['prose']],
                         list(surface_fixtures.PROSE))
        self.assertEqual(model['prose'][0]['value'], surface_fixtures.PROSE['audience'])
        self.assertEqual(model['canvas']['value'], 'ppt169')
        self.assertTrue(any(option['id'] == 'ppt169' for option in model['canvas']['options']))
        self.assertEqual(model['template']['mode'], 'free_design')
        self.assertEqual(model['template']['counts'], {'brand': 21, 'style': 14, 'layout': 7, 'deck': 2})
        self.assertIn('btn_confirm_contract', model['labels'])

        submitted = self._ok({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 1,
                              'selection': {'prose': {'core_message': 'Pilot first'}},
                              'via': 'host', 'evidence': {'receipt': 'dsh-answer/s/c/n'}})
        self.assertEqual(submitted['status'], 'confirmed')
        self.assertEqual(submitted['result']['core_message'], 'Pilot first')
        self.assertEqual(submitted['template_selection']['mode'], 'free_design')
        self.assertEqual(submitted['confirmation']['via'], 'host')
        self.assertIn('Stage 2', submitted['next'])

        self._write(self.confirm / 'recommendations.stage2.json',
                    surface_fixtures.stage2_recommendation(
                        submitted['template_selection']['selection_sha256']))
        view = self._ok({'cmd': 'confirm.view', 'project': str(self.project), 'lang': 'zh'})
        self.assertEqual((view['stage'], view['lang']), (2, 'zh'))
        model = view['model']
        self.assertEqual(len(model['directions']['candidates']), 3)
        self.assertEqual(model['directions']['selected'], 1)
        self.assertTrue(model['directions']['candidates'][1]['recommended'])
        self.assertEqual(len(model['directions']['candidates'][0]['palette']), 6)
        self.assertTrue(model['delivery_purpose']['visible'])
        self.assertEqual(model['production']['generation_mode']['value'], 'continuous')
        self.assertEqual(model['template_application']['visible'], False)
        self.assertIn('btn_confirm_final_plan', model['labels'])

        submitted = self._ok({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 2,
                              'selection': {'direction': 2, 'page_count': '10'}})
        self.assertEqual(submitted['result']['page_count'], '10')
        self.assertEqual(submitted['result']['stage'], 'final')
        self.assertEqual(submitted['confirmation']['via'], 'host')

        refused = self._refused({'cmd': 'confirm.view', 'project': str(self.project)}, 'not_ready')
        self.assertIn('complete', refused['message'])

    def test_brief_style_flows_into_design_without_installing_a_template(self) -> None:
        from surface import selection, themes
        request = {'project': str(self.project), 'cmd': 'confirm.submit'}
        view = self._ok({'cmd': 'confirm.view', 'project': str(self.project)})
        first_styles = {s['id']: s for s in view['model']['visual_styles']}
        self.assertEqual(set(first_styles), set(themes.SAMPLES))
        self._refused({**request, 'stage': 1, 'selection': {'preferred_visual_style': 'invalid'}}, 'selection')
        first = self._ok({**request, 'stage': 1, 'selection': {'preferred_visual_style': 'ink-wash'}})
        self.assertEqual(first['result']['preferred_visual_style'], 'ink-wash')
        self.assertEqual(first['template_selection']['selections'], [])
        rec = surface_fixtures.stage2_recommendation(first['template_selection']['selection_sha256'])
        self._write(self.confirm / 'recommendations.stage2.json', rec)
        model = self._ok({'cmd': 'confirm.view', 'project': str(self.project)})['model']
        self.assertEqual(model['preferred_visual_style'], 'ink-wash')
        self.assertEqual(first_styles['ink-wash']['cover'], next(s['cover'] for s in model['visual_styles'] if s['id'] == 'ink-wash'))
        cleared = selection.stage2_payload(self.project, self.confirm, {'direction': 0, 'visual_style_override': ''}, rec)
        self.assertNotIn('visual_style_override', cleared)
        replaced = selection.stage2_payload(self.project, self.confirm, {'direction': 0, 'visual_style_override': 'dark-tech'}, rec)
        self.assertEqual(replaced['visual_style'], 'dark-tech')
        final = self._ok({**request, 'stage': 2, 'selection': {'direction': 0}})
        self.assertEqual(final['result']['visual_style'], 'ink-wash')
        self.assertEqual(final['result']['color']['palette'], themes.palette('ink-wash'))
        self.assertIn('visual-styles/ink-wash.md', final['next'])

    def test_explicit_glass_page_style_preserves_independent_image_and_color_choices(self) -> None:
        first = self._ok({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 1})
        rec = surface_fixtures.stage2_recommendation(first['template_selection']['selection_sha256'])
        self._write(self.confirm / 'recommendations.stage2.json', rec)
        submitted = self._ok({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 2,
                              'selection': {'direction': 0, 'visual_style_override': 'glassmorphism'}})
        result = submitted['result']
        self.assertIn('visual-styles/glassmorphism.md', submitted['next'])
        self.assertEqual(result['visual_style'], 'glassmorphism')
        self.assertEqual(result['image_strategy']['rendering'], 'custom')
        self.assertEqual(result['color']['palette'], rec['design_directions']['candidates'][0]['color']['palette'])
        self._write(self.project / 'svg_output/01_intro.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>')
        review = self._ok({'cmd': 'preview.slides', 'project': str(self.project), 'purpose': 'final'})
        self.assertEqual(review['confirmed_style']['id'], 'glassmorphism')
        self.assertTrue(review['confirmed_style']['cover'].startswith('data:image/svg+xml;base64,'))

    def test_tile_palette_and_rendering_reach_the_receipt(self):
        from surface import selection, themes
        from confirm_ui import server
        first = self._ok({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 1})
        rec = surface_fixtures.stage2_recommendation(first['template_selection']['selection_sha256'])
        self._write(self.confirm / 'recommendations.stage2.json', rec)
        model = self._ok({'cmd': 'confirm.view', 'project': str(self.project)})['model']
        styles = {item['id']: item for item in model['visual_styles'] if item['cover']}
        self.assertEqual(set(styles), set(themes.SAMPLES))
        self.assertTrue(all(item['rendering'] in server._ai_rendering_ids() for item in styles.values()))
        opts = {'direction': 0, 'visual_style_override': 'glassmorphism', 'palette_source': 'sample'}

        def project(**extra):
            return selection.stage2_payload(self.project, self.confirm, {**opts, **extra}, rec)

        candidate = rec['design_directions']['candidates'][0]
        self.assertEqual(project(palette_source='direction')['color']['palette'], candidate['color']['palette'])
        self.assertEqual(project(rendering_override='direction')['image_strategy']['rendering'], 'custom')
        self.assertEqual(project(rendering_override='ink-notes')['image_strategy']['rendering'], 'ink-notes')
        self.assertNotIn('image_strategy', project(image_usage=['none']))
        candidate['color']['locked'] = True
        with self.assertRaises(selection.SelectionError):
            project()
        candidate['color'].pop('locked')
        candidate['image_strategy']['locked'] = True
        self.assertEqual(project()['image_strategy']['rendering'], 'custom')
        result = self._ok({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 2,
                           'design_version': 3, 'selection': opts})['result']
        self.assertEqual(result['color']['palette'], styles['glassmorphism']['palette'])
        self.assertEqual(result['color']['palette']['background'], '#4F46E5')
        self.assertEqual(result['palette_source'], 'sample')
        self.assertEqual(result['image_strategy']['rendering'], 'glassmorphism')

    def test_old_cards_cannot_confirm_replaced_recommendations(self) -> None:
        for stage in (1, 2):
            request = {'project': str(self.project), 'stage': stage}
            view = self._ok({**request, 'cmd': 'confirm.view'})
            recommendation = self.confirm / f'recommendations.stage{stage}.json'
            data = json.loads(recommendation.read_text())
            if stage == 1:
                data['core_message'] = {'value': 'Replacement contract'}
            else:
                data['design_directions']['candidates'].reverse()
            self._write(recommendation, data)
            receipt = self.confirm / 'confirmation.json'
            previous = receipt.read_bytes() if receipt.exists() else None
            submit = {**request, 'cmd': 'confirm.submit', 'revision': view['revision']}
            self._refused(submit, 'stale_view')
            self.assertEqual(receipt.read_bytes() if receipt.exists() else None, previous)
            fresh = self._ok({**request, 'cmd': 'confirm.view'})
            accepted = self._ok({**submit, 'revision': fresh['revision']})
            if stage == 1:
                self._write(self.confirm / 'recommendations.stage2.json',
                            surface_fixtures.stage2_recommendation(
                                accepted['template_selection']['selection_sha256']))

    def test_submission_refusals_carry_the_server_message(self) -> None:
        # Stage 2 before Stage 1 is refused by the projection itself.
        self._refused({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 2,
                       'selection': {}}, 'selection')
        error = self._refused({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 1,
                               'selection': {'template': {'mode': 'templates',
                                                          'selection_keys': ['library:deck:missing']}}},
                              'rejected')
        self.assertIn('missing', error['message'])
        self._refused({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 1,
                       'selection': {'bogus': True}}, 'selection')
        self._refused({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 1,
                       'via': 'ui'}, 'bad_request')
        self.assertFalse((self.confirm / 'result.json').exists())

    def test_an_invalid_stage2_recommendation_is_refused_for_the_model_to_fix(self) -> None:
        """The server gate, not the card, judges a malformed recommendation."""
        from surface import selection
        status, _body, _ = selection.submit(self.project, 1, {}, via='host')
        self.assertEqual(status, 200)
        digest = json.loads((self.confirm / 'template_selection.json')
                            .read_text(encoding='utf-8'))['selection_sha256']
        legacy = surface_fixtures.stage2_recommendation(digest)
        legacy['design_directions']['candidates'] = \
            legacy['design_directions']['candidates'][:2]
        self._write(self.confirm / 'recommendations.stage2.json', legacy)
        error = self._refused({'cmd': 'confirm.view', 'project': str(self.project)}, 'not_ready')
        self.assertIn('exactly 3 candidates', error['message'])
        self._refused({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 2,
                       'selection': {'direction': 0}}, 'selection')

    # -- catalog --------------------------------------------------------------

    def test_catalog_pages_the_real_library_with_or_without_covers(self) -> None:
        decks = self._ok({'cmd': 'catalog.covers', 'project': str(self.project), 'kind': 'deck'})
        self.assertEqual(decks['total'], 2)
        self.assertEqual([item['id'] for item in decks['items']], ['中国电信', '中汽研'])
        self.assertTrue(all(item['cover'] is None for item in decks['items']))

        library = self.root / 'covers'
        cover = library / 'deck' / '中国电信' / 'cover.webp'
        self._write(cover, 'not-an-image')
        import os
        environment = dict(os.environ, PPT_MASTER_DSH_COVER_LIBRARY=str(library))
        completed = subprocess.run(
            [sys.executable, '-B', str(CLI)],
            input=json.dumps({'cmd': 'catalog.covers', 'project': str(self.project),
                              'kind': 'deck', 'limit': 1}),
            capture_output=True, text=True, encoding='utf-8', env=environment, timeout=120,
        )
        page = json.loads(completed.stdout)['data']
        self.assertEqual((page['offset'], page['limit'], page['total']), (0, 1, 2))
        self.assertEqual(page['items'][0]['key'], 'library:deck:中国电信')
        # A broken cover is reported as absent, never as a crash.
        self.assertIsNone(page['items'][0]['cover'])

        search = self._ok({'cmd': 'catalog.covers', 'project': str(self.project),
                           'kind': 'all', 'query': '中汽研'})
        # The name matches both a brand and a deck workspace.
        self.assertEqual(search['total'], 2)
        self.assertEqual(sorted(item['key'] for item in search['items']),
                         ['library:brand:中汽研', 'library:deck:中汽研'])
        self._refused({'cmd': 'catalog.covers', 'project': str(self.project), 'kind': 'nope'},
                      'bad_request')

    def test_gallery_posters_are_scoped_to_builtin_candidates(self) -> None:
        from surface import covers
        from unittest.mock import patch

        library = Path(__file__).resolve().parents[2] / 'assets' / 'template-covers'
        with patch.dict('os.environ', {covers.COVER_LIBRARY_ENV: str(library)}):
            results = covers.page(self.project, query='估计精度')
            self.assertEqual(results['total'], 1)
            item = results['items'][0]
            self.assertEqual(item['key'], 'library:style:academic-research')
            self.assertEqual(item['label'], '学术研究')
            self.assertTrue(item['poster'] and item['cover'])
            self.assertNotEqual(item['poster'], item['cover'])
            options, _ = covers._stage1_options(self.project)
            self.assertEqual(covers.featured(options, [item['key']])[0], item)
            english = covers.page(self.project, query='academic-research', lang='en')['items'][0]
            self.assertEqual(english['label'], 'academic-research')
            local = dict(english, key='library:local:style:academic-research',
                         label='Local', workspace_root=str(self.root))
            same_id = covers.featured({'library': {'style': [local, english]}}, [local['key']])[0]
            self.assertEqual((same_id['label'], same_id['poster'], same_id['cover']), ('Local', None, None))

    def test_featured_resolves_selected_keys_from_the_same_catalog(self) -> None:
        request = {'cmd': 'catalog.covers', 'project': str(self.project), 'kind': 'featured'}
        key = 'library:brand:中汽研'
        featured = self._ok({**request, 'selected_keys': [key, key, 'unknown']})['items']
        self.assertEqual(len(featured), 5)
        self.assertEqual(len({item['key'] for item in featured}), 5)
        catalog = self._ok({**request, 'kind': 'brand', 'query': '中汽研'})['items']
        self.assertEqual(featured[0], catalog[0])
        self._refused({**request, 'selected_keys': 'invalid'}, 'bad_request')

    def test_featured_local_and_explicit_covers_use_their_own_workspace(self) -> None:
        from surface import covers
        from unittest.mock import patch

        builtin = {'key': 'library:style:a', 'kind': 'style', 'id': 'a', 'label': 'Built-in'}
        local = {**builtin, 'key': 'library:local:style:a', 'workspace_root': str(self.root), 'label': 'Local'}
        explicit = {'key': 'explicit:example:deck', 'kind': 'deck', 'label': 'Custom', 'source': 'explicit'}
        options = {'library': {'style': [builtin, local]}, 'explicit': [explicit], 'specified_keys': [explicit['key']]}
        library_cover = self.root / 'cache/style/a/cover.webp'
        self._write(library_cover, 'library')
        with patch.dict('os.environ', {covers.COVER_LIBRARY_ENV: str(self.root / 'cache')}), \
                patch.object(covers, 'cover_data_url', side_effect=lambda path: path.read_text()):
            items = covers.featured(options, [local['key'], explicit['key']])
            self.assertEqual([(i['key'], i['cover']) for i in items],
                             [(local['key'], None), (explicit['key'], None), (builtin['key'], 'library')])
            self._write(self.root / 'exports/review_cover.webp', 'workspace')
            self.assertEqual(covers.featured(options)[1]['cover'], 'workspace')
        self.assertEqual(covers.featured({}), [])

    def test_catalog_needs_stage1(self) -> None:
        (self.confirm / 'recommendations.stage1.json').unlink()
        self._refused({'cmd': 'catalog.covers', 'project': str(self.project)}, 'not_ready')

    # -- preview --------------------------------------------------------------

    def _slide(self) -> None:
        icons = self.project / 'icons' / 'tabler-outline'
        icons.mkdir(parents=True)
        shutil.copy(ICON, icons / ICON.name)
        images = self.project / 'images'
        images.mkdir(parents=True)
        try:
            from PIL import Image
            Image.new('RGB', (2400, 1350), '#336699').save(images / 'photo.png')
        except ImportError:
            (images / 'photo.png').write_bytes(b'\x89PNG\r\n\x1a\n')
        self._write(self.project / 'svg_output' / 'P01.svg', (
            '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
            'viewBox="0 0 1280 720" width="1280" height="720">'
            '<rect x="0" y="0" width="1280" height="720" fill="#ffffff"/>'
            '<text x="80" y="120" font-size="48" fill="#111">Title</text>'
            '<use data-icon="tabler-outline/home" x="80" y="200" width="48" height="48" fill="#1A3A6B"/>'
            '<image x="400" y="160" width="800" height="450" xlink:href="../images/photo.png"/>'
            '</svg>'
        ))
        self._write(self.project / 'svg_output' / 'P02.svg', '<svg><broken')

    def test_preview_lists_and_renders_self_contained_slides(self) -> None:
        self._slide()
        listing = self._ok({'cmd': 'preview.slides', 'project': str(self.project)})
        self.assertEqual([slide['file'] for slide in listing['slides']], ['P01.svg', 'P02.svg'])
        self.assertEqual([slide['ok'] for slide in listing['slides']], [True, False])
        self.assertIn('XML parse error', listing['slides'][1]['error'])

        rendered = self._ok({'cmd': 'preview.slide', 'project': str(self.project),
                             'names': ['P01.svg', 'P02.svg', '../SKILL.md'],
                             'max_dimension': 640, 'write': True, 'cwd': str(self.root)})
        good, broken, outside = rendered['slides']
        self.assertEqual(good['file'], 'P01.svg')
        self.assertNotIn('<use', good['svg'])
        self.assertIn('data:image/png;base64,', good['svg'])
        self.assertNotIn('../images/photo.png', good['svg'])
        self.assertLess(good['bytes'], 400_000)
        self.assertEqual(good['openable'], 'projects/demo/.preview/live/P01.svg')
        self.assertTrue((self.project / '.preview' / 'live' / 'P01.svg').is_file())
        self.assertIn('error', broken)
        self.assertIn('not found', outside['error'])
        # The authored page is never rewritten.
        self.assertIn('../images/photo.png',
                      (self.project / 'svg_output' / 'P01.svg').read_text(encoding='utf-8'))

    def test_preview_reports_missing_icons_and_images(self) -> None:
        self._slide()
        (self.project / 'icons' / 'tabler-outline' / 'home.svg').unlink()
        (self.project / 'images' / 'photo.png').unlink()
        rendered = self._ok({'cmd': 'preview.slide', 'project': str(self.project),
                             'names': ['P01.svg']})['slides'][0]
        reasons = ' '.join(item['reason'] for item in rendered['warnings'])
        self.assertIn('image not found', reasons)
        self._refused({'cmd': 'preview.slide', 'project': str(self.project), 'names': []},
                      'bad_request')

    # -- status ---------------------------------------------------------------

    def test_status_summarizes_the_project(self) -> None:
        status = self._ok({'cmd': 'status', 'project': str(self.project)})
        self.assertEqual(status['protocol'], 1)
        self.assertEqual(status['confirm']['result_stage'], None)
        self.assertEqual(status['slides'], [])
        self._ok({'cmd': 'confirm.submit', 'project': str(self.project), 'stage': 1,
                  'selection': {}})
        status = self._ok({'cmd': 'status', 'project': str(self.project)})
        self.assertEqual(status['confirm']['result_stage'], 'stage1')
        self.assertEqual(status['confirm']['template_selection']['mode'], 'free_design')
        self.assertEqual(status['confirm']['confirmation']['via'], 'host')
    # -- drafts ---------------------------------------------------------------

    def test_confirm_draft_round_trips_with_a_version_check_and_closes_on_submit(self) -> None:
        project = str(self.project)
        self.assertIsNone(self._ok({'cmd': 'draft.read', 'project': project, 'kind': 'confirm'})['draft'])
        self.assertEqual(self._ok({'cmd': 'status', 'project': project})['drafts'], [])

        written = self._ok({'cmd': 'draft.write', 'project': project, 'kind': 'confirm',
                            'draft': {'stage': 1, 'fields': {'prose': {'audience': '一线团队'}}},
                            'session': 's1'})
        self.assertEqual(written['version'], 1)
        stored = self._ok({'cmd': 'draft.read', 'project': project, 'kind': 'confirm'})['draft']
        self.assertEqual(stored['version'], 1)
        self.assertEqual(stored['session'], 's1')
        self.assertEqual(stored['draft']['fields']['prose']['audience'], '一线团队')
        # The view carries the draft, so the next session's card can offer it.
        self.assertEqual(self._ok({'cmd': 'confirm.view', 'project': project})['draft']['version'], 1)
        summary = self._ok({'cmd': 'status', 'project': project})['drafts']
        self.assertEqual([(item['kind'], item['stage'], item['edited_fields']) for item in summary],
                         [('confirm', 1, 1)])

        # A write that never saw the draft is refused and shown what is stored.
        write = {'cmd': 'draft.write', 'project': project, 'kind': 'confirm', 'draft': {'stage': 1}}
        error = self._refused(write, 'draft_conflict')
        self.assertEqual(error['details']['current']['version'], 1)
        bumped = self._ok({**write, 'base_version': 1})
        self.assertEqual(bumped['version'], 2)
        # A write that saw an older version cannot overwrite the newer one.
        stale = self._refused({**write, 'base_version': 1}, 'draft_conflict')
        self.assertEqual(stale['details']['current']['version'], 2)
        self.assertEqual(
            self._ok({'cmd': 'draft.read', 'project': project, 'kind': 'confirm'})['draft']['version'], 2,
        )
        # Clearing is bound to the version the caller saw.
        clear = {'cmd': 'draft.clear', 'project': project, 'kind': 'confirm'}
        self.assertFalse(self._ok({**clear, 'base_version': 1})['cleared'])
        self.assertTrue(self._ok({**clear, 'base_version': 2})['cleared'])
        self.assertFalse(self._ok(clear)['cleared'], 'nothing left to clear')

        self._ok({'cmd': 'draft.write', 'project': project, 'kind': 'confirm', 'draft': {'stage': 1}})
        self._ok({'cmd': 'confirm.submit', 'project': project, 'stage': 1, 'selection': {}})
        self.assertIsNone(self._ok({'cmd': 'draft.read', 'project': project, 'kind': 'confirm'})['draft'],
                         'the receipt closes the draft')

    def test_review_drafts_are_keyed_by_preview_and_all_close_together(self) -> None:
        project = str(self.project)
        for key, purpose in (('a1b2c3d4', 'final'), ('e5f6a7b8', 'stage')):
            self._ok({'cmd': 'draft.write', 'project': project, 'kind': 'review', 'key': key,
                      'draft': {'purpose': purpose, 'requested': [1], 'start': 0, 'page': 1,
                                'requests': [{'index': 1, 'file': 'P01.svg', 'text': '放大标题'},
                                             {'index': None, 'text': '   '}]}})
        listing = self._ok({'cmd': 'preview.slides', 'project': project})
        self.assertEqual(sorted(listing['review_drafts']), ['a1b2c3d4', 'e5f6a7b8'])
        self.assertEqual(self._ok({'cmd': 'preview.slides', 'project': project})['total'], 0)
        summary = self._ok({'cmd': 'status', 'project': project})['drafts']
        self.assertEqual([(item['key'], item['purpose'], item['pending_requests'], item['pages']) for item in summary],
                         [('a1b2c3d4', 'final', 1, 1), ('e5f6a7b8', 'stage', 1, 1)])
        one = {'cmd': 'draft.clear', 'project': project, 'kind': 'review', 'key': 'a1b2c3d4'}
        self.assertFalse(self._ok({**one, 'base_version': 9})['cleared'])
        self.assertTrue(self._ok({**one, 'base_version': 1})['cleared'])
        self.assertEqual(self._ok({'cmd': 'draft.clear', 'project': project, 'kind': 'review',
                                   'all': True})['cleared'], 1)
        self.assertEqual(self._ok({'cmd': 'preview.slides', 'project': project})['review_drafts'], {})

    def test_draft_requests_are_validated_and_an_unreadable_draft_is_absent(self) -> None:
        project = str(self.project)
        base = {'cmd': 'draft.write', 'project': project, 'draft': {}}
        self._refused({**base, 'kind': 'nope'}, 'bad_request')
        self._refused({**base, 'kind': 'review', 'key': 'bad key!'}, 'bad_request')
        self._refused({**base, 'kind': 'review', 'draft': []}, 'bad_request')
        self._refused({**base, 'kind': 'review', 'base_version': 0}, 'bad_request')
        self._refused({**base, 'kind': 'review', 'draft': {'big': 'x' * 70_000}}, 'bad_request')
        self._refused({'cmd': 'draft.read', 'project': str(self.root / 'missing'), 'kind': 'confirm'},
                      'not_found')

        corrupt = self.project / '.surface-drafts' / 'confirm.json'
        corrupt.parent.mkdir(parents=True)
        corrupt.write_text('{not json', encoding='utf-8')
        self.assertIsNone(self._ok({'cmd': 'draft.read', 'project': project, 'kind': 'confirm'})['draft'])
        self.assertIsNone(self._ok({'cmd': 'confirm.view', 'project': project})['draft'])
        # A write over an unreadable draft starts a fresh version.
        self.assertEqual(self._ok({**base, 'kind': 'confirm', 'draft': {'stage': 1}})['version'], 1)


if __name__ == '__main__':
    unittest.main()
