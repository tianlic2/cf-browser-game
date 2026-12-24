# 公开版音库

《暗潮行动》的游戏音效在制作时混音，浏览器直接播放成品。游戏无须安装 Sound，也不向生成服务发送音频。181 个文件包括 175 个预加载文件和 6 个按区域加载的双声道环境循环。详见 [成品清单](manifest.json)。

## Sound 混音

17 组 OpenAI Sound 生成素材经过筛选、剪辑和分层，生成部分属于拟音。枪口起音、巴雷特的靶场录音和七段掠过气流保留了底版的特征。手雷喊话、受击语音与大厅音乐保持原样。原录音署名和各自的使用条件见下文。成品的 `sound.reels` 对应[素材摘要](../../tools/sound_sources.json)，`sound.base_sha256` 标记本轮混音前的输入。

- AK、M4A1、沙鹰、巴雷特的装卸、枪机和弹壳接触保留动画时点。枪口压力、机件、持握和余音分别调节。石、木、金属、砂砾和浅水各有脚步变体。近处飞来子弹的弹着声在解码后复用对应材质的碎屑声。
- `arms/details.mp3` 为 20 个单声道片段，每格 800 毫秒，依次用于 9 个技能阶段、5 个系列的开火、5 个系列的出枪或检视和 1 个升级动作。`interface/signatures.mp3` 为 9 个立体声击杀片段，每格 1.2 秒，按终极形态 ID 取样。两组都保留编码缓冲区，切枪或离开预览时取消等待的动作。
- 霜林遗宫在树冠、石窟和地宫间交叉淡化。铜钟、秘库机关和水巷陶罐由场景事件在实际物体处发声。烟雨水巷按听者位置及朝向混合雨和岸边水声。黑色城镇的安装与拆除操作跟随装置产生机械声。
- 狙击镜使用Sound 生成的近耳机械拟音，按抬枪贴肩、变倍环定位和卸力退镜分组。每个动作有两种剪辑。`interface/zoom.wav` 的前两格用于贴肩，后两格用于变倍。`interface/unzoom.wav` 的两格用于退镜。每格 250 毫秒，播放时按偏移截取。
- 子弹命中使用 Sound 的六段撞击拟音。三个空间变体保留距离延时，两个身体确认和一个头部确认在本地近耳播放。
- 击杀确认、爆头和二至八连杀使用同一组无语音的金属撞击录音。单杀确认保留 960 毫秒，连杀余响从 1.05 秒逐级延长至 1.47 秒。尾段延续当前档位的金属余响，移除了随档位降低音高的第二层。短间隔连杀时，每次确认独立播放，上一档余响淡出。
- 对局共用一次卷积。脚步和敌方开火按直达路径中最厚的一段遮挡调节音量和高频。地宫另有延迟的低通混响。连续射击压低本枪上一发的尾响。近距枪火与掠过声短暂压低环境底声，保留敌人方位线索。

## 从上一版重建与验证

使用公开版提交 `13bd9ff` 中的 168 个原文件和当时的清单作为底版。16 个 WAV 母带仅在制作环境保存，文件名与摘要清单中的键相同。仅凭成品或摘要不能恢复母带。输出到新目录，避免叠加混音。依赖 Python、NumPy、SciPy 和带 libmp3lame 的 FFmpeg 7.1。

```sh
python3 tools/build_sound_mix.py --base ../previous/audio/original --masters ../masters --out ../remix
diff -rq -x README.md audio/original ../remix
node tools/test_field_audio_timing.mjs
node tools/test_field_acoustics.mjs
node tools/test_original_audio_browser.mjs ../audio-browser.json
node tools/test_sound_mix_browser.mjs ../sound-check
```

浏览器测试使用 Chrome 和 playwright-core。最后一项用真实音源启动参数核对专属片段与中断，并以预设事件通过正式 Web Audio 混音器离线导出 27 秒立体声试听和时间表。墙体和听者位置由测试设置。三张地图的实际物体触发另见 `test_ruins_routes_browser.mjs`、`test_canal_browser.mjs` 和 `test_demolition_browser.mjs`。

## 上一版的空间环境与物体接触

[七份 CC0 素材](../../tools/environment_recordings.json) 来自 Freesound，记录了作品页、作者、文件地址和 SHA-256。枪械接触包含拟音。保留四段步枪落地、三段手枪落地，五段独立的弹壳碰撞取代底版弹壳。林间、城镇、石窟和地宫使用 24 kHz 双声道，循环交接位置两侧各保留 250 毫秒。游戏内按房间遮挡、高度与距离混合，环境声不参与大厅预载。

