"""Compile a self-contained Riptide HTML file with the Python standard library."""
import base64
import re
from pathlib import Path

SOURCE = Path(__file__).resolve().parent
OUTPUT = SOURCE.parent
TAG = re.compile(r"@@([\w./-]+)@@")


def embed(match):
    path = SOURCE / match[1]
    if path.suffix in {".woff2", ".webp", ".bin", ".mp3"}:
        return base64.b64encode(path.read_bytes()).decode("ascii")
    return TAG.sub(embed, path.read_text(encoding="utf-8"))


if __name__ == "__main__":
    template = (SOURCE / "template.html").read_text(encoding="utf-8")
    OUTPUT.mkdir(exist_ok=True)
    (OUTPUT / "index.html").write_text(TAG.sub(embed, template), encoding="utf-8")
