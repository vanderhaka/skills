#!/usr/bin/env python3
"""Read-only evidence collector for invariant-audit. Signals are not findings."""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

SECRET_ENV = re.compile(r"(?:^|/)\.env(?:\..*)?$", re.I)
SAFE_ENV = {".env.example", ".env.sample", ".env.template"}
TEST_FILE = re.compile(r"(?:^|/)(?:tests?|__tests__)/|[._-](?:test|spec)\.[^.]+$", re.I)
ENV_KEY = re.compile(r"(?:process\.env(?:\.|\[['\"])([A-Z][A-Z0-9_]+)|env\(\)\.([A-Z][A-Z0-9_]+))")
GATE = re.compile(r"\b[A-Z][A-Z0-9_]*(?:ENABLED|DRY_RUN|READ_ONLY|CRON_SECRET|PERMISSION|ROLE)[A-Z0-9_]*\b")
IMPORT = re.compile(r"(?:from\s+|require\(|import\()\s*['\"]([^'\"]+)['\"]")
CLAIM = re.compile(r"\b(?:complete(?:d)?|passed|proven|verified|deployed|scheduled|enabled|production[- ]ready|live)\b", re.I)
SINKS = {
    "email": re.compile(r"emails?\.send\s*\(|send(?:Email|Mail)\s*\(|\bResend\b", re.I),
    "storage": re.compile(r"\.storage\b|\.(?:upload|remove|deleteObject|putObject)\s*\(", re.I),
    "database": re.compile(r"\.(?:insert|update|upsert|delete|rpc)\s*\(|\b(?:INSERT|UPDATE|DELETE)\s+", re.I),
    "http": re.compile(r"method\s*:\s*['\"](?:POST|PUT|PATCH|DELETE)['\"]|\.(?:post|put|patch|delete)\s*\(", re.I),
    "filesystem": re.compile(r"\b(?:writeFile|appendFile|unlink|rm|rename|rmdir)\s*\(", re.I),
}
TEXT_SUFFIX = {".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".py", ".sql", ".md", ".json", ".yaml", ".yml"}
IGNORE = {".git", "node_modules", ".next", "dist", "build", "coverage", ".venv"}


def git(repo: Path, *args: str, check: bool = True) -> str:
    result = subprocess.run(["git", "-C", str(repo), *args], text=True, capture_output=True)
    if check and result.returncode:
        raise RuntimeError((result.stderr or result.stdout).strip())
    return result.stdout.strip()


def norm(value: str) -> str:
    value = value.replace("\\", "/")
    while value.startswith("./"):
        value = value[2:]
    return value.lstrip("/")


def changed(repo: Path, base: str | None, head: str | None) -> tuple[dict, list[str]]:
    current = git(repo, "rev-parse", "HEAD")
    branch = git(repo, "symbolic-ref", "--short", "-q", "HEAD", check=False) or "DETACHED"
    if bool(base) != bool(head):
        raise RuntimeError("--base and --head must be supplied together")
    if base and head:
        resolved_base = git(repo, "rev-parse", "--verify", f"{base}^{{commit}}")
        resolved_head = git(repo, "rev-parse", "--verify", f"{head}^{{commit}}")
        paths = [norm(line) for line in git(repo, "diff", "--name-only", resolved_base, resolved_head).splitlines() if line]
        return ({"branch": branch, "currentHead": current, "resolvedBase": resolved_base,
                 "resolvedHead": resolved_head, "mergeBase": git(repo, "merge-base", resolved_base, resolved_head),
                 "headMatchesWorktree": current == resolved_head}, paths)
    paths = [norm(line) for line in git(repo, "status", "--porcelain=v1").splitlines() if line]
    paths = [line[3:] if len(line) > 3 else line for line in paths]
    return ({"branch": branch, "currentHead": current, "resolvedBase": None,
             "resolvedHead": current, "mergeBase": None, "headMatchesWorktree": True}, paths)


def safe_text(repo: Path, relative: str, max_bytes: int = 500_000) -> str | None:
    name = PurePosixPath(relative).name.lower()
    if SECRET_ENV.search(relative) and name not in SAFE_ENV:
        return None
    path = repo / relative
    try:
        if not path.is_file() or path.stat().st_size > max_bytes or (path.suffix.lower() not in TEXT_SUFFIX and name not in SAFE_ENV):
            return None
        return path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return None


def package_root(spec: str) -> str | None:
    if spec.startswith((".", "/", "node:")):
        return None
    return "/".join(spec.split("/")[:2]) if spec.startswith("@") else spec.split("/", 1)[0]


def all_files(repo: Path):
    for path in repo.rglob("*"):
        if path.is_file() and not any(part in IGNORE for part in path.parts):
            yield norm(str(path.relative_to(repo))), path


def env_example_keys(repo: Path) -> set[str]:
    keys: set[str] = set()
    for relative, path in all_files(repo):
        if PurePosixPath(relative).name.lower() not in SAFE_ENV:
            continue
        for line in path.read_text(errors="ignore").splitlines():
            key = line.split("=", 1)[0].strip()
            if re.fullmatch(r"[A-Z][A-Z0-9_]+", key):
                keys.add(key)
    return keys


def collect(repo_value: str | Path, *, mode: str, base: str | None = None, head: str | None = None) -> dict:
    repo = Path(git(Path(repo_value).resolve(), "rev-parse", "--show-toplevel")).resolve()
    target, paths = changed(repo, base, head)
    texts: dict[str, str] = {}
    skipped: list[str] = []
    for path in paths:
        text = safe_text(repo, path)
        if text is None:
            if SECRET_ENV.search(path) and PurePosixPath(path).name.lower() not in SAFE_ENV:
                skipped.append(path)
            continue
        texts[path] = text

    package = json.loads((repo / "package.json").read_text()) if (repo / "package.json").exists() else {}
    prod = set((package.get("dependencies") or {}).keys())
    dev = set((package.get("devDependencies") or {}).keys())
    scripts = package.get("scripts") or {}
    examples = env_example_keys(repo)
    referenced: dict[str, set[str]] = {}
    side_effects, dev_imports, harness, weak_tests, claims = [], [], [], [], []

    for path, text in sorted(texts.items()):
        for match in ENV_KEY.finditer(text):
            key = match.group(1) or match.group(2)
            referenced.setdefault(key, set()).add(path)
        sinks = sorted(name for name, pattern in SINKS.items() if pattern.search(text))
        if sinks:
            side_effects.append({"path": path, "sinks": sinks, "observedGateTokens": sorted(set(GATE.findall(text)))})
        if path.startswith(("src/", "app/", "server/")) and not TEST_FILE.search(path):
            for spec in IMPORT.findall(text):
                root = package_root(spec)
                if root in dev and root not in prod:
                    dev_imports.append({"path": path, "package": root, "specifier": spec})
        if path.startswith(("scripts/", "tools/", "bin/")) and Path(path).suffix in {".js", ".mjs", ".ts", ".py", ".sh"}:
            commands = sorted(name for name, command in scripts.items() if path in str(command) or Path(path).name in str(command))
            harness.append({"path": path, "packageScripts": commands, "typecheckedByRootTsconfig": path.startswith("src/"),
                            "advertisedButOutsideTypecheck": bool(commands) and not path.startswith("src/")})
        if TEST_FILE.search(path):
            indicators = []
            if "readFileSync" in text and re.search(r"\.to(?:Contain|Match)\s*\(", text): indicators.append("source-string-assertion")
            if "getCachedFormulaValue" in text or "cachedValue" in text: indicators.append("cached-generated-value")
            if "toMatchSnapshot" in text or "toMatchInlineSnapshot" in text: indicators.append("snapshot-only-risk")
            if indicators: weak_tests.append({"path": path, "indicators": indicators})
        if Path(path).suffix.lower() in {".md", ".txt"}:
            for number, line in enumerate(text.splitlines(), 1):
                if CLAIM.search(line): claims.append({"path": path, "line": number, "text": " ".join(line.split())[:240]})

    return {
        "schemaVersion": "invariant-audit-evidence/v1", "mode": mode, "repository": str(repo), "target": target,
        "worktree": {"preCollectionStatus": git(repo, "status", "--short", "--branch"),
                     "dirty": bool(git(repo, "status", "--porcelain=v1"))},
        "changedFiles": paths, "sideEffectCandidates": side_effects,
        "environment": {"exampleKeys": sorted(examples), "referencedKeys": sorted(referenced),
                        "missingFromExamples": [{"key": key, "sourcePaths": sorted(paths)} for key, paths in sorted(referenced.items()) if key not in examples]},
        "runtimeImportsFromDevDependencies": dev_imports, "executableHarness": harness,
        "testOracleIndicators": weak_tests, "documentationClaims": claims,
        "sensitiveFilesSkipped": sorted(set(skipped)),
        "manualReviewRequired": ["Confirm gates from every side-effect sink backwards.",
                                 "Confirm exact target acknowledgement or read-back.",
                                 "Trace every hard requirement into required outputs and semantic tests."]
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", default=".")
    parser.add_argument("--mode", choices=("prevent", "verify"), required=True)
    parser.add_argument("--base")
    parser.add_argument("--head")
    parser.add_argument("--json-out")
    args = parser.parse_args()
    try:
        result = collect(args.repo, mode=args.mode, base=args.base, head=args.head)
    except RuntimeError as error:
        print(f"invariant-audit collector failed: {error}", file=sys.stderr)
        return 2
    rendered = json.dumps(result, indent=2, sort_keys=True)
    if args.json_out:
        output = Path(args.json_out).expanduser()
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(rendered + "\n")
    print(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
