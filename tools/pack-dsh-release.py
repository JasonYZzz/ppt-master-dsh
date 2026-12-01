#!/usr/bin/env python3
"""Build the DSH npm tarball from the current checkout's tracked runtime files."""

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "host" / "dsh"
SKILL_FILES = (
    "SKILL.md", "SPONSORS.md", "SPONSORS_CN.md", "LICENSE", "requirements.txt", ".env.example",
    "scripts/", "workflows/", "references/", "templates/", "assets/template-covers/",
)
EXCLUDE = (
    "scripts/tests/", "templates/brands/", "templates/decks/",
    "assets/template-covers/brand/", "assets/template-covers/deck/",
)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", nargs="?", type=Path, default=ROOT / "dist")
    destination = parser.parse_args().destination.resolve()
    destination.mkdir(parents=True, exist_ok=True)

    subprocess.run(["npm", "run", "build"], cwd=PLUGIN, check=True, stdout=sys.stderr)
    manifest = json.loads((PLUGIN / "package.json").read_text(encoding="utf-8"))
    tracked = subprocess.check_output(
        ["git", "ls-files", "-z", "--", *SKILL_FILES], cwd=ROOT,
    ).decode("utf-8").split("\0")

    with tempfile.TemporaryDirectory(prefix="ppt-master-dsh-pack-") as temporary:
        stage = Path(temporary)
        for name in ("package.json", "README.md", *manifest["files"]):
            if name == "skill":
                continue
            source = PLUGIN / name
            if source.is_dir():
                shutil.copytree(source, stage / name, ignore=shutil.ignore_patterns(".*", "__pycache__"))
            else:
                shutil.copy2(source, stage / name)
        shutil.copy2(ROOT / "LICENSE", stage / "LICENSE")

        skill = stage / "skill"
        for name in tracked:
            if not name or name.startswith(EXCLUDE):
                continue
            target = skill / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, target)
        # Publish generic templates. Keep the two catalog types available for local registrations.
        for name in ("brands", "decks"):
            directory = skill / "templates" / name
            directory.mkdir()
            (directory / f"{name}_index.json").write_text("{}\n", encoding="utf-8")

        for name in ("SKILL.md", "scripts/setup_dsh_runtime.py", "scripts/surface/cli.py"):
            if not (skill / name).is_file():
                raise SystemExit(f"Missing runtime file: {name}. Add it to the Git index before packing.")
        subprocess.run([sys.executable, "-B", skill / "scripts/attribution_guard.py"], check=True)
        subprocess.run(["npm", "pack", "--silent", "--pack-destination", destination], cwd=stage, check=True)


if __name__ == "__main__":
    main()
