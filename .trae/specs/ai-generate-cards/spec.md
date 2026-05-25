# AI 生成口条卡 Spec

## Why
用户需要针对特定面试题目和知识点，快速生成完整口条卡内容。通过接入大模型 API，输入题目名称和相关知识点后，自动生成关键词、60秒回答、容易追问、追问回答四部分内容，大幅提升面试准备效率。

## What Changes
- 新增 LLM 配置管理：支持自定义 API 提供商、Base URL、API Key、模型名称
- 新增"AI 生成口条卡"命令和侧边栏按钮入口（区别于手动新建口条卡）
- 新增 AI 生成对话框：输入题目名称 + 知识点，点击生成后调用 LLM API
- 生成完成后自动创建包含完整内容的口条卡 Markdown 文件
- API Key 通过 Obsidian 内置 `loadData`/`saveData` 加密存储

## Impact
- Affected specs: `speaking-prompt-card-plugin`（扩展，非破坏性变更）
- Affected code: `main.ts`（新增 LLM 配置、AI Modal、API 调用逻辑）
- 旧的口条卡手动创建功能保持不变

## ADDED Requirements

### Requirement: LLM 配置管理
系统 SHALL 在插件设置面板中提供 LLM 配置区块，允许用户配置大模型连接信息。

#### Scenario: 配置 LLM 参数
- **WHEN** 用户打开插件设置
- **THEN** 设置面板显示 LLM 配置区块，包含：API 提供商（文本输入）、Base URL（文本输入）、API Key（密码输入）、模型名称（文本输入）

#### Scenario: 默认 LLM 配置
- **WHEN** 用户首次使用插件
- **THEN** LLM 默认 Base URL 为 `https://api.openai.com/v1`，模型名称为 `gpt-4o`，其余字段为空

#### Scenario: 配置持久化
- **WHEN** 用户修改并保存 LLM 配置
- **THEN** 配置通过 Obsidian Data API 持久化，API Key 存入插件 data.json

### Requirement: AI 生成口条卡入口
系统 SHALL 提供"AI 生成口条卡"命令和侧边栏按钮，与手动新建入口并列。

#### Scenario: 通过命令面板触发
- **WHEN** 用户打开命令面板并搜索"AI 生成口条卡"
- **THEN** 弹出 AI 生成对话框

#### Scenario: 通过侧边栏图标触发
- **WHEN** 用户点击侧边栏第二个插件图标（brain 图标）
- **THEN** 弹出 AI 生成对话框

### Requirement: AI 生成对话框
系统 SHALL 提供 AI 生成对话框，包含题目输入框、知识点输入框和生成按钮。

#### Scenario: 输入题目和知识点并生成
- **WHEN** 用户输入题目名称和知识点，点击"AI 生成"
- **THEN** 系统构建 Prompt 调用 LLM API，生成按钮变为加载状态，期间不可重复点击

#### Scenario: 生成成功
- **WHEN** LLM API 返回有效响应
- **THEN** 系统解析 JSON 响应（关键词、60秒回答、容易追问、追问回答），创建完整口条卡文件，自动打开新文件，关闭对话框，显示"生成成功"通知

#### Scenario: 生成失败 — API 错误
- **WHEN** LLM API 调用失败（网络错误、认证失败、超时等）
- **THEN** 显示具体错误提示，对话框保持打开，允许用户修改后重试

#### Scenario: 生成失败 — JSON 解析错误
- **WHEN** LLM 返回的内容无法解析为有效 JSON
- **THEN** 系统尝试用正则兜底提取各区块内容；若仍失败则提示"AI 返回格式异常，请重试"

#### Scenario: 输入校验
- **WHEN** 用户未输入题目名或知识点就点击生成
- **THEN** 阻止请求，显示提示信息要求填写必填字段

#### Scenario: LLM 未配置
- **WHEN** 用户未配置 API Key 就尝试生成
- **THEN** 显示"请先在设置中配置 API Key"提示，并阻止请求

### Requirement: AI Prompt 构建
系统 SHALL 构建专业的 System Prompt，引导 LLM 以 JSON 格式返回结构化口条卡内容。

#### Scenario: Prompt 内容
- **WHEN** 系统构建 AI 请求
- **THEN** System Prompt 要求 LLM 扮演面试辅导专家角色，根据题目和知识点输出 JSON 格式的四部分内容。返回格式为：`{"keywords": "关键词1、关键词2...", "answer60s": "60秒回答内容", "followup": "追问问题", "reply": "追问回答内容"}`。60秒回答约 200-300 字，追问回答约 150-250 字。

### Requirement: 生成内容模板填充
系统 SHALL 将 AI 生成的 JSON 内容填入口条卡模板，生成完整的 Markdown 文件。

#### Scenario: 模板填充
- **WHEN** AI 返回有效 JSON
- **THEN** 各字段填入模板对应区块：keywords → 🔑关键词、answer60s → ⏱️60秒回答、followup → ❓容易追问、reply → 💬追问回答，内容填入引用块 `>` 中

### Requirement: API 请求实现
系统 SHALL 使用 Obsidian 的 `requestUrl` API 调用大模型，兼容 OpenAI 标准 Chat Completions 接口。

#### Scenario: API 调用格式
- **WHEN** 系统向 LLM 发送请求
- **THEN** 请求使用 POST 方法，Content-Type 为 `application/json`，Body 包含 `model`、`messages`（system + user），超时时间 60 秒

#### Scenario: 兼容多模型提供商
- **WHEN** 用户配置了不同的 Base URL 和模型名
- **THEN** 请求自动适配用户配置，兼容 OpenAI / Azure OpenAI / DeepSeek / 通义千问等兼容 OpenAI 接口的提供商
