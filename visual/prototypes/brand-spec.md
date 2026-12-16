# 手机UI视觉资产与约定

本轮为原创游戏《推理小说家的对决》创建字标与通用牌背，界面插画直接使用已确认的v06资产清单，人物头像取自已完成的角色概念图。

- 字标：[wordmark-v01.svg](../assets/ui/wordmark-v01.svg)
- 公共牌背：[card-back-v01.svg](../assets/ui/card-back-v01.svg)
- 当前38张卡面与原画：[cards-v06.json](../cards-v06.json)
- 六位角色：[characters.json](../characters.json)
- 页面数据与38组普通／血染效果：[ui-data-v01.js](ui-data-v01.js)，由《设计06》生成。

主色：#111116、#FFF8E8、#FF334B、#25DCE3。六类素质颜色与SVG图形沿用卡框母版，不按角色颜色重新编码。

中文采用Noto Sans SC，并提供微软雅黑、苹方回退；不依赖在线字体或CDN。标题使用900字重，正文16px，辅助文字12—14px。紧凑卡名独立排版，避免把卡面图片里的字缩到无法辨认。

字标、图标和牌背属于可编辑的原生UI矢量资产；人物与卡牌场景使用既有绘画，不以矢量人形代替。
