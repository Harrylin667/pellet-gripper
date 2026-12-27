# Pellet Gripper · Codex 工程交接

> 从 [design/studio-v1](https://github.com/Harrylin667/pellet-gripper/tree/design/studio-v1) 开始。默认分支 `main` 只有原课程项目。`gh-pages` 只有生成的静态网页。所有源代码改动都从开发分支派生。

这是香港理工大学 ISE2117 的实物夹爪及后续数字工程研究。下一版要解决两个实际问题。第一次访问的面试官能否在手机或电脑上快速看懂实物和证据？工程师能否在干净环境复现结果，并判断哪一处几何改动最值得做实物试验？

## 1　获得可用的起点

**先看 [Studio 01 设计交接与可复制提示词](DESIGN_PROMPT.md)。** 此分支继承 [原工程版](https://github.com/Harrylin667/pellet-gripper/tree/prototype/grip-lab)，更新了界面、预览、资源加载与回归测试。物理模型和历史实验数据保持原样。

**[在线演示](https://harrylin667.github.io/pellet-gripper/) · [二维回放直达](https://harrylin667.github.io/pellet-gripper/?view=plan#lab)** · [中文项目说明](README_CN.md) · [English overview](README.md) · [实物视频](Prototype/cycle.mp4) · [工程报告](Documentation/Gripper-Engineering-Report.pdf) · [验证记录](Documentation/Progress.md) · [静态展示页 ZIP](https://github.com/Harrylin667/pellet-gripper/archive/refs/heads/gh-pages.zip)

新工作区可用下列命令。已经克隆仓库时先查看 `git status -sb`。若工作区内有未提交修改，另建 worktree，避免覆盖。选择未占用的新分支名。

```bash
git clone --branch design/studio-v1 https://github.com/Harrylin667/pellet-gripper.git
cd pellet-gripper
git status -sb
git log -3 --oneline
git switch -c improvement/gripper-v02
```

若当前环境只取到了 `main`，用 `git fetch origin refs/heads/design/studio-v1:refs/remotes/origin/design/studio-v1`，再用 `git switch -c improvement/gripper-v02 origin/design/studio-v1`。不能使用 Git 时可取 [源码 ZIP](https://github.com/Harrylin667/pellet-gripper/archive/refs/heads/design/studio-v1.zip)。若无写权限，继续本地改进、测试并交付补丁。避免让用户复制源码或转述聊天内容。

源码基线为 [2b8c479](https://github.com/Harrylin667/pellet-gripper/commit/2b8c4791e4b8e436cf9c0d5f91588f6db731e4db)，其父提交是原课程版 `e46e04c`。后续维护请从开发分支最新版本继续。每次先记下所用提交、依赖和环境。

## 2　实物证据与建模边界

| 可以说什么 | 依据与限制 |
|---|---|
| Lixun Lin 用 SolidWorks 设计末端夹爪，3D 打印、装配并在课程设备上测试 | [原项目说明](Documentation/Original.md)、[开口](gripper-open.jpg)、[闭合](gripper-closed.jpg)、[装配过程](Prototype/)。导轨和升降台属于课程设备。后续数字模型、软件和研究有 AI 协助 |
| 一次实物抓起 57 颗 BB 球 | 没有同一次交付计数、重复试验分布或独立视频计数。不能写成最大值、平均值、成功率或额定能力。不能拿 57 调参 |
| 两片底板闭合仍有缝，略小于球径 | 设计意图是给铲边间的小球留出避让空间，减少夹卡，同时防止漏球。正的几何余量不能证明无楔紧。侧挡板用于减少溅出和滚落 |
| 齿轮与摇臂带动双铲转动 | [底部照片](Prototype/IMG_2696.jpg) 支持外啮合结构。等齿数、刚性固定、孔位、轴距、材料、角度和驱动参数仍是假设。没有原生 SolidWorks 装配文件 |

实物、理论估算、仿真、未制造方案四类证据要在图表、README、PDF 和界面中一致标注。禁止补造实测尺寸、试验、扭矩曲线或改进比例。若没有新资料，保留可替换假设，继续能独立验证的部分。

## 3　先复现，再改动

下列命令以 Linux 或 macOS、Python 3.12 和 Node 24 为例。Windows 可在 PowerShell 中用 `.venv\Scripts\Activate.ps1` 激活环境。

```bash
python3 Tests/audit_archive.py
npm ci
npm test
npm run build

python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r Experiments/requirements.txt
(cd Experiments && python -B -m unittest -v test_physics test_server)
python -B Experiments/run.py --design V1 --seed 42 --out output/validation
```

- [归档核验脚本](Tests/audit_archive.py) 只依赖 Python 标准库。用每个球的坐标重新判定提起、抵达和交付三组 ID，核对三个 CSV、五个配对布局和四个设计统计值。它验证已有记录的一致性，不会执行新的物理计算。它针对 v0.1，若改变试验设计，请把新研究另存并单独版本化。
- 基线通过 9 项 Node 测试和 8 项 Python 测试。重新求解 V1、种子 42 时，132 颗球中有 35 颗提起，35 颗抵达，32 颗进入目标箱。2.64 s 共 67 帧，最大数值穿透 0.2569 mm。交接前从 GitHub 干净克隆重算，全部帧及三组 ID 与 [基准回放](Experiments/replay.json) 一致。更换平台或求解器后要报告差异。
- `npm run build` 写入 `dist/index.html`，包含模型、实拍与压缩回放。用 `python -m http.server 4173 --bind 127.0.0.1 -d dist` 在本机预览。另可双击 HTML 测试离线体验。
- 求解新实验需在激活 Python 环境的终端启动 `python Experiments/serve.py`，访问 [本地求解器](http://127.0.0.1:4174/#lab)。固定为 127.0.0.1:4174。静态站只回放与生成命令。不要把本地求解接口暴露到公网。

浏览器回归在另一个终端从项目根目录运行。静态套件默认读已构建的文件，`Tests/local.cjs` 需要上面的 4174 服务。

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node Tests/browser.cjs
node Tests/plan.cjs
node Tests/studio.cjs
node Tests/local.cjs
```

6 个页面 × 2 种语言 × 3 种宽度的检查仅涵盖文档宽度。还要人工审阅截图、触摸交互、字幕、按钮遮挡、表格滚动、丢失 WebGL 时的行为和首次加载速度。保留改进前后同机、同视口、同角度截图。若无法安装浏览器或依赖，明确记录哪些测试没有运行。

## 4　代码与数据从哪里来

| 修改目的 | 入口与要保持的约束 |
|---|---|
| 几何与装配 | [CAD](CAD/README.md) 内有参数化铲斗源文件、STEP、STL、GLB、[BOM](CAD/BOM.csv) 与 [图纸](CAD/scoops.pdf)。完整驱动是 Three.js 示意装配。运行 CAD 生成器用独立环境，先在副本上生成 |
| 运动学与力 | [公式及单位](Engineering/README.md)、[计算模块](Engineering/model.mjs)。Y 向上，Z 向前，长度 mm。转轴在 x = ±10。展示角用度，虚功导数用弧度。横向力不等于可提升重量 |
| 3D 与双语页面 | [mechanism.js](Website/src/mechanism.js) 生成零件，[viewer.js](Website/src/viewer.js) 管三维相机和回放，[plan.js](Website/src/plan.js) 管无需 WebGL 的二维回放，[index.js](Website/src/index.js) 管状态，[sections.js](Website/src/sections.js) 管内容，[trial.js](Website/src/trial.js) 管新实验。构建入口 [build.mjs](Website/build.mjs) |
| 求解与计数 | [实验方法](Experiments/README.md)、[run.py](Experiments/run.py)、[serve.py](Experiments/serve.py)。球体自由运动，夹爪按给定轨迹运动。P 为提起 ID，A 为 P 中抵达的 ID，D 为 A 中交付的 ID。途中损失 P−A，合并交付比例 ΣD/ΣP |
| 批量实验 | [主实验](Experiments/trials.csv) 20 次、[对照与步长](Experiments/checks.csv) 11 次、[敏感性](Experiments/sensitivity.csv) 32 次。共 63 次，不能说成 63 个独立样本。`record.py` 会重算并覆盖 `runs.json.gz`，只在副本中实验。新输出放在 `output/` |
| 工程报告 | [报告生成脚本](Documentation/make_report.py) 依赖 ReportLab、Pillow 和 Inter 字体。修改结论时同步更新 README、网页、图表和报告，并逐页检查 PDF |

## 5　下一轮开发顺序与验收

### P0　确保首次打开就能使用

1. 检查 [线上页面](https://harrylin667.github.io/pellet-gripper/) 和 [Studio 01 静态构建](https://github.com/Harrylin667/pellet-gripper/commit/fec5eeab70d16eee14531399faded804bbf91dbd)。Pages 从 `gh-pages` 根目录发布。部署时复制 `dist/site/` 内所有文件并保留 `.nojekyll`。可用 `git hash-object dist/site/index.html` 比对入口，并分别核对媒体和归档。更新后用未登录的新会话验证。
2. 在支持和禁用 WebGL 2 的浏览器分别测试。默认三维，缺少 WebGL 2 时首页使用逐度渲染的开合预览，实验页自动启用 Canvas 俯视图和侧视图，也可用 [二维回放](https://harrylin667.github.io/pellet-gripper/?view=plan#lab) 强制启用。概览里的球为示意，实验页的俯视和侧视图来自同一条归档轨迹。运行 [二维测试](Tests/plan.cjs)，选择种子 42 并拖到末帧，基准 V1 的提起、途中丢失、交付应为 35、0、32 颗，6.6 mm 大缝对照为 26、26、0 颗。确认视频、语言切换、刷新、手机触摸、导出与浏览器后退可用。记录三维模式下的爆炸图、部件显隐和 GLB 导出。二维版不提供三维专属操作。
3. 复查缺少 `DecompressionStream` 的设备。解压失败时应保留实拍、主要结论和明确提示。量化手机上首次可操作所需时间和传输量。线上回放与视频已分开加载，需在弱网和真机上复测。保留单文件离线版。

### P1　让设计判断能被复核

1. **把几何差别写进配置。** CAD 和装配图的端挡板退距为 3 mm。主仿真及概览为 0 mm，实验页按各条记录显示。保留两组命名明确的方案，统一默认参数或建立跨语言一致性测试。核对缝宽、退距、挡板厚度、枢轴、角度正负号、开合极限与干涉。V4 在 35° 时外角达到约 60.7 mm，超出半宽 60 mm 的箱体。主试验统一为 32°。
2. **审计失球时刻。** 在当前三次快照计数外，加连续多帧落稳判据，区分滞留、短暂腾空、越界和成功入箱。对 63 条回放逐条列出新旧规则造成的差异，保留原始指标。不得吸附球体或预设结果。
3. **做可复现的数值敏感性研究。** 先用相同初始坐标比较 4 与 8 kHz、不同摩擦和缝宽。当前校验上限为 8 kHz。若要扩到 16 kHz，先验证时间网格、接触参数与资源消耗。现有最大穿透 0.3004 mm 与 5.8 mm 缝宽下的 0.2 mm 理论余量同量级。报告步长误差，避免把一颗球的差异说成可靠提升。
4. **把新模型和旧基线分开。** 目前单层铺球，特意避开两片铲斗下降路径。后续力限驱动、密集多层堆积、碰撞与卡滞检测需要独立的验证协议。缺真实扭矩时只做带假设的情景研究。不要声称已验证卡球率或最佳尺寸。

### P2　把成果打磨成可展示的作品

英文默认，支持中文。保证 30 秒内能看懂实拍、个人完成的机械工作、一次 57 颗、留缝和防溅挡板。改进模型选择、局部剖面尺寸、爆炸图标注、相机复位、键盘和手机操控。添加同种子配对对照与轨迹说明。保留两组强对照，V1 五次平均交付 32.4 颗，去挡板为 20.8 颗，缝宽 6.6 mm 时为 0 颗。退距 3 mm 时为 29.6 颗。均是仿真。优先让用户亲自看出球从哪里掉出。

## 6　提交要求

- 先复现真实问题，再作小步修改，补回归测试，分阶段保存提交。优先修访问与证据错误，随后处理交互与研究深度。每项给出文件、复现步骤、前后结果。
- 保留原始照片、实物成绩和历史数据。不要上传私人求职文稿、求职问答、账号信息、密钥、原始带定位素材、完整私有历史、依赖目录或无关文件。
- 仅向新的改进分支推送已验证内容。未经另行授权不合并 `main`、不强推、不修改仓库可见性、不引入费用。静态部署范围仅限获准的本项目公开展示内容。
- 交付时列出分支与提交链接、实测可访问的页面或离线下载、运行命令、测试结果、前后对比、剩余风险和下一项最有价值的实物测量。把新结论写入版本化验证记录。若只有只读权限，提供可应用的补丁和独立运行包。
