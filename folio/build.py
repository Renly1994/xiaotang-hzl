"""把前端打包成本地资源。离线 HTML 内联全部画版，桌面程序按需加载。"""
from base64 import b64encode
from pathlib import Path
import json
import os
import re
import shutil
import subprocess
import tempfile

src = Path(__file__).resolve().parent


def bundle():
    page = (src / 'index.html').read_text(encoding='utf-8')
    css = (src / 'folio.css').read_text(encoding='utf-8')
    page = page.replace('<link rel="stylesheet" href="folio.css">', f'<style>{css}</style>')
    icon = b64encode((src.parent / 'desktop/icon.png').read_bytes()).decode()
    page = page.replace('../desktop/icon.png', 'data:image/png;base64,' + icon)
    if all((src / 'art' / (key + '.webp')).is_file() for key in ('recent','wall','pay_wechat','pay_alipay')):
        page = page.replace(' data-community>', '>')

    def script(match):
        code = (src / match[1]).read_text(encoding='utf-8').replace('</script', r'<\/script')
        return '<script>\n' + code + '\n</script>'

    return re.sub(r'<script src="([^"]+)"></script>', script, page)


def resources():
    cache = Path(tempfile.gettempdir()) / 'suishi-print-webp'
    cache.mkdir(exist_ok=True)
    names = ('nianhua critters hou0 hou1 hou2 hou3 hou4 hou5 thaw bloom field breeze harvest snow '
             'cliffs towns shores river street craft house earth folk winterfest feast traveler teahouse journeys studio kitten pleased '
             'jacket sailor scarf huamao fuwang huachuang')
    names += ''.join(f' yue{m:02d}' for m in range(2,13))
    names += ' mianmao mianquan huadian mili tuantuan muchuang hengjing xique' + ''.join(f' juan{m:02d}' for m in range(1,13))
    paintings = [src / 'art' / (name + '.png') for name in names.split()]
    for original in paintings + sorted((src / 'plates').glob('*.png')):
        target = cache / (original.stem + '.webp')
        if not target.is_file() or target.stat().st_mtime < original.stat().st_mtime:
            subprocess.run([shutil.which('ffmpeg') or 'ffmpeg', '-loglevel', 'error', '-y', '-i', str(original),
                            '-c:v', 'libwebp', '-quality', '96', '-compression_level', '5',
                            '-frames:v', '1', str(target)], check=True,
                           creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
        yield original.stem, target, 'image/webp'
    for name in ('recent','wall','pay_wechat','pay_alipay'):
        image = src / 'art' / (name + '.webp')
        if image.is_file():
            yield name, image, 'image/webp'
    for name in ('ink','rub','fibers'):
        sound = src / 'art' / (name + '.mp3')
        yield sound.stem, sound, 'audio/mpeg'


def standalone():
    page = bundle()
    data = {name: f'data:{mime};base64,' + b64encode(path.read_bytes()).decode()
            for name, path, mime in resources()}
    assets = '<script>window.embeddedArt=' + json.dumps(data) + '</script>'
    page = page.replace('</head>', assets + '</head>')
    for file in ('LICENSE','desktop/ThirdPartyNotices.txt'):
        notice = (src.parent / file).read_text(encoding='utf-8')
        page = page.replace('</body>', '<script type="text/plain">' + notice + '</script>\n</body>')
    out = src.parent / '画中历.html'
    out.write_text(page, encoding='utf-8')
    print(f'{out.name}  {out.stat().st_size:,} 字节')


if __name__ == '__main__':
    standalone()
