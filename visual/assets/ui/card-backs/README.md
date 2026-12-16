# 新增牌背 · 2026-12-16

使用内置 image_gen 生成，以 `visual/wireframes/checks/game/cardbacks.png` 中左侧经典牌背为风格参考。保留旧素材，新增三款默认可用的 1024 × 1536 PNG：

- 绯红手稿：`manuscript-v01.png`
- 窥见之眼：`watcher-v01.png`
- 回环迷宫：`labyrinth-v01.png`

统一目录与名称位于 `game/card-backs.js`；卡组构筑中点击卡组名左侧牌背可切换，保存到卡组后适用于单人及联机。已有成就解锁规则保留。素材约 2.75 MB，无外部请求。

## 最终生成提示词

### 绯红手稿

```text
Use case: stylized-concept.
Asset type: final production 2D card back artwork for a Chinese mystery novelist duel card game.
Reference image: supplied screenshot is ONLY a style reference; use the FIRST leftmost classic card back as the visual language. Ignore UI, Chinese words, lock and the other cards.
Primary request: create ONE new, highly finished, simple readable card-back design matching that original's graphic noir visual style.
Output: portrait image, EXACT 2:3 aspect ratio, card artwork filling the entire canvas edge to edge; no surrounding margin or presentation backdrop. Straight-on flat 2D print design. Near-black #111116 field, warm ivory #fff8e8, crimson #ff334b and tiny electric cyan #25dce3 accents only.
Composition: precise consistent ivory double-line chamfered border inset 5% from every edge, black outer bleed reaching all canvas edges. 180-degree rotationally symmetric design with strong central geometric emblem. One clear visual hierarchy, generous calm black negative space, few bold shapes; clean geometric strokes and corners, optional extremely subtle orderly halftone confined to small areas.
Style: refined editorial screenprint graphic design, striking flat silhouettes, masterfully aligned linework, readable at 40px wide.
Constraints: absolutely no letters, words, numbers, logos or watermarks. No 3D, no lighting, no cast shadows, no photographic texture, no distressed surface, no elaborate ornament, no filigree, no gradients. The final image IS the flat card asset.
Variant MANUSCRIPT: angular open-book and fountain-pen-nib emblem in ivory with one tiny cyan slit, arranged as a compact rotationally symmetric pair around a red diamond at the exact center. Bold crimson diagonal ribbon behind the emblem, running bottom-left to top-right; restrained mirrored short corner rules. Reminiscent of a private mystery manuscript. Keep it beautifully minimal and optically balanced.
```

### 窥见之眼

```text
Use case: stylized-concept.
Asset type: final production 2D card back artwork for a Chinese mystery novelist duel card game.
Reference image: supplied screenshot is ONLY a style reference; use the FIRST leftmost classic card back as the visual language. Ignore UI, Chinese words, lock and the other cards.
Primary request: create ONE new, highly finished, simple readable card-back design matching that original's graphic noir visual style.
Output: portrait image, EXACT 2:3 aspect ratio, card artwork filling the entire canvas edge to edge; no surrounding margin or presentation backdrop. Straight-on flat 2D print design. Near-black #111116 field, warm ivory #fff8e8, crimson #ff334b and tiny electric cyan #25dce3 accents only.
Composition: precise consistent ivory double-line chamfered border inset 5% from every edge, black outer bleed reaching all canvas edges. 180-degree rotationally symmetric design with strong central geometric emblem. One clear visual hierarchy, generous calm black negative space, few bold shapes; clean geometric strokes and corners, optional extremely subtle orderly halftone confined to small areas.
Style: refined editorial screenprint graphic design, striking flat silhouettes, masterfully aligned linework, readable at 40px wide.
Constraints: absolutely no letters, words, numbers, logos or watermarks. No 3D, no lighting, no cast shadows, no photographic texture, no distressed surface, no elaborate ornament, no filigree, no gradients. The final image IS the flat card asset.
Variant WATCHER: one crisp geometric almond eye in ivory at the exact center inside a slim ivory diamond frame, pupil a cyan circular disc with a small black central diamond. A pair of bold mirrored crimson chevrons above and below the eye, with tiny mirrored cyan alignment ticks. Black negative space dominates. Build every element into a 180-degree rotationally symmetric insignia. A quiet mysterious watchful mood, beautifully minimal.
```

### 回环迷宫

```text
Use case: stylized-concept.
Asset type: final production 2D card back artwork for a Chinese mystery novelist duel card game.
Reference image: supplied screenshot is ONLY a style reference; use the FIRST leftmost classic card back as the visual language. Ignore UI, Chinese words, lock and the other cards.
Primary request: create ONE new, highly finished, simple readable card-back design matching that original's graphic noir visual style.
Output: portrait image, EXACT 2:3 aspect ratio, card artwork filling the entire canvas edge to edge; no surrounding margin or presentation backdrop. Straight-on flat 2D print design. Near-black #111116 field, warm ivory #fff8e8, crimson #ff334b and tiny electric cyan #25dce3 accents only.
Composition: precise consistent ivory double-line chamfered border inset 5% from every edge, black outer bleed reaching all canvas edges. 180-degree rotationally symmetric design with strong central geometric emblem. One clear visual hierarchy, generous calm black negative space, few bold shapes; clean geometric strokes and corners, optional extremely subtle orderly halftone confined to small areas.
Style: refined editorial screenprint graphic design, striking flat silhouettes, masterfully aligned linework, readable at 40px wide.
Constraints: absolutely no letters, words, numbers, logos or watermarks. No 3D, no lighting, no cast shadows, no photographic texture, no distressed surface, no elaborate ornament, no filigree, no gradients. The final image IS the flat card asset.
Variant LABYRINTH: compact bold ivory square-spiral labyrinth emblem at exact center, constructed with a small number of clean thick right-angle corridors and 180-degree rotational symmetry. One tiny crimson central diamond, two tiny cyan mirrored entry ticks. Behind it a single bold crimson elongated vertical diamond silhouette framing the emblem. Very restrained ivory corner rules. Black negative space dominates. Puzzle-like, beautifully minimal, no dense maze.
```
