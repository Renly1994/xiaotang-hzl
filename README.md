<p align="center"><img src="desktop/icon.png" alt="绿字三十，朱笔圈下宜纳财" width="92"></p>
<h1 align="center">画中历</h1>
<p align="center">一款 Windows 桌面手撕日历。翻页看节气，圈下宜忌，记住农历生日，还能用自家宠物的照片做年历。</p>

![画中历展开时的冬日画页和手撕黄历](docs/画中历.png)

## 翻一页

解压便携包，双击 `画中历.exe`。捏住右下纸角向上拖，或点「撕一页」。想回看前一天，点「贴回前页」。点「今日」随时回到今天。

| 想做的事 | 操作 |
| --- | --- |
| 在桌面留一张小历纸 | 点右上角的小日历。拖动历纸下方任一角调整大小，点大号日期重新展开。 |
| 贴边收起 | 把小窗拖到屏幕顶边或左右边，鼠标移开后自动收起。移回边缘即可展开，右键可换夹口样式。 |
| 圈出今天的事 | 轻点宜忌中的一项，再点一次取消。每个日期单独保存，切换日期或重开程序后仍能看到。 |
| 记生日和纪念日 | 打开「一日一记」，选择一次、公历每年或农历每年。 |
| 给宠物做年历 | 打开「照相馆」，选择样片或导入自己的照片。普通照片保留背景，透明 PNG 或 WebP 可以搭配画景。 |
| 留下这一页 | 在「存日签」选择画幅并保存 PNG，也可以在照相馆导出整年年历。 |

历页可翻阅 1901 至 2100 年。节假日调休数据单独维护，目前内置 2026、2027 年的安排。宜忌与时辰作为民俗内容呈现。

## 本地资料与更新

- 新安装的桌面版把历册、相册和设置保存在 `%LOCALAPPDATA%\画中历`。从《岁时活历》升级时，如果还没有新资料夹，程序会继续读写 `%LOCALAPPDATA%\岁时活历`。
- 迁移电脑或在桌面版、离线版之间交换资料时，请在设置里导出并导入 `.ssbook` 备份。备份包含个人记录和照片，请妥善保管。
- 日历和相册在本机运行。开源构建的感谢墙可手动联网刷新，读取小唐作品共用的公开画版。收款码和头像不随源码分发。
- 桌面版在程序同级的 `更新包` 目录检查 `画中历.exe` 和 `画中历.sig`。签名匹配、版本更高才会安装。可在「关于」切换手动或自动更新。此版本没有在线下载更新的功能。
- 离线版可用浏览器打开 `画中历.html`。贴边收起、托盘和开机启动属于桌面版功能。

## 从源码构建

Windows x64 桌面版需要 Python 3.12、通过 rustup 安装的稳定版 Rust MSVC 工具链、Visual Studio 2022 C++ 桌面开发工具和 Windows SDK，以及带 libwebp 编码器的 FFmpeg。将 `ffmpeg` 加入 PATH。在项目根目录运行以下命令。

```powershell
rustup toolchain install stable-x86_64-pc-windows-msvc
python -B desktop/build.py
```

首次构建会联网获取锁定的 Rust 依赖、WebView2 SDK 和预编译的 Skia。桌面程序使用 Rust、Skia、QuickJS 和 Win32，普通历页不需要常驻浏览器进程。从 3.x 接续旧版网页数据时需要 WebView2 运行时。

| 命令 | 产物 |
| --- | --- |
| `python -B desktop/build.py` | 根目录下的 `画中历.exe` |
| `python -B desktop/package.py` | `发布包/v4.1.0/自行构建` 中的 Windows x64 压缩包，含透明样片和许可文件 |
| `python -B folio/build.py` | 含画版和声音的单文件 `画中历.html`，只需 Python 与 FFmpeg |

默认源码构建链接动态 C++ 运行库。移到其他电脑时如果提示缺少 `MSVCP140.dll` 或 `VCRUNTIME140.dll`，请安装 [Microsoft Visual C++ x64 运行库](https://learn.microsoft.com/zh-cn/cpp/windows/latest-supported-vc-redist)。需要静态链接时，在配备 LLVM 和 Skia 编译环境的电脑上设置 `$env:HZL_STATIC='1'` 后再构建。自行构建的文件不包含发行签名。

## 测试

历法测试使用 Node.js 22。Windows 测试使用独立桌面和临时历册，检查窗口切换、点击圈记、静置内存、旧版资料接续与最小化还原。

```powershell
node --test tests/calendar.cjs
python -m pip install psutil pywin32
python -B tests/resident.py
```

在 GitHub Actions 的「Windows 兼容性检查」中可手动运行 Windows Server 2022 和 2025 两组构建及测试。

## 许可

画中历以 [MIT 许可](LICENSE) 开源。第三方组件及其版权声明见[第三方软件许可](desktop/ThirdPartyNotices.txt)。
