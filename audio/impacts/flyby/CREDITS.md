# Recorded near-pass effects

All six WAVs adapt the [Certus Caliber Classification Gunshot Dataset (C3GD)](https://doi.org/10.5281/zenodo.22286299) by **Sinclair Gurny and Ryan Quinn**, under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). See the [dataset repository](https://github.com/Stonewall-Defense/C3GD) and [recording methods](https://doi.org/10.48550/arXiv.2606.18135).

The selected recordings are from the outdoor New Jersey paper-target session `nj_farm_2` with the Savage 110 in 6.5 Creedmoor. The [microphone metadata](https://github.com/Stonewall-Defense/C3GD/blob/master/metadata/microphone_locations.csv) places both recorders 84 m downrange at 0° azimuth. The dataset does not give a closest bullet-to-microphone distance or identify individual shock waves. These edits retain the early field sound, including some reflections. The game supplies the moving listener perspective and uses its own separate gunshot and impact sounds.

| Game bank | Recorder | Dataset rows | Source window | Edit |
| --- | --- | --- | --- | --- |
| `pass_1..3` | calla_AKG | 11815, 11816, 11818 | 92–222 ms | Broad fixed equalization, level balancing and fade |
| `crack_1..3` | bluebell_COMICA | 11021, 11022, 11024 | 98.5–141 ms | Brief band-limited transient, level balancing and fade |

Each edit keeps the native 48 kHz mono playback speed. The game uses 8 ms and 1.5 ms of pre-roll respectively to synchronize the two banks independently. No pitch sweep is added. [Provenance](provenance.json) lists the exact clip names, cuts, playback anchors and SHA-256 hashes.

## Rebuild

From C3GD.zip, extract the six WAVs listed in the manifest into one directory. With NumPy and SciPy installed, run from the project root

```sh
python3 tools/build_bullet_flyby_audio.py --source /path/to/C3GD/data
```

The builder verifies all source hashes before writing any game audio.
