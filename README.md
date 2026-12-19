# Quick VTuber

把一张角色图做成能在浏览器中面捕、在 OBS 中叠加到直播上的虚拟主播。

## 开始使用

把本仓库克隆到 Codex 的技能目录。打开一个新会话，附上自己的角色图，输入「用 web-avatar-studio 把这张图做成能直播的数字人，给我预览和 OBS 地址」。

```sh
git clone https://github.com/soupseven/quick_vtuber.git ~/.codex/skills/web-avatar-studio
```

制作工程需要 Python 3.9+、Node.js 18+ 和支持生成图片的 Codex 环境。首次生成需要联网下载面捕模型。

在角色控制台点「预览角色动作」查看眨眼、开口和左右看。想调某个部位，可复制局部修改要求，在 Codex 中补充自己的偏好。接好摄像头与麦克风后，点「开播自检」。在「舞台与 OBS」复制地址，添加为 OBS 浏览器来源，缩到游戏画面右下角。

[摄像头与 OBS 设置](references/live.md) · [素材和依赖来源](references/credits.md)
