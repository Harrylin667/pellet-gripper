# 双铲式机器人夹爪 · 设计、仿真与优化

Lixun Lin · 香港理工大学工业及系统工程学系 · ISE2117

**[在线演示](https://harrylin667.github.io/pellet-gripper/) · [二维实验回放](https://harrylin667.github.io/pellet-gripper/?view=plan#lab)** · [English](README.md) · [Studio 01 设计与交接提示词](DESIGN_PROMPT.md) · [开发交接与验收](CODEX_HANDOFF.md) · [实拍视频](Prototype/cycle.mp4) · [工程报告](Documentation/Gripper-Engineering-Report.pdf)

## Grip Lab V3.2 · 双电机夹爪测试台

**[进入中文测试台](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh)** · [轻量俯视版](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&view=plan) · [建模、选型和验证说明](Website/system/)

**[从照片识别工件](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&demo=scan)** · [下载 A4 标定卡](https://harrylin667.github.io/pellet-gripper/scale-card.pdf) · [记录实物试验](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&demo=bench)

[![从俯拍示例图识别三个工件并对蓝色方块预检](Documentation/Grip-Lab-v32-scan.jpg)](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&demo=scan)

先点合成示例中的蓝色方块，查看尺寸、偏角和当前夹指的预检结果。换成实拍时，让参照物与工件顶面等高，核对高度、质量和摩擦系数。圆形轮廓按直立圆柱计算，小球请用原版双铲实验。每次实物试抓后可以记录结果，核对预检是否符合实际。记录按配置分组，保存在当前浏览器中，可分组导出 CSV。

[![双电机测试台与圆柱搬运示例](Documentation/Grip-Lab-v3.jpg)](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh)

设置目标工件、任务、两台旋转电机和俯视摄像头，导入自己的 STL 或 OBJ 夹指。也可以用一张带已知长度参照物的照片标定相机。几何、相机、夹持力和运动时间都在浏览器中计算。

**[筛选方块抓取方案](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&example=block&search=1)** · [查看六角柱偏移失效](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&example=nut&search=1) · [用示例图练习测量](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&demo=measure)

[![22 g 方块在 36 种组合下的九点预检结果](Documentation/Grip-Lab-v31-search.jpg)](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&example=block&search=1)

「筛选方案」会组合夹指和角度，并对每套组合复查九个位置。默认方块示例中，36 套组合里有 18 套通过全部九点，第一名为窄 V 槽 45°。同样的定位容差下，六角柱示例没有九点都通过的组合。可以点击格子查看具体原因。结果仍需实物验证。下方保留原夹爪的 MuJoCo 仿真和实拍资料。

## 模块化 V2.2 · 按重量选夹指

**[试夹 8 g 圆柱](https://harrylin667.github.io/pellet-gripper/?lang=zh#modular/groove/cylinder/20/0.15/8g)** · [下载 972 组仿真 CSV](https://harrylin667.github.io/pellet-gripper/payload.csv) · [慢速抬升对照](Experiments/Modular/slow_lift.md) · [模型与复现方法](Experiments/Modular/)

[![直径 20 mm、摩擦系数 0.15 的圆柱载荷选型表](Documentation/Payload-zh.jpg)](https://harrylin667.github.io/pellet-gripper/?lang=zh#modular/groove/cylinder/20/0.15/8g)

以**直径 20 mm、摩擦系数 0.15 的圆柱**为例。6 g 时三套夹指都从三个起点送达。8 g 时只有原 V 槽全部送达。10 g 时三套都未送达。切换重量可对照同一帧，也能改用另一档摩擦系数。结果来自 MuJoCo 仿真，实际承载能力仍需验证。

点击「按重量选夹指」，输入实测值。例如填入 7.4 g，网页会标出 6 g 和 8 g，并列出在这两档所选工况中全部送达的夹指。中间重量不作推算。「两档 μ」同时检查 0.15 和 0.65 两种设定。新增 972 组中有 32 组待复核，其中 11 组的 4 kHz 数值穿透超过阈值，网页只显示初始位置，原始轨迹仍可导出。

## 模块化 V2.1 · 怎样夹住更小的工件？

**[打开中文实验室](https://harrylin667.github.io/pellet-gripper/?lang=zh#modular)** · [二维回放](https://harrylin667.github.io/pellet-gripper/?lang=zh&view=plan#modular) · [实物试验包 ZIP](https://harrylin667.github.io/pellet-gripper/workshop.zip) · [CAD 与工程图](CAD/Modular/) · [仿真数据](Experiments/Modular/)

[![窄 V 槽夹起直径 16 mm 的圆柱](Documentation/Modular-v21.jpg)](https://harrylin667.github.io/pellet-gripper/?lang=zh#modular)

保留初代双铲收集小球，增加平爪、原 V 槽和窄 V 槽，用于逐件搬运。三套夹指都沿用复原的安装孔位，需手动成对更换。**可换夹指目前只完成了设计和仿真。** 初代小球实验中的 V2 仍指加高挡板方案。

1. 打开默认的 **16 mm 圆柱**，停在「提起」切换夹指。原 V 槽闭合后仍能容下直径 19.34 mm 的圆，窄 V 槽把这个尺寸缩到 15.24 mm。合计方块、圆柱、六角柱，16 mm 的 18 组工况中，窄 V 槽送达 18 组，原 V 槽送达 6 组。其中 6 组居中工况也用于前期选型。
2. 换到 [20 mm 圆柱、μ = 0.15](https://harrylin667.github.io/pellet-gripper/?lang=zh#modular/groove/cylinder/20/0.15)。从左偏 2 mm、居中、右偏 2 mm 三个位置开始，只有原 V 槽能全部送达。
3. 在「装配检查」里把每侧夹指合拢后剩余的张角调到 **0.55°**，窄 V 槽也会碰不到居中的 16 mm 圆柱。实物需要核对限位与齿隙。新安装柄的沉孔侧壁从 0.4 增至 1.2 mm，每边多占 0.8 mm，需核实干涉、螺钉长度与强度。

原「基准」档的 162 组 MuJoCo 回放采用 36 mm 抬升、96 mm 横移和 0.024 N·m 扭矩上限。5 组平爪结果待复核。这些工况无法推算实物成功率。准备测试时可下载 [9 个工件模型](CAD/Modular/specimens/)和 [A4 定位纸](https://harrylin667.github.io/pellet-gripper/alignment.pdf)。「实物测试记录」仅在当前标签页临时保存，刷新或关闭前请导出 CSV。

构建后安装 Playwright Chromium，运行 `node Tests/modular.cjs` 和 `node Tests/payload.cjs` 检查回放与选型功能。重算方法见[仿真说明](Experiments/Modular/README.md#reproduce)。

## 初代实物

![实物开合、提起、搬运和释放](Prototype/pickup.gif)

**实物成绩是一次抓起 57 颗 BB 球。** 这条记录没有提供多次试验的均值、最高值或最终交付数。视频用于观察动作过程，不能独立核定数量。

我用 SolidWorks 设计末端夹爪，完成打印、机械装配和上机测试。导轨与升降平台是课程设备。双铲从两侧托起小球，闭合后保留略小于球径的缝，意在减少硬夹卡球，同时防止球从缝里漏掉。端部挡板用于减少横向滚落和飞溅。设计意图仍需通过卡球率和掉落率验证。

| 张开 | 闭合 |
|---|---|
| ![张开](gripper-open.jpg) | ![闭合](gripper-closed.jpg) |

## 最快体验

1. [下载离线演示 ZIP](https://github.com/Harrylin667/pellet-gripper/archive/refs/heads/gh-pages.zip)，完整解压并保留同目录的媒体和脚本，双击 `index.html`，用新版浏览器打开，顶部点「中文」。支持 WebGL 2 的设备可使用三维交互，其他设备在首页显示逐度渲染的开合预览，在其余页面显示二维俯视图，实验回放还提供侧视图。移动端若只显示文件预览，改用浏览器打开。
2. 「概览」先看实物视频，再拖动角度滑块。这里只展示 V1 合拢轨迹的部分球，反向拖动相当于倒放。「模拟实验」才是完整时间序列。
3. 「机械装配」从下方看齿轮，再切换爆炸图。鼠标左键旋转、滚轮缩放、右键平移。可隐藏组件，导出 GLB 和 PNG。
4. 「工程分析」将球径设为 6 mm，缝宽从 5.4 调到 5.8 mm，观察最坏情况下的防漏余量如何变成负值。正余量也不能排除楔紧。
5. 「设计对比」依次查看加高挡板、加宽和加长三版未实物验证的方案。「模拟实验」固定种子 42，比对基准、无端挡板和 6.6 mm 缝宽。下方可导出对照数据和当前回放。

## 重新运行

开发请从 `feature/modular-v2` 分支开始。构建生成独立离线文件 `dist/index.html` 及完整托管目录 `dist/site/`。用 `python3 Tests/audit_archive.py` 即可核验 63 条仿真记录与原始表格是否一致。

若从源码重建，可用 Node.js 22 以上版本执行 `npm ci`、`npm test`、`npm run build`。要运行静态服务，执行 `npm start`，访问 [本机展示页](http://127.0.0.1:4173/)。

若要改参数后求解新轨迹，在项目根目录执行以下命令，建议使用 Python 3.12。

```sh
python -m venv .venv
# macOS 或 Linux
. .venv/bin/activate
# Windows PowerShell 改用 .venv\Scripts\Activate.ps1
python -m pip install -r Experiments/requirements.txt
python Experiments/serve.py
```

访问 [本机求解页](http://127.0.0.1:4174/#lab)，在底部「配置新实验」调整球数、球径、摩擦、重力、开角、闭合时间、托板尺寸、初始偏移和种子，点击「求解并回放」。新结果仅保存在当前标签页，下载 JSON 可留存。离线 HTML 也能生成实验命令。批量运行示例为 `python Experiments/run.py --batch --repeat 5 --jobs 4 --out output/study`。

## 如何看结果

四版设计各用五个相同种子。在主实验的单层铺球和预留下降路径条件下，基准版平均提起 36.2 颗、途中损失 0 颗、交付 32.4 颗。去掉端挡板，平均途中损失 6.8 颗、交付 20.8 颗。缝宽从 5.4 增至 6.6 mm 后，途中丢失全部提起的小球。以上全是仿真值。

[主表](Experiments/trials.csv) · [对照](Experiments/checks.csv) · [敏感性](Experiments/sensitivity.csv) · [试验方法](Experiments/README.md) · [建模假设与决策](Engineering/README.md)

![实验对照和敏感性](Experiments/comparison.png)

主实验把挡板延伸至铲口。按 CAD 假设退让 3 mm 的额外试验，平均交付 29.6 颗。回放按所选模型显示。加长版平均交付 45.6 颗，但在虚拟箱内以 35° 张开会干涉，试验统一改为 32°。机构运动由程序指定，无法推断真实堵转、卡球率或最优尺寸。

## 原始材料与后续验证

- [原始 README](Documentation/Original.md)、原照片和已有提交均保留。五张新增照片与裁切静音视频在 [Prototype](Prototype/)。
- 目前没有原始 SolidWorks 文件。四版 [CAD](CAD/README.md) 都是新建的研究模型。尺寸、材料、效率与扭矩未经标定。[图纸](CAD/scoops.pdf) 和 [BOM](CAD/BOM.csv) 用于评审，不可直接投产。
- 优先补测球径分布、前中后缝宽、带载变形、挡板退距、轴距、开角及电流。分别记录提起、途中掉落、交付和卡球。使用 [实物试验记录模板](Engineering/hardware-log.csv)。
- 实物制作由本人完成，软件、数字模型、仿真与工程报告由 AI 协助完成。
- 静态网页可独立打开。求解新实验时请仅在本机运行计算服务。
