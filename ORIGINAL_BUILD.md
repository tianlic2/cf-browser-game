# 暗潮行动 · UNDERTOW 自制公开版

《暗潮行动》公开版包括霜林遗宫与烟雨水巷团队竞技以及黑色城镇爆破模式。游戏仍使用原有昵称、背包与设置存储键。

## 第一人称握持与动作

AK 和巴雷特的右手离开握把后从侧面接拉柄。M4A1 左手沿护木下方绕行，沙鹰左手沿握把外侧托住匣底，再跨过套筒。每根手指沿中心线转动，指节保持截面宽度。动作只在手势变化时更新，接触检测留在离线测试里。切枪和换弹的总时长、声音时点及战斗规则保留。

用 `node tools/test_field_contacts.mjs` 检查手套与机匣、弹匣和活动件的接触。按三轴的最小退出距离估计顶点重叠，并检查握持位置、手指截面积、接缝和中断。采样不能排除所有面与面相交，也不涵盖皮肤附加装饰。

## 第二轮动作与模型

普通切换在原切枪时长中划出约 0.10 到 0.16 秒收起旧武器。出枪阶段按 R 会记住一次换弹请求，连续换到其他武器时清除。换弹中途切走不补弹，弹匣与手从当前姿态一起落下。空仓时旧匣顶部没有铜弹。切枪、枪机、换弹声的事件参数见 scripts/field_timing.js。

四把枪分别适配机匣、握点、弹匣和拉柄。新旧匣在画面下方共用显示网格。机件由视模骨架的局部变换驱动，不模拟弹匣落地。掉落模型沿用第一轮自制资产。

## 巡卫角色

角色使用自制的蒙皮网格、装备和步态。蓝色袖标标识队友，敌人佩戴橙红袖标。服装、硬壳和护目镜共享程序生成的纹理。每名角色近景约 4.5 万个三角形，远景按相机距离和视野角度省略小零件，命中测试始终使用完整网格。

用 `node tools/test_sentinel_rig.mjs` 检查步态落脚、转身、瞄准和倒地，用 `node tools/test_sentinel_magazine.mjs` 检查武器握点、枪口和弹匣对位。

## 本机运行

在本目录使用 `python3 -m http.server 8017 --bind 127.0.0.1` 后访问 [本机首页](http://127.0.0.1:8017/)。双击 HTML 不会启动 ES 模块。单机无需安装 npm 包。按 B 打开背包，数字键 1 至 4 切换武器，R 换弹，G 丢枪。

- 1 至 3 号分别为 AK、M4A1 和重狙。副武器为沙鹰，近战为巡卫战斧。
- 4 至 8 号依次为帝冕 M4A1、永夜 AK、极光 M4A1、雷霆 M4A1、帝冕重狙。配同系沙鹰、战斧。

## 可维护的源文件

| 组件 | 实现 |
|---|---|
| 角色 | scripts/sentinel_uniform.js、enemy_model.js、npc_gait.js、fox_idle.js。fox_soldier.js 仅保留调用接口。|
| 视模和世界模型 | scripts/original_forging.js、original_grain.js、original_armory.js、field_hands.js、field_gloves.js。手部在本项目 HBR-7 手套的建模代码上重新适配。|
| 皮肤和卡面 | scripts/editions、tools/field_studio.js。运行 `node tools/render_field_studio.mjs ../studio` 在新目录生成 13 张卡和封面。|
| 角色、枪械与环境音 | [音库配方与录音许可](audio/original/README.md) 和 scripts/original_audio_bank.js。|
| UI | tools/build_field_insignia.py 生成矢量徽章，tools/build_field_type.py 以 FontTools 封装自绘字形。中文仍由系统字体显示。|
| 游戏反馈 | tools/bake_impact_marks.mjs 生成弹痕。 |

## 复查与构建

使用 Node 22.18 或更新版本和 Python 3.9 或更新版本。浏览器测试需要 Chrome，并将 CF_PLAYWRIGHT 环境变量指向 playwright-core/index.mjs 的绝对路径。

```sh
node tools/test_public_deploy_boundary.mjs
node tools/test_original_armory.mjs
node tools/test_field_hands.mjs
node tools/test_field_contacts.mjs
node tools/test_field_audio_timing.mjs
node tools/test_field_acoustics.mjs
node tools/test_field_motion_browser.mjs . ../motion-frames
node tools/test_sentinel_rig.mjs
node tools/test_sentinel_magazine.mjs
node tools/test_public_deploy_browser.mjs
CF_PUBLIC_ROOT="$PWD" node tools/test_public_editions_browser.mjs
node tools/test_enemy_tracer_visibility_browser.mjs
node tools/test_original_audio_browser.mjs ../audio-checks.json
python3 tools/prepare_public_release.py
```

## 素材来源

三张地图的部分纹理和环境贴图含外部来源。请查阅[地图说明](PUBLIC_RELEASE.md)和[共用纹理来源](assets/classic/CREDITS.md)。历史开发记录包含其他版本的信息。

## 大厅与界面

启动页与昵称页共用钟楼晨光，大厅展示主殿前的行动员，进图时展示地宫双龙宝座。大厅展示遗宫简报，底部可查看成员与房间消息，进入对局时显示实际加载进度。

主要入口为 index.html、scripts/operations.js、styles/operations.css、styles/ops-armory.css 和 styles/ops-match.css。浏览器界面测试在 tools/test_operations_browser.mjs，测试环境需提供 Playwright Core 和 Chrome。可通过 CF_PLAYWRIGHT 指定本机 Playwright Core 入口。
