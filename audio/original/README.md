# 公开版原创音库

本目录由 `tools/build_original_audio.py` 从确定性噪声、振荡器、滤波器和手写时序生成。脚本没有输入音频、外部乐器库、语音模型或操作系统朗读依赖。NumPy 和 SciPy 负责运算，FFmpeg 只将两段立体声循环曲目压缩为 MP3。

## 文件与事件

| 内容 | 文件数 | 工作方式 |
|---|---:|---|
| arms | 34 | 四种武器各三段开火变体。弹匣、枪机、滑套、战斧和投掷物按各自触发点独立发声。 |
| impacts | 30 | 弹壳、墙面、近战、倒地、跳弹均有独立变体。三段气流和三段激波由真实弹道分开调度。 |
| steps | 15 | 硬地六段，钢、木和湿地各三段，由表面检测结果选择。 |
| interface | 11 | 按键、瞄镜、空仓、击杀与爆头反馈，另有 16 小节、36 秒的原创大厅循环曲《Sounding Line》。 |
| radio | 9 | 共振峰合成英文口令。二至八连杀依次播报 Two down 至 Eight down，投出破片手雷时播放 Grenade out，另有受伤短音。 |
| weather | 2 | 15 秒立体声环境雨和独立的 12 格雨滴声。前六格用于钢材，后六格用于织物，每格 160 毫秒。 |

共 99 个 48 kHz 单声道 16 位 PCM WAV 和 2 个 48 kHz 立体声 MP3。每个文件的配方、时长、声道数、大小和 SHA-256 见 `manifest.json`。文件名参与种子计算，新增变体不会改变其他文件。

`scripts/original_audio_bank.js` 把游戏事件对应到自制文件。M4A1 与沙漠之鹰由动作表中的事件键和动作时序驱动，事件键只用于查表。运输船雨声由 `scripts/transport_weather.js` 单独按需加载。声音缺失、枪口传播延时、HRTF 空间声、菜单静音、闪光闷音、声道预算和中断撤回由 `scripts/audio.js` 管理。

## 重建与验证

在站点根目录运行。可用 `--ffmpeg` 指定含 libmp3lame 的 FFmpeg 路径。可用 `--out` 指定另一个空目录来验证重建。开发环境为 NumPy 2.0.2、SciPy 1.13.1 和 FFmpeg 7.1.1，其他版本的编码器可能使摘要发生变化。

```sh
python3 tools/build_original_audio.py --out ../audio-rebuilt
diff -rq -x README.md audio/original ../audio-rebuilt
node tools/test_original_audio_browser.mjs ../audio-browser.json
FLYBY_OUT=../audio-mix node tools/test_flyby_mix_browser.mjs
FLYBY_OUT=../audio-mix node tools/test_enemy_flyby_browser.mjs transport --local
```

浏览器测试使用 Google Chrome 及 playwright-core。也可将环境变量 `PLAYWRIGHT_CORE` 指向已有的 playwright-core/index.mjs。测试在独立浏览器内拦截请求并从站点目录提供文件，不会发布或修改线上内容。

合成口令有电子音色。上述测试覆盖解码、动作、声像及并发，不评价真人感，也不保证任意设备上听感优于其他版本。
