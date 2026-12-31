"""Build a Cloudflare Pages Direct Upload archive from the Vite output."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
ARCHIVE = ROOT / "yunque-sanguosha.zip"
REQUIRED = {"index.html", "404.html", "LICENSE.txt", "_headers", "cloud.svg", "THIRD_PARTY_NOTICES.txt"}


def package():
    files = []
    for path in sorted(DIST.rglob("*")):
        if path.is_symlink():
            raise ValueError(f"Unexpected symlink in dist: {path.name}")
        if not path.is_file():
            continue
        relative = path.relative_to(DIST)
        name = relative.as_posix()
        if name == ".nojekyll":
            continue
        if name not in REQUIRED and (relative.parts[0] != "assets"
                                     or path.suffix not in {".js", ".css", ".webp", ".txt", ".woff2", ".mp3"}):
            raise ValueError(f"Review unexpected file before publishing: {name}")
        if not 0 < path.stat().st_size <= 25 * 1024 * 1024:
            raise ValueError(f"Empty or oversized file: {name}")
        files.append((name, path))

    missing = REQUIRED.difference(name for name, _ in files)
    if missing or not any(name.endswith(".js") for name, _ in files):
        raise ValueError(f"Missing entry files or JavaScript. Rebuild first. {sorted(missing)}")
    if len(files) > 1000:
        raise ValueError("Dashboard upload exceeds 1,000 files. Deploy dist with Wrangler.")

    # Write files at the archive root, with stable dates and ordinary file permissions.
    with ZipFile(ARCHIVE, "w") as archive:
        for name, path in files:
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=7)

    with ZipFile(ARCHIVE) as archive:
        bad = archive.testzip()
        if bad:
            raise ValueError(f"Failed archive integrity check: {bad}")
    print(f"{ARCHIVE.name}: {len(files)} files, {ARCHIVE.stat().st_size / 1024 ** 2:.1f} MiB")


if __name__ == "__main__":
    package()
