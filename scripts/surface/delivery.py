"""DSH final-review revisions and the confirmed AI assets in each slide."""
from __future__ import annotations

import hashlib
import json
import posixpath
import re
import uuid
import zipfile
from pathlib import Path
from urllib.parse import unquote
from xml.etree import ElementTree as ET

from slide_roster import discover_slide_svgs
from spec_review.store import atomic_write, file_mutex, timestamp

REVIEW_FILE = 'final_review.json'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'


def read_object(path: Path) -> dict:
    if not path.exists():
        return {}
    obj = json.loads(path.read_text(encoding='utf-8'))
    if not isinstance(obj, dict):
        raise ValueError(f'Invalid object in {path}')
    return obj


def managed(project: Path) -> bool:
    if (project / 'confirm_ui/dsh_project.json').is_file():
        return True
    receipt = read_object(project / 'confirm_ui/confirmation.json')
    return (receipt.get('evidence') or {}).get('host') == 'dsh'


def file_hash(path: Path) -> bytes:
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.digest()


def revision(project: Path) -> str:
    """Hash input bytes and relative names; ignore exports and review bookkeeping."""
    inputs = {p for p in project.iterdir() if p.is_file() and p.suffix in ('.json', '.md')}
    for folder in ('svg_output', 'images', 'icons', 'templates', 'notes', 'audio', 'fonts', 'sources'):
        inputs.update(p for p in (project / folder).rglob('*') if p.is_file())
    inputs.update(p for p in (project / 'confirm_ui').glob('*.json') if p.name in
                  ('confirmation.json', 'result.json', 'template_selection.json'))
    digest = hashlib.sha256()
    for path in sorted(inputs):
        digest.update(path.relative_to(project).as_posix().encode() + b'\0' + file_hash(path))
    return digest.hexdigest()


def required(project: Path) -> list[dict]:
    result = read_object(project / 'confirm_ui/result.json')
    return result['required_assets'] if result.get('ai_requirement') == 'required' else []


def plan_errors(project: Path, spec: str) -> list[str]:
    result = read_object(project / 'confirm_ui/result.json')
    rows = result.get('required_assets', []) if result.get('ai_requirement') == 'required' else []
    errors = []
    style = result.get('visual_style_override')
    if style:
        if not re.search(r'^[-*]\s+\*\*Visual style\*\*:\s*`?' + re.escape(style) + r'`?\s*$', spec, re.I | re.M):
            errors.append(f'design_spec.md 的 Visual style 须与已选风格 {style} 一致')
        lock = project / 'spec_lock.md'
        if lock.is_file() and not re.search(r'^- visual_style:\s*`?' + re.escape(style) + r'`?\s*$',
                                             lock.read_text(encoding='utf-8'), re.M):
            errors.append(f'spec_lock.md 的 visual_style 须为 {style}')
    if not rows:
        return errors
    from svg_quality.checker import SVGQualityChecker
    planned = {row.get('Filename') for row in SVGQualityChecker._extract_image_resource_rows(spec)
               if row.get('Acquire Via', '').lower() == 'ai'}
    return errors + [f"第 {row['page']} 页缺少必需的 AI 配图计划：{row['filename']}（{row['purpose']}）"
            for row in rows if row['filename'] not in planned]


def assets(project: Path) -> list[dict]:
    required_rows = required(project)
    if not required_rows:
        return []
    slides = discover_slide_svgs(project / 'svg_output') if (project / 'svg_output').is_dir() else []
    manifest = read_object(project / 'images/image_prompts.json')
    jobs = {i['filename']: i for i in manifest.get('items', [])}
    ledger = read_object(project / 'confirm_ui/host_image_jobs.json')
    result = []
    for row in required_rows:
        name = row['filename']
        job = jobs.get(name, {})
        target = project / 'images' / name
        status = job.get('status', 'Pending')
        if ledger.get(name, {}).get('state') == 'Claimed':
            status = 'Claimed'
        if status == 'Generated' and not target.is_file():
            status = 'Missing'
        if status == 'Generated' and 1 <= row['page'] <= len(slides):
            slide = slides[row['page'] - 1]
            for node in ET.parse(slide).iter('{http://www.w3.org/2000/svg}image'):
                href = node.get('href') or node.get('{http://www.w3.org/1999/xlink}href') or ''
                if (node.get('data-pptx-shape-name') or node.get('id')) == row['id'] and (
                    slide.parent / unquote(href)).resolve() == target.resolve():
                    status = 'Placed'
                    break
        result.append({**row, 'status': status})
    return result


