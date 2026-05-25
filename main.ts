import { App, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile, requestUrl, setIcon } from "obsidian";

interface SpeakingPromptsSettings {
  folderPath: string;
  llmProvider: string;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
}

const DEFAULT_SETTINGS: SpeakingPromptsSettings = {
  folderPath: "SpeakingPrompts",
  llmProvider: "DeepSeek",
  llmBaseUrl: "https://api.deepseek.com",
  llmApiKey: "",
  llmModel: "deepseek-v4-pro",
};

const PROVIDER_CONFIG: Record<string, { baseUrl: string; defaultModel: string; models: string[] }> = {
  "DeepSeek": {
    baseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-v4-pro",
    models: ["deepseek-v4-pro", "deepseek-v4-flash"],
  },
  "智谱AI": {
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    defaultModel: "GLM-4.6",
    models: ["GLM-4.6", "glm-4-flash"],
  },
  "阿里百炼": {
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    defaultModel: "qwen3.7-max",
    models: ["qwen3.7-max", "qwen3.6-plus", "qwen3.6", "qwen3.5"],
  },
  "自定义": {
    baseUrl: "",
    defaultModel: "",
    models: [],
  },
};

interface FollowupQA {
  question: string;
  reply: string;
}

interface AICardResult {
  keywords: string;
  answer60s: string;
  followups: FollowupQA[];
}

function toBlockquote(content: string): string {
  return content
    .split("\n")
    .map((line) => (line ? `> ${line}` : ">"))
    .join("\n");
}

function generateCardTemplate(title: string): string {
  return `---
cssclass: speaking-prompts-card
---

# 题目：${title}

## 🔑 关键词

> 关键词1、关键词2、关键词3

## ⏱️ 60秒回答

> 在此输入你的60秒回答内容。建议2-3个自然段落，每段2-3句话，段落之间用空行分隔，方便阅读和背诵。

## ❓ 容易追问

> **追问：** 面试官可能追问的问题1
>
> 追问回答内容。
>
> **追问：** 面试官可能追问的问题2
>
> 追问回答内容。

`;
}

function generateAICardTemplate(title: string, result: AICardResult): string {
  const kw = result.keywords || "";
  const a60 = toBlockquote(result.answer60s || "");

  let followupSection = "";
  for (const fq of result.followups) {
    followupSection += `> **追问：** ${fq.question || ""}\n>\n`;
    followupSection += `${toBlockquote(fq.reply || "")}\n>\n`;
  }
  if (!followupSection) {
    followupSection = "> \n";
  }

  return `---
cssclass: speaking-prompts-card
---

# 题目：${title}

## 🔑 关键词

> ${kw}

## ⏱️ 60秒回答

${a60}

## ❓ 容易追问

${followupSection}`;
}

function buildAIPrompt(topic: string, knowledge: string): { system: string; user: string } {
  const system = `你是一位资深的面试辅导专家，擅长帮助求职者准备结构化面试回答。

用户会提供一个面试题目和相关知识点，请你根据这些信息生成结构化口条卡内容。

请严格按照以下 JSON 格式返回，不要输出任何其他内容：

{
  "keywords": "3-5个中文关键词，用中文顿号分隔",
  "answer60s": "200-300字的60秒模拟回答。必须用 \\\\n 换行分成2-3个自然段落，每段不超过3句话，段落之间用空行隔开",
  "followups": [
    {
      "question": "面试官最可能追问的问题1",
      "reply": "追问回答（150-250字），必须用 \\\\n 换行合理分段"
    },
    {
      "question": "面试官可能追问的问题2",
      "reply": "追问回答（150-250字），必须用 \\\\n 换行合理分段"
    },
    {
      "question": "面试官可能追问的问题3",
      "reply": "追问回答（150-250字），必须用 \\\\n 换行合理分段"
    }
  ]
}

要求：
- 回答内容使用中文，语气专业自信
- 60秒回答约200-300字，追问回答约150-250字
- followups 数组包含2-3个追问及对应回答
- 所有回答字段中必须使用 \\n 进行换行分段，让段落长度适合阅读和背诵
- 每段2-3句话为宜，段落之间用空行分隔视觉效果更好
- 只返回JSON，不要带markdown代码块标记`;

  const user = `面试题目：${topic}

知识点：${knowledge}`;

  return { system, user };
}

