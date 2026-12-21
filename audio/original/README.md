# 公开版音库

113 条音频中有 111 条 48 kHz 单声道 PCM WAV、1 条立体声雷击和 1 条立体声大厅音乐。游戏直接加载本目录的成品，不连接外部配音服务。文件配方、时长、声道、字节数和 SHA-256 见 [manifest.json](manifest.json)。

## 录音署名与改编

项目方提供了以下六份 MP3。未独立核实这六份原录音及大厅音乐的再分发许可。见 manifest.json 中 field_take 的原文件名、摘要和解码后毫秒切点。提取工具将枪声处理成单声道，方位由游戏根据开火位置计算。

- AK系列、手枪、远处的枪声分别截取 3、5、5 个独立单发，排除成串枪声。AK 尾部拆出卸匣、入匣与枪机动作。
- M4系列只有一发，保留直达声，按左右声道的反射比例与衰减长度制成三个混音版本。
- 子弹划破空气提取 7 段，保留各段原速的气流起伏和自然尾声，按各段时长调整空间声像。没子弹了保留首个扣击声。

- **大厅音乐**《Heist Menu》由用户提供，原文件署名 microharmony4。保留完整 152.96 秒立体声 MP3 音轨，移除内嵌封面，MP3 全局增益降低一档（约 1.5 dB）以保留峰值余量，未重新编码。

- **宙斯雷击**采用 Infinita08 的 [Lightning Thunder Crack](https://freesound.org/people/Infinita08/sounds/729539/)，[CC0](https://creativecommons.org/publicdomain/zero/1.0/)。将[高质量 MP3](https://cdn.freesound.org/previews/729/729539_7818039-hq.mp3) 保存为 `thunder.mp3`。取 7.292 秒开始的立体声片段，均衡并混入放电、回击和低频冲击，输出 `impacts/zeus.wav`。单发放电声 `arms/zeus_arc.wav` 由本项目程序合成，叠加在宙斯 M4 和沙鹰的原枪声上。

- **连杀播报**由 VoiceBosch 录制和制作，选自 [WARLORD – Announcer Audio Pack](https://voicebosch.itch.io/warlord-announcer-audio-pack)。原作与本目录的改编音频 `radio/2.wav` 至 `radio/8.wav` 均按 [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/) 发布。按顺序采用 03 Double Kill、04 Triple Kill、05 Dominating、02 Rampage、06 Unstoppable、26 Eradication、24 Annihilation。改动包括转单声道、重采样、裁剪、均衡、电平匹配及尾音淡出。运行时不变调。此许可适用于这些改编录音。
- **破片手雷喊话**来自 Kenney 的 [Voiceover Pack](https://opengameart.org/content/voiceover-pack-40-lines)，男声 Jeffrey M. Smith，CC0。将 [war_fire_in_the_hole.ogg](https://github.com/kapishdima/soundcn/blob/7cbfbb3f56e8548b81fb26410bdcea657447d087/assets/kenney_voiceover-pack/Male/war_fire_in_the_hole.ogg) 保存为 `throw.ogg`。裁剪、滤波、匹配音量后生成 `radio/throw.wav`。
- **受击短声**选自 megaboots 的 [Male Grunt/Yelling sounds](https://opengameart.org/content/male-gruntyelling-sounds)，CC0。使用 3grunt1、3grunt3、2yell1 三条剪辑，源文件依次为 `pain_5.mp3`、`pain_6.mp3`、`pain_4.mp3`。裁剪、均衡、匹配音量后输出 `radio/pain.wav`、`pain_2.wav`、`pain_3.wav`。
- **爆炸**采用 qubodup 的 [M67 Fragmentation Grenade Explosion 3](https://freesound.org/s/67472/)，CC0。以 `explosion_2.mp3` 为底，叠加低频冲击、散落碎屑与短反射，输出 `arms/frag.wav`。
- 上述受击与爆炸的中间文件选自 [CORDITE 音频目录](https://github.com/Bassman8K/cordite/tree/fabba7cfb1af8825e5c6127999bcce943b14a465/public/audio)，[剪辑记录](https://github.com/Bassman8K/cordite/blob/fabba7cfb1af8825e5c6127999bcce943b14a465/scripts/make-audio.mjs)及[署名](https://github.com/Bassman8K/cordite/blob/fabba7cfb1af8825e5c6127999bcce943b14a465/public/audio/CREDITS.txt)。[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

## 重建

将这六个 MP3 按原名与上述 12 个战斗和语音录音源放入同一个目录，WARLORD 的 WAV 保留下载时的文件名。大厅音乐从本目录的 `interface/heist_menu.mp3` 原样复制，其余音效由工具从噪声、振荡器及滤波器生成。使用 Python 3.9+、NumPy 2.0.2、SciPy 1.13.1、含 libmp3lame 的 FFmpeg 7.1。不同编码器版本可能改变摘要。

```sh
python3 tools/build_original_audio.py --recordings ../takes --out ../audio-rebuilt
diff -rq -x README.md audio/original ../audio-rebuilt
node tools/test_original_audio_browser.mjs ../audio-browser.json
```

仅更新六份 MP3 时在已有音库上使用 `--field-only`。可指定 `--ffmpeg`，或用 `--combat-only` 在已有音库内仅重建战斗反馈。浏览器测试使用 Chrome 和 playwright-core，支持用 CF_PLAYWRIGHT 指定入口路径。测试检查解码、空间声、同帧连杀、连续受击、语音优先级与暂停恢复。
