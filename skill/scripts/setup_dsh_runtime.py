#!/usr/bin/env python3
"""Initialize the private Python environment for an installed DSH package."""

import argparse
import os
import subprocess
import sys
from pathlib import Path

from spec_review.store import file_mutex


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("environment", type=Path, help="Environment path shown by the DSH skill")
    args = parser.parse_args()
    if sys.version_info[:2] < (3, 12):
        parser.error("start setup with Python 3.12 or newer")

    environment = args.environment.resolve()
    python = environment / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    ready = environment / ".ready"
    requirements = Path(__file__).resolve().parents[1] / "requirements.txt"
    try:
        with file_mutex(environment.parent / f"{environment.name}.lock"):
            if ready.is_file() and python.is_file():
                check = subprocess.run([python, "-c", "import yaml, pptx, PIL"], check=False)
                if check.returncode == 0:
                    print(f"PPT Master DSH is ready: {python}")
                    return 0
            ready.unlink(missing_ok=True)
            subprocess.run([sys.executable, "-m", "venv", environment], check=True)
            subprocess.run([python, "-m", "pip", "install", "-r", requirements], check=True)
            subprocess.run([python, "-c", "import yaml, pptx, PIL"], check=True)
            ready.touch()
    except (OSError, subprocess.CalledProcessError) as error:
        print(f"PPT Master DSH setup failed: {error}", file=sys.stderr)
        return 1
    print(f"PPT Master DSH is ready: {python}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