function parseAIResponse(content: string): AICardResult | null {
  let jsonStr = content.trim();

  const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1].trim();
  }

  try {
    const parsed = JSON.parse(jsonStr);
    const followups: FollowupQA[] = [];

    if (Array.isArray(parsed.followups)) {
      for (const fq of parsed.followups) {
        if (fq.question || fq.reply) {
          followups.push({
            question: typeof fq.question === "string" ? fq.question : "",
            reply: typeof fq.reply === "string" ? fq.reply : "",
          });
        }
      }
    }

    return {
      keywords: typeof parsed.keywords === "string" ? parsed.keywords : "",
      answer60s: typeof parsed.answer60s === "string" ? parsed.answer60s : "",
      followups,
    };
  } catch {
    // JSON 解析失败，正则兜底
  }

  const extract = (key: string): string => {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`"${escaped}"\\s*:\\s*"([^"]*)"`, "s"),
      new RegExp(`${escaped}[：:]\\s*(.+?)(?=(?:${["keywords", "answer60s", "followups"].join("|")})[：:]|$)`, "s"),
    ];
    for (const p of patterns) {
      const m = content.match(p);
      if (m) return m[1].trim();
    }
    return "";
  };

  return {
    keywords: extract("keywords"),
    answer60s: extract("answer60s"),
    followups: [],
  };
}

