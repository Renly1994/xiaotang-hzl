"""将原生历页、画册与旧版迁移组件编译成独立的 Windows x64 程序。"""
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile
import wave
import runpy
import sys


src = Path(__file__).resolve().parent
output = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else src.parent / '画中历.exe'
folio = runpy.run_path(str(src.parent / 'folio/build.py'))
version = '1.0.3650.58'
package = Path(tempfile.gettempdir()) / f'Microsoft.Web.WebView2.{version}.nupkg'
if not package.exists():
    url = f'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/{version}/{package.name.lower()}'
    urllib.request.urlretrieve(url, package)
if hashlib.sha256(package.read_bytes()).hexdigest() != '911a472128c82ac8baa0c486c23342cc9dd6e7dc50d754e676726642ca065c60':
    raise RuntimeError('WebView2 SDK 校验失败')

vswhere = Path(os.environ['ProgramFiles(x86)']) / 'Microsoft Visual Studio/Installer/vswhere.exe'
vs = subprocess.check_output([vswhere, '-latest', '-products', '*', '-requires',
                              'Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
                              '-property', 'installationPath', '-utf8']).decode('utf-8').strip()
target = 'x86_64-pc-windows-msvc'
cache = Path(os.environ.get('SS_BUILD_CACHE', Path(os.environ['LOCALAPPDATA']) / 'Xiaotang/BuildCache/suishi-v4'))
cache.mkdir(parents=True, exist_ok=True)
env = os.environ.copy()
# 便携版使用从源码静态编译的 Skia。普通构建使用上游同一版的预编译库。
archive = cache / 'skia-0.90.0-x64-pdf-static.tar.gz'
static = archive.is_file() or 'SKIA_SOURCE_DIR' in env or env.get('HZL_STATIC') == '1'
build_dir = Path(env.get('CARGO_TARGET_DIR', cache / ('target' if static else 'target-md'))).resolve()
# 将编译时的诊断路径映射到固定目录，避免发行文件夹带本机用户名。
flags = [f'--remap-path-prefix={Path.home()}=/user', f'--remap-path-prefix={src.parent}=/hzl']
env['CL'] = (env.get('CL', '') + f' /experimental:deterministic "/pathmap:{Path.home()}=user"').strip()
if static:
    flags += ['-C', 'target-feature=+crt-static']
    expected = 'd5edea814c5df96c91460eb3266456d5455d14bb6297e6f98584de2d7292aeba'
else:
    archive = cache / 'skia-0.90.0-x64-pdf-md.tar.gz'
    expected = '5d94e52401984b82d6d64b4573d304530c9287e5baa551d26b770007d9168dc9'
    if not archive.is_file():
        urllib.request.urlretrieve('https://github.com/rust-skia/skia-binaries/releases/download/0.90.0/skia-binaries-da4579b39b75fa2187c5-x86_64-pc-windows-msvc-pdf.tar.gz', archive)
if archive.is_file() and 'SKIA_SOURCE_DIR' not in env:
    if hashlib.sha256(archive.read_bytes()).hexdigest() != expected:
        raise RuntimeError('Skia 库校验失败，请移除后重试：' + str(archive))
    env['SKIA_BINARIES_URL'] = 'file://' + archive.as_posix()
env['CARGO_ENCODED_RUSTFLAGS'] = '\x1f'.join(flags)
events = subprocess.check_output(['cargo','+stable-'+target,'build','--release','--locked','--target',target,
                                  '--target-dir',build_dir,'--manifest-path',src/'ink/Cargo.toml','-j','2',
                                  '--message-format=json-render-diagnostics'],env=env,encoding='utf-8')
rust = build_dir/target/'release'
skia = next(Path(e['out_dir'])/'skia' for e in map(json.loads,events.splitlines())
            if e['reason']=='build-script-executed' and '#skia-bindings@' in e['package_id'])


def native():
    parts = [src/'ink/drawing.js',src.parent/'src/calendar-engine.js']
    parts += [src.parent/'folio'/(name+'.js') for name in
              'customs daybook library woodcut press seasons stories vignette pet-layers silk portrait tear glyphs portrait-year photo-guide dials'.split()]
    parts += [src/'ink'/(name+'.js') for name in 'leaves reading writing studio print credits daily'.split() if (src/'ink'/(name+'.js')).exists()]
    return '\n;\n'.join(p.read_text(encoding='utf-8') for p in parts)


