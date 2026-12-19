#!/usr/bin/env python3
"""Cross-repo banned-word lint check for IPOLens generated copy and UI strings."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.services.banned_words import find_banned_words  # noqa: E402


def _collect_json_strings(obj: object, prefix: str = "") -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    if isinstance(obj, str):
        out.append((prefix, obj))
    elif isinstance(obj, dict):
        for k, v in obj.items():
            out.extend(_collect_json_strings(v, f"{prefix}.{k}" if prefix else k))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            out.extend(_collect_json_strings(v, f"{prefix}[{i}]"))
    return out


def main() -> int:
    violations: list[str] = []

    i18n_dir = ROOT / "frontend" / "src" / "i18n"
    if i18n_dir.exists():
        for path in sorted(i18n_dir.glob("*.json")):
            data = json.loads(path.read_text(encoding="utf-8"))
            for key, text in _collect_json_strings(data):
                for hit in find_banned_words(text):
                    violations.append(
                        f"{path.relative_to(ROOT)}:{key}: banned term '{hit.term}' in '{hit.snippet}'"
                    )

    if violations:
        print("Banned-word lint FAILED:")
        for v in violations:
            print("  -", v)
        return 1

    print("Banned-word lint PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
