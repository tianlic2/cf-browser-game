# 暗潮行动 · 霜林遗宫

公开版提供团队竞技。大厅可调整电脑人数、难度和背包。东侧藏书楼通向主殿上层，西侧钟楼下的沉水石窟通向地宫。下行至岔口，一路抵达二层回廊，另一路经过秘库，从西侧进入地宫大厅。

主殿以青绿山水屏风为中心，院内有四足方鼎、残墙和断柱。地宫内有双龙宝座、出征浮雕和档案库。子弹击中铜钟时会激起钟声，击中后室的机关柜时柜体会转动。屏风、宝座和方鼎使用实体遮挡。

[钟楼晨光](assets/ui/field/palace-boot.webp)、[行宫侦察](assets/ui/field/palace-lobby.webp)、[双龙宝座](assets/ui/field/palace-load.webp)、[地图海报](assets/map-posters/ruins.jpg)、[双龙漆雕](assets/lingyin/palace-dragons.webp)、[青铜纹饰](assets/lingyin/palace-bronze.webp)、[出征图](assets/lingyin/palace-procession.webp)、[梁枋彩画](assets/lingyin/palace-polychrome.webp)与[屏风画](assets/lingyin/palace-landscape.webp)由图像生成工具绘制。庭院海报用于战场简报，同时作为进图时的备用背景。庭院石板仅保留湿润色差和粗糙高光。地宫保留柔化的灯火倒影。主殿根据屋瓦、斗拱、门窗和柱础的实际位置计算遮蔽，殿内的光尘随屋顶和窗格透光分布。建筑表面与环境贴图来源见[素材说明](assets/classic/CREDITS.md)。

使用 Node.js 22.18 或更新版本运行 `npm test`。按[构建说明](ORIGINAL_BUILD.md)准备浏览器后，运行 `node tools/test_ruins_routes_browser.mjs` 检查出生点连通性、双向行走、脚下支撑、机关柜、铜钟和水面反应。运行 `node tools/test_public_deploy_browser.mjs` 检查从首次昵称到团队竞技的完整流程。

公开包依据 tools/field_files.txt 构建。资源校验值见 tools/field_media.json。历史目录名保留用于共用环境贴图，完整地图清单见 [public-release.json](public-release.json)。
