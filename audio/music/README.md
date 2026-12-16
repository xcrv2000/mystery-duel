# 音乐盒音频

已接入用户提供的 9 首完整音频，包含 8 个 M4A 文件和 1 个 MP3 文件，保留原文件名。

`game/music-catalog.js` 的 `file` 字段对应实际文件名，`src` 自动编码为空格、特殊字符安全的音频 URL。替换或更名文件时，同步更新对应的 `file`。服务器支持 MP3、M4A、AAC、OGG、WAV、FLAC、WEBM，并支持音频范围请求与恢复播放位置。

| 曲目 ID | 歌名 | 演奏／演唱者 |
| --- | --- | --- |
| take-the-a-train | Take the "A" Train | Duke Ellington |
| take-five | Take Five | The Dave Brubeck Quartet |
| giant-steps | Giant Steps | John Coltrane |
| strike-up-the-band | Strike Up the Band | George Gershwin / Ella Fitzgerald |
| what-a-wonderful-world | What a Wonderful World | Louis Armstrong |
| west-end-blues | West End Blues | Louis Armstrong |
| impressions | Impressions | John Coltrane |
| stardust | Stardust | Nat King Cole |
| the-best-is-yet-to-come | The Best Is Yet to Come | Frank Sinatra |
