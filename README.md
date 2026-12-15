# 纸间星旅 · Paper Starbound

单人 2.5D 横版动作冒险：黄雨衣小旅人穿过七种天光，点亮北斗；雨、雾、雪中的三件线索还会开启紫色梦境。

这是从原制作目录整理出的独立项目。代码、Three.js、角色、NPC、七张实际使用的 Kenney 纹理和八首音乐均在本目录，不依赖原电脑上的素材目录或运行时外部 CDN。

![真实游戏画面](docs/preview.png)

## 直接试玩

本地打包已完成，线上仓库与 demo 尚未创建，本文没有已经生效的线上链接。
发布后项目链接通常为 `https://你的GitHub用户名.github.io/仓库名/`，实际地址以 GitHub Pages 部署结果为准。

部署方法见 [DEPLOYMENT.md](DEPLOYMENT.md)。已准备自动测试、构建和 Pages 发布工作流。

## 本地运行

安装 Node.js 22 或更新版本后，在本目录运行：

```sh
npm start
```

打开 http://127.0.0.1:4173/ 。Windows 也可双击「启动游戏.cmd」。
没有 npm 时可直接执行 `node game/server.mjs`。项目没有需要安装的 npm 依赖，无需 `npm install`。

不要直接双击 index.html：file:// 对模块和纹理的加载有限制。本地 Node 只提供 HTTP 静态文件；线上 GitHub Pages 负责相同的工作。

## 操作

| 操作 | 按键 |
| --- | --- |
| 左右移动 | A / D、左右箭头 |
| 跳跃、二段跳 | W / 空格 / 上箭头 |
| 冲刺 | S / Shift |
| 攻击 | J / K |
| 查看线索、交谈 | E |
| 暂停 | Esc / P |

每关有12枚收集物；至少收集9枚，并在终点与NPC交谈后进入星门。
首次点击「开始冒险」或「观看试玩」解锁音频，右上角可分别调整音乐和音效。
需要支持 WebGL 2 的现代浏览器；玩家打开线上 demo 不需要安装 Node.js 或引擎编辑器。

## 关卡

| 关卡 | 核心差异 |
| --- | --- |
| 星空 | 基础跑跳与攻击教学 |
| 朝霞 | 连续登高云阶 |
| 晴空 | 上下分岔，任一路径可收足通关数量 |
| 雨夜 | 无怪物，躲避有预警的周期坠雨 |
| 雾天 | 固定站点之间等待、搭乘移动渡台 |
| 晚霞 | 下降路线、错落落点与更快敌人 |
| 雪夜 | 高低冰面，提前刹车或反向制动 |
| 梦境 | 三件唯一线索开启的隐藏篇章，完成后返回原关 |

七个普通关各奖励一颗北斗星，全部通关连接完整星图。隐藏梦境奖励紫色回声，不是第八颗北斗星。
存档在当前浏览器的 localStorage；本地网址和线上 demo 的存档不互通，不上传云端。

## 引擎已经包含了什么

`game/scene.mjs` 从 `vendor/three.module.js` 导入 Three.js，并创建 WebGLRenderer、Scene、OrthographicCamera。
Three.js 负责场景与渲染；`game/physics.mjs` 实现 1/120 秒固定步长的2D碰撞和操作规则。
`game/hero.mjs` 使用原PNG的等比网格和局部关节变形做动作。

**已经调用 Three.js，无需再安装 Unity、Godot 或其他引擎。** 没有另建账号、数据库或后台管理服务。

## 开发与验证

```sh
npm test
npm run check
npm run build
```

- test：物理、旅程、关卡机制与音乐控制测试。
- check：运行文件、模块相对路径、大小写、文件大小与意外本机路径检查。
- build：仅复制 runtime-manifest.json 白名单到 dist/，作为静态 demo；不打包本地服务器或测试。
- verification/ 与 dist/ 为自动生成目录，不提交到 GitHub。

本地发布检查已验证：独立dist挂在 /paper-starbound/ 下，八关与八首音乐可加载、音乐实际播放、NPC问答与星图正常，缺失文件和运行时外网请求均为0。
检查记录见 [docs/browser-validation.json](docs/browser-validation.json)。这是本地模拟Pages路径的结果，不表示已经测试了线上GitHub CDN。

## 文件结构

```text
index.html                  游戏入口
game/                       玩法、画面、动画、UI、音频；server.mjs只供本地
assets/                     主角、8位NPC、8首MP3、音频署名
PNG/Default/                实际使用的7张Kenney纹理
vendor/                     Three.js模块及原MIT许可
licenses/                   第三方说明与Kenney许可
tests/                      音乐模块测试
tools/                      核验与静态打包
.github/workflows/pages.yml GitHub Pages发布配置
```

## 许可状态

**公开仓库不自动等于已经按开源许可证授权。** 目前未替项目所有者决定自有代码和美术的复用许可证，因此 package.json 暂标 UNLICENSED。
正式作为开源项目发布时，可以选择 MIT 等代码许可；美术复用范围单独说明。详情见 [LICENSE-STATUS.md](LICENSE-STATUS.md)。

第三方材料分别保留原许可：Three.js 为 MIT，Kenney 纹理为 CC0，Scott Buckley 的八首音乐为 CC BY 4.0。
音乐逐曲署名和来源见 [assets/music/CREDITS.txt](assets/music/CREDITS.txt)，不要把整个项目标成CC0。
