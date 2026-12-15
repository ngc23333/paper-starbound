# 发布 GitHub 项目与可玩 demo

## 已经准备好的部分

独立代码和运行资产、本地通用启动脚本、运行资源白名单、自动测试、静态构建与GitHub Pages工作流。
原制作目录的录像、教程大图、Python运行环境、备份和开发机路径未带入项目。
当前只完成本地准备；未创建或推送远程仓库、未发布互联网demo。

## 推荐：GitHub Pages + Actions

1. 在 GitHub 新建一个公开仓库，例如 paper-starbound。若使用 GitHub Free，公开仓库可使用 Pages。
2. 将本文件所在文件夹的内容作为仓库根目录上传或用 Git 推送，注意带上隐藏的 .github 目录。
   不要把原素材总目录上传；也不要提交生成的 dist/、verification/ 或 ZIP。
3. 仓库 Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**。
4. 将本项目推送到 main 分支；若初次推送时 Pages 尚未设置，可在 Actions 中手动运行 Deploy playable demo to GitHub Pages。
5. 等待 build 和 deploy 完成，打开 Settings → Pages 显示的实际网址。

发布流程会先核验文件、跑测试，再从白名单生成 dist/，只发布该静态目录。
Node只在GitHub构建机器中做复制和测试，demo访客的浏览器直接运行游戏。

示例命令（需先填写自己的用户名、配置Git身份，并完成登录；下列命令没有替你执行）：

```sh
git init -b main
git add .
git commit -m "Prepare Paper Starbound playable demo"
git remote add origin https://github.com/YOUR_GITHUB_NAME/paper-starbound.git
git push -u origin main
```

也可使用GitHub Desktop操作，最终仓库根目录应直接看到index.html、game、assets、vendor、.github。

## demo网址与引擎

项目站点通常为 https://YOUR_GITHUB_NAME.github.io/paper-starbound/ 。
这只是格式示例，不是已上线链接。以部署返回的URL为准。
游戏已有完整的相对资源路径，支持项目子目录；改变仓库名不需要将素材路径改成绝对路径。

Three.js已经放在vendor，浏览器会自动下载和调用。玩家不用安装引擎、Node或额外插件。
无需额外部署游戏后台；本地Node服务不会在GitHub Pages中运行。

## 部署前后检查

- 确认自有代码和美术的许可方案；第三方保留各自署名。
- 打开demo后点击开始冒险，避免将浏览器自动播放限制误认为音乐丢失。
- 核对八关图片、NPC、雨滴、渡台、冰面与八首音乐均能载入。
- 在真正的线上地址检查浏览器Console/Network以及MP3响应；本地通过不等于线上CDN已实测。
- 本地与线上是不同origin，存档默认独立，旧存档不会自动搬过去。
- 完整资源约111MB，主要是八首音乐。单文件均低于GitHub常规文件大小限制；首屏只准备当前曲，不会预先加载八首整曲。
- GitHub Pages有体积和带宽限制；较大访问量时按实际使用量评估静态托管或CDN。不要频繁提交同一批MP3的重复转码版本。

## 官方文档

- GitHub Pages：https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- Actions发布流程：https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- 配置发布来源：https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- 文件大小：https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github
- Pages限制：https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
