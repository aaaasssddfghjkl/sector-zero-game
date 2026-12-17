# Eclipse Echo: Rift Protocol — Stitch Design System (`assets/3406565546433235338`)

- **Stitch Project**: `projects/11345523324601601211` (`https://stitch.withgoogle.com/projects/11345523324601601211`)
- **Design System Asset**: `assets/3406565546433235338` — *Eclipse Echo — Tactical Carbon & Signal Amber UI System*

## Calibrated Tokens
- **Canvas Off-Black**: `#0b0e14` (never pure `#000000`)
- **Titanium Surface**: `#111620`
- **Machined Gunmetal**: `#182030`
- **Primary Signal Amber**: `#e8a838`
- **Secondary Tactical Ice**: `#38bdf8`
- **Crisp Alabaster Text**: `#f1f5f9`
- **Muted Steel Text**: `#8b9bb4`
- **Typography**: `Outfit` (headlines), `Space Grotesk` (body), `JetBrains Mono` (tabular telemetry & numbers)
- **Geometry**: `ROUND_FOUR` (`4px` industrial corners) + precision 45° chamfered primary Launch CTA + hairline `1px` borders.
- **Generated Stitch Main Lobby Screen (`d5a5496ba600473baf5d619ddfe97d6d`)**: `projects/11345523324601601211/screens/d5a5496ba600473baf5d619ddfe97d6d` (*Eclipse Echo: Rift Protocol — Main Lobby*: matte obsidian `#09090b` 100vh 3-column full-bleed cockpit, slim telemetry header, underline navigation ribbon, 214px left quick-access rail + bottom utility dock, frameless open spotlight 3D pedestal + 4-walker horizontal selector + 2-column skill strip, 412px right command deck with collapsible MP room drawer & bottom chamfered Signal Amber CTA).
- **Generated Stitch Gunsmith Workshop Screen (`e616d8bfb6b34fb698a0ea2e2df4aa98`)**: `projects/11345523324601601211/screens/e616d8bfb6b34fb698a0ea2e2df4aa98` (*Eclipse Echo: Rift Protocol — Gunsmith Workshop*: 60/40 matte obsidian workshop split, flat category filter strip, open 3D turntable with wireframe callout nodes, 6-metric telemetry tiles + Signal Amber hexagonal radar, symmetrical 3x2 subtabs + clean 3-column attachment cards).
- **Generated Stitch In-Game Combat HUD (`cf6f41c98fbb493f9901564d7732994a`)**: `projects/11345523324601601211/screens/cf6f41c98fbb493f9901564d7732994a` (*Eclipse Echo: Rift Protocol — In-Game Combat HUD*: Delta Force / COD DMZ full-bleed 16:9 tactical combat overlay with slim top compass & raid status, top-right square minimap & killfeed, bottom-left operator vitals & gadgets, bottom-right weapon telemetry rack, and top-left graphics pipeline pill).
- **Generated Stitch Economy, Missions & Battle Pass Screen (`28c9ae00ce324d78a3539146f18a2888`)**: `projects/11345523324601601211/screens/28c9ae00ce324d78a3539146f18a2888` (*Eclipse Echo: Rift Protocol — Black Market, Missions & Battle Pass*: slim header banner, underline sub-navigation ribbon, 60/40 live K-line candlestick chart & orderbook + rarity asset cards, tactical contracts & horizontal tiered Battle Pass track).
- **Generated Stitch Trophy Vault, Leaderboard & Range Screen (`8c768249f47342c896c810247ef5bba5`)**: `projects/11345523324601601211/screens/8c768249f47342c896c810247ef5bba5` (*Eclipse Echo: Rift Protocol — Collection Trophy Vault*: spotlight museum pedestals, tabular global leaderboard & podium, open 3D gunsmith skins dock, and compact 3D shooting-range telemetry bar).

## 3D PBR 建模與渲染規範（星穹重製基準）
- **角色模型**：單角 ≤20,000 三角面（實測 16,578～19,024 面）、1024² 內嵌貼圖、非 Draco 標準 `.glb`、保留 6 主掛點與動態雙肘（位移誤差 0.0mm）。
- **四行者臉部高辨識度規格（3D／大廳頭像／HUD SVG 統一，左右以角色本位為準）**：
  - **熾弧（vanguard）**：銀白雙馬尾＋粉紅雙天線耳機、微尖元氣臉、微揚貓眼＋星芒水藍瞳、左頰青粉雙色賽博微光紋、露小虎牙自信笑。
  - **聆淵（phantom）**：深紫長直姬髮齊瀏海、冷豔鵝蛋臉、狹長上挑丹鳳眼＋菱形鎖定玫紅瞳、右眼下淚痣、微瞇冷睨。
  - **織光（aegis）**：金髮波波頭＋金光環＋左右各三片共六片浮翼、柔和幼態臉、溫潤微垂眼＋六芒聖光綠瞳、細彎眉＋聖潔淺笑。
  - **穹盾（bastion）**：黑髮鮮紅挑染＋頭帶、硬朗俐落下顎、銳利劍眉窄眼＋準星金瞳、鼻樑短戰疤、堅毅抿唇。
- **槍械模型**：4,404～9,828 三角面硬面分件（加寬青／粉／金霓虹光條與導軌倒角），槍口與握把座標與原版 0.0mm 對齊。
- **動漫著色與 PBR 紅線**：臉部暗部保底亮度 `0.56`、服裝 `0.36`、柔和輪廓光與色調映射後發光補強；`getRawClone` 與 `walkerPalette` 合批後必須重套著色；臉部／皮膚鎖定 `metalness=0`、`roughness≥0.62`、`AO≤0.35`。
