"""Claim and settle one host-native image job without regenerating a completed file."""
from __future__ import annotations

import hashlib
import io
import json
import uuid
from pathlib import Path

from PIL import Image
from image_gen import load_manifest, save_manifest
from spec_review.store import atomic_write, file_mutex, timestamp
from surface.delivery import read_object, required


def change(project: Path, request: dict, *, finish: bool) -> dict:
    filename = request.get('filename')
    if filename not in {row['filename'] for row in required(project)}:
        raise ValueError('Unknown required image filename')
    path = project / 'images/image_prompts.json'
    ledger = project / 'confirm_ui/host_image_jobs.json'
    target = path.parent / filename
    with file_mutex(path.parent / '.image-jobs.lock'):
        manifest = load_manifest(str(path))
        item = next((i for i in manifest['items'] if i['filename'] == filename), None)
        if item is None:
            raise ValueError(f'Missing prompt for {filename}')
        spec = {k:v for k,v in item.items() if k not in ('status', 'last_error')}
        key = hashlib.sha256(json.dumps([manifest.get('deck_rendering'), manifest.get('color_scheme'), spec],
                                        sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        jobs = read_object(ledger)
        job = jobs.get(filename, {})
        if job.get('key') != key:
            if finish:
                raise ValueError('Prompt changed; discard the stale job result')
            job = {}
        if finish:
            if not job or job.get('claim') != request.get('claim'):
                raise ValueError('Stale claim')
            if job.get('state') != 'Claimed':
                return job
            if request.get('error'):
                job.update(state='Failed', error=str(request['error'])[:1500])
                item.update(status='Failed', last_error=job['error'])
            else:
                source = (project / request['source']).resolve()
                if not source.is_relative_to(project.resolve()):
                    raise ValueError('Copy the provider output into the project before settling')
                with Image.open(source) as image:
                    image.load()
                    out = io.BytesIO()
                    image.save(out, format='PNG')
                atomic_write(target, out.getvalue())
                job.update(state='Generated', sha256=hashlib.sha256(out.getvalue()).hexdigest(),
                           provider_task=request.get('provider_task'))
                item.update(status='Generated')
                item.pop('last_error', None)
            save_manifest(str(path), manifest)
        else:
            if job.get('state') == 'Generated' and target.is_file():
                if hashlib.sha256(target.read_bytes()).hexdigest() == job.get('sha256'):
                    return {**job, 'dispatch': False}
            if job.get('state') == 'Claimed':
                return {**job, 'dispatch': False}
            job = {'key': key, 'claim': uuid.uuid4().hex, 'state': 'Claimed'}
        job['updated_at'] = timestamp()
        jobs[filename] = job
        atomic_write(ledger, json.dumps(jobs, ensure_ascii=False).encode())
        return {**job, 'dispatch': not finish}
