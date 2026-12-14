#!/usr/bin/env python3
"""Удобная обёртка: запускает full-book/validate.py (валидатор глав БПХШ).

Примеры:
    python3 validate.py --all
    python3 validate.py --next
    python3 validate.py full-book/out/ch-001.json

Для отдельного прохода по главе 3 используй chapter-3/validate.py.
"""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
TARGET = HERE / "full-book" / "validate.py"

if __name__ == "__main__":
    raise SystemExit(
        subprocess.run([sys.executable, str(TARGET), *sys.argv[1:]], cwd=str(TARGET.parent)).returncode
    )
