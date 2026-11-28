#!/usr/bin/env python3
"""List every translatable string, and check locale files for missing ones.

  python3 scripts/i18n-keys.py            # print keys as JSON
  python3 scripts/i18n-keys.py --check    # report missing keys per locale, exit 1 if any are missing
  python3 scripts/i18n-keys.py --leftover # show English text in JSX that isn't wrapped in t()
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src")
STR = r'"((?:[^"\\]|\\.)*)"'


def unescape(s):
    return s.replace('\\"', '"').replace("\\\\", "\\")


def keys():
    found = set()
    for path in glob.glob(f"{ROOT}/**/*.js*", recursive=True):
        if "/locales/" in path:
            continue
        src = open(path, encoding="utf-8").read()
        if path.endswith(".jsx"):
            for m in re.finditer(r"\b(?:label|title|hint): " + STR, src):
                found.add(unescape(m.group(1)))
        for m in re.finditer(r"\bt\(\s*" + STR, src):
            found.add(unescape(m.group(1)))
        for m in re.finditer(r"\btn\(\s*[^,()]+(?:\([^)]*\))?,\s*" + STR + r"\s*,\s*" + STR, src):
            found.add(unescape(m.group(1)))
            found.add(unescape(m.group(2)))
    const = open(f"{ROOT}/lib/constants.js", encoding="utf-8").read()
    for m in re.finditer(r"(?:label|hint|suffix): " + STR, const):
        found.add(m.group(1))
    for m in re.finditer(r"\[" + STR + r", \d+\]", const):
        found.add(m.group(1))
    api = open(f"{ROOT}/lib/api.js", encoding="utf-8").read()
    for m in re.finditer(r"throw new Error\(" + STR, api):
        found.add(m.group(1))
    start = api.index("export const NOTIFICATION_TEXT")
    block = api[start : api.index("};", start)]
    for m in re.finditer(STR, block):
        found.add(m.group(1))
    found.update(["per hour", "per day", "fixed price"])
    return sorted(k for k in found if re.search(r"[A-Za-z]", k))


def leftovers():
    out = []
    for path in glob.glob(f"{ROOT}/**/*.jsx", recursive=True):
        for i, line in enumerate(open(path, encoding="utf-8"), 1):
            for m in re.finditer(r">\s*([A-Za-z][^<>{}]*[a-z][^<>{}]*)\s*<", line):
                out.append(f"{os.path.relpath(path, ROOT)}:{i}: {m.group(1).strip()}")
    return out


def locale_keys(path):
    text = open(path, encoding="utf-8").read()
    return set(unescape(m.group(1)) for m in re.finditer(r"^\s*" + STR + r"\s*:", text, re.M))


if __name__ == "__main__":
    ks = keys()
    if "--leftover" in sys.argv:
        print("\n".join(leftovers()) or "none")
    elif "--check" in sys.argv:
        bad = False
        for loc in sorted(glob.glob(f"{ROOT}/i18n/locales/*.js")):
            have = locale_keys(loc)
            missing = [k for k in ks if k not in have]
            unused = [k for k in have if k not in ks]
            print(f"{os.path.basename(loc)}: {len(have)} keys, {len(missing)} missing, {len(unused)} unused")
            for k in missing:
                print("   missing:", k)
            for k in unused:
                print("   unused:", k)
            bad |= bool(missing)
        sys.exit(1 if bad else 0)
    else:
        print(json.dumps(ks, ensure_ascii=False, indent=1))
        print(len(ks), "keys", file=sys.stderr)