在下方底版混音完成后，将清单中的 download 文件按编号存为目录外的 数字编号.mp3。运行 `python3 tools/build_environment_audio.py --sources /path/to/takes`，依赖 FFmpeg、NumPy、SciPy。成品在 manifest.json 中标为 environment，source 对应素材编号。

## 上一版的战斗与环境混音

新增素材采用 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)。[来源清单](../../tools/field_recordings.json) 逐条列出作者、作品、原始页面、采用的中间文件、压缩包内路径和摘要，包含 Freesound、OpenGameArt 与 CORDITE 整理的剪辑。枪械操作中也有拟音和气动道具录音。每条成品的 takes 与 dry 字段分别指向本次素材和底版输入。底版采用项目方文件时，原切点保留在 original_take。底版和成品各组成部分沿用各自许可。

[混音脚本](../../tools/mix_field_audio.py) 合成 115 条成品，替换底版 71 条并新增 44 条。步枪与手枪的枪口冲击按前 160 毫秒能量匹配。每个装卸动作有两个独立剪辑，最后的机械止点与手部动作共用时标。石地、木板、松散地表、金属和浅水的脚步由鞋跟、前掌、地面接触和衣料层混合。斧头挥动、碰撞、投掷及受击同样保留原动作时长，补入布料、石材与金属的录音。游戏在本地解码，另行计算空间方位、遮挡及房间回响。

### 巴雷特开火

