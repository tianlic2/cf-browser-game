# 巡卫 · 自制公开版

这是从公开仓库 9d3af27040a483791f29140ab646118e72ee0873 更新而来的巡卫公开版。以浏览器公开房间为范围，保留现有四个地图入口。本轮未替换场景和引擎，亦未将游戏改名。历史记录里的 Fox、原生枪械、原始录音及旧目录仅描述旧版。不可用旧版打包目录覆盖本版。

## 第一人称握持与动作

AK 和巴雷特的右手离开握把后从侧面接拉柄。M4A1 左手沿护木下方绕行，沙鹰左手沿握把外侧托住匣底，再跨过套筒。每根手指沿中心线转动，指节保持截面宽度。动作只在手势变化时更新，接触检测留在离线测试里。切枪和换弹的总时长、声音时点及战斗规则保留。

用 `node tools/test_field_contacts.mjs` 检查手套与机匣、弹匣和活动件的接触。按三轴的最小退出距离估计顶点重叠，并检查握持位置、手指截面积、接缝和中断。采样不能排除所有面与面相交，也不涵盖皮肤附加装饰。

## 第二轮动作与模型

普通切换在原切枪时长中划出约 0.10 到 0.16 秒收起旧武器。出枪阶段按 R 会记住一次换弹请求，连续换到其他武器时清除。换弹中途切走不补弹，弹匣与手从当前姿态一起落下。空仓时旧匣顶部没有铜弹。切枪、枪机、换弹声的事件参数见 scripts/field_timing.js。

四把枪分别适配机匣、握点、弹匣和拉柄。新旧匣在画面下方共用显示网格。机件由视模骨架的局部变换驱动，不模拟弹匣落地。远处 NPC 和掉落模型沿用第一轮自制资产。

## 本机运行

在本目录使用 `python3 -m http.server 8017 --bind 127.0.0.1` 后访问 [本机首页](http://127.0.0.1:8017/)。双击 HTML 不会启动 ES 模块。单机无需安装 npm 包。建议进入训练模式，在出生点按 B 选择 1 至 8 号背包，数字键 1 至 4 切换，R 换弹，G 丢枪。单人启动器不会启动联机服务器。

- 1 至 3 号分别为 AK、M4A1 和重狙。副武器为沙鹰，近战为巡卫战斧。
- 4 至 8 号依次为帝冕 M4A1、永夜 AK、极光 M4A1、雷霆 M4A1、帝冕重狙。配同系沙鹰、战斧。
- 浏览模式另有灵隐寺。多人模式继续使用原来的状态字段，兼容旧 M4 和沙鹰编号。线上其他玩家的皮肤和换弹进度没有新增同步字段。

## 可维护的源文件

| 组件 | 实现 |
|---|---|
| 角色 | scripts/sentinel_uniform.js、enemy_model.js、npc_gait.js、fox_idle.js、browse_character.js。fox_soldier.js 仅保留调用接口。|
| 视模和世界模型 | scripts/original_forging.js、original_grain.js、original_armory.js、field_hands.js、field_gloves.js。手部在本项目 HBR-7 手套的建模代码上重新适配。|
| 皮肤和卡面 | scripts/editions、tools/field_studio.js。运行 `node tools/render_field_studio.mjs ../studio` 在新目录生成 13 张卡和封面。|
| 角色、枪械与环境音 | [自制音库配方](audio/original/README.md) 和 scripts/original_audio_bank.js。|
| UI | tools/build_field_insignia.py 生成矢量徽章，tools/build_field_type.py 以 FontTools 封装自绘字形。中文仍由系统字体显示。|
| 游戏反馈 | tools/bake_impact_marks.mjs 生成弹痕，scripts/multiplayer.js 和 server/multiplayer-server.mjs 共用 scripts/online_weapon_ids.js。|

## 复查与构建

使用 Node 22.18 或更新版本和 Python 3.9 或更新版本。执行 `npm ci` 安装联机服务依赖。独立浏览器测试需 Chrome 和 `npm ci --prefix lingyin-map`。从本目录运行以下检查。

```sh
node tools/test_public_deploy_boundary.mjs
node tools/test_original_armory.mjs
node tools/test_field_hands.mjs
node tools/test_field_contacts.mjs
node tools/test_field_audio_timing.mjs
node tools/test_field_motion_browser.mjs . ../motion-frames
node tools/test_sentinel_rig.mjs
node tools/test_sentinel_magazine.mjs
node tools/test_online_weapon_ids.mjs
node tools/test_multiplayer_server.mjs
node tools/test_public_deploy_browser.mjs
CF_PUBLIC_ROOT="$PWD" node tools/test_public_editions_browser.mjs
node tools/test_enemy_tracer_visibility_browser.mjs
PLAYWRIGHT_CORE="$PWD/lingyin-map/node_modules/playwright-core/index.mjs" node tools/test_original_audio_browser.mjs ../audio-checks.json
python3 tools/prepare_public_release.py ../field-export
```

构建只读 tools/field_files.txt 中的站点文件，写入站点以外的新目录，另生成 public-release.json。打包前用 tools/field_media.json 核对声音、模型、地图与图片的 SHA-256，拒绝没有登记的媒体。素材重做后需复查来源和实际画面，再更新对应清单。旧版导入器、区域 13、老武器测试等历史工程文件未全部迁移，不用它们生成这版资源。

## 尚未替换的内容

运输船与黑色城镇的基础地图、地图海报、部分实拍材质与环境图、灵隐寺和霜林荒寺的部分造像及贴图仍含外部来源。详见 [地图资料](assets/classic/CREDITS.md) 及 [造像记录](assets/lingyin/BUDDHA-SCAN-LICENSE.md)。第三方引擎仍含 Three.js 和解码器。请勿把这份阶段成果描述为全工程原创，或据此推断全部地图具备再分发许可。
