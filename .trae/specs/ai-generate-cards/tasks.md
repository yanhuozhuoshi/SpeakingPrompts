# AI 生成口条卡 任务列表

- [x] Task 1: 扩展 Settings 接口和设置面板，添加 LLM 配置项
  - [x] 在 `SpeakingPromptsSettings` 接口中添加 `llmProvider`、`llmBaseUrl`、`llmApiKey`、`llmModel` 四个字段
  - [x] 更新 `DEFAULT_SETTINGS`：`llmBaseUrl` 默认 `https://api.openai.com/v1`，`llmModel` 默认 `gpt-4o`
  - [x] 在 `SpeakingPromptsSettingTab` 中添加 LLM 配置区块（API 提供商、Base URL、API Key 密码输入、模型名称）
  - [x] API Key 输入框使用 `password` 类型

- [x] Task 2: 创建 AI 生成对话框（AIGenerateModal）
  - [x] 创建 `AIGenerateModal` 类，包含题目输入框、知识点输入框（textarea）、生成按钮、取消按钮
  - [x] 实现生成加载态：按钮文字变"生成中..."，按钮禁用，显示加载动画
  - [x] 实现输入校验：题目和知识点均不能为空
  - [x] 实现 LLM 未配置校验：API Key 为空时阻止请求并提示
  - [x] 支持 Esc 取消、回车键提交

- [x] Task 3: 实现 LLM API 调用和 Prompt 构建逻辑
  - [x] 实现 `buildAIPrompt(topic: string, knowledge: string)` 方法，构建 System Prompt 和 User Message
  - [x] 实现 `callLLM(settings, messages)` 方法，使用 `requestUrl` 调用 Chat Completions API
  - [x] 请求适配用户配置的 Base URL、API Key、Model
  - [x] 超时时间设为 60 秒
  - [x] 实现错误处理：网络错误、认证失败、超时等，返回友好的中文错误信息

- [x] Task 4: 实现 AI 响应解析和模板填充逻辑
  - [x] 实现 `parseAIResponse(content: string)` 方法，解析 JSON 响应提取四个字段
  - [x] 实现 JSON 解析失败的兜底：正则匹配提取关键词、回答等内容
  - [x] 实现 `generateAICardTemplate(title, aiResult)` 方法，将 AI 结果填入口条卡模板
  - [x] 模板各区块填充到对应引用块 `>` 中，空内容保留 `> ` 占位

- [x] Task 5: 整合 AI 生成流程到插件主入口
  - [x] 在 `main.ts` 中注册 `ai-generate-speaking-card` 命令
  - [x] 添加第二个侧边栏图标 `brain`（用于 AI 生成入口）
  - [x] 实现完整生成流程：打开 Modal → 用户输入 → 调 API → 解析 → 创建文件 → 打开文件 → 通知
  - [x] 确保与手动新建口条卡功能互不冲突

- [x] Task 6: 添加 CSS 样式（AI 对话框 + 加载态）
  - [x] 在 `styles.css` 中添加 AI 生成对话框样式（textarea 样式、按钮排列）
  - [x] 添加加载动画样式（旋转 spinner）
  - [x] 添加错误提示样式

- [x] Task 7: 构建验证
  - [x] 运行 `npm run build` 确保 TypeScript 编译和 esbuild 打包成功
  - [ ] 手动测试完整 AI 生成流程

# Task Dependencies
- Task 2 依赖于 Task 1（需要 Settings 中配置项就绪）
- Task 3 可独立进行（函数实现不依赖 UI）
- Task 4 可独立进行（函数实现不依赖 UI）
- Task 5 依赖于 Task 2、Task 3、Task 4
- Task 6 可独立进行
- Task 7 依赖于 Task 1-6
