# Dawn Purple 视觉系统改造 Spec

## Why
当前口条卡的 Phycat-Mauve 风格缺乏"卡片感"，色彩偏暗、圆角过小、阴影厚重，不符合用户期望的"温暖、晨曦感、陪伴成长"的视觉气质。需要用 Dawn Purple（晨曦紫）设计系统全面重写 CSS，实现类似 macOS + Notion + Arc Browser 的柔和温润的高级感。

## What Changes
- **BREAKING**: 完全重写 `styles.css`，废弃所有旧 CSS 变量和规则
- 替换色板：从 Mauve 紫切换为 Dawn Purple `#7B61FF` 主色调
- 圆角系统：全部替换为大圆角（12px ~ 28px）
- 阴影系统：从厚重阴影改为轻量扩散光晕
- 毛玻璃效果：卡片和标题使用 `backdrop-filter: blur()` + 半透明背景
- 分区卡片重构：从渐变胶囊标题 + 单色引用块改为独立卡片式布局
- 动画全面降速：统一使用 `0.25s cubic-bezier(0.4, 0, 0.2, 1)`
- 模态框按钮配色同步更新

## Impact
- Affected specs: `speaking-prompt-card-plugin`（视觉样式部分）、`ai-generate-cards`（模态框样式）
- Affected code: 仅 `styles.css`，`main.ts` 无需改动
- 不影响功能逻辑，仅改变渲染视觉效果

## ADDED Requirements

### Requirement: Dawn Purple 色彩系统
系统 SHALL 使用以 Dawn Purple `#7B61FF` 为核心的柔和暖色调色板。

#### Scenario: CSS 变量定义
- **WHEN** CSS 被加载
- **THEN** `.speaking-prompts-card` 容器内定义完整的 CSS 自定义属性，包含：
  - Primary: `#7B61FF` / `#6A52F5`(Hover) / `#F3EEFF`(Light) / `#E4D9FF`(Border)
  - Success: `#52C41A` / Warning: `#FAAD14` / Error: `#FF7875` / Info: `#69B1FF`
  - 页面背景 `#FAF8F5`（暖白底）
  - 卡片背景 `rgba(255,255,255,0.82)`
  - 暗色模式卡片背景 `rgba(30,28,40,0.82)`

#### Scenario: 禁用色
- **WHEN** 任何口条卡元素渲染
- **THEN** 禁止使用纯黑 `#000`、高饱和霓虹色、纯白刺眼 `#FFF` 背景

### Requirement: 大圆角系统
系统 SHALL 在所有卡片、按钮、输入框上使用大圆角，范围 12px ~ 28px。

#### Scenario: 圆角数值
- **WHEN** 各类 UI 元素渲染
- **THEN** 
  - 卡片容器 borderRadius: `20px`
  - 大卡片（题目 Hero 区）borderRadius: `28px`
  - 模态框按钮 borderRadius: `14px`
  - 输入框 borderRadius: `16px`
  - 小元素 borderRadius: `12px`

### Requirement: 轻量扩散阴影系统
系统 SHALL 使用极轻型的大范围扩散阴影，不使用厚重投影。

#### Scenario: 默认卡片阴影
- **WHEN** 分区内容卡片渲染
- **THEN** box-shadow 为 `0 4px 20px rgba(123,97,255,0.06), 0 2px 8px rgba(0,0,0,0.03)`

#### Scenario: Hover 阴影
- **WHEN** 用户悬停在卡片上
- **THEN** 阴影加深为 `0 8px 30px rgba(123,97,255,0.12)`，同时 `transform: translateY(-1px)`

### Requirement: 毛玻璃与半透明感
系统 SHALL 大量使用 `backdrop-filter: blur()` 和半透明背景营造晨雾柔光感。

#### Scenario: 毛玻璃卡片
- **WHEN** 分区内容区域渲染
- **THEN** 卡片使用 `background: rgba(255,255,255,0.78)` + `border: 1px solid rgba(255,255,255,0.6)` + `backdrop-filter: blur(20px)`

#### Scenario: 毛玻璃 Hero 标题区
- **WHEN** 题目标题区渲染
- **THEN** 标题 Hero 卡片使用 `background: linear-gradient(135deg, rgba(123,97,255,0.12), rgba(123,97,255,0.04))` + `backdrop-filter: blur(20px)`，营造晨光透过雾气的感觉

### Requirement: 分区标题重构
系统 SHALL 将 H2 分区标题从"渐变胶囊 Pill"改为"图标容器 + 文字"的柔和卡片风格。

#### Scenario: 分区标题样式
- **WHEN** H2 分区标题渲染
- **THEN** 
  - 字体：`1.15em`、`font-weight: 600`、颜色 `#595168`
  - 图标容器：`background: #F3EEFF`、`border-radius: 12px`、`padding: 8px`，包含对应 emoji 图标
  - 整体无背景、无渐变、无 Pill 形状，仅靠图标容器形成视觉锚点

### Requirement: 分区内容卡片重构
系统 SHALL 将 blockquote 从"浅紫底 + 左边色彩条"改为"独立毛玻璃卡片 + 顶部色彩条"。

#### Scenario: 分区卡片渲染
- **WHEN** blockquote 内容区域渲染
- **THEN**
  - 背景 `rgba(255,255,255,0.78)` + `backdrop-filter: blur(20px)`
  - 边框 `1px solid rgba(255,255,255,0.6)`
  - 圆角 `20px`
  - 顶部 4px 色彩条（使用 `::before` 绝对定位在顶部），四色分区：关键词蓝、60秒回答绿、容易追问琥珀、追问回答紫
  - 内边距 `padding: 20px 24px`（去除了左侧额外留白）
  - 段落文字颜色 `#595168`，行高 `1.85`
  - Hover: `translateY(-1px)` + 阴影增强

### Requirement: 慢柔和动画
系统 SHALL 统一使用缓慢、柔和、带惯性的动画曲线，杜绝任何弹跳、炫技动效。

#### Scenario: 过渡动画
- **WHEN** 任意元素发生 hover/press/active 状态切换
- **THEN** 使用 `transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1)`

#### Scenario: Hover 浮起动效
- **WHEN** 用户悬停可交互元素
- **THEN** 元素微微上浮 `translateY(-1px)`，伴随微弱光晕增强，禁止弹跳、禁止大幅位移

### Requirement: 暗色模式适配
系统 SHALL 提供完整的暗色模式视觉降级，保持晨雾感的同时降低亮度。

#### Scenario: 暗色模式渲染
- **WHEN** Obsidian 处于暗色主题
- **THEN**
  - 卡片背景切换为 `rgba(30,28,40,0.78)`
  - 卡片边框 `rgba(255,255,255,0.08)`
  - 字体颜色切换为 `#C8C0D8`
  - Hero 区渐变切换为 `linear-gradient(135deg, rgba(123,97,255,0.18), rgba(123,97,255,0.06))`

### Requirement: 模态框视觉同步
系统 SHALL 将创建卡片对话框和 AI 生成对话框的按钮样式与 Dawn Purple 主色调保持一致。

#### Scenario: 提交按钮
- **WHEN** 模态框中的"新建"/"AI 生成"按钮渲染
- **THEN** 按钮背景色 `#7B61FF`，Hover `#6A52F5`，圆角 `14px`，阴影使用轻量紫色光晕

### Requirement: 移动端适配
系统 SHALL 在移动端缩放卡片尺寸和间距以适配小屏。

#### Scenario: 移动端渲染
- **WHEN** 视口宽度 ≤ 600px
- **THEN** 圆角缩小 2px、内边距缩小 4-8px、字体缩小 0.1em
