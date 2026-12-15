# 项目许可状态

本文件记录当前整理状态，不替项目所有者授予新的许可。

## 自有源码

原制作目录没有独立覆盖游戏源码的LICENSE。公开到GitHub可让人阅读/查看，不自动授予任意复用授权。
本整理包没有擅自将整个项目改为MIT或CC0；package.json使用UNLICENSED，直到所有者选定许可证。

如果目标是允许别人学习、修改、复用代码，建议选择MIT等明确的开源许可，再添加根目录LICENSE并更新package.json。
将代码与美术许可分开，不应把第三方音乐纳入自己的MIT授予。
GitHub关于许可的说明：https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository

## 项目角色与NPC

主角为项目提供并在创作流程中使用的撕纸角色PNG；NPC按该画风生成。
本地保留的NPC提示词见docs/npc-generation-prompts.json。
没有把这些图声明为Kenney素材或CC0；如要授予别人复用，应由项目所有者明确美术使用范围。
原始生成记录中的开发机文件系统路径没有复制到公开包。

## 第三方

- vendor/three.module.js、three.core.js：Three.js作者，MIT；原文在vendor/THREE-LICENSE.txt。
- PNG/Default七张素材：Kenney Simple Space，CC0；原文在licenses/Kenney-CC0.txt。
- assets/music八首MP3：Scott Buckley，CC BY 4.0；逐曲署名见assets/music/CREDITS.txt。

第三方权利与许可不因为仓库公开或自有代码采用MIT而改变。
