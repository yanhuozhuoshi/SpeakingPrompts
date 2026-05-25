# Dawn Purple 视觉改造 任务列表

- [x] Task 1: 建立 Dawn Purple CSS 设计令牌系统
  - [x] 在 `.speaking-prompts-card` 内部定义完整的 CSS 自定义属性（`--dp-*`）
  - [x] 定义 Primary 色系：`#7B61FF` / `#6A52F5` / `#F3EEFF` / `#E4D9FF`
  - [x] 定义语义色：Success `#52C41A`、Warning `#FAAD14`、Error `#FF7875`、Info `#69B1FF`
  - [x] 定义背景色：Page `#FAF8F5`、Card `rgba(255,255,255,0.82)`、Sidebar `rgba(255,255,255,0.72)`
  - [x] 定义圆角系统：sm `12px`、card `20px`、lg `28px`、btn `14px`、input `16px`
  - [x] 定义阴影系统：default / hover 两档
  - [x] 定义动效系统：`0.25s cubic-bezier(0.4, 0, 0.2, 1)`

- [x] Task 2: 重构 H1 题目 Hero 区（毛玻璃晨曦感）
  - [x] 背景：`linear-gradient(135deg, rgba(123,97,255,0.12), rgba(123,97,255,0.04))` + `backdrop-filter: blur(20px)`
  - [x] 圆角：`28px`，大内边距
  - [x] 底部金色装饰下划线（Hover 拉长）
  - [x] 字体颜色：深紫灰 `#2D2640`
  - [x] Hover：`translateY(-1px)` + 轻微光晕增强

- [x] Task 3: 重构 H2 分区标题（图标容器 + 文字）
  - [x] 移除渐变 Pill 胶囊样式
  - [x] 改为"紫色柔光图标容器 + 文字"布局
  - [x] 图标容器：`background: #F3EEFF`、`12px` 圆角、`8px` padding
  - [x] 文字颜色 `#595168`、`font-weight: 600`
  - [x] 四个分区标题通过 `nth-of-type` 匹配不同分区，图标容器颜色保持一致（统一紫色）

- [x] Task 4: 重构 Blockquote 分区内容卡片（毛玻璃 + 顶边色彩条）
  - [x] 背景：`rgba(255,255,255,0.78)` + `backdrop-filter: blur(20px)`
  - [x] 边框：`1px solid rgba(255,255,255,0.6)`
  - [x] 圆角：`20px`
  - [x] 移除 `::before` 左侧色彩竖条，改为顶部 4px 宽水平色彩条
  - [x] 移除 `::after` ✦ 角标装饰
  - [x] 内边距：`20px 24px`（对称，无左侧额外偏移）
  - [x] 段落文字颜色 `#595168`、空占位符 `#B8B0C0`
  - [x] 阴影默认 `0 4px 20px rgba(123,97,255,0.06), 0 2px 8px rgba(0,0,0,0.03)`
  - [x] Hover：`translateY(-1px)` + `0 8px 30px rgba(123,97,255,0.12)`

- [x] Task 5: 重构暗色模式适配
  - [x] H1：渐变 `rgba(123,97,255,0.18)` → `rgba(123,97,255,0.06)`，文字 `#D0C8E0`
  - [x] Blockquote：背景 `rgba(30,28,40,0.78)`，边框 `rgba(255,255,255,0.08)`，文字 `#B8B0C8`
  - [x] H2 图标容器：背景 `rgba(123,97,255,0.18)`，文字 `#C0B8D0`
  - [x] 暗色 Hover 微调阴影

- [x] Task 6: 重构模态框按钮与输入框样式
  - [x] Submit 按钮：`background: #7B61FF`，Hover `#6A52F5`，圆角 `14px`
  - [x] Cancel 按钮：圆角 `14px`
  - [x] 输入框 / textarea 圆角改为 `16px`
  - [x] 按钮和输入框 Focus 光晕使用 Dawn Purple 色调

- [x] Task 7: 构建验证与示例更新
  - [x] 运行 `npm run build` 确保构建通过
  - [x] 更新示例 Markdown 文件以匹配新卡片结构
  - [x] 测试暗色/亮色双模式

# Task Dependencies
- Task 2-6 均依赖 Task 1（设计令牌先行定义）
- Task 2、3、4、5、6 可并行进行
- Task 7 依赖所有前置任务
