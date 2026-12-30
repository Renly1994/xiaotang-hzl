"""在 Windows x64 上用 python -B tests/resident.py [程序路径] 检查常驻内存与唤醒。"""
import ctypes
import ctypes.wintypes as W
import json
import os
import struct
import sys
import tempfile
import time
from pathlib import Path

import psutil
import win32api
import win32con as C
import win32event
import win32gui as gui
import win32process
import win32service

user = ctypes.windll.user32
user.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))


def wait(test, message, seconds=6):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        value = test()
        if value:
            return value
        time.sleep(.05)
    raise AssertionError(message)


def check(exe, root, desktop, name):
    # 独立桌面和空白资料夹，不移动真实鼠标，不读写现有相册。
    folder = root / '画中历'
    folder.mkdir()
    (folder / 'layout-v2.dat').write_bytes(struct.pack(
        '<17i', 3, 0, 100, 1, 0, 0, 1, 100, 100, 570, 805, 100, 100, 1220, 840, 1, 0))
    book = folder / '岁时册.json'
    info = win32process.STARTUPINFO()
    info.lpDesktop = name
    env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=str(root))
    app, thread, pid, _ = win32process.CreateProcess(
        str(exe), f'"{exe}"', None, None, False, C.CREATE_NO_WINDOW, env, str(root), info)
    thread.Close()
    try:
        proc = psutil.Process(pid)

        def window(small):
            found = []

            @ctypes.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)
            def visit(h, _):
                if (win32process.GetWindowThreadProcessId(h)[1] == pid
                        and gui.IsWindowVisible(h) and gui.GetClassName(h) == '画中历'):
                    _, _, w, v = gui.GetClientRect(h)
                    if (w < v) == small:
                        found.append(h)
                return True
            user.EnumDesktopWindows(W.HANDLE(int(desktop)), visit, 0)
            return found[0] if found else None

        def click(h, x, y):
            _, _, w, v = gui.GetClientRect(h)
            a, b = (480, 720) if w < v else (1120, 740)
            point = round(x * w / a) | round(y * v / b) << 16
            gui.PostMessage(h, C.WM_MOUSEMOVE, 0, point)
            gui.PostMessage(h, C.WM_LBUTTONDOWN, C.MK_LBUTTON, point)
            gui.PostMessage(h, C.WM_LBUTTONUP, 0, point)

        def measure(label):
            assert not proc.children(recursive=True), '普通历页不应常驻辅助进程'
            mem = proc.memory_info()
            print(f'{label}  专用 {mem.private / 2**20:.1f} MiB  工作集 {mem.rss / 2**20:.1f} MiB')
            return mem.private

        def marks():
            return json.loads(book.read_text(encoding='utf-8'))['marks'] if book.exists() else {}

        h = wait(lambda: window(True), '小窗未启动', 15)
        assert gui.GetWindowText(h) == '画中历'
        assert gui.SendMessage(h, C.WM_GETICON, C.ICON_SMALL, 0), '缺少窗口小图标'
        assert measure('动画小窗') < 48 * 2**20
        for _ in range(3):
            click(h, 233, 394)
            h = wait(lambda: window(False), '未能展开')
            click(h, 930, 30)
            h = wait(lambda: window(True), '未能缩小')
            before = marks()
            click(h, 152, 489)
            wait(lambda: marks() != before, '缩小后圈记失效')
        active = measure('反复切换')
        time.sleep(18)
        idle = measure('静置')
        assert idle < min(active, 24 * 2**20), '静置未释放绘图内存'
        before = marks()
        click(h, 152, 489)
        wait(lambda: marks() != before, '唤醒后首次点击失效')
        gui.PostMessage(h, C.WM_CLOSE, 0, 0)
        assert win32event.WaitForSingleObject(app, 5000) == 0, '退出超时'

        # 模拟旧版用户，原历册与窗口位置仍保存在旧目录。
        saved = marks()
        folder = folder.rename(root / '岁时活历')
        book = folder / book.name
        layout = folder / 'layout-v2.dat'
        data = bytearray(layout.read_bytes())
        struct.pack_into('<i', data, 4, 2)
        layout.write_bytes(data)
        info.dwFlags = C.STARTF_USESHOWWINDOW
        info.wShowWindow = C.SW_SHOWMINNOACTIVE
        previous = app
        app, thread, pid, _ = win32process.CreateProcess(
            str(exe), f'"{exe}"', None, None, False, C.CREATE_NO_WINDOW, env, str(root), info)
        previous.Close()
        thread.Close()
        h = wait(lambda: window(False), '旧版历册未能重开', 15)
        wait(lambda: gui.IsIconic(h), '未按最小化方式启动')
        gui.PostMessage(h, C.WM_SYSCOMMAND, C.SC_RESTORE, 0)
        wait(lambda: not gui.IsIconic(h), '最小化后没有还原')
        assert marks() == saved and not (root / '画中历').exists(), '旧版目录被忽略'
        click(h, 790, 486)
        wait(lambda: marks() != saved, '还原后圈记没有写回旧历册')
        gui.PostMessage(h, C.WM_CLOSE, 0, 0)
        assert win32event.WaitForSingleObject(app, 5000) == 0, '还原后退出超时'
        print('旧版历册、最小化启动与还原后交互通过')
    finally:
        if win32event.WaitForSingleObject(app, 0) != 0:
            win32api.TerminateProcess(app, 1)
            win32event.WaitForSingleObject(app, 5000)
        app.Close()


if __name__ == '__main__':
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / '画中历.exe'
    info = r'\StringFileInfo\080404B0' + '\\'
    assert win32api.GetFileVersionInfo(str(target), info+'ProductName') == '画中历'
    assert win32api.GetFileVersionInfo(str(target), info+'OriginalFilename') == '画中历.exe'
    label = f'SuiShiTest{os.getpid()}'
    desk = win32service.CreateDesktop(label, 0, C.GENERIC_ALL, None)
    try:
        with tempfile.TemporaryDirectory(prefix='SuiShiTest') as work:
            check(target.resolve(strict=True), Path(work), desk, label)
    finally:
        desk.CloseDesktop()