三次单发分别来自 qubodup 在 Freesound 发布的 [M82A1 录音 1](https://freesound.org/people/qubodup/sounds/855592/)、[录音 3](https://freesound.org/people/qubodup/sounds/855594/) 和 [录音 5](https://freesound.org/people/qubodup/sounds/855596/)。作者注明剪辑自 Stephen Wright 拍摄的[靶场影像](https://www.dvidshub.net/video/669100/snipers-fire-48th-winston-p-wilson-and-28th-armed-forces-skill-arms-meeting-sniper-championships)。另取同一作者的 [Sniper Shots](https://freesound.org/people/qubodup/sounds/182435/) 中约 1006、5854 和 10592 毫秒处的三个起音，补充中高频。这份合集包含多种步枪。四个源文件的作品页均标注 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)，文件地址和校验值见来源清单。

三条成品保留各自单发的原速起音与自然衰减，低频冲击来自同一发录音的分频降调层。压低平台和链条碰撞声，为射后拉栓留出空间。枪机、弹壳及场景反射仍由游戏单独播放。重建单发音效只需上述四个源文件，输出到独立目录。

```sh
python3 tools/mix_field_audio.py --barrett-only --base audio/original --sources ../field-sources --download --out ../barrett-rebuilt
```

## 底版录音署名与改编

项目方提供了以下六份 MP3。未独立核实这六份原录音及大厅音乐的再分发许可。见 manifest.json 中 field_take 的原文件名、摘要和解码后毫秒切点。提取工具将枪声处理成单声道，方位由游戏根据开火位置计算。

- AK系列、手枪、远处的枪声分别截取 3、5、5 个独立单发，排除成串枪声。AK 尾部拆出卸匣、入匣与枪机动作。
- M4系列只有一发，保留直达声，按左右声道的反射比例与衰减长度制成三个混音版本。
- 子弹划破空气提取 7 段，保留各段原速的气流起伏和自然尾声，按各段时长调整空间声像。没子弹了保留首个扣击声。

- **大厅音乐**《Heist Menu》由用户提供，原文件署名 microharmony4。保留完整 152.96 秒立体声 MP3 音轨，移除内嵌封面，MP3 全局增益降低一档（约 1.5 dB）以保留峰值余量，未重新编码。

- **宙斯雷击**采用 Infinita08 的 [Lightning Thunder Crack](https://freesound.org/people/Infinita08/sounds/729539/)，[CC0](https://creativecommons.org/publicdomain/zero/1.0/)。将[高质量 MP3](https://cdn.freesound.org/previews/729/729539_7818039-hq.mp3) 保存为 `thunder.mp3`。取 7.292 秒开始的立体声片段，均衡并混入放电、回击和低频冲击，输出 `impacts/zeus.wav`。单发放电声 `arms/zeus_arc.wav` 由本项目程序合成，叠加在宙斯 M4 和沙鹰的原枪声上。

- **击杀反馈**取自 OpenAI Sound 生成的六次独立金属冲击（`shard.wav`）。`interface/confirm*.wav` 是两种确认音，`interface/precision.wav` 是爆头附加音。`radio/2.wav` 至 `radio/8.wav` 使用不同冲击与滤波后的残响，保留文件名以兼容既有事件。成品不含连杀人声。
- **历史底版**的连杀播报由 VoiceBosch 录制和制作，选自 [WARLORD – Announcer Audio Pack](https://voicebosch.itch.io/warlord-announcer-audio-pack)。原作与旧版的改编音频 `radio/2.wav` 至 `radio/8.wav` 均按 [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/) 发布。按顺序采用 03 Double Kill、04 Triple Kill、05 Dominating、02 Rampage、06 Unstoppable、26 Eradication、24 Annihilation。改动包括转单声道、重采样、裁剪、均衡、电平匹配及尾音淡出。运行时不变调。此许可适用于这些改编录音。
- **破片手雷喊话**来自 Kenney 的 [Voiceover Pack](https://opengameart.org/content/voiceover-pack-40-lines)，男声 Jeffrey M. Smith，CC0。将 [war_fire_in_the_hole.ogg](https://github.com/kapishdima/soundcn/blob/7cbfbb3f56e8548b81fb26410bdcea657447d087/assets/kenney_voiceover-pack/Male/war_fire_in_the_hole.ogg) 保存为 `throw.ogg`。裁剪、滤波、匹配音量后生成 `radio/throw.wav`。
- **受击短声**选自 megaboots 的 [Male Grunt/Yelling sounds](https://opengameart.org/content/male-gruntyelling-sounds)，CC0。使用 3grunt1、3grunt3、2yell1 三条剪辑，源文件依次为 `pain_5.mp3`、`pain_6.mp3`、`pain_4.mp3`。裁剪、均衡、匹配音量后输出 `radio/pain.wav`、`pain_2.wav`、`pain_3.wav`。
- **爆炸**采用 qubodup 的 [M67 Fragmentation Grenade Explosion 3](https://freesound.org/s/67472/)，CC0。以 `explosion_2.mp3` 为底，叠加低频冲击、散落碎屑与短反射，输出 `arms/frag.wav`。
- 上述受击与爆炸的中间文件选自 [CORDITE 音频目录](https://github.com/Bassman8K/cordite/tree/fabba7cfb1af8825e5c6127999bcce943b14a465/public/audio)，[剪辑记录](https://github.com/Bassman8K/cordite/blob/fabba7cfb1af8825e5c6127999bcce943b14a465/scripts/make-audio.mjs)及[署名](https://github.com/Bassman8K/cordite/blob/fabba7cfb1af8825e5c6127999bcce943b14a465/public/audio/CREDITS.txt)。[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

## 历史底版制作

将这六个 MP3 按原名与上述 12 个战斗和语音录音源放入同一个目录，WARLORD 的 WAV 保留下载时的文件名。大厅音乐从本目录的 `interface/heist_menu.mp3` 原样复制，其余底版音效由工具从噪声、振荡器及滤波器生成。第二步需要 bsdtar 与 curl，下载目录已有原录音时可以省去 --download。使用 Python 3.9+、NumPy 2.0.2、SciPy 1.13.1、含 libmp3lame 的 FFmpeg 7.1。不同编码器版本可能改变摘要。

```sh
python3 tools/build_original_audio.py --recordings ../takes --out ../audio-dry
python3 tools/mix_field_audio.py --base ../audio-dry --sources ../field-sources --download --out ../audio-rebuilt
```

若已有仓库历史，也可将提交 `f55f99e` 的 `audio/original` 导出到独立目录作为底版，直接运行第二步。已有底版可以使用 `--field-only` 或 `--combat-only` 增量重建，再运行第二步。两步均可指定 `--ffmpeg`。不要把成品作为底版重复混音。浏览器测试使用 Chrome 和 playwright-core，支持用 CF_PLAYWRIGHT 指定入口路径。测试检查解码、空间声、同帧连杀、连续受击、手雷喊话与连杀提示并行与暂停恢复。

### 宙斯 · 神铸

`arms/aegis.wav` 是 M4 宙斯检视专用的 1.68 秒立体声混音。以 OpenAI Sound 生成的机械扣响配合已有的电弧和落雷声，展翼时加入电流，收翼时反向声像的短扣响落在回位动作上。原料摘要记录在 manifest.json 中。播放独占 inspection 通道，动作被打断时淡出。

M4 宙斯神铸形态使用 OpenAI Sound 生成的专用近场枪声 arms/tempest.wav。保留枪机细节、房间早反射与短电弧。切枪和换弹的机械锁止声取自 aegis.wav 开头。

Zhulong · AK-47 — original OpenAI Sound recordings. Two variations of a
ravine report layered with a bolt transient and a short breath, a dry bronze
clasp and a separate dragon vocalization. Source digests are in manifest.json.
