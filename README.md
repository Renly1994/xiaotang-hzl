<div align="center">

<img src="desktop/icon.png" width="144" height="144" alt="画中历，绿字三十，朱笔圈下宜纳财" />

# 画中历 · HZL

**把小时候的手撕日历，挂回电脑桌面。**

免费开源的 Windows 桌面日历。看节气、圈宜忌、记农历生日，还能给自家宠物做年历。

[![版本 v4.1.0](https://img.shields.io/badge/v4.1.0-B63428)](#安装与运行)
[![Windows x64](https://img.shields.io/badge/Windows-x64-0875C1)](#安装与运行)
[![开源许可 MIT](https://img.shields.io/badge/开源-MIT-176347)](LICENSE)
[![Rust 与 Skia](https://img.shields.io/badge/Rust-Skia-935732)](#从源码构建)

**[运行说明](#安装与运行)** · [使用指南](#第一次打开) · [宠物年历](#宠物年历) · [感谢墙](#感谢支持)

</div>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/画中历.png" />
  <img src="docs/flip.webp" width="100%" alt="圈下会亲友，左页换成相聚的画面。向上撕到下一日，再贴回前页，红圈仍在。" />
</picture>

## 第一次打开

1. **撕一页**　捏住右下纸角向上拖，或点「撕一页」。点「贴回前页」可以往回翻，按 <kbd>Home</kbd> 回到今天。
2. **圈一件事**　轻点「宜」或「忌」里的一项，左页会换上对应的画。再点一次就能擦掉红圈。每一天的圈记单独保存，翻回来或重开日历都还在。
3. **留一张小历纸**　按 <kbd>C</kbd> 切到小窗，拖动底部任一角调整大小。把它拖到屏幕顶边或左右边，鼠标移开就收起，移回边缘再展开。点大号日期回到大窗。

右键点日历可以换「收起样式」。想安静看画，按 <kbd>M</kbd> 静音，或在「设置」里关闭「画面动效」。

## 宠物年历

一月梅花，四月紫藤，七月荷花，十月柿子。选「随月换景」，同一只小猫就能陪你过四季。

<p align="center">
  <a href="docs/winter.webp"><img src="docs/winter.webp" width="23%" alt="一月，梅花下的三花猫" /></a>
  <a href="docs/spring.webp"><img src="docs/spring.webp" width="23%" alt="四月，紫藤下的三花猫" /></a>
  <a href="docs/summer.webp"><img src="docs/summer.webp" width="23%" alt="七月，荷花旁的三花猫" /></a>
  <a href="docs/autumn.webp"><img src="docs/autumn.webp" width="23%" alt="十月，柿枝下的三花猫" /></a>
</p>

按 <kbd>P</kbd> 打开「照相馆」，先试一张样片，或导入自家宠物的照片。普通照片保留原背景，背景透明的 PNG 或 WebP 可以搭配十二个月的画景。

选「通用照片」全年用一张，也可以给每个月单独挑一张。点「用到日历」，大窗和小窗都能看到它。想把十二个月印在一起，点「导出年历」。

## 记生日，存日签

按 <kbd>N</kbd> 打开「一日一记」，写下生日或纪念日，选择「仅当天」「每年公历」或「每年农历」。想把某一天留作纪念，点「存日签」，选好画幅后保存为 PNG。

历页可翻阅 1901 至 2100 年。节假日调休数据单独维护，目前内置 2026、2027 年的安排。宜忌与时辰作为民俗内容呈现。

## 安装与运行

| 手里的文件 | 打开方式 |
| --- | --- |
| Windows x64 便携包 `画中历-v4.1.0-Windows-x64.zip` | 解压到一个文件夹，双击 `画中历.exe`，无需安装。 |
| 离线网页版 `画中历.html` | 用浏览器打开。贴边收起、托盘和开机启动需要桌面版。 |
| 源码包或 Git 仓库 | 按[构建步骤](#从源码构建)生成桌面版或离线网页版。 |

## 备份与更新

- 新安装的桌面版把历册、相册和设置保存在 `%LOCALAPPDATA%\画中历`。从《岁时活历》升级时，如果还没有新资料夹，程序会继续读写 `%LOCALAPPDATA%\岁时活历`。
- 换电脑或在桌面版、离线版之间迁移资料时，在「设置」里点「导出备份」，再到另一端点「恢复备份」。`.ssbook` 文件包含个人记录和照片，请妥善保管。
- 日历和相册在本机运行。开源构建的感谢墙可手动联网刷新，读取小唐作品共用的公开画版。收款码和头像不随源码分发。
- 桌面版在程序同级的 `更新包` 目录检查 `画中历.exe` 和 `画中历.sig`。签名匹配、版本更高才会安装。可在「关于」切换手动或自动更新。此版本没有在线下载更新的功能。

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

在 GitHub Actions 的[「Windows 兼容性检查」](.github/workflows/windows.yml)中可手动运行 Windows Server 2022 和 2025 两组构建及测试。

## 开源与致谢

画中历由 **[小唐的Token（Renly1994）](https://github.com/Renly1994)** 制作，原创代码采用 [MIT 许可](LICENSE)。感谢 Rust、Skia、QuickJS 等开源项目。各组件的许可和版权声明见[第三方软件许可](desktop/ThirdPartyNotices.txt)。

## 感谢支持

喜欢画中历，欢迎点一个 **Star**。也可以在桌面便携版的「关于」里请小唐喝杯咖啡。

画中历和[时间宝石](https://github.com/Renly1994/TimeGem)、[岛仔](https://github.com/Renly1994/xiaotang-daozai)共用这面[感谢墙](https://renly1994.github.io/xiaotang-daozai/supporters/v1/wall.webp)。谢谢每一位支持小唐的朋友。

[![感谢支持小唐的朋友们，点击查看完整感谢墙](https://raw.githubusercontent.com/Renly1994/xiaotang-daozai/refs/heads/supporters-data/supporters/v1/wall.webp)](https://renly1994.github.io/xiaotang-daozai/supporters/v1/wall.webp)

在日历上右键，选「关于」就能翻阅感谢墙。点「刷新」查看最新名单。
