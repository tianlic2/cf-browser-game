# 暗潮行动 · 霜林荒寺

公开版只有团队竞技。大厅内调整电脑人数、难度和背包，点击「开始游戏」后载入场景。穿过山门到达主殿，东侧藏经楼通往上层回廊，西侧钟楼下方的沉水石窟连通地下宫殿和舍利室。

全图 87 尊佛像各有独立护罩。平时看不见护罩，弹道、近战和爆炸伤害仍会被挡住。命中时，金色莲纹从接触点展开，伴随钟声。最后一次受击后，护罩保持 1.2 秒，再用 0.8 秒淡出。人物通行不受影响。

可运行 `node tools/test_ruins_ward_layout.mjs` 和 `node tools/test_ruins_wards.mjs` 检查覆盖范围和拦截判定。按照[构建说明](ORIGINAL_BUILD.md)准备浏览器后，运行 `node tools/test_ruins_wards_browser.mjs` 检查六个机位的显隐、近战与手雷拦截，以及重新开局时的清理。

- 主殿坐像、卧佛及展示坐像的[地图海报](assets/map-posters/ruins.jpg)使用或展示了 Scan the World 的 [Clay Seated Buddha at The British Museum, London](https://zenodo.org/records/21377428) 衍生作品，按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 署名、非商业使用、相同方式共享。详见[原始许可](assets/lingyin/BUDDHA-SCAN-LICENSE.md)、[坐像改动](assets/lingyin/hall-preview/ruins-icon.md)和[卧佛改动](assets/lingyin/hall-preview/ruins-nirvana.md)。
- [霜林荒寺加载插画](assets/ui/field/ruins-dawn.webp)以本地图海报为参考，通过图像生成重新绘制殿宇、坐像、晨雾和雨后庭院，沿用上述署名及 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 许可。
- [地宫主佛](assets/lingyin/hall-preview/ruins-palace.md)为独立建模。运行时使用分级几何、分区可见性和静态碰撞索引。
- 使用 Node.js 22.18 或更新版本，运行 `node tools/test_ruins_rendering.mjs`、`node tools/test_ruins_nirvana.mjs` 和 `node tools/test_ruins_palace_icon.mjs` 检查可见性、射线与造像。

公开包依据 tools/field_files.txt 构建。资源校验值见 tools/field_media.json。历史目录名仅用于保存共用的几何索引、环境贴图及造像，完整地图清单见 [public-release.json](public-release.json)。
