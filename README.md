# 篮球贪吃蛇 · 网页版

一个不用安装、打开浏览器就能玩的贪吃蛇小游戏，使用原生 HTML、CSS、JavaScript 编写，没有第三方依赖。

**在线试玩：** <https://isxiaoxu.github.io/basketball-snake/>

## 本地运行

最简单的办法是直接双击 `index.html`。

也可以启动一个本地服务器（更接近真实网站的访问方式）：

```bash
cd basketball-snake
python -m http.server 8000
```

然后打开：

```text
http://localhost:8000
```

## 文件说明

| 文件 | 负责什么 |
| --- | --- |
| `index.html` | 页面结构：标题、计分板、Canvas、按钮、遮罩层 |
| `style.css` | 页面样式：配色、布局、响应式手机界面、动画 |
| `game.js` | 游戏逻辑：蛇的移动、食物、碰撞、分数、绘制、键盘和触摸控制 |

这三个文件对应网站开发最基础的三个部分：

- **HTML** 决定页面上有什么；
- **CSS** 决定页面长什么样；
- **JavaScript** 决定页面能做什么。

## 这个项目里可以学到的前端知识

1. **页面的基本结构**
   `index.html` 使用了语义化标签，例如 `header`、`main`、`section`、`footer`。

2. **CSS 变量和响应式布局**
   `style.css` 开头的 `:root` 定义了颜色变量，修改那里就能换主题。
   页面用 Flexbox、Grid 和媒体查询适配手机屏幕。

3. **Canvas 绘图**
   `game.js` 使用 `<canvas>` 绘制球场、蛇、篮球和粒子效果。
   这适合需要频繁刷新画面的游戏和动画。

4. **游戏循环**
   通过 `requestAnimationFrame` 不断地“更新状态 → 重新绘制”。
   蛇按固定时间间隔移动，而不是每一帧都移动。

5. **状态机**
   游戏有 `ready`、`running`、`paused`、`over`、`won` 五种状态，
   不同状态决定按键行为、遮罩层内容和暂停按钮是否可用。

6. **碰撞检测**
   每次移动时检查新蛇头是否撞墙、是否碰到自己的身体，以及是否吃到篮球。

7. **本地存储**
   最高分通过 `localStorage` 保存在浏览器里，刷新页面也不会丢失。
   它只存在当前电脑的浏览器中，不会上传到服务器。

8. **触摸和键盘输入**
   电脑上可以使用方向键 / WASD；手机上可以滑动棋盘，或使用屏幕方向键。

## 部署到 GitHub Pages

这是最简单、免费的静态网站托管方式之一。

1. 登录 GitHub，新建一个 **Public** 仓库，例如 `basketball-snake`。
2. 把当前文件夹里的文件上传到仓库，保证仓库根目录能直接看到 `index.html`。
3. 打开仓库的 **Settings → Pages**。
4. 在 **Build and deployment** 中选择 **Deploy from a branch**。
5. 分支选择 `main`，目录选择 `/ (root)`，然后保存。
6. 等待约 1–2 分钟，访问：

```text
https://你的GitHub用户名.github.io/仓库名/
```

也可以把整个文件夹拖到 [Netlify Drop](https://app.netlify.com/drop)，几秒钟就能得到一个可以分享的网址。

## 想自己改点什么？

- 改颜色：编辑 `style.css` 里的 `:root` 变量。
- 改初始速度：编辑 `game.js` 里的 `START_DELAY`。
- 改最快速度：编辑 `game.js` 里的 `MIN_DELAY`。
- 改篮球数量、增加障碍物：从 `spawnFood()` 和 `stepGame()` 两处逻辑入手。
- 增加在线排行榜：需要再写一个后端和数据库；当前版本是纯前端，不需要服务器。
