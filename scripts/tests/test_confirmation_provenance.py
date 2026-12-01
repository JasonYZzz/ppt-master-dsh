#!/usr/bin/env python3
"""PPT Master - Confirmation Provenance Tests

The two in-process functions extracted for host surfaces must behave exactly
like the HTTP routes, and every confirmation must record how it arrived.

Usage:
    PYTHONPATH=skills/ppt-master-dsh/scripts python3 -m unittest tests.test_confirmation_provenance

Dependencies:
    The confirm_ui server runtime.
"""

from __future__ import annotations

import copy
import unittest

try:
    import surface_fixtures
except ImportError:  # python -m unittest tests.<module> from scripts/
    from tests import surface_fixtures
from confirm_ui import server


def _stage1_payload(options: dict) -> dict:
    return {
        'stage': 'stage1',
        'options_sha256': options['options_sha256'],
        'template_selection': {'mode': 'free_design', 'selection_keys': []},
        'canvas': 'ppt169',
        'primary_language': 'en',
        **{field: value for field, value in surface_fixtures.PROSE.items()},
    }


class ConfirmationProvenanceTests(unittest.TestCase):
    def test_http_submission_records_the_page_channel(self) -> None:
        with surface_fixtures.project() as p:
            options = p.client.get('/api/recommendations').get_json()['template_options']
            response = p.client.post('/api/confirm', json=_stage1_payload(options))
            self.assertEqual(response.status_code, 200, response.get_json())
            result = p.read('result.json')
            receipt = p.read('confirmation.json')
            self.assertEqual(receipt['via'], 'ui')
            self.assertEqual(receipt['stage'], 'stage1')
            self.assertEqual(receipt['evidence'], {})
            self.assertEqual(receipt['result_sha256'], server._json_sha256(result))
            self.assertEqual(receipt['stage1_sha256'], result['stage1_sha256'])

    def test_in_process_submission_matches_the_http_route(self) -> None:
        with surface_fixtures.project() as via_http, surface_fixtures.project() as in_process:
            options = via_http.client.get('/api/recommendations').get_json()['template_options']
            payload = _stage1_payload(options)
            http = via_http.client.post('/api/confirm', json=payload)
            self.assertEqual(http.status_code, 200, http.get_json())
            self.assertEqual(http.get_json(), {'status': 'ok'})

            status, body = server.apply_confirmation(
                in_process.project, in_process.confirm, copy.deepcopy(payload),
                via='host',
                evidence={'receipt': 'dsh-answer/session/call/nonce', 'host': 'dsh'},
            )
            self.assertEqual((status, body), (200, {'status': 'ok'}))

            page_result = via_http.read('result.json')
            host_result = in_process.read('result.json')
            receipt = in_process.read('confirmation.json')
            self.assertEqual(receipt['via'], 'host')
            self.assertEqual(receipt['evidence'], {
                'receipt': 'dsh-answer/session/call/nonce', 'host': 'dsh',
            })
            self.assertEqual(receipt['result_sha256'], server._json_sha256(host_result))
            for result in (page_result, host_result):
                result.pop('confirmed_at')
            self.assertEqual(page_result, host_result)

    def test_rejections_are_identical_and_write_no_receipt(self) -> None:
        with surface_fixtures.project() as p:
            options = p.client.get('/api/recommendations').get_json()['template_options']
            stale = _stage1_payload(options)
            stale['options_sha256'] = '0' * 64
            http = p.client.post('/api/confirm', json=stale)
            status, body = server.apply_confirmation(
                p.project, p.confirm, copy.deepcopy(stale),
            )
            self.assertEqual((http.status_code, http.get_json()), (status, body))
            self.assertEqual(status, 409)
            self.assertFalse((p.confirm / 'result.json').exists())
            self.assertFalse((p.confirm / 'confirmation.json').exists())

    def test_non_object_payload_is_rejected_by_both_paths(self) -> None:
        with surface_fixtures.project() as p:
            http = p.client.post('/api/confirm', json=['not', 'an', 'object'])
            status, body = server.apply_confirmation(p.project, p.confirm, ['nope'])
            self.assertEqual((http.status_code, http.get_json()), (status, body))
            self.assertEqual(status, 400)

    def test_via_is_a_closed_set_and_the_route_is_always_ui(self) -> None:
        with surface_fixtures.project() as p:
            with self.assertRaises(ValueError):
                server.apply_confirmation(
                    p.project, p.confirm, {'stage': 'stage1'}, via='browser-extension',
                )
            # A payload cannot forge the channel either: it is never read from it.
            options = p.client.get('/api/recommendations').get_json()['template_options']
            forged = _stage1_payload(options)
            forged['via'] = 'host'
            forged['evidence'] = {'receipt': 'forged'}
            self.assertEqual(p.client.post('/api/confirm', json=forged).status_code, 200)
            receipt = p.read('confirmation.json')
            self.assertEqual((receipt['via'], receipt['evidence']), ('ui', {}))
            self.assertNotIn('via', p.read('result.json'))

    def test_recommendation_payload_mirrors_the_route(self) -> None:
        with surface_fixtures.project() as p:
            http = p.client.get('/api/recommendations')
            status, body = server.build_recommendations_payload(p.project, p.confirm)
            self.assertEqual((http.status_code, http.get_json()), (status, body))
            self.assertEqual(status, 200)
            self.assertIn('template_options', body)

            p.confirm.joinpath('recommendations.stage1.json').unlink()
            http = p.client.get('/api/recommendations')
            status, body = server.build_recommendations_payload(p.project, p.confirm)
            self.assertEqual((http.status_code, http.get_json()), (status, body))
            self.assertEqual(status, 404)

    def test_route_keeps_no_store_only_on_success(self) -> None:
        with surface_fixtures.project() as p:
            served = p.client.get('/api/recommendations')
            self.assertEqual(served.headers['Cache-Control'], 'no-store')
            p.confirm.joinpath('recommendations.stage1.json').unlink()
            missing = p.client.get('/api/recommendations')
            self.assertEqual(missing.status_code, 404)
            self.assertNotIn('Cache-Control', missing.headers)


if __name__ == '__main__':
    unittest.main()
