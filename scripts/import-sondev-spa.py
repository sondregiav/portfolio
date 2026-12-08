"""Import the exact V5.1 SPA package into the integration branch, without pushing."""
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import sys
import tempfile
import zipfile

EXPECTED = "a0c1562667b0a36d8036790c5214edc5f74e7b4ee0c7838de18f487671a07977"
BRANCH = "redesign/sondev-spa"

def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()

def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/import-sondev-spa.py /path/to/Sondev-V5.1-React-SPA.zip")
    archive = Path(sys.argv[1]).expanduser().resolve()
    if hashlib.sha256(archive.read_bytes()).hexdigest() != EXPECTED:
        raise SystemExit("ZIP checksum mismatch; use the original V5.1 download.")
    root = Path(git("rev-parse", "--show-toplevel"))
    if git("branch", "--show-current") != BRANCH:
        raise SystemExit("Switch to " + BRANCH + " first.")
    if git("status", "--porcelain"):
        raise SystemExit("Working tree must be clean. Commit or stash changes first.")
    with tempfile.TemporaryDirectory() as td:
        temp = Path(td)
        with zipfile.ZipFile(archive) as z:
            for member in z.infolist():
                path = PurePosixPath(member.filename)
                if path.is_absolute() or ".." in path.parts or (member.external_attr >> 16) & 0o170000 == 0o120000:
                    raise SystemExit("Unsafe archive entry: " + member.filename)
            z.extractall(temp)
        source = temp / "Sondev-V5-SPA"
        if not (source / "src/urls.js").is_file():
            raise SystemExit("Unexpected archive structure.")
        # Overlay the release; retain existing public images and unrelated assets.
        # Keep integration-only workflow, smoke tests and this script.
        for item in source.iterdir():
            dest = root / item.name
            if item.name == ".gitignore":
                old = dest.read_text() if dest.exists() else ""
                lines = list(dict.fromkeys((old + "\n" + item.read_text()).splitlines()))
                dest.write_text("\n".join(lines) + "\n")
            elif item.is_dir():
                shutil.copytree(item, dest, dirs_exist_ok=True)
            else:
                shutil.copy2(item, dest)
    # Remove only the known superseded application/configuration files.
    for name in ("vite.config.js", "eslint.config.js", "src/App.css", "src/index.css"):
        path = root / name
        if path.is_file():
            path.unlink()
    # Test-only dependency. Regenerate the lockfile locally with npm install.
    package = root / "package.json"
    data = json.loads(package.read_text())
    data.setdefault("devDependencies", {})["playwright"] = "1.56.1"
    package.write_text(json.dumps(data, indent=2) + "\n")
    readme = root / "README.md"
    readme.write_text(readme.read_text().replace(
        "No changes have been made to GitHub or the live website.",
        "Integration is staged on the redesign branch; production deployment requires separate approval."
    ))
    print("Imported SPA source and assets. No commit, push, or deployment performed.")
    print("Next: npm install --package-lock-only && npm ci && npm test && npm run build")
    print("Then: npx playwright install chromium && node scripts/ci-browser.mjs")
    print("Review git diff, commit, and push only " + BRANCH + ".")

if __name__ == "__main__":
    main()
