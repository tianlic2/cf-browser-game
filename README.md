# 暗潮行动 · UNDERTOW

[在线游玩](https://tianlic2.github.io/cf-browser-game/) · [自制公开版说明](ORIGINAL_BUILD.md) · [地图更新记录](PUBLIC_RELEASE.md)

## 霜林荒寺 · 团队竞技

在深秋山寺与电脑队伍交战。穿过庭院和藏经楼，沿西侧钟楼石阶下行，沉水石窟深处藏着地下宫殿。佛像受击时会显现金色护盾，挡下枪弹、近战和爆炸伤害。

进入大厅，设置电脑人数和难度，在「我的仓库」查看背包，然后点击「开始游戏」。先达到 40 击杀的一方获胜。10 分钟结束时，比分领先的一方获胜。昵称和配装保存在当前浏览器中。

![霜林荒寺](assets/map-posters/ruins.jpg)

## 操作

| 按键 | 动作 | 按键 | 动作 |
| --- | --- | --- | --- |
| `W` `A` `S` `D` | 移动（默认奔跑） | `R` | 换弹 |
| `Shift` | 静步潜行（无声） | `1` `2` `3` | 主武器 / 副武器 / 当前背包近战武器 |
| `Ctrl` | 按住下蹲 | `4` | 投掷物循环（手雷 → 闪光弹 → 烟雾弹） |
| `Space` | 跳跃（支持连跳） | `Q` | 切回上一把武器（与当前武器往返切换） |
| 鼠标左键 | 开火，投掷物按住拉环、松开投出 | `G` | 丢弃手上的主武器 / 副武器 |
| 鼠标右键 / `V` | 巴雷特两级变倍开镜，近战重击（`V` 只负责开镜） | `B` | 背包面板 |
| `+` / `-` | 增减敌人数量 | `Tab` | 战绩面板 |
| `Enter` | 聊天发言 | `Esc` | 打开游戏菜单 |

## 本机运行

在仓库根目录运行 `python3 -m http.server 8017 --bind 127.0.0.1`，然后访问[本机首页](http://127.0.0.1:8017/)。游玩无需安装 npm 依赖。请使用支持 WebGL 2 的桌面浏览器。

[地图与素材说明](PUBLIC_RELEASE.md) · [自制模型、声音与测试](ORIGINAL_BUILD.md)

连杀播报选自 VoiceBosch 的 [WARLORD](https://voicebosch.itch.io/warlord-announcer-audio-pack)，经剪辑、均衡与电平调整，改编录音按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享。手雷喊话、受击与爆炸录音及制作说明见[声音署名](audio/original/README.md)。

- 主殿坐像、卧佛及展示坐像的[地图海报](assets/map-posters/ruins.jpg)使用或展示了 Scan the World 的 [Clay Seated Buddha at The British Museum, London](https://zenodo.org/records/21377428) 衍生作品，按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 署名、非商业使用、相同方式共享。详见[原始许可](assets/lingyin/BUDDHA-SCAN-LICENSE.md)、[坐像改动](assets/lingyin/hall-preview/ruins-icon.md)和[卧佛改动](assets/lingyin/hall-preview/ruins-nirvana.md)。
- [地宫主佛](assets/lingyin/hall-preview/ruins-palace.md)为独立建模。运行时使用分级几何、分区可见性和静态碰撞索引。
