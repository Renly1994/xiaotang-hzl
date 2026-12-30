"""生成便携包。发行者可加 --sign 生成本机签名更新包。"""
import argparse
import os
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile, ZIP_DEFLATED

src = Path(__file__).resolve().parent
root = src.parent


def sign(exe):
    import win32crypt
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec, utils

    data = exe.read_bytes()
    if any(path.encode(encoding) in data for path in (str(Path.home()), Path.home().as_posix())
           for encoding in ('utf-8', 'utf-16le')):
        raise ValueError('程序含有本机用户目录，请检查编译路径映射后再签名')
    private = Path(os.environ['LOCALAPPDATA']) / 'Xiaotang/ReleaseSigning/suishi-p256.dpapi'
    key = serialization.load_der_private_key(
        win32crypt.CryptUnprotectData(private.read_bytes(), None, None, None, 1)[1], password=None)
    public = ec.EllipticCurvePublicKey.from_encoded_point(
        ec.SECP256R1(), b'\x04' + bytes.fromhex((src / 'update.pub').read_text()))
    algorithm = ec.ECDSA(hashes.SHA256())
    signed = key.sign(data, algorithm)
    public.verify(signed, data, algorithm)
    r, s = utils.decode_dss_signature(signed)
    exe.with_suffix('.sig').write_bytes(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sign', action='store_true', help='使用当前 Windows 账户的发行私钥签名')
    signed = parser.parse_args().sign
    version = (src / 'app.rc').read_text(encoding='utf-8').split('VALUE "ProductVersion", "')[1].split('"')[0]
    output = root / '发布包' / ('v' + version)
    if not signed:
        output /= '自行构建'
    update = output / '更新包' if signed else output
    update.mkdir(parents=True, exist_ok=True)
    exe = update / '画中历.exe'
    subprocess.run([sys.executable, '-B', src / 'build.py', exe], check=True)
    if signed:
        sign(exe)
    package = output / f'画中历-v{version}-Windows-x64.zip'
    with ZipFile(package, 'w', compression=ZIP_DEFLATED) as z:
        z.write(exe, exe.name)
        if signed:
            z.write(exe.with_suffix('.sig'), exe.with_suffix('.sig').name)
        z.write(root / 'LICENSE', 'LICENSE')
        z.write(src / 'ThirdPartyNotices.txt', '第三方软件许可.txt')
        for name, caption in [('huadian', '斑犬侧耳'), ('mili', '狸奴凝眸'), ('tuantuan', '玉兔垂耳')]:
            z.write(root / 'folio/art' / (name + '.png'), f'透明样片/{caption}.png')
    print('便携包和签名更新包已生成' if signed else '便携包已生成', output)
