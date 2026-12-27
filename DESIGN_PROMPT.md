# Pellet Gripper · Studio 01 设计交接

[打开网站](https://harrylin667.github.io/pellet-gripper/) · [三维与二维实验](https://harrylin667.github.io/pellet-gripper/#lab) · [桌面全页](Documentation/Studio/desktop.jpg) · [手机全页](Documentation/Studio/mobile.jpg) · [工程交接](CODEX_HANDOFF.md)

![Studio 01 桌面首屏，实际运行的 Three.js 模型](Documentation/Studio/hero.jpg)

## 复制给下一位 Codex

```text
请接手我的双铲式机器人夹爪网站 Pellet Gripper，以 Studio 01 初版为基础，直接完成下一轮 UI 设计、前端实现和浏览器验收。

网站 https://harrylin667.github.io/pellet-gripper/
源码 https://github.com/Harrylin667/pellet-gripper/tree/design/studio-v1
设计交接 https://raw.githubusercontent.com/Harrylin667/pellet-gripper/design/studio-v1/DESIGN_PROMPT.md
工程依据 https://raw.githubusercontent.com/Harrylin667/pellet-gripper/design/studio-v1/CODEX_HANDOFF.md

先读两份交接文档，查看 Documentation/Studio 的实页截图，再克隆 design/studio-v1。用新的独立分支工作。打开网站，亲自看实拍、拖动模型、对比实验，先找出影响体验最大的三个问题，然后直接改代码并验证。

参考 Apple 硬件产品页的视觉层级、留白和克制动效，保留我自己的视觉标识、实拍和机械模型。第一屏让人看懂一只舵机如何带动双铲。第二屏展示一次实物抓起 57 颗的证据与局限。第三屏解释略小于球径的留缝怎样兼顾避让与防漏，以及挡板怎样减少溅出。让人能一键切换同一组球位的仿真对照。

优先打磨模型光影、手机触控、画面衔接和实验对比，让首次访问者 30 秒内看懂作品。保持英文默认、中文完整、无 WebGL 可用和离线版可运行。区分实拍、模型假设与仿真，保留原始数据。不要虚构尺寸、性能或实验。

按文档运行测试。交付前后截图、可运行版本、提交链接、测试结果与剩余问题，更新交接文档。只提交到新分支，保留 main、已有开发分支和私人材料。获准发布时只部署 dist/site 的完整内容并保留 .nojekyll。没有写权限就交付补丁与构建包。
```

## Studio 01 的设计取舍

这是一版可运行的视觉初稿。基线是 [9eaa941](https://github.com/Harrylin667/pellet-gripper/commit/9eaa941b9d1b409ed7a5c6b6309575b8003e8ab4)。项目属于 Lixun Lin，保留原有夹爪图标和实物特色。视觉参考 Apple 硬件产品介绍的节奏，使用本项目的模型、实拍、字体与图标。

| 观看顺序 | 访客想知道什么 | 设计与操作 |
| --- | --- | --- |
| 01 机构 | 这件东西是做什么的？ | 首屏用一行名称和一句原理说明，把可以开合的模型放在中心。主入口查看装配，旁边直接播放实拍。首屏允许页面滚动，进入全屏可旋转、缩放与复位 |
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
git switch -c design/studio-v2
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
- [构建脚本](Website/build.mjs) 同时输出可单独携带的 `dist/index.html` 和公开托管目录 `dist/site/`。后者须完整复制，包含照片、视频、预览与归档。Studio 01 的线上入口文件为 986,777 字节，之前为 7,938,133 字节。此处只比 HTML 文件大小。实际网络传输还包括按需加载的媒体、缓存和压缩影响。
- 缺 WebGL 2 时，概览使用真实模型每 1° 渲染的 33 帧 WebP，其他页面提供二维俯视。若修改模型、材质、相机或光照，构建后运行 `node Website/render-preview.cjs`，再运行 `npm run build`。不要手动修改预览数据。可通过 [强制二维](https://harrylin667.github.io/pellet-gripper/?view=plan#lab) 检查轨迹。缺浏览器 gzip 解压时仍可播放内嵌基准。
- [界面测试](Tests/studio.cjs) 验证 320、375、393、768、1280、1440 px 六种宽度的中英文首页布局及归档加载。现有截图来自 Chromium 模拟视口。仍需在真实 iPhone Safari 与低端 Android 上核对手势、字体、解码开销和首屏时间。
- 后续优先实现同一时间轴下两组轨迹的对照、关键失球帧定位、移动端固定读数和键盘逐帧控制。测试角度、标签和说明能否让没有读过源码的人分别说清实物结果、模型参数与仿真结论。
