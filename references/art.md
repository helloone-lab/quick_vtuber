parts.json 是从后向前绘制的数组。首层必须与角色画布同尺寸。其余层可用等大透明 PNG，或用 rect=[左,上,宽,高] 放置紧裁部件，各值均为原画尺寸比例。pivot 为 [x,y] 比例：头发、脸和五官用同一个脖根，袖子用各自肩缝。不要逐张自动居中。以下是局部清单片段：
```json
[
 {"src":"torso.png","role":"body"},
 {"src":"face.png","role":"head","pivot":[0.52,0.42]},
 {"src":"brow.png","role":"brow","slot":"brows"},
 {"src":"brow-angry.png","role":"brow","slot":"brows","expression":"angry"},
 {"src":"blush.png","role":"cheek","expression":"shy"},
 {"src":"small.png","role":"mouth-small","rect":[0.47,0.32,0.06,0.025]},
 {"src":"fringe.png","role":"fringe"},
 {"src":"hands-pad.png","role":"body","mode":"pad"}
]
```
按实际素材补全：head 含后发/脸底、fringe 为前发。eye-open、eye-half、eye-closed 和 iris 用于开合和视线。mouth-rest、mouth-small、mouth-open 按连续输入选档，静音恢复微笑。brow、cheek 画眉及腮红。expression 允许 smile、shy、angry、sad、surprised。共享 slot 的层由当前表情或姿势的专属部件替换；两个同时显示的部件使用不同 slot。未标 expression 的层在所有表情下可用。mode 支持 normal 和 pad，未标记的部件两种姿势共用。画面左右袖分别用 sleeve-left / sleeve-right；相连的手和手柄用 body 保持握持。渲染器为本地 render.js，可按新角色细化遮罩及变形。
