#!/usr/bin/env python3
"""
Quét cây thư mục repository để cập nhật TREE.txt và kiểm tra whitelist cho pre-commit hook.

Usage:
  python3 scripts/generate_repo_tree.py
  python3 scripts/generate_repo_tree.py --check-whitelist
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ALLOWED_ROOT_FILES = {
    "AGENT.md",
    "TREE.txt",
    "STATE.json",
    "package.json",
    "package-lock.json",
    ".gitignore",
}

ALLOWED_ROOT_DIRS = {
    "docs",
    "config",
    "assets",
    "vendor",
    "templates",
    "scripts",
    "projects",
    "notebooklm_export",
}

IGNORED_DIRS = {
    ".git",
    "node_modules",
    "__pycache__",
    ".hyperframes",
}

IGNORED_FILES = {
    ".DS_Store",
}


def is_ignored_rel(rel_parts: tuple[str, ...]) -> bool:
    if not rel_parts:
        return False
    if rel_parts[0] in IGNORED_DIRS:
        return True
    if any(p in IGNORED_DIRS for p in rel_parts):
        return True
    if rel_parts[-1] in IGNORED_FILES:
        return True
    if len(rel_parts) >= 3 and rel_parts[0] == "projects" and rel_parts[2] in {"build", "out"}:
        return True
    return False


def build_tree_lines(base: Path, prefix: str = "", rel_prefix: tuple[str, ...] = ()) -> list[str]:
    entries = sorted(
        base.iterdir(),
        key=lambda p: (not p.is_dir(), p.name.lower()),
    )
    visible: list[Path] = []
    for entry in entries:
        rel_parts = rel_prefix + (entry.name,)
        if is_ignored_rel(rel_parts):
            continue
        if rel_prefix == ():
            if entry.is_dir() and entry.name not in ALLOWED_ROOT_DIRS:
                continue
            if entry.is_file() and entry.name not in ALLOWED_ROOT_FILES:
                continue
        visible.append(entry)

    lines: list[str] = []
    for idx, entry in enumerate(visible):
        is_last = idx == len(visible) - 1
        connector = "└── " if is_last else "├── "
        suffix = "/" if entry.is_dir() else ""
        lines.append(f"{prefix}{connector}{entry.name}{suffix}")
        if entry.is_dir():
            extension = "    " if is_last else "│   "
            lines.extend(build_tree_lines(entry, prefix + extension, rel_prefix + (entry.name,)))
    return lines


def check_whitelist() -> list[str]:
    violations: list[str] = []

    # Check top-level entries on disk (ignoring gitignored/runtime folders)
    for entry in sorted(ROOT.iterdir(), key=lambda p: p.name.lower()):
        if entry.name in IGNORED_DIRS or entry.name in IGNORED_FILES:
            continue
        if entry.is_dir() and entry.name not in ALLOWED_ROOT_DIRS:
            violations.append(f"Disallowed root directory: {entry.name}/")
        elif entry.is_file() and entry.name not in ALLOWED_ROOT_FILES:
            violations.append(f"Disallowed root file: {entry.name}")

    # Also inspect git staged files if inside a git repo
    try:
        res = subprocess.run(
            ["git", "diff", "--cached", "--name-only"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        if res.returncode == 0:
            for line in res.stdout.splitlines():
                rel = line.strip()
                if not rel:
                    continue
                parts = Path(rel).parts
                if len(parts) == 1:
                    if parts[0] not in ALLOWED_ROOT_FILES:
                        violations.append(f"Staged disallowed root file: {rel}")
                else:
                    if parts[0] not in ALLOWED_ROOT_DIRS:
                        violations.append(f"Staged file outside whitelisted root dir: {rel}")
    except FileNotFoundError:
        pass

    return sorted(set(violations))


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate TREE.txt and enforce repo whitelist.")
    parser.add_argument(
        "--check-whitelist",
        action="store_true",
        help="Validate root files/folders and staged paths against whitelist.",
    )
    parser.add_argument(
        "--no-write",
        action="store_true",
        help="Do not overwrite TREE.txt.",
    )
    args = parser.parse_args()

    if args.check_whitelist:
        violations = check_whitelist()
        if violations:
            print("FAIL-CLOSED: Whitelist violations detected:", file=sys.stderr)
            for v in violations:
                print(f"  - {v}", file=sys.stderr)
            return 1

    if not args.no_write:
        header = f"{ROOT.name}/"
        lines = [header] + build_tree_lines(ROOT)
        tree_path = ROOT / "TREE.txt"
        tree_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"Updated {tree_path.relative_to(ROOT)} ({len(lines)} lines).")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
