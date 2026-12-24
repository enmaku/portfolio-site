"""Research script for #703 (docs/research/rune-dormancy.md). Survey Pathbuilder exports for weapons/armor holding more property runes than potency slots.

Usage: python3 -I survey.py <fixtures-dir>
Reads every *.json under the directory (recursively). Read-only.
"""
import json
import sys
from collections import Counter
from pathlib import Path


def build_of(doc):
    if isinstance(doc, dict) and isinstance(doc.get("build"), dict):
        return doc["build"]
    return doc if isinstance(doc, dict) else None


def as_int(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def main(root):
    root = Path(root)
    files = sorted(root.rglob("*.json"))
    stats = Counter()
    over = []
    pot_runes = Counter()
    for f in files:
        try:
            doc = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            stats["unreadable"] += 1
            continue
        b = build_of(doc)
        if not b:
            stats["no build"] += 1
            continue
        stats["exports"] += 1
        for kind in ("weapons", "armor"):
            for item in b.get(kind) or []:
                if not isinstance(item, dict):
                    continue
                stats[f"{kind} items"] += 1
                runes = item.get("runes") or []
                if not isinstance(runes, list):
                    stats[f"{kind} runes not a list"] += 1
                    continue
                pot = as_int(item.get("pot"))
                if runes:
                    stats[f"{kind} with property runes"] += 1
                pot_runes[(kind, pot, len(runes))] += 1
                if pot is None:
                    stats[f"{kind} pot missing/non-int"] += 1
                    continue
                if len(runes) > pot:
                    over.append((str(f.relative_to(root)), kind, item.get("name"), pot, runes))
    print("files:", len(files))
    for k, v in sorted(stats.items()):
        print(f"  {k}: {v}")
    print("\n(kind, pot, number of property runes): count")
    for k, v in sorted(pot_runes.items(), key=lambda kv: (kv[0][0], kv[0][1] if kv[0][1] is not None else -1, kv[0][2])):
        print(f"  {k}: {v}")
    print(f"\nitems with more property runes than pot: {len(over)}")
    for row in over:
        print("  ", row)


if __name__ == "__main__":
    main(sys.argv[1])
