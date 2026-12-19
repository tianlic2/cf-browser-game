> **当前版本请先看 [巡卫自制公开版](ORIGINAL_BUILD.md)。** 公开版已更新角色、动作、武器和声音。下方保留旧版本档案，涉及导入资源、打包和测试的旧说明不适用于当前版本。

# 霜林荒寺

在房间的团队竞技、训练模式或浏览模式中选择「霜林荒寺」。穿过山门到达主殿，东侧藏经楼通往上层回廊，西侧钟楼下方的沉水石窟连通地下宫殿和舍利室。选择地图后加载海报，进入对局时再加载场景和造像。

全图 87 尊佛像各有独立护罩。平时看不见护罩，弹道、近战和爆炸伤害仍会被挡住。命中时，金色莲纹从接触点展开，伴随钟声。最后一次受击后，护罩保持 1.2 秒，再用 0.8 秒淡出。人物通行不受影响。

可运行 `node tools/test_ruins_ward_layout.mjs` 和 `node tools/test_ruins_wards.mjs` 检查覆盖范围和拦截判定。安装下文所列浏览器依赖后，运行 `node tools/test_ruins_wards_browser.mjs` 检查六个机位的显隐、近战与手雷拦截，以及换图清理。

- 主殿坐像、卧佛及展示坐像的[地图海报](assets/map-posters/ruins.jpg)使用或展示了 Scan the World 的 [Clay Seated Buddha at The British Museum, London](https://zenodo.org/records/21377428) 衍生作品，按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 署名、非商业使用、相同方式共享。详见[原始许可](assets/lingyin/BUDDHA-SCAN-LICENSE.md)、[坐像改动](assets/lingyin/hall-preview/ruins-icon.md)和[卧佛改动](assets/lingyin/hall-preview/ruins-nirvana.md)。
- [地宫主佛](assets/lingyin/hall-preview/ruins-palace.md)为独立建模。运行时使用分级几何、分区可见性和静态碰撞索引。
- 使用 Node.js 22.18 或更新版本，运行 `node tools/test_ruins_rendering.mjs`、`node tools/test_ruins_nirvana.mjs` 和 `node tools/test_ruins_palace_icon.mjs` 检查可见性、射线与造像。安装 Chrome 并执行 `npm ci --prefix lingyin-map` 后，运行 `node tools/test_ruins_routes_browser.mjs` 检查双向通行和场景互动。

# 运输船 · 璇海中庭与潮汐剧院

从右舷救生艇旁的楼梯，或从月池附近的下层货舱进入船内。首层可探访中庭、套房、藏书馆和剧院。沿双梯上二楼，可以前往剧院包厢。继续走花园楼梯，三楼能俯瞰舞台。一楼和三楼的内窗可以双向看见对面的房间，进入剧院请走两侧门洞。

新增区域采用程序化几何、局部反射和预计算光照。修改室内几何后，在项目根目录用 Node.js 22 及 C++17 编译器运行 `node tools/bake_xuanhai.mjs 3` 重建图集，再运行 `node tools/test_xuanhai_light.mjs` 检查图集与 13 扇内窗的双向视野。公开版沿用原有出生点和背包。

# 运输船扩建 · 深海科考航次

原中路和出生点保留，甲板两端现相距 148 米。出生舱后墙的 FLIGHT DECK 通往搜救直升机，DIVE DECK 通往深潜器回收区。沿橙色救生艇一侧的外廊寻找 MOON POOL 标牌，可由长梯进入月池，穿过底层货舱再回中路。两端观察台都有上下两层路线。直升机和深潜器是固定场景模型。

地图沿用原有公开素材。新增结构由场景脚本构建，包含实体碰撞、NPC 巡逻、雷达布局、湿甲板反射和舱内照明。通过 `CF_PUBLIC_ROOT` 指定公开包后可运行 `node tools/test_transport_refit_browser.mjs --rays --switch` 检查双向通行、光追和换图。省略 `--rays` 测试平面反射。

# 2026-12-13 GitHub Pages 皮肤更新

公开版沿用现有模型、动作与音频资源。前三个背包保留原配置，4 至 8 号背包新增以下默认套装。首次进入对局且尚未行动时在出生区按 B 和背包编号选择，也可在大厅分别更换各槽位。

| 背包 | 系列 | 主武器 | 副武器 | 近战 |
| --- | --- | --- | --- | --- |
| 4 | 帝冕 | M4A1 | 沙鹰 | 凤凰斧 |
| 5 | 永夜 | AK-47 | 沙鹰 | 凤凰斧 |
| 6 | 极光 | M4A1 | 沙鹰 | 凤凰斧 |
| 7 | 雷霆 | M4A1 | 沙鹰 | 凤凰斧 |
| 8 | 帝冕 | 巴雷特 | 沙鹰 | 凤凰斧 |

四个系列共 13 个独立外观。M4A1、AK、巴雷特、沙鹰和凤凰斧沿用公开版骨骼与动作。第一人称和掉落物按各自的模型坐标共享 `scripts/editions/engraving.js` 绘制的镶嵌纹样。公开包继续排除本地专用模型和相关贴图、音频。

仓库、B 键背包及战斗图标使用 `assets/edition-cards/` 的透明 WebP。改过外观后，将 `CF_PUBLIC_ROOT` 指向独立的公开包目录，使用 `CF_RENDER_CARDS=1 CF_EDITION_OUT=artifacts/edition-cards node tools/test_public_editions_browser.mjs` 按实机网格重新出图。复核 13 张 WebP 后只复制这些图片到资源目录，重新打包，再用 `node tools/test_public_editions_browser.mjs` 检查背包、实机外观、掉落回收和近战击杀效果。

# 2026-11-17 轻量公开版验收

## 2026-11-24 运输船画面升级（已撤除外部建筑）

按用户最新要求，新增的船外港区建筑、吊机、堆场、码头、蒸汽及护舷全部移除，反射代理也不保留它们。保留运输船自身的湿甲板/海面缓存反射、干湿区别、光照与原创功能标牌；原有海浪、滴水、海鸥与实战规则保持。

撤除后重新验证正式公开包：五机位、反射差异、干舱保护、渲染状态恢复、真实移动/射击/换弹和切换地图。此前包含港区的截图和性能数字不再代表当前版本；当前数据见 `TRANSPORT_VISUAL_REPORT.md`。没有新增下载模型或图像。

## 2026-11-23 运输船近景模型细化

木箱板缝与板边、钢护角和钉头、设备柜门折边与百叶、检修盖卷边与提手凹槽改为实际几何。护角复用原有磨损图集，保留木箱标识。柜面与木材降低过强微法线；集装箱角件近处有真实孔口和内壁，远处按 14/18m 滞回使用简化轮廓。

独立公开包 Chrome 1280×720/DPR1：木箱/柜面/航道/检修盖近景约 51.0–56.2 万三角面、105–133 次世界绘制；正式移动、射击和换弹机位为约 52.0 万面、139 calls/帧，采样 1.5 秒内 90 帧。该数据代表本机测试，不能外推所有硬件。新增结构合批，未增加图像下载、实时光源或后处理；已有共享贴图数量仍较多。

`test_transport_precision_browser.mjs` 验证角件孔口/实体边缘、远近分级、有限网格、原碰撞数量和真实输入，截图、视频、报告在 `/private/tmp/cf-transport-precision/after/`。`test_wood_penetration.mjs` 通过。材质与近景结构从平面纹理推进到真实结构，但原版地图布局、远景与部分旧表面的制作精度仍有提升空间；本轮不宣称整款游戏已达到商业 3A 规格。

## 2026-11-23 运输船环境动态

新增三组有实际几何起伏、深水色散与解析法线的海浪；甲板积水涟漪直接作用于湿钢材质，舱内与干燥边界不添加涟漪。42 处檐口滴水使用正式凸刷查询校准起止面，9 只原创海鸥交替滑翔/拍翼，松弛绑带增加阵风反馈。

只新增两个环境绘制批次，海面沿用原批次和贴图；不新增下载素材、实时光源、后处理、可通行障碍或镜头摆动。本机无头 Chrome、1280×720/DPR1 的初步正式游玩测量为 149–152 calls/帧、约 30.7 万三角面/帧；基线约 148 calls、28.3 万面，出生点不同会造成少量可见性差异。既有贴图与角色资源数量较多，本轮没有重新评定整款游戏的 3A 级别或低端设备帧率。

`node tools/test_transport_dynamics_browser.mjs` 在独立公开包验证动态、真实键盘移动、开火/换弹与错误采集，输出 `/private/tmp/cf-transport-dynamics/after/` 下的截图、游玩视频与报告。重点检查 GPU 海水像素随时间变化、滴水真实接地，以及地图保持 754 个碰撞体、54 个弹道障碍。

## 敌人弹道与掠过声

敌人使用高速细亮迹，取消运输船粗亮尾与烟尾。近失弹按截断后的真实射线、耳朵高度、距离和传播延时触发，地图墙面与技能屏障阻断隔墙掠过声；撞墙效果在视觉弹道抵达后播放。六段近身掠过音效共 49,944 字节，采用 Sinclair Gurny 和 Ryan Quinn 的 [C3GD 户外实弹录音](https://doi.org/10.5281/zenodo.22286299)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。保留原速，经过剪辑、均衡和淡出。耳边的移动由游戏依据弹道模拟。[来源和重建方法](audio/impacts/flyby/CREDITS.md)

运行 `node tools/test_enemy_ballistics.mjs` 检查弹道和声音传播时间。安装浏览器依赖后，运行 `node tools/test_flyby_mix_browser.mjs` 渲染立体声，运行 `node tools/test_enemy_flyby_browser.mjs transport,ruins` 验证 NPC 射偏、墙体遮挡和声音回收。近失弹最多占用 6 个声音节点，触发间隔至少 75 毫秒。

GitHub Pages 公开版保留 AK、M4、巴雷特三个主武器背包、沙鹰、凤凰斧与投掷物；HBR-7、炫金雷神、屠龙、额外模型皮肤及本地导入只留在本机。

发布前从独立目录以 GitHub Pages 项目路径验收，没有借用本地完整资源目录。

| 地图 | 绘制调用/帧 | 三角面/帧 | 键盘移动距离 | 页面/资源错误 |
|---|---:|---:|---:|---:|
| 运输船 | 152 | 284831 | 3.90m | 0 |
| 黑色城镇 | 147 | 118585 | 5.31m | 0 |
| 灵隐寺（浏览） | 250 | 916106 | 2.84m | 0 |

1280×720、DPR 1、本机无头 Chrome 测量；这些数据不代表所有设备帧率。战斗地图通过鼠标开火、R 换弹、1/2 切枪；三张地图均通过首次昵称、开始按钮与地图按需加载。浏览器鼠标锁定由验收环境模拟，移动与战斗仍使用正式输入和游戏循环。

复杂枪械资源与 HBR-7 几何代码请求为零；公开资源实际 Git 树检查、武器预载边界、Fox 发布资源检查及 JS 语法检查通过。地图进入时才加载，未加入全地图启动预载。

复现：`python3 tools/prepare_public_release.py /private/tmp/cf-public-release`，随后 `node tools/test_public_release_browser.mjs`。截图及机器报告输出到 `/private/tmp/cf-public-evidence/`。

## 普通武器替换

公开版第二背包现使用 M4A1（普通，30 发），三个背包均配沙漠之鹰（普通，7 发）。两把使用各自原生手部骨骼、出枪/开火/换弹片段、世界模型与原事件录音；旧 M4A1-C/赛事沙鹰不再预载和打包。本地完整武器库保留。

`node tools/test_public_ordinary_browser.mjs` 已验证按键换背包/切枪、两枪各射一发、完整换弹恢复、手部骨骼变化，以及各条出枪/换弹/开火声音均已解码和实际触发。无页面/资源错误，无其他本地枪械请求。

## Z 飞行技能

Z 开关带实体碰撞的飞行；WASD 按镜头方向移动，空格上升，Ctrl 下降，Shift 从 6m/s 加速到 16m/s。关闭后在当前位置下落。技能设置与单人模式限制不变，X/C 不变。

`node tools/test_player_flight_browser.mjs` 在运输船与黑色城镇验证悬停、升降、快飞和实际地图墙体/顶棚/平台阻挡，另检查飞行射击、菜单悬停、关闭下落与设置关闭清理。
