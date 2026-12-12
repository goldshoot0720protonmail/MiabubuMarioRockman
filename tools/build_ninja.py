"""將忍者喵與共用遊戲元件封裝成一個可離線開啟的 HTML。"""
from base64 import b64encode
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / 'ninja'
OUT = ROOT / 'build' / '忍者喵2_霓虹夜襲.html'


def png(path):
    return 'data:image/png;base64,' + b64encode(path.read_bytes()).decode('ascii')


def bundle():
    icon = png(ROOT / 'assets' / 'miabubu-icon.png')
    html = (GAME / 'index.html').read_text(encoding='utf8')
    parts = []

    def include(match):
        path = GAME / match[1].split('?')[0]
        if path.name == 'pwa.js':
            return ''
        data = path.read_text(encoding='utf8')
        if path.suffix == '.css':
            # 標題樣式的其餘兩張圖只用於其他遊戲。
            data = re.sub(r'url\("assets/(?:world-1-1-cover.png|titles.svg)"\)', 'none', data)
            data = data.replace('url("cover2.png")', 'url("' + png(GAME / 'cover2.png') + '")')
            data = data.replace('url("../assets/miabubu-icon.png")', 'url("' + icon + '")')
            return '<style>\n' + data + '\n</style>'
        if path.name == 'arcade-ui.js':
            data = data.replace('${base}assets/miabubu-icon.png', icon)
            data = re.sub(r'<nav .*?</nav>', '<nav aria-label="遊戲名稱">忍者喵 2</nav>', data, flags=re.S)
        if path.name == 'sprites.js':
            for name in ['team-a.png', 'team-b.png', 'city.png', 'skyline.png', 'rivals.png']:
                data = data.replace("'" + name + "'", "'" + png(GAME / name) + "'")
        parts.append('<script>\n' + data + '\n</script>')
        return ''

    html = re.sub(r'<link rel="(?:apple-touch-icon|manifest)"[^>]*>', '', html)
    html = html.replace('../assets/miabubu-icon.png', icon)
    html = re.sub(r'<(?:link rel="stylesheet" href|script defer src)="([^"]+)"[^>]*>(?:</script>)?', include, html)
    html = html.replace('</body>', '\n'.join(parts) + '\n</body>')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding='utf8')
    print(OUT)


if __name__ == '__main__':
    bundle()
