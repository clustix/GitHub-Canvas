#!/usr/bin/env python3
"""Package GitHub Canvas for Chrome using the shared extension sources."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]


def build():
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    manifest.pop("browser_specific_settings")
    sidebar = manifest.pop("sidebar_action")
    manifest["minimum_chrome_version"] = "120"
    manifest["permissions"].append("sidePanel")
    manifest["side_panel"] = {"default_path": sidebar["default_panel"]}
    manifest["icons"] = {str(size): f"icons/{size}.png" for size in (16, 32, 48, 128)}
    manifest["action"]["default_icon"] = {"16": "icons/16.png", "32": "icons/32.png"}

    archive_path = ROOT / "dist" / f"github-canvas-{manifest['version']}-chrome.zip"
    archive_path.parent.mkdir(exist_ok=True)
    with ZipFile(archive_path, "w", ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        archive.write(ROOT / "LICENSE.md", "LICENSE.md")
        for path in sorted((ROOT / "extension").rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(ROOT).as_posix())
        for path in manifest["icons"].values():
            archive.write(ROOT / "chrome" / path, path)
    print(archive_path)


if __name__ == "__main__":
    build()
