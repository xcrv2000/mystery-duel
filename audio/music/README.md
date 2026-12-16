# 音乐盒音频

已接入用户提供的 7 首完整音频，包含 6 个 M4A 文件和 1 个 MP3 文件，保留原文件名。

`game/music-catalog.js` 的 `file` 字段对应实际文件名，`src` 自动编码为空格、特殊字符安全的音频 URL。替换或更名文件时，同步更新对应的 `file`。服务器支持 MP3、M4A、AAC、OGG、WAV、FLAC、WEBM，并支持音频范围请求与恢复播放位置。

每首曲目的 `gainDb` 用于均衡播放音量，保留原音频与曲内动态。按默认音量计算，七首整曲的播放响度统一为约 −28 LUFS；测量和增益记录见 [loudness.json](./loudness.json)。测量使用 48 kHz K 加权和双重门限，算法依据 [ITU-R BS.1770](https://www.itu.int/dms_pubrec/itu-r/rec/bs/R-REC-BS.1770-5-202311-I!!PDF-E.pdf)。在 Windows Edge 测试环境中运行 `node scripts/measure-music.mjs` 可重新测量，测量过程不向扬声器输出声音。

| 曲目 ID | 歌名 | 演奏／演唱者 |
| --- | --- | --- |
| take-the-a-train | Take the "A" Train | Duke Ellington |
| take-five | Take Five | The Dave Brubeck Quartet |
| giant-steps | Giant Steps | John Coltrane |
| strike-up-the-band | Strike Up the Band | George Gershwin / Ella Fitzgerald |
| west-end-blues | West End Blues | Louis Armstrong |
| impressions | Impressions | John Coltrane |
| stardust | Stardust | Nat King Cole |
