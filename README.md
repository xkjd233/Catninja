# 猫忍 · 断潮台

月下，断潮台。循着半枚铜符，猫忍找到了当年参与屠村的守潮将多奇。

这是一场在浏览器里玩的单人 3D 剑斗。观察多奇的刀光，抓住弹刀和反击的时机，打破两阵架势。

![猫忍站在月下的断潮台，身后是灯火和飘落的红叶](./preview.jpg)

## 第一次交手

用电脑键鼠游玩，建议使用启用硬件加速的 Edge 或 Chrome。按任意键或点左键开战。若浏览器拦截了标题曲，可在标题画面点右键听序曲。

第一轮先试着接刀。刀刃闪金光时点右键，连续弹开两刀后点左键反击。看到「危」先看刀的位置，横扫要起跳，突刺可以踏刃。开战后按 **P** 能单练招式，也能把对练速度调到 75%。

| 操作 | 键鼠 |
| --- | --- |
| 移动、蹲伏 | WASD、C |
| 闪避、疾跑 | 锁定时点按 Shift 闪避，按住并移动可疾跑 |
| 斩击、格挡 | 左键或 J 斩击，右键或 K 格挡。迎着刀光点按可弹刀 |
| 重击、居合 | 点按 L 重击，长按蓄满后松开施放居合 |
| 跳过横扫、踩头 | 按空格跳跃，空中再按一次空格 |
| 应对突刺 | 亮红光时按 Shift 踏刃，或点右键精准格挡 |
| 回春丸、烟遁、镜斩 | R、Q、F |
| 切换目标锁定、回正视角 | Tab 或中键、V |
| 暂停、继续、再战 | P 暂停或继续，暂停及结算时按 T 再战 |
| 全屏、静音、开关配乐 | G、M、B |

第一阵破势后靠近红点，点左键破面。第二阵出现「斬」时按住 **Ctrl**，快速向不同方向划动鼠标，随后自动纳刀。想单独练习这段动作，按 **P → 终斩演练**，会重置当前对局。

## 运行与发布

解压后把所有文件留在同一目录，打开 `index.html` 即可本地游玩。无需安装依赖或启动服务器。进入战斗后游戏会尝试锁定鼠标，按 P 或 Esc 可释放鼠标。若浏览器拒绝锁定，点击游戏画面重试。

使用 GitHub Pages 时，按以下步骤发布到仓库的项目网址。

1. 用 [GitHub 网页上传](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)将**解压后的文件**提交到仓库根目录，确保打开仓库就能看到 `index.html`。保留 `.nojekyll`。
2. 进入 **Settings → Pages**。在 **Build and deployment** 下选 **Deploy from a branch**，选择包含这些文件的分支（通常是 `main`）和 `/(root)`，点击 **Save**。详见 [GitHub Pages 发布设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
3. 发布完成后，在 Pages 页面点击 **Visit site**，把打开的游戏网址发给朋友。参见 [查看已发布的网站](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site#viewing-your-published-site)。

## 文件与素材

- `game.js` 包含战斗、镜头、动画和输入逻辑，`index.html` 与 `style.css` 控制界面。
- `characters.js` 和 `sounds.js` 分别打包角色模型、贴图及战斗音效。渲染使用 Three.js，附 [Three.js 许可](./LICENSE-three.txt)。
- 标题曲 `title.mp3` 为北村友香《隻狼》，战斗曲 `duel.mp3` 为《葦名弦一郎》。替换配乐时可沿用这两个文件名。

包内含真人面部贴图及两首完整配乐。公开仓库中的文件可被下载。发布前请确认肖像及素材的公开使用权限。
