# Grip Lab V3.1 · 双电机夹爪测试台

[打开中文测试台](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh) · [English](https://harrylin667.github.io/pellet-gripper/system.html?lang=en) · [2D](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&view=plan) · [示例右指](../../CAD/Modular/flat/right.stl)

## 快速体验

- [筛选方块抓取方案](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&example=block&search=1) 会测试三套夹指、12 个方向和九个起点，共 324 次预检。默认方块宽 26 mm、深 22 mm、高 19 mm、质量 22 g，μ = 0.55，定位容差 ±1 mm。18 套组合通过全部九点。窄 V 槽 45° 排在首位，九点最小可用夹力与需求夹力之比约 1.414，最长计划用时约 0.593 s。
- [检查六角柱偏移](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&example=nut&search=1) 展示一次中心预检可以遗漏的风险。18 mm 对边宽的六角柱采用平爪，偏航 15°。X 不变时三点通过，X 偏移 ±1 mm 时六点有一侧碰不到工件。点选红色格子可查原因，「载入此点」可在主视图核对。
- [练习从图片测量](https://harrylin667.github.io/pellet-gripper/system.html?lang=zh&demo=measure) 使用合成标尺图，无需相机权限。先点蓝色标尺的两端，再点击「量工件」，点选橙色圆柱直径的两个端点。理想结果为 24 mm。示例图只用于熟悉流程。实际测量请换成使用中的摄像头或照片。

## 从一次抓取开始

平台给出双旋转夹指的几何与载荷预检。原来的双铲小球原型使用单舵机，V3 的双电机配置是新的设计假设。示例参数可编辑，含义是一个试算工况。下表中的数值来自 V3 计算，实物能力尚未测定。

1. 在「任务」指定圆柱直径、方块宽和纵深，或正六角柱的对边宽。输入工件高度、质量和静摩擦系数。工件直立在桌面上，假定重心居中。
2. 选择夹住、提起或搬运放下。若只有两个合拢电机，请选择「无滑台，仅两台夹爪电机」。提起需要独立升降轴，搬运还需要沿 +X 的水平运动。模型默认滑台可以承载整套机构，只检查其行程和运动时间。
3. 在「夹指」选择现有夹指或导入自己的模型。在「电机」填减速输出端在同一负载点的持续工作扭矩和转速。传动效率只扣除输出端之后的损失，直连取 100%。不要用堵转扭矩搭配空载转速。左右驱动可独立设置。
4. 在「相机」输入镜头离桌高度、分辨率、水平视场角、帧率和检测误差。也可选固定治具跳过视觉检查。使用图片或摄像头时，把已知长度的参照物放在工件顶面所在的平面，选择两个端点并填写实际长度。确认焦距、裁切和分辨率与工作时一致。标定估算成像比例与视场角。「量工件」可再选两个端点，测得并写入圆柱直径、方块宽度或六角柱对边宽。需自行填写高度、质量、摩擦、偏角、方块纵深与识别误差。
5. 点击「运行测试」。预检通过时可播放运动计划。超出条件或需要复核时，动画只显示定位或合拢。点击结果卡查看首触位置相关数据、推荐的最低工作扭矩和负载转速等。
6. 「对比夹指」在 X、Z 两轴各取中心和 ±定位容差的三个位置，共九个起点。「对比角度」固定中心，方块每次转 15°，正六角柱每次转 5°，从 0° 起各取 12 个方向。点击格子载入具体工况。每次对比会替换前一次表格。更改参数会清空表格，比较前后可分别导出 CSV。通过组数只描述这些离散样本。

| 示例 | 预期结果 | 可以复查的条件 |
| --- | --- | --- |
| 默认圆柱，直径 24 mm，高 18 mm，质量 18 g，μ = 0.45 | 预检通过 | 镜头高度 280 mm，1920 × 1080，58°，左右各 3.2 N·cm、35 rpm、80% 效率，升高 30 mm 并横移 65 mm。约 158.6 px，夹力比 1.46，计划用时 2.12 s |
| 保持默认配置，只把右侧扭矩降至 0.1 N·cm | 超出条件 | 右侧可用夹力低于需求，单独提高左侧扭矩无法弥补 |
| 小直径测试 | 超出条件 | 到达闭合限位时双指仍未接触直径 15 mm 的工件 |
| 六角柱搬运 | 需要复核 | 窄 V 槽在 0° 时的接触连线偏心。切换到平爪并把角度改为 30° 可通过这组名义预检 |

## 筛选方案与判读

「运行测试」使用当前参数。「筛选方案」把三套内置夹指和本次导入的自定义夹指一起比较。可勾选只测搜索开始时的夹指、固定原摆放角度，或同时锁定两项。算法对圆柱只测一次方向，矩形每 15°、正六角形每 5° 取样。按旋转对称性去重，若原角度未覆盖则额外加入。每套配置保持工件、相机、两侧电机和滑台规格一致，在中心及九宫格其余八个点复用同一个判断模型。

仅九点均通过的组合可直接应用。排序时依次看九点是否全通过、中心是否通过、通过数量、明确失败数、最小夹力比和最长用时。数值相同时优先保留原配置。即使全部未通过，仍可展开结果排查。未判断、超出坐标范围、模型需要复核均不作为通过。九点之间的连续区域、随机抓取成功率与碰撞全过程没有得到证明。

「应用这套方案」更新夹指和角度，保留标称中心。「载入此点」还会移动中心。「恢复初始配置」可回到筛选前的参数。关闭筛选会清除记录，保留当前参数。修改输入会使旧排名失效。可在筛选卡片下载全部工况 CSV，报告 JSON 的 `setupSearch` 字段会保存筛选基准配置、约束、排序和各点结果。自定义网格需另存为项目。

## 图片定位的限制

参照长度和工件顶面必须共面。若要同时更新坐标，勾选「同时用线段中点估算工件中心」。这要求测量线段穿过中心，画面向右为 +X，向下为 +Z，光轴垂直桌面且在图像中心。手动设定光轴 X、Z 后，平台将线段中点相对图像中心的像素偏差除以每毫米像素数，再加上光轴坐标。相机旋转、透视、裁切、畸变及点选误差均可能导致偏差。默认仅应用尺寸。界面小数位数不代表测量精度。

## 夹指模型坐标

- 只导出随单根轴运动的刚性夹指，去掉固定底座、电机、工件等。导出时使用名义 0° 闭合姿态。需要先把 STEP 等实体模型转换为 STL 或 OBJ。
- 世界坐标用 mm。桌面 Y = 0，+Y 朝上，+Z 由转轴朝向指尖，右指位于 +X。两轴均平行 Y，在 Z = 0、X = ±轴距的一半。转轴原点固定在世界坐标中，改变轴距后要复核零度安装位置。
- 支持单指镜像、左右独立文件、含两指的单文件。最后一种模式以 X = 0 分开，三角面不能跨中面。左右文件可分别选择单位、向上轴、翻转、偏航和位移。自动对齐只提供初值，务必用装配尺寸核对。
- 每份文件不超过 8 MiB 和 50,000 个三角面。支持二进制或 ASCII STL，以及三角面或平面凸四边形 OBJ。请优先使用封闭、不自交、法向一致的三角网格。边配对检查不能排除所有实体错误。模型的轴向、安装点、单位均需人工确认。
- 页面内的文件、照片和相机帧只在本机浏览器处理。摄像头需要浏览器授权，建议使用 HTTPS 或 localhost。保存的项目 JSON 含当前配置，选中自定义模型时还含转换后的左右网格。报告 JSON 只含配置、几何摘要、判断和当前对比数据。导出前留意模型与参数的保密性。页面不向电机发指令。

## Assumptions and equations

V3 screens one upright, stationary workpiece between two independently controlled rotary fingers. The fingers rotate about parallel vertical shafts, follow a synchronized path, and stop at their respective first contacts. The actuator bodies and links in the preview are illustrative. V1 and V2 recorded experiments have a separate data path.

- **Camera** — The optical axis is normal to the table. A square-pixel pinhole model gives mm per pixel as `2 (H − h) tan(HFOV / 2) / widthPx` on the top face. The rotated footprint checks cropping. The actual short side, diameter or distance across flats determines sampling. Estimated error equals pixel error times mm per pixel. Suggested resolution preserves the exact current aspect ratio. A fixed lens in the swept bounds of the workpiece triggers review. Verify housings, occlusions, optics, distortion, autofocus and detector performance separately.
- **Geometry** — Clip mesh triangles to the part's height. Solve for first contact along each angular sweep against the circle or polygon. Test whether the two sets of first-contact heights intersect. Check table intrusion, closure reserve and finger interference. Interference between fingers uses steps of at most 0.5° with a computation limit. Thin features can be missed. A gap below 0.2° from the closing stop, an open mesh or an incomplete interference test requires review. Check brackets, fasteners and the surrounding workspace separately.
- **Forces** — In N, available force on each side is approximated by `10 η τ / r` with working torque in N·cm, efficiency as a fraction and full contact radius in mm. Use the weaker drive. With minimum alignment cosine `b` between the contact chord and the respective object normals, use `μv = sqrt((1 + μ²)b² − 1)`. Corners use a bisector. Negative radicands, off-centre contact lines or incompatible contact heights call for review. For a lift, require `S max(Fmin, m ((g + ay) / (2 μv) + ax))` per side in SI units. For grip only use `S Fmin`. The mass ceiling inverts this force calculation. It excludes carriage capacity, drive heating, part damage and dynamic stability.
- **Time** — One image frame, closing, lift, horizontal motion, lowering and opening are counted as applicable. The trajectory uses `10u³ − 15u⁴ + 6u⁵`. A stroke of length d takes at least `max(1.875 d / vmax, sqrt((10 / sqrt(3)) d / amax))`. For an angular stroke in degrees the minimum loaded speed is `1.875 Δθ / (6 T)` rpm, where T is the remaining time for a single closure after image capture, external moves and any matching reopening. The model excludes computational latency, motor acceleration limits, settling, dwell and the return to the next pickup.
- **Interpretation** — Passing means the configured nominal checks passed. The preview prescribes the motion. It does not solve frictional dynamics, test a controller, detect an object in the scene, or establish reliable hardware operation. Bench trials should independently check clearance, torque under load, actual position error, slip and repeatability.

## Reproduce

From the repository root use Node 22+ and run the following commands.

```sh
npm ci
npm run build
npm test
python3 -m http.server 4173 --bind 127.0.0.1 -d dist/site
```

Open [the local bench](http://127.0.0.1:4173/system.html?lang=zh). The standalone `dist/system.html` can also run offline. For the optional browser test use `npm install --no-save --package-lock=false playwright`, `npx playwright install chromium` and `node Tests/system.cjs`. Run `node Tests/system-finder.cjs` for the V3.1 search and measurement workflow. It includes a cancelled search, browsers without workers and stale result invalidation. The original test loads the deployable HTML and exercises input validation, calibration from synthetic imagery, STL and project round trips, both comparison tables, downloads, printing, mobile layouts, WebGL and 2D mode.
