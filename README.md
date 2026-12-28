# Quick VTuber

**一张角色图，一个摄像头，就能开启自己的虚拟主播体验。**

Turn a character illustration into a browser-based, face-tracked virtual avatar ready for OBS streaming.

[下载测试版 / Releases](https://github.com/helloone-lab/quick_vtuber/releases/tag/v0.2.0) · [角色制作](#用-skill-制作角色) · [直播设置](references/live.md)

## 它能做什么？

- **角色制作**：使用 Codex Skill 将角色图拆分并构建为可交互的浏览器角色。
- **实时面捕**：通过摄像头驱动眨眼、开口和视线等角色动作。
- **OBS 直播集成**：以浏览器来源叠加到直播画面。
- **本地运行**：试用包包含运行环境与面捕模型，使用时无需 Codex 账号。

```mermaid
flowchart LR
    A[角色图] --> B[角色制作]
    B --> C[浏览器角色]
    D[摄像头] --> E[面部追踪]
    E --> C
    C --> F[OBS 直播]
```

Windows x64 已提供测试版；macOS Apple 芯片与 Intel 版本已打包，仍待真机验证。

## 下载直播工具

[Windows x64](https://github.com/helloone-lab/quick_vtuber/releases/download/v0.2.0/Quick-VTuber-Windows-x64.zip) · [Mac Apple 芯片](https://github.com/helloone-lab/quick_vtuber/releases/download/v0.2.0/Quick-VTuber-Mac-arm64.zip) · [Mac Intel](https://github.com/helloone-lab/quick_vtuber/releases/download/v0.2.0/Quick-VTuber-Mac-x64.zip)

解压后双击 Start-Windows.cmd 或 Start-Mac.command。试用包内置运行环境、面捕模型与柯南演示角色，无需 Codex 账号。打开本机控制台后开启面捕，在 OBS 添加浏览器来源并填入控制台提供的地址。Mac 两种架构已打包，尚待真机验证。

导入其他角色时，把该工程的 avatar.js 和 assets-rebuilt 放到启动器旁的 character 文件夹，再重新启动。演示角色以用户提供的《名侦探柯南》角色图为参考，角色权利归原权利人。

## 用 Skill 制作角色

把本仓库克隆到 Codex 的技能目录。打开一个新会话，附上自己的角色图，输入「用 web-avatar-studio 把这张图做成能直播的数字人，给我预览和 OBS 地址」。

```sh
git clone https://github.com/helloone-lab/quick_vtuber.git ~/.codex/skills/web-avatar-studio
```

制作工程需要 Python 3.9+、Node.js 18+ 和支持生成图片的 Codex 环境。首次生成需要联网下载面捕模型。

在角色控制台点「预览角色动作」查看眨眼、开口和左右看。想调某个部位，可复制局部修改要求，在 Codex 中补充自己的偏好。接好摄像头与麦克风后，点「开播自检」。在「舞台与 OBS」复制地址，添加为 OBS 浏览器来源，缩到游戏画面右下角。

[摄像头与 OBS 设置](references/live.md) · [素材和依赖来源](references/credits.md)
