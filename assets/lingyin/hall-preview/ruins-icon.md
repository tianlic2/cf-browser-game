# 霜林荒寺 · 主殿坐像

本地文件 `ruins-icon.glb` 为非商业用途的衍生作品，按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 同方式共享。

- 原作来自 Scan the World 的 [Clay Seated Buddha at The British Museum, London](https://zenodo.org/records/21377428)，扫描件授权说明见 [BUDDHA-SCAN-LICENSE.md](../BUDDHA-SCAN-LICENSE.md)。
- 使用本地 `buddha-clay-scan.glb` 的躯干、手与衣褶。颈部以上重新造型，沿用项目 `lotus_buddha_face.ts` 的曲面，重作耳廓、发髻与螺发。面部设计为艺术重构，不代表原作的考古复原。
- 以米为单位，正面为 +Z。构建脚本烘焙了环境与破损屋顶方向的遮蔽、局部曲率与表面分区。三档几何共用同一材质，供游戏按画面尺寸选用。
- 在仓库根目录运行 `node tools/build_ruins_icon.mjs` 可从原始高模重新生成。使用 Node 22.18 以上版本及本地 lingyin-map 依赖。
