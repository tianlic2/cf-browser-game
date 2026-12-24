# 暗潮行动 · 公开版地图

## 烟雨水巷 · 团队竞技

按已确认的 96 × 62 米战术图搭建，东西两岸按中心旋转对称。加载图和门窗图集来自本项目生成的概念美术。本图专用的灰泥、青砖、旧木、花岗岩、石板与植物图集由 ImageGen 生成，基于亮度与接缝估算法线和粗糙度。瓦面、灯纸和天空复用项目素材。柳枝、船、灯笼、石栏、民居和转角回廊由代码构建。雨声与岸边水声采用两段独立的 Sound 环境音，随所在岸边、朝向与屋檐遮蔽调整。陶罐碎裂在罐体位置发声。

场景在加载时捕获半浮点环境立方图并预过滤。仅河面保留降采样平面反射。所有画质下石板路均无场景倒影和反射缓存。石缝、干湿分布、檐下遮蔽和雨滴控制表面粗糙度与法线。根据每层灯笼的位置预先建立邻近灯光表，逐帧计算当前视角下木石表面的暖色高光。天气、辉光和透明粒子不写入独立运动矢量。画质会根据帧时间调整，兼容模式跳过 HDR 后处理。可运行 `node tools/test_canal_browser.mjs` 检查进图、双向过桥、双方寻路与计分、渲染阶段、返回大厅。设置 `CASES=recovery` 可测兼容模式。

## 黑色城镇 · 新版街区

根据项目用户提供的城镇文件重建。沿用项目每单位 0.03048 米的比例、通道轮廓、高差、出生位置、碰撞体与九块安放区。建筑细部、材质与环境遮蔽重新制作。公开包包含派生的空间数据和遮蔽场，不包含原始 BSP、原三角形缓存、贴图、旧光照或导入器。不代表已取得原地图的再分发授权。

运行 `node tools/test_demolition_browser.mjs` 检查黑色城镇的开局、换图、路线与安放操作。重建数据用 `python3 tools/build_old_quarter.py <项目转换目录> <用户提供的地图文件>`，依赖 NumPy、Shapely 2 和 embreex。

墙面、街道、木箱与门窗采用 Rob Tuytel 在 Poly Haven 发布的 [CC0 材质](https://polyhaven.com/license)，包括 [Rough Wood](https://polyhaven.com/a/rough_wood)、[Wood Planks Dirt](https://polyhaven.com/a/wood_planks_dirt)、[Rough Plaster Brick 04](https://polyhaven.com/a/rough_plaster_brick_04)、[Red Bricks 04](https://polyhaven.com/a/red_bricks_04)、[Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08)。使用压缩的颜色、法线与粗糙度贴图。海报截自新版 A 区。

调整建筑或货箱细节后，运行 `python3 tools/bake_quarter.py` 重新生成接触遮蔽贴图，需 Node.js 24、NumPy、mapbox-earcut 和 embreex。运行 `node tools/test_squad_minimap_browser.mjs` 检查单人开局、队友阵亡、装置掉落与拾取、换边和两图小地图。

## 霜林遗宫

霜林遗宫提供团队竞技。大厅可调整电脑人数、难度和背包。东侧藏书楼通向主殿上层，西侧钟楼下的沉水石窟通向地宫。下行至岔口，一路抵达二层回廊，另一路经过秘库，从西侧进入地宫大厅。

主殿以青绿山水屏风为中心，院内有四足方鼎、残墙和断柱。地宫内有双龙宝座、出征浮雕和档案库。子弹击中铜钟时会激起钟声，击中后室的机关柜时柜体会转动。屏风、宝座和方鼎使用实体遮挡。

[钟楼晨光](assets/ui/field/palace-boot.webp)、[行宫侦察](assets/ui/field/palace-lobby.webp)、[双龙宝座](assets/ui/field/palace-load.webp)、[地图海报](assets/map-posters/ruins.jpg)、[双龙漆雕](assets/lingyin/palace-dragons.webp)、[青铜纹饰](assets/lingyin/palace-bronze.webp)、[出征图](assets/lingyin/palace-procession.webp)、[梁枋彩画](assets/lingyin/palace-polychrome.webp)与[屏风画](assets/lingyin/palace-landscape.webp)由图像生成工具绘制。庭院海报用于战场简报，同时作为进图时的备用背景。庭院石板仅保留湿润色差和粗糙高光。地宫保留柔化的灯火倒影。主殿根据屋瓦、斗拱、门窗和柱础的实际位置计算遮蔽，殿内的光尘随屋顶和窗格透光分布。建筑表面与环境贴图来源见[素材说明](assets/classic/CREDITS.md)。

使用 Node.js 22.18 或更新版本运行 `npm test`。按[构建说明](ORIGINAL_BUILD.md)准备浏览器后，运行 `node tools/test_ruins_routes_browser.mjs` 检查出生点连通性、双向行走、脚下支撑、机关柜、铜钟和水面反应。运行 `node tools/test_public_deploy_browser.mjs` 检查从首次昵称到团队竞技的完整流程。

公开包依据 tools/field_files.txt 构建。资源校验值见 tools/field_media.json。历史目录名保留用于共用环境贴图，完整地图清单见 [public-release.json](public-release.json)。