def sound(name):
    original = src.parent/'folio/art'/('rub.mp3' if name=='paper' else name+'.mp3')
    filters = ['-t','0.22','-af','afade=t=out:st=0.1:d=0.12'] if name=='paper' else []
    raw = subprocess.check_output([shutil.which('ffmpeg') or 'ffmpeg','-loglevel','error','-i',original,*filters,'-f','s16le','-ar','24000','-ac','1','-'],
                                  creationflags=subprocess.CREATE_NO_WINDOW)
    result = io.BytesIO()
    with wave.open(result,'wb') as f:
        f.setparams((1,2,24000,0,'NONE','not compressed'))
        f.writeframes(raw)
    return result.getvalue()


with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    with zipfile.ZipFile(package) as sdk:
        for item in ('build/native/include/WebView2.h', 'build/native/x64/WebView2LoaderStatic.lib', 'LICENSE.txt'):
            (folder / Path(item).name).write_bytes(sdk.read(item))
    shutil.copyfile(src / 'main.cpp', folder / 'main.cpp')
    shutil.copyfile(src / 'cursors.h', folder / 'cursors.h')
    shutil.copyfile(src / 'popup.h', folder / 'popup.h')
    shutil.copyfile(src / 'update.h', folder / 'update.h')
    shutil.copyfile(src / 'ink.h', folder / 'ink.h')
    shutil.copyfile(src / 'wall.h', folder / 'wall.h')
    shutil.copyfile(src / 'paper-tools.h', folder / 'paper-tools.h')
    shutil.copyfile(src / 'desktop.manifest', folder / 'desktop.manifest')
    shutil.copyfile(src / 'ThirdPartyNotices.txt', folder / 'ThirdPartyNotices.txt')
    shutil.copyfile(src.parent / 'LICENSE', folder / 'MIT.txt')
    (folder/'ink.js').write_text(native(),encoding='utf-8')
    page = folio['bundle']()
    (folder / 'page.html').write_text(page, encoding='utf-8')
    shutil.copyfile(src / 'icon.ico', folder / 'icon.ico')
    rc = (src / 'app.rc').read_text(encoding='utf-8')
    rc += '\n3 RCDATA "ink.js"'
    for i,name in enumerate(('ink','rub','fibers','paper'),4):
        (folder/(name+'.wav')).write_bytes(sound(name))
        rc += f'\n{i} RCDATA "{name}.wav"'
    release = rc.split('VALUE "ProductVersion", "')[1].split('"')[0]
    if f'name="application-version" content="{release}"' not in page or 'FILEVERSION '+release.replace('.', ',')+',0' not in rc:
        raise ValueError('界面与文件版本不一致')
    point = bytes.fromhex((src / 'update.pub').read_text())
    if len(point) != 64:
        raise ValueError('更新公钥格式错误')
    assets = 'constexpr unsigned char updateKey[] = {' + ','.join(map(str, point)) + '};\n'
    assets += 'constexpr struct Asset {int id; const wchar_t *path,*mime;} assets[]={\n'
    for idx, (name, asset, mime) in enumerate(folio['resources'](), 100):
        shutil.copyfile(asset, folder / asset.name)
        rc += f'\n{idx} RCDATA "{asset.name}"'
        assets += f'    {{{idx},L"art/{name}",L"{mime}"}},\n'
    (folder / 'art.h').write_text(assets+'};\n', encoding='utf-8')
    (folder / 'app.rc').write_text(rc+'\n', encoding='utf-8')
    commands = rf'''@echo off
call "{vs}\VC\Auxiliary\Build\vcvars64.bat" >nul || exit /b 1
rc /nologo app.rc || exit /b 1
cl /nologo /utf-8 /std:c++17 /EHsc {'/MT' if static else '/MD'} /O1 /W4 main.cpp app.res WebView2LoaderStatic.lib "{rust}\suishi_ink.lib" "{skia}\skia.lib" "{skia}\skia-bindings.lib" WindowsApp.lib user32.lib comctl32.lib gdi32.lib ole32.lib oleaut32.lib shlwapi.lib shell32.lib shcore.lib dwmapi.lib dcomp.lib comdlg32.lib crypt32.lib version.lib advapi32.lib bcrypt.lib usp10.lib fontsub.lib ntdll.lib userenv.lib ws2_32.lib dbghelp.lib winmm.lib winhttp.lib /link /MANIFEST:EMBED /MANIFESTINPUT:desktop.manifest /SUBSYSTEM:WINDOWS /STACK:4194304 /OPT:REF /OPT:ICF
'''
    (folder / 'build.cmd').write_text(commands, encoding='mbcs')
    subprocess.run(['cmd.exe', '/d', '/c', 'build.cmd'], cwd=folder, check=True)
    shutil.copyfile(folder / 'main.exe', output)
print(f'已生成 {output}，共 {output.stat().st_size:,} 字节')