async function callLLM(
  settings: SpeakingPromptsSettings,
  systemPrompt: string,
  userMessage: string,
): Promise<string> {
  const baseUrl = settings.llmBaseUrl.replace(/\/+$/, "");
  const url = `${baseUrl}/chat/completions`;

  const response = await requestUrl({
    url,
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.llmApiKey}`,
    },
    body: JSON.stringify({
      model: settings.llmModel,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.7,
    }),
    throw: false,
  });

  if (response.status !== 200) {
    const errBody = response.text || "";
    let errMsg = `API 请求失败 (${response.status})`;
    try {
      const errJson = JSON.parse(errBody);
      if (errJson.error?.message) {
        errMsg = errJson.error.message;
      }
    } catch {}
    throw new Error(errMsg);
  }

  const data = response.json;
  if (!data.choices || data.choices.length === 0) {
    throw new Error("AI 未返回有效响应");
  }

  return data.choices[0].message?.content || "";
}

class CreateCardModal extends Modal {
  private titleInput: HTMLInputElement;
  private onSubmit: (title: string) => void;

  constructor(app: App, onSubmit: (title: string) => void) {
    super(app);
    this.onSubmit = onSubmit;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("speaking-prompts-modal");

    contentEl.createEl("h2", { text: "新建面试口条卡" });

    const inputContainer = contentEl.createDiv({ cls: "speaking-prompts-input-container" });

    this.titleInput = inputContainer.createEl("input", {
      type: "text",
      placeholder: "请输入面试题目名称...",
      cls: "speaking-prompts-title-input",
    });

    this.titleInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        this.submit();
      }
      if (e.key === "Escape") {
        this.close();
      }
    });

    const buttonContainer = contentEl.createDiv({ cls: "speaking-prompts-button-container" });

    const cancelBtn = buttonContainer.createEl("button", {
      text: "取消",
      cls: "speaking-prompts-cancel-btn",
    });
    cancelBtn.addEventListener("click", () => this.close());

    const submitBtn = buttonContainer.createEl("button", {
      text: "新建",
      cls: "speaking-prompts-submit-btn",
    });
    submitBtn.addEventListener("click", () => this.submit());

    this.titleInput.focus();
  }

  private submit() {
    const title = this.titleInput.value.trim();
    if (!title) {
      new Notice("请输入面试题目名称");
      return;
    }
    this.onSubmit(title);
    this.close();
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}

class AIGenerateModal extends Modal {
  private topicInput: HTMLInputElement;
  private knowledgeInput: HTMLTextAreaElement;
  private submitBtn: HTMLButtonElement;
  private cancelBtn: HTMLButtonElement;
  private spinnerEl: HTMLElement;
  private isGenerating = false;
  private onGenerate: (topic: string, knowledge: string) => Promise<void>;
  private getSettings: () => SpeakingPromptsSettings;

  constructor(
    app: App,
    onGenerate: (topic: string, knowledge: string) => Promise<void>,
    getSettings: () => SpeakingPromptsSettings,
  ) {
    super(app);
    this.onGenerate = onGenerate;
    this.getSettings = getSettings;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("speaking-prompts-modal");
    contentEl.addClass("speaking-prompts-ai-modal");

    contentEl.createEl("h2", { text: "AI 生成口条卡" });

    const topicSection = contentEl.createDiv({ cls: "sp-ai-field" });
    topicSection.createEl("label", { text: "面试题目" });
    this.topicInput = topicSection.createEl("input", {
      type: "text",
      placeholder: "例如：请介绍一下你的项目经历",
      cls: "speaking-prompts-title-input",
    });

    const knowledgeSection = contentEl.createDiv({ cls: "sp-ai-field" });
    knowledgeSection.createEl("label", { text: "知识点 / 关键信息" });
    this.knowledgeInput = knowledgeSection.createEl("textarea", {
      placeholder: "例如：\n- 主导了公司核心交易系统重构\n- 日均订单量从10万增长到50万\n- 采用事件溯源模式保证数据一致性\n- P99延迟从2秒降到200毫秒",
      cls: "sp-ai-textarea",
    });
    this.knowledgeInput.rows = 8;

    const btnRow = contentEl.createDiv({ cls: "speaking-prompts-button-container" });

    this.spinnerEl = btnRow.createDiv({ cls: "sp-ai-spinner" });
    const spinnerIcon = this.spinnerEl.createSpan({ cls: "sp-ai-spinner-icon" });
    setIcon(spinnerIcon, "loader-2");
    this.spinnerEl.createSpan({ text: " 生成中..." });
    this.spinnerEl.hide();

    this.cancelBtn = btnRow.createEl("button", {
      text: "取消",
      cls: "speaking-prompts-cancel-btn",
    });
    this.cancelBtn.addEventListener("click", () => {
      if (!this.isGenerating) this.close();
    });

    this.submitBtn = btnRow.createEl("button", {
      text: "AI 生成",
      cls: "speaking-prompts-submit-btn",
    });
    this.submitBtn.addEventListener("click", () => this.doGenerate());

    this.topicInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        this.doGenerate();
      }
      if (e.key === "Escape") {
        this.close();
      }
    });

    this.knowledgeInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.close();
      }
    });

    this.topicInput.focus();
  }

  private async doGenerate() {
    if (this.isGenerating) return;

    const topic = this.topicInput.value.trim();
    const knowledge = this.knowledgeInput.value.trim();

    if (!topic) {
      new Notice("请输入面试题目");
      return;
    }
    if (!knowledge) {
      new Notice("请输入知识点或关键信息");
      return;
    }

    const settings = this.getSettings();
    if (!settings.llmApiKey) {
      new Notice("请先在设置中配置 API Key");
      return;
    }

    this.setLoading(true);
    try {
      await this.onGenerate(topic, knowledge);
      this.close();
    } catch (err: any) {
      new Notice(err.message || "生成失败，请重试");
    } finally {
      this.setLoading(false);
    }
  }

  private setLoading(loading: boolean) {
    this.isGenerating = loading;
    this.submitBtn.disabled = loading;
    this.cancelBtn.disabled = loading;
    if (loading) {
      this.submitBtn.hide();
      this.spinnerEl.show();
    } else {
      this.submitBtn.show();
      this.spinnerEl.hide();
    }
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}

export default class SpeakingPromptsPlugin extends Plugin {
  settings: SpeakingPromptsSettings;

  async onload() {
    await this.loadSettings();

    this.addCommand({
      id: "create-speaking-card",
      name: "新建口条卡",
      callback: () => {
        this.activateCreateCard();
      },
    });

    this.addCommand({
      id: "ai-generate-speaking-card",
      name: "AI 生成口条卡",
      callback: () => {
        this.activateAIGenerate();
      },
    });

    this.addRibbonIcon("pen-tool", "新建口条卡", () => {
      this.activateCreateCard();
    });

    this.addRibbonIcon("brain", "AI 生成口条卡", () => {
      this.activateAIGenerate();
    });

    this.addSettingTab(new SpeakingPromptsSettingTab(this.app, this));
  }

  onunload() {}

  activateCreateCard() {
    new CreateCardModal(this.app, (title) => {
      this.createCard(title);
    }).open();
  }

  activateAIGenerate() {
    new AIGenerateModal(
      this.app,
      async (topic, knowledge) => this.doAIGenerate(topic, knowledge),
      () => this.settings,
    ).open();
  }

  async doAIGenerate(topic: string, knowledge: string) {
    const { system, user } = buildAIPrompt(topic, knowledge);
    const responseText = await callLLM(this.settings, system, user);

    const aiResult = parseAIResponse(responseText);
    if (!aiResult) {
      throw new Error("AI 返回格式异常，请重试");
    }

    const title = topic.length > 50 ? topic.slice(0, 50) : topic;
    const folderPath = this.settings.folderPath || "SpeakingPrompts";

    const folder = this.app.vault.getAbstractFileByPath(folderPath);
    if (!folder) {
      await this.app.vault.createFolder(folderPath);
    }

    let fileName = `${title}.md`;
    let filePath = `${folderPath}/${fileName}`;

    if (this.app.vault.getAbstractFileByPath(filePath)) {
      const timestamp = Date.now();
      fileName = `${title}_${timestamp}.md`;
      filePath = `${folderPath}/${fileName}`;
    }

    const content = generateAICardTemplate(title, aiResult);
    const file = await this.app.vault.create(filePath, content);

    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file);

    new Notice(`AI 口条卡 "${title}" 生成成功`);
  }

  async createCard(title: string) {
    const folderPath = this.settings.folderPath || "SpeakingPrompts";

    const folder = this.app.vault.getAbstractFileByPath(folderPath);
    if (!folder) {
      await this.app.vault.createFolder(folderPath);
    }

    const fileName = `${title}.md`;
    const filePath = `${folderPath}/${fileName}`;

    const existingFile = this.app.vault.getAbstractFileByPath(filePath);
    if (existingFile) {
      new Notice(`文件 "${fileName}" 已存在`);
      return;
    }

    const content = generateCardTemplate(title);
    const file = await this.app.vault.create(filePath, content);

    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file);

    new Notice(`口条卡 "${title}" 创建成功`);
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

class SpeakingPromptsSettingTab extends PluginSettingTab {
  plugin: SpeakingPromptsPlugin;

  constructor(app: App, plugin: SpeakingPromptsPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    const plugin = this.plugin;
    containerEl.empty();

    containerEl.createEl("h2", { text: "Speaking Prompts 设置" });

    containerEl.createEl("h3", { text: "存储设置" });

    new Setting(containerEl)
      .setName("存储文件夹")
      .setDesc("口条卡文件的默认存储路径（相对于 Vault 根目录）")
      .addText((text) =>
        text
          .setPlaceholder("SpeakingPrompts")
          .setValue(plugin.settings.folderPath)
          .onChange(async (value) => {
            plugin.settings.folderPath = value.trim() || "SpeakingPrompts";
            await plugin.saveSettings();
          })
      );

    containerEl.createEl("h3", { text: "AI 大模型配置" });

    // --- Provider 下拉 ---
    const providerKeys = Object.keys(PROVIDER_CONFIG);

    new Setting(containerEl)
      .setName("模型提供商")
      .setDesc("选择大模型供应商，将自动填充 Base URL 和推荐模型")
      .addDropdown((dropdown) => {
        for (const key of providerKeys) {
          dropdown.addOption(key, key);
        }
        dropdown.setValue(plugin.settings.llmProvider || "DeepSeek");

        dropdown.onChange(async (value) => {
          plugin.settings.llmProvider = value;
          const cfg = PROVIDER_CONFIG[value];
          if (cfg && value !== "自定义") {
            plugin.settings.llmBaseUrl = cfg.baseUrl;
            plugin.settings.llmModel = cfg.defaultModel;
          }
          await plugin.saveSettings();
          this.display();
        });
      });

    // --- Base URL ---
    new Setting(containerEl)
      .setName("Base URL")
      .setDesc("API 端点地址（选择提供商后自动填充，也可手动修改）")
      .addText((text) =>
        text
          .setPlaceholder("https://api.deepseek.com")
          .setValue(plugin.settings.llmBaseUrl)
          .onChange(async (value) => {
            plugin.settings.llmBaseUrl = value.trim();
            await plugin.saveSettings();
          })
      );

    // --- API Key ---
    let apiKeyInput: HTMLInputElement;
    new Setting(containerEl)
      .setName("API Key")
      .setDesc("模型提供商的 API 密钥")
      .addText((text) => {
        text
          .setPlaceholder("sk-...")
          .setValue(plugin.settings.llmApiKey)
          .onChange(async (value) => {
            plugin.settings.llmApiKey = value.trim();
            await plugin.saveSettings();
          });
        apiKeyInput = text.inputEl;
        apiKeyInput.type = "password";
      });

    // --- 模型：下拉 + 自定义输入 ---
    const currentProvider = plugin.settings.llmProvider;
    const cfg = PROVIDER_CONFIG[currentProvider];

    if (cfg && cfg.models.length > 0) {
      const modelOptions: Record<string, string> = {};
      for (const m of cfg.models) {
        modelOptions[m] = m;
      }
      modelOptions["__custom__"] = "自定义输入...";

      new Setting(containerEl)
        .setName("模型名称")
        .setDesc("选择预设模型或自定义输入")
        .addDropdown((dropdown) => {
          for (const [val, label] of Object.entries(modelOptions)) {
            dropdown.addOption(val, label);
          }
          const currentModel = plugin.settings.llmModel;
          const exists = cfg.models.includes(currentModel);
          dropdown.setValue(exists ? currentModel : "__custom__");
          dropdown.onChange(async (value) => {
            if (value !== "__custom__") {
              plugin.settings.llmModel = value;
              await plugin.saveSettings();
              this.display();
            }
          });
        });
    }

    new Setting(containerEl)
      .setName("自定义模型")
      .setDesc("手动输入模型名称（如需使用列表中不存在的模型）")
      .addText((text) =>
        text
          .setPlaceholder(currentProvider === "DeepSeek" ? "deepseek-v4-pro" : "输入模型名称")
          .setValue(plugin.settings.llmModel)
          .onChange(async (value) => {
            plugin.settings.llmModel = value.trim();
            await plugin.saveSettings();
          })
      );
  }
}
