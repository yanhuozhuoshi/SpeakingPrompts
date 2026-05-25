# 面试口条卡插件 任务列表

- [x] Task 1: 初始化 Obsidian 插件项目骨架
  - [x] 创建 `package.json`，配置项目元信息、依赖（obsidian、typescript、esbuild）
  - [x] 创建 `tsconfig.json` 和 `esbuild.config.mjs`
  - [x] 创建 `manifest.json`，定义插件 ID、名称、版本、最低 Obsidian 版本
  - [x] 创建 `main.ts` 插件入口文件，实现 `Plugin` 基类的 `onload` 和 `onunload` 生命周期

- [x] Task 2: 实现新建口条卡命令和侧边栏图标
  - [x] 在 `main.ts` 中注册"新建口条卡"命令（command）
  - [x] 在 `main.ts` 中添加 Ribbon 侧边栏图标（使用 lucide `pen-tool` 图标）
  - [x] 命令和图标均绑定到同一个触发函数 `activateCreateCard()`

- [x] Task 3: 实现输入对话框（Modal）
  - [x] 创建 `CreateCardModal` 类，继承 Obsidian 的 `Modal`
  - [x] 对话框包含：标题文案、输入框、新建按钮、取消按钮
  - [x] 实现回车键提交、Esc 键取消
  - [x] 输入为空时阻止提交并给出提示

- [x] Task 4: 实现口条卡模板生成逻辑
  - [x] 实现 `generateCardTemplate(title: string): string` 方法，按 spec 中定义的模板生成 Markdown 内容
  - [x] 模板包含五个分区：题目、关键词（🔑）、60秒回答（⏱️）、容易追问（❓）、追问回答（💬）

- [x] Task 5: 实现文件创建和存储路径管理
  - [x] 实现创建文件逻辑：检查默认文件夹 `SpeakingPrompts/` 是否存在，不存在则创建
  - [x] 将生成的模板内容写入以题目名命名的 `.md` 文件
  - [x] 创建成功后，自动在 Obsidian 中打开新创建的文件

- [x] Task 6: 实现插件设置（Settings）
  - [x] 创建 `Settings` 接口，包含 `folderPath` 字段（默认值 `SpeakingPrompts`）
  - [x] 创建 `SettingTab` 类，继承 `PluginSettingTab`，提供文件夹路径输入框
  - [x] 在 `main.ts` 中注册设置面板

- [x] Task 7: 设计并实现口条卡 CSS 视觉样式
  - [x] 创建 `styles.css`，定义卡片在预览模式下的视觉样式
  - [x] 配色方案：低饱和度暖色调（奶油色背景、柔和的边框色、分区标题不同颜色区分）
  - [x] 排版：清晰的区块间距、圆角卡片效果、图标与文字协调、适中的行高和字号
  - [x] 各分区使用不同的左边框颜色视觉区分（如：关键词=蓝色、60秒回答=绿色、容易追问=橙色、追问回答=紫色）
  - [x] 引用块（`> `）内的内容需要足够的视觉留白和可读性

- [x] Task 8: 测试验证与构建
  - [x] 运行 `npm run build` 确保项目可成功构建
  - [x] 生成 `main.js` 和 `styles.css` 输出文件
  - [ ] 人工验证：将插件加载到 Obsidian 中，测试完整流程

# Task Dependencies
- Task 2 依赖于 Task 1
- Task 3 依赖于 Task 1
- Task 4 依赖于 Task 1
- Task 5 依赖于 Task 3 和 Task 4
- Task 6 依赖于 Task 1
- Task 7 可独立进行
- Task 8 依赖于 Task 2、Task 3、Task 4、Task 5、Task 6、Task 7
