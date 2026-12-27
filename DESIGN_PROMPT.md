# Pellet Gripper · Studio 01 设计交接

[打开网站](https://harrylin667.github.io/pellet-gripper/) · [三维与二维实验](https://harrylin667.github.io/pellet-gripper/#lab) · [桌面全页](Documentation/Studio/desktop.jpg) · [手机全页](Documentation/Studio/mobile.jpg) · [工程交接](CODEX_HANDOFF.md)

本轮沿用 [Studio 01 初稿](https://github.com/Harrylin667/pellet-gripper/tree/f5679125e8feac7cc72adf2a9eecb1305af6b948)。上面的全页截图为初稿。以下是同一设计的本轮实页截图。

[实物细节](Documentation/Studio/detail-tour.jpg) · [实验回放](Documentation/Studio/replay.jpg) · [手机读数](Documentation/Studio/mobile-lab.jpg)

![首页实物细节，传动结构](Documentation/Studio/detail-tour.jpg)

## 复制给下一位 Codex

```text
请接手 Pellet Gripper 的 Studio 01 界面，先看现有版本，再做小步打磨。仅调整 gripper 网站 UI、相关回归测试和 DESIGN_PROMPT.md。

在线 https://harrylin667.github.io/pellet-gripper/
实验 https://harrylin667.github.io/pellet-gripper/#lab
源码 https://github.com/Harrylin667/pellet-gripper/tree/design/studio-v1
设计交接 https://raw.githubusercontent.com/Harrylin667/pellet-gripper/design/studio-v1/DESIGN_PROMPT.md

从 design/studio-v1 最新提交另建工作分支。打开首页「实物细节」和实验页，先复测现有功能。保留 Apple 硬件页式的留白、真实模型和实拍图，沿用银白首屏、深色实物章节与蓝色操作入口。优先完善窄屏与横屏手势、细节图之间的过渡、键盘焦点及全屏读数。保留英文默认、完整中文、减少动效、无 WebGL 的二维回放和离线使用能力。

固定种子 42，在 2.64 秒依次切换基准、去端挡板、6.6 mm 宽缝，验证时间不回跳且仿真交付数依次为 32、22、0。实物的 57 颗只对应一次提起。不要改动模型参数、CAD、求解器、原始素材或实验记录。

按交接文档构建并跑浏览器测试。交付前后截图、改动说明、分支或补丁和未验证项。真机没测就写明。保留 main，发布仅限 Harry 已授权的夹爪展示内容，不发送其他材料。
```

## 本轮已经完成的界面改动

- 首页角度滑块旁的「实物细节」在手机上简称「细节」。[照片导览](Website/src/tour.js) 复用已公开的传动、双铲与挡板实拍。支持左右键、触控滑动、快速收起、按键切换和 Esc 关闭，关闭后焦点回到入口。打开时暂停开合演示。
- [实验页](https://harrylin667.github.io/pellet-gripper/#lab) 增加起点、提起、抵达、释放、落定五个时间点，均从当前记录读取。两个播放键从同一位置继续，时间轴聚焦时左右键逐帧查看。切换对照会暂停并对齐仿真秒数。若上一组已在末帧，下一组也显示末帧。对照时长不同，超出的秒数取最后一帧。
- 手机和全屏模式在画面上方同步显示阶段和计数，尚未发生的事件用横线显示。在窄屏或触摸设备上，单指可以滑动页面，展开三维画面后可以旋转和缩放。二维模式保留俯视和侧视。
- 测试覆盖 Chromium 模拟视口、WebGL 与禁用 WebGL、压缩回放不可用时的基准轨迹、英文与中文。真实手机浏览器的惯性滑动、横屏安全区、图片解码延迟仍需实机验证。请分别记录复现结果和修改效果。

## Studio 01 的设计取舍

这是一版可运行的视觉初稿。基线是 [9eaa941](https://github.com/Harrylin667/pellet-gripper/commit/9eaa941b9d1b409ed7a5c6b6309575b8003e8ab4)。项目属于 Lixun Lin，保留原有夹爪图标和实物特色。视觉参考 Apple 硬件产品介绍的节奏，使用本项目的模型、实拍、字体与图标。

| 观看顺序 | 访客想知道什么 | 设计与操作 |
| --- | --- | --- |
| 01 机构 | 这件东西是做什么的？ | 首屏用一行名称和一句原理说明，把可以开合的模型放在中心。主入口查看装配，旁边直接播放实拍。首屏允许页面滚动，进入三维全屏可旋转、缩放与复位 |
| 02 实物 | 你亲手做了什么？ | 深色段落并排展示张开与闭合。只描述 SolidWorks、3D 打印、装配和课程设备上的一次抓取。相片可放大，视频可控制。57 对应一次提起，缺少同次交付数 |
| 03 设计 | 为什么不完全合拢？ | 左侧剖面由基准参数生成，6 mm 球径与 5.4 mm 缝宽均为复原假设。右侧用打印件照片解释挡板。分别连接公差分析与仿真实验 |
| 04 验证 | 少一道挡板会怎样？ | 在实验页保持同一随机种子，切换基准、去端挡板、加宽缝隙。种子 42 的末帧分别交付 32、22、0 颗。这里只比较仿真，不能从一个种子得出性能承诺 |

## 版式与动效

- 用白色与浅银灰衬托深色夹爪。正文主色 `#1d1d1f`，次级文字 `#58585e`。蓝色用于主要操作和选中状态，保留机械橙色与实拍彩球。实物章节使用 `#101012`。
- 默认系统字体，内嵌 Inter 为后备。标题紧凑，正文舒展。中文单独设置行高和字距。首屏与实验工具区保持两种布局，实物内容最大宽度 1100 px。
- 低于 516 px 使用短导航名。首屏只保留全屏入口与播放条，缩放、复位等移到全屏。下一轮应检查屏幕阅读器、触控热区、键盘焦点以及横屏安全区。
- 入场过渡支持减少动态效果。播放交给访客。避免强制滚动、自动循环音视频、大面积模糊和装饰性粒子。对照研究优先保证坐标、球位、时间和单位可比较。

## 构建、发布与复测

```bash
git clone --branch design/studio-v1 https://github.com/Harrylin667/pellet-gripper.git
cd pellet-gripper
git switch -c design/studio-ui-next
npm ci
npm test
python3 Tests/audit_archive.py
npm run build
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node Tests/browser.cjs
node Tests/plan.cjs
node Tests/studio.cjs
python3 -m http.server 4173 --bind 127.0.0.1 -d dist/site
```

用浏览器打开 [本机网页](http://127.0.0.1:4173/)。另开终端运行 `STUDIO_URL=http://127.0.0.1:4173/ node Tests/studio.cjs` 再检查 HTTP 加载。

- [交互入口](Website/src/index.js) 管文案、首页、路由、实验切换。[样式](Website/src/style.css) 管视觉与断点。[三维视图](Website/src/viewer.js) 管灯光、镜头和控制器。[降级视图](Website/src/plan.js) 管预渲染与二维轨迹。
- [构建脚本](Website/build.mjs) 同时输出可单独携带的 `dist/index.html` 和公开托管目录 `dist/site/`。后者须完整复制，包含照片、视频、预览与归档。Studio 01 的线上入口文件为 约 1.01 MB，之前为 7,938,133 字节。此处只比 HTML 文件大小。实际网络传输还包括按需加载的媒体、缓存和压缩影响。
- 缺 WebGL 2 时，概览使用真实模型每 1° 渲染的 33 帧 WebP，其他页面提供二维俯视。若修改模型、材质、相机或光照，构建后运行 `node Website/render-preview.cjs`，再运行 `npm run build`。不要手动修改预览数据。可通过 [强制二维](https://harrylin667.github.io/pellet-gripper/?view=plan#lab) 检查轨迹。缺浏览器 gzip 解压时仍可播放内嵌基准。
- [界面测试](Tests/studio.cjs) 验证 320、375、393、768、1280、1440 px 六种宽度的中英文首页布局及归档加载。现有截图来自 Chromium 模拟视口。仍需在真实 iPhone Safari 与低端 Android 上核对手势、字体、解码开销和首屏时间。
- 在旧版测试里，切换预设后又拖动时间轴会掩盖时间重置问题。请只定位一次，再连续切换预设，同时检查时间、种子和交付结果。后续改进须保留这个回归场景。
