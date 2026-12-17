# 霜林荒寺 · 沉水石窟卧佛

本地模型 `ruins-nirvana.glb` 沿用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 非商业、相同方式共享许可。

- 头部取自项目[主殿坐像](ruins-icon.md)中重塑的面部、耳廓和螺发，调整比例与朝向，重新计算卧姿的遮蔽。坐像原始素材来自 Scan the World 的 [Clay Seated Buddha at The British Museum, London](https://zenodo.org/records/21377428)，详见[来源与许可](../BUDDHA-SCAN-LICENSE.md)。
- 躯干、衣褶、手和足均按石窟的空间重新设计。造型为游戏原创演绎，没有使用整尊卧佛扫描数据。模型以米为单位，+Y 向上、+X 朝向水池。
- 三档网格的 `_VISIBILITY` 存放环境可见度、天井方向可见度和曲率，`_CARVING` 存放衣料、螺发、衣缘残彩和局部明度。中档网格同时用于命中检测、生成水面倒影和石座接触阴影。
- `ruins-marl.png` 是程序生成的可平铺线性数据纹理。三通道分别控制表面起伏、矿物颗粒和受潮分布。

使用 Node.js 22.18 及以上和已有的 `lingyin-map` 依赖，从仓库根目录执行下列命令。构建卧佛需要本目录已有的 `ruins-icon.glb`。

```sh
node tools/build_ruins_marl.mjs
node tools/build_ruins_nirvana.mjs
```
