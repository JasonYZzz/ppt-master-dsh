"""Regression cases for image intent, review versioning and source-to-page binding."""
import json
import tempfile
import unittest
from pathlib import Path

from surface import delivery
from surface.asset_jobs import change


class DeliveryTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.project = Path(temporary.name)
        for directory in ('confirm_ui', 'svg_output', 'images'):
            (self.project / directory).mkdir()
        self.page = self.project / 'svg_output/01_intro.svg'
        self.page.write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
        self.write('confirm_ui/confirmation.json', {'via':'host', 'evidence':{'host':'dsh'}})

    def write(self, name, value):
        (self.project / name).write_text(json.dumps(value))

    def test_only_the_current_full_review_can_approve(self):
        a = delivery.begin_review(self.project)
        b = delivery.begin_review(self.project)
        def approve(state, pages):
            delivery.approve(self.project, state['review_revision'], 'dsh-answer/test/fixture', pages, state['review_id'])
        with self.assertRaises(ValueError):
            approve(a, [1])
        with self.assertRaises(ValueError):
            approve(b, [])
        approve(b, [1])
        self.assertEqual(delivery.check_approval(self.project), b['review_revision'])
        self.assertTrue(delivery.begin_review(self.project, resume_approved=True)['approved'])
        (self.project / 'notes').mkdir()
        (self.project / 'notes/01_intro.md').write_text('revised')
        with self.assertRaises(ValueError):
            delivery.check_approval(self.project)

    def test_required_image_cannot_be_dropped_or_claimed_twice(self):
        name = 'ai-cover.png'
        self.write('confirm_ui/result.json', {'ai_requirement':'required', 'required_assets':[
            {'id':'ai-cover', 'filename':name, 'page':1, 'purpose':'Cover'}
        ]})
        self.write('images/image_prompts.json', {'items':[
            {'filename':name, 'prompt':'Ink landscape', 'status':'Pending',
             'aspect_ratio':'16:9', 'text_policy':'none', 'page_role':'local'}
        ]})
        self.assertTrue(delivery.plan_errors(self.project, ''))
        job = change(self.project, {'filename':name}, finish=False)
        self.assertTrue(job['dispatch'])
        self.assertFalse(change(self.project, {'filename':name}, finish=False)['dispatch'])
        self.assertEqual(delivery.assets(self.project)[0]['status'], 'Claimed')
        with self.assertRaises(ValueError):
            change(self.project, {'filename':name, 'claim':'stale', 'error':'offline'}, finish=True)
        change(self.project, {'filename':name, 'claim':job['claim'], 'error':'offline'}, finish=True)
        self.assertEqual(delivery.assets(self.project)[0]['status'], 'Failed')
        self.assertNotEqual(change(self.project, {'filename':name}, finish=False)['claim'], job['claim'])
