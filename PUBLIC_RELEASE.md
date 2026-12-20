# 暗潮行动 · 公开版地图

## 黑色城镇 · 新版街区

根据项目用户提供的城镇文件重建。沿用项目每单位 0.03048 米的比例、通道轮廓、高差、出生位置、碰撞体与九块安放区。建筑细部、材质与环境遮蔽重新制作。公开包包含派生的空间数据和遮蔽场，不包含原始 BSP、原三角形缓存、贴图、旧光照或导入器。不代表已取得原地图的再分发授权。

运行 `node tools/test_demolition_browser.mjs` 检查两张爆破地图的开局、换图、路线与安放操作。重建数据用 `python3 tools/build_old_quarter.py <项目转换目录> <用户提供的地图文件>`，依赖 NumPy、Shapely 2 和 embreex。

## 赤沙港

原创的 68 × 64 米港城战场，西侧仓院、中央钟楼和东侧廊街连接两处目标。公开版沿用背包装备，爆破模式关闭技能和空投。海报以及灰泥、石砖、木材和地面纹理由图像生成工具绘制，建筑和场景由程序建模。复用运输船的静态射线索引、天空环境和公开版合批工具。

运行 `node tools/test_demolition_browser.mjs` 检查回合状态、目标交互、阵亡观战、电脑拾取安装、换边、结算与两张地图切换。

## 霜林遗宫

霜林遗宫提供团队竞技。大厅可调整电脑人数、难度和背包。东侧藏书楼通向主殿上层，西侧钟楼下的沉水石窟通向地宫。下行至岔口，一路抵达二层回廊，另一路经过秘库，从西侧进入地宫大厅。

主殿以青绿山水屏风为中心，院内有四足方鼎、残墙和断柱。地宫内有双龙宝座、出征浮雕和档案库。子弹击中铜钟时会激起钟声，击中后室的机关柜时柜体会转动。屏风、宝座和方鼎使用实体遮挡。

[钟楼晨光](assets/ui/field/palace-boot.webp)、[行宫侦察](assets/ui/field/palace-lobby.webp)、[双龙宝座](assets/ui/field/palace-load.webp)、[地图海报](assets/map-posters/ruins.jpg)、[双龙漆雕](assets/lingyin/palace-dragons.webp)、[青铜纹饰](assets/lingyin/palace-bronze.webp)、[出征图](assets/lingyin/palace-procession.webp)、[梁枋彩画](assets/lingyin/palace-polychrome.webp)与[屏风画](assets/lingyin/palace-landscape.webp)由图像生成工具绘制。庭院海报用于战场简报，同时作为进图时的备用背景。庭院石板仅保留湿润色差和粗糙高光。地宫保留柔化的灯火倒影。主殿根据屋瓦、斗拱、门窗和柱础的实际位置计算遮蔽，殿内的光尘随屋顶和窗格透光分布。建筑表面与环境贴图来源见[素材说明](assets/classic/CREDITS.md)。

使用 Node.js 22.18 或更新版本运行 `npm test`。按[构建说明](ORIGINAL_BUILD.md)准备浏览器后，运行 `node tools/test_ruins_routes_browser.mjs` 检查出生点连通性、双向行走、脚下支撑、机关柜、铜钟和水面反应。运行 `node tools/test_public_deploy_browser.mjs` 检查从首次昵称到团队竞技的完整流程。

公开包依据 tools/field_files.txt 构建。资源校验值见 tools/field_media.json。历史目录名保留用于共用环境贴图，完整地图清单见 [public-release.json](public-release.json)。
