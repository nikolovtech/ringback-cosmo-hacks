"""Create a self-contained demo that runs without a server."""
from pathlib import Path
import sys
root = Path(__file__).parent / 'site'
html = (root / 'index.html').read_text()
html = html.replace('<link rel="stylesheet" href="app.css">', '<style>' + (root / 'app.css').read_text() + '</style>')
for path in ['policy.js', 'demo.js']:
    html = html.replace(f'<script defer src="{path}"></script>', '')
    html = html.replace('</body>', '<script>\n' + (root / path).read_text() + '\n</script></body>')
Path(sys.argv[1] if len(sys.argv) > 1 else 'Ringback.html').write_text(html)