def begin_review(project: Path, *, resume_approved: bool = False) -> dict:
    target = project / 'confirm_ui' / REVIEW_FILE
    target.parent.mkdir(exist_ok=True)
    with file_mutex(target.with_suffix('.lock')):
        current = revision(project)
        previous = read_object(target)
        if resume_approved and previous.get('revision') == current and previous.get('receipt', '').startswith('dsh-answer/'):
            return {'review_revision': current, 'approved': True}
        state = dict(review_id=uuid.uuid4().hex, review_revision=current)
        atomic_write(target, json.dumps(state).encode())
    return state


def approve(project: Path, expected: str, receipt: str, pages: list[int], review_id: str) -> None:
    if not isinstance(receipt, str) or not receipt.startswith('dsh-answer/'):
        raise ValueError('缺少桌面终审答复')
    spec = project / 'design_spec.md'
    errors = plan_errors(project, spec.read_text(encoding='utf-8') if spec.exists() else '')
    if errors:
        raise ValueError('; '.join(errors))
    snapshot = revision(project)
    slides = discover_slide_svgs(project / 'svg_output')
    if snapshot != expected or not slides or pages != list(range(1, len(slides) + 1)):
        raise ValueError('当前版本或审阅范围已变更，请重新审阅整稿')
    missing = [r['filename'] for r in assets(project) if r['status'] != 'Placed']
    if missing:
        raise ValueError('必需配图尚未置入指定页：' + ', '.join(missing))
    target = project / 'confirm_ui' / REVIEW_FILE
    target.parent.mkdir(exist_ok=True)
    data = dict(revision=snapshot, receipt=receipt, pages=pages, approved_at=timestamp())
    with file_mutex(target.with_suffix('.lock')):
        state = read_object(target)
        if not review_id or state.get('review_id') != review_id or state.get('review_revision') != expected:
            raise ValueError('另一次终审已开始，请返回当前审阅')
        atomic_write(target, json.dumps(data).encode())


def check_approval(project: Path) -> str:
    receipt = read_object(project / 'confirm_ui' / REVIEW_FILE)
    current = revision(project)
    if receipt.get('revision') != current:
        raise ValueError('当前版本尚未通过整稿终审。请调用 ppt_master_dsh_preview（purpose=final）并批准整稿。')
    return current


def current_export(project: Path, approved: str, *, name: str | None = None) -> dict | None:
    reports = project / 'validation'
    if name is not None:
        if Path(name).name != name or not name.endswith('.pptx'):
            return None
        candidates = [reports / (Path(name).stem + '.report.json')]
    else:
        candidates = sorted(reports.glob('*.report.json'), reverse=True)
    for report in candidates:
        try:
            audit = read_object(report)
            if audit.get('review_revision') != approved or audit.get('status') not in ('passed', 'passed-with-warnings'):
                continue
            deck = project / 'exports' / (report.name.removesuffix('.report.json') + '.pptx')
            if deck.is_file() and deck.stat().st_size == audit['output']['bytes']:
                warnings = [key for key, value in audit['checks'].items() if value == 'warning']
                return {'path': str(deck), 'report': str(report), 'status': audit['status'], 'warnings': warnings}
        except (OSError, ValueError, KeyError, TypeError):
            continue
    return None


def verify_pictures(project: Path, package: Path) -> None:
    with zipfile.ZipFile(package) as archive:
        for row in required(project):
            slide = f"ppt/slides/slide{row['page']}.xml"
            rels = ET.fromstring(archive.read(f"ppt/slides/_rels/slide{row['page']}.xml.rels"))
            images = {r.get('Id'): r.get('Target') for r in rels if r.get('Type', '').endswith('/image')}
            for pic in ET.fromstring(archive.read(slide)).findall('.//{*}pic'):
                label = pic.find('./{*}nvPicPr/{*}cNvPr')
                blip = pic.find('./{*}blipFill/{*}blip')
                if label is None or label.get('name') != row['id'] or blip is None:
                    continue
                target = images.get(blip.get(R + 'embed'))
                if target and posixpath.normpath(posixpath.join('ppt/slides', target)) in archive.namelist():
                    break
            else:
                raise ValueError(f"导出第 {row['page']} 页缺少必需图片 {row['filename']}")
