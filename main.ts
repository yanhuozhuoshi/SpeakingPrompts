import { App, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile, TFolder, requestUrl, setIcon } from "obsidian";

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
  return content.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n");
}

function generateCardTemplate(title: string): string {
  return `# 题目：${title}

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
  let f = "";
  for (const fq of result.followups) {
    f += `> **追问：** ${fq.question || ""}\n>\n${toBlockquote(fq.reply || "")}\n>\n`;
  }
  return `# 题目：${title}

## 🔑 关键词

> ${kw}

## ⏱️ 60秒回答

${a60}

## ❓ 容易追问

${f || "> \n"}`;
}

function buildAIPrompt(topic: string, knowledge: string): { system: string; user: string } {
  const system = `你是一位资深的面试辅导专家，擅长帮助求职者准备结构化面试回答。

用户会提供一个面试题目和相关知识点，请你根据这些信息生成结构化口条卡内容。

请严格按照以下 JSON 格式返回，不要输出任何其他内容：

{
  "keywords": "3-5个中文关键词，用中文顿号分隔",
  "answer60s": "200-300字的60秒模拟回答。必须用 \\\\n 换行分成2-3个自然段落，每段不超过3句话",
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
- 所有回答字段使用 \\n 换行分段，每段2-3句话
- 只返回JSON，不要带markdown代码块标记`;

  return { system, user: `面试题目：${topic}\n\n知识点：${knowledge}` };
}

function parseAIResponse(content: string): AICardResult | null {
  let s = content.trim();
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (m) s = m[1].trim();
  try {
    const p = JSON.parse(s);
    const fups: FollowupQA[] = [];
    if (Array.isArray(p.followups)) for (const q of p.followups) if (q.question || q.reply) fups.push({ question: String(q.question || ""), reply: String(q.reply || "") });
    return { keywords: String(p.keywords || ""), answer60s: String(p.answer60s || ""), followups: fups };
  } catch {}
  const ex = (k: string) => { for (const r of [new RegExp(`"${k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}"\\s*:\\s*"([^"]*)"`,"s")]) { const m2 = content.match(r); if (m2) return m2[1].trim(); } return ""; };
  return { keywords: ex("keywords"), answer60s: ex("answer60s"), followups: [] };
}

async function callLLM(settings: SpeakingPromptsSettings, systemPrompt: string, userMessage: string): Promise<string> {
  const url = `${settings.llmBaseUrl.replace(/\/+$/, "")}/chat/completions`;
  const resp = await requestUrl({ url, method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.llmApiKey}` }, body: JSON.stringify({ model: settings.llmModel, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userMessage }], temperature: 0.7 }), throw: false });
  if (resp.status !== 200) { let e = `API 请求失败 (${resp.status})`; try { const j = JSON.parse(resp.text||""); if (j.error?.message) e = j.error.message; } catch {} throw new Error(e); }
  const d = resp.json;
  if (!d.choices?.length) throw new Error("AI 未返回有效响应");
  return d.choices[0].message?.content || "";
}

function tryMarkCard(el: HTMLElement) {
  const h1 = el.querySelector("h1");
  if (!h1 || !(h1.textContent||"").startsWith("题目：")) return;
  el.classList.add("speaking-prompts-card");
  const readingView = document.querySelector(".markdown-reading-view");
  if (readingView) { readingView.classList.add("speaking-prompts-card"); return; }
  let p: HTMLElement | null = el.parentElement;
  while (p) {
    if (p.classList.contains("markdown-rendered") || p.classList.contains("markdown-reading-view") || p.querySelector(".inline-title")) {
      p.classList.add("speaking-prompts-card"); return;
    }
    p = p.parentElement;
  }
}

function injectStyles(): HTMLStyleElement {
  const s = document.head.createEl("style", { attr: { id: "speaking-prompts-styles" } });
  s.textContent = `
/* ==========================================
   Dawn Purple 晨曦紫 — 口条卡设计系统
   ========================================== */

.speaking-prompts-card {
  --dp-primary:        #7B61FF;
  --dp-primary-hover:  #6A52F5;
  --dp-primary-light:  #F3EEFF;
  --dp-primary-border: #E4D9FF;
  --dp-success: #52C41A;
  --dp-warning: #FAAD14;
  --dp-error:   #FF7875;
  --dp-info:    #69B1FF;
  --dp-kw:  #5B9BD5;
  --dp-a60: #52C41A;
  --dp-fu:  #FAAD14;
  --dp-re:  #7B61FF;
  --dp-bg-page:   #FAF8F5;
  --dp-bg-card:   #F9F7FF;
  --dp-bg-hero:   #F3EEFF;
  --dp-bd-card:   #EDE8F5;
  --dp-shadow:    0 2px 12px rgba(123,97,255,0.08), 0 1px 4px rgba(0,0,0,0.03);
  --dp-shadow-hv: 0 4px 24px rgba(123,97,255,0.14), 0 2px 8px rgba(0,0,0,0.05);
  --dp-t-head:  #2D2640;
  --dp-t-sec:   #544E68;
  --dp-t-body:  #5C5470;
  --dp-t-muted: #B0A8C0;
  --dp-gold:    #F0B429;
  --dp-d-head:  #D0C8E0;
  --dp-d-sec:   #C0B8D0;
  --dp-d-body:  #B8B0C8;
  --dp-d-muted: #6A6578;
  --dp-r-sm:   12px;
  --dp-r-btn:  14px;
  --dp-r-inp:  16px;
  --dp-r-card: 20px;
  --dp-r-lg:   28px;
  --dp-ease: 0.25s cubic-bezier(0.4,0,0.2,1);
}

.speaking-prompts-card .frontmatter,
.speaking-prompts-card .frontmatter-container,
.speaking-prompts-card .cm-sizer > .metadata-container { display:none!important; }

/* === H1 === */
.speaking-prompts-card h1 {
  max-width:740px!important; margin:0 auto 40px!important; padding:32px 36px 28px!important;
  font-size:1.55em!important; font-weight:700!important; line-height:1.5!important;
  letter-spacing:.02em!important; color:var(--dp-t-head)!important; text-align:center!important;
  background:var(--dp-bg-hero)!important; border:1px solid var(--dp-primary-border)!important;
  border-left:4px solid var(--dp-primary)!important; border-radius:var(--dp-r-lg)!important;
  box-shadow:var(--dp-shadow)!important; position:relative!important;
  transition:transform var(--dp-ease),box-shadow var(--dp-ease),border-color var(--dp-ease)!important;
}
.speaking-prompts-card h1::after {
  content:""!important; position:absolute!important; bottom:0; left:50%!important;
  width:48px; height:3px; border-radius:3px!important;
  background:linear-gradient(90deg,var(--dp-gold),#F5D06E,var(--dp-gold))!important;
  transform:translateX(-50%)!important; transition:width .4s cubic-bezier(.4,0,.2,1)!important;
}
.speaking-prompts-card h1:hover { transform:translateY(-2px)!important; box-shadow:var(--dp-shadow-hv)!important; border-color:var(--dp-primary)!important; }
.speaking-prompts-card h1:hover::after { width:70%!important; }

/* === H2 === */
.speaking-prompts-card h2 {
  max-width:740px!important; margin:32px auto 12px!important; padding:0!important;
  font-size:1.08em!important; font-weight:600!important; color:var(--dp-t-sec)!important;
  border:none!important; background:none!important; display:flex!important;
  align-items:center!important; gap:10px!important; transition:color var(--dp-ease),transform var(--dp-ease)!important;
}
.speaking-prompts-card h2::before {
  content:""!important; width:34px!important; height:34px!important;
  border-radius:var(--dp-r-sm)!important; background:var(--dp-primary-light)!important;
  flex-shrink:0!important; transition:background var(--dp-ease),transform var(--dp-ease)!important;
}
.speaking-prompts-card h2:hover { transform:translateX(3px)!important; color:var(--dp-t-head)!important; }
.speaking-prompts-card h2:hover::before { transform:scale(1.1)!important; }

/* === Blockquote === */
.speaking-prompts-card blockquote {
  position:relative!important; max-width:740px!important; margin:0 auto 16px!important;
  padding:20px 24px!important; background:var(--dp-bg-card)!important;
  border:1px solid var(--dp-bd-card)!important; border-inline-start:1px solid var(--dp-bd-card)!important;
  border-left:1px solid var(--dp-bd-card)!important; border-radius:var(--dp-r-card)!important;
  box-shadow:var(--dp-shadow)!important; color:var(--dp-t-body)!important;
  font-size:.95em!important; line-height:1.9!important; overflow:hidden!important;
  transition:transform var(--dp-ease),box-shadow var(--dp-ease),border-color var(--dp-ease)!important;
}
.speaking-prompts-card blockquote::before {
  content:""!important; position:absolute!important; top:0!important;
  left:14px!important; right:14px!important; height:4px!important;
  border-radius:0 0 4px 4px!important; background:transparent!important;
}
.speaking-prompts-card blockquote:nth-of-type(1)::before { background:var(--dp-kw)!important; }
.speaking-prompts-card blockquote:nth-of-type(2)::before { background:var(--dp-a60)!important; }
.speaking-prompts-card blockquote:nth-of-type(3)::before { background:var(--dp-fu)!important; }
.speaking-prompts-card blockquote:nth-of-type(4)::before { background:var(--dp-re)!important; }
.speaking-prompts-card blockquote:nth-of-type(5)::before { background:var(--dp-fu)!important; }
.speaking-prompts-card blockquote:nth-of-type(6)::before { background:var(--dp-re)!important; }
.speaking-prompts-card blockquote:nth-of-type(7)::before { background:var(--dp-fu)!important; }
.speaking-prompts-card blockquote:nth-of-type(8)::before { background:var(--dp-re)!important; }
.speaking-prompts-card blockquote:hover { transform:translateY(-1px)!important; box-shadow:var(--dp-shadow-hv)!important; border-color:var(--dp-primary-border)!important; }
.speaking-prompts-card blockquote p { margin:0!important; color:var(--dp-t-muted)!important; line-height:1.9!important; transition:color var(--dp-ease)!important; }
.speaking-prompts-card blockquote p:not(:empty) { color:var(--dp-t-body)!important; }
.speaking-prompts-card blockquote p:empty { height:.9em!important; }
.speaking-prompts-card blockquote p strong { color:var(--dp-primary)!important; }

/* === dark === */
.theme-dark .speaking-prompts-card h1 {
  background:rgba(123,97,255,.12)!important; border-color:rgba(123,97,255,.22)!important;
  border-left-color:var(--dp-primary)!important; color:var(--dp-d-head)!important;
  box-shadow:0 2px 12px rgba(123,97,255,.08),0 1px 4px rgba(0,0,0,.06)!important;
}
.theme-dark .speaking-prompts-card h2 { color:var(--dp-d-sec)!important; }
.theme-dark .speaking-prompts-card h2::before { background:rgba(123,97,255,.18)!important; }
.theme-dark .speaking-prompts-card blockquote { background:rgba(30,28,40,.85)!important; border-color:rgba(255,255,255,.07)!important; box-shadow:0 2px 12px rgba(123,97,255,.06),0 1px 4px rgba(0,0,0,.05)!important; }
.theme-dark .speaking-prompts-card blockquote:hover { border-color:rgba(123,97,255,.3)!important; }
.theme-dark .speaking-prompts-card blockquote p { color:var(--dp-d-muted)!important; }
.theme-dark .speaking-prompts-card blockquote p:not(:empty) { color:var(--dp-d-body)!important; }
.theme-dark .speaking-prompts-card blockquote p strong { color:var(--dp-primary)!important; }

/* === mobile === */
@media(max-width:600px){
  .speaking-prompts-card h1 { padding:22px 22px 20px!important; margin:0 8px 28px!important; font-size:1.3em!important; border-radius:var(--dp-r-card)!important; }
  .speaking-prompts-card h2 { margin:24px 12px 10px!important; font-size:1em!important; }
  .speaking-prompts-card h2::before { width:28px!important; height:28px!important; }
  .speaking-prompts-card blockquote { margin:0 8px 14px!important; padding:16px 18px!important; border-radius:var(--dp-r-btn)!important; font-size:.9em!important; }
}

/* === modal === */
.speaking-prompts-modal{padding:20px 24px 16px}
.speaking-prompts-modal h2{margin:0 0 20px;font-size:1.18em;text-align:center;font-weight:600;color:var(--dp-t-head);letter-spacing:.01em}
.speaking-prompts-modal h2::after{content:"";display:block;width:32px;height:3px;margin:10px auto 0;border-radius:3px;background:linear-gradient(90deg,#B8A0E8,var(--dp-primary),#B8A0E8)}
.speaking-prompts-input-container{margin-bottom:10px}

/* 输入框 */
.speaking-prompts-title-input{width:100%;padding:11px 16px;font-size:.95em;border:1px solid rgba(140,120,180,.16);border-radius:var(--dp-r-btn);background:var(--background-primary);color:var(--text-normal);box-sizing:border-box;transition:border-color .25s,box-shadow .25s}
.speaking-prompts-title-input:hover{border-color:rgba(140,120,180,.28)}
.speaking-prompts-title-input:focus{outline:none;border-color:var(--dp-primary);box-shadow:0 0 0 3px rgba(123,97,255,.1)}
.speaking-prompts-title-input::placeholder{color:var(--dp-t-muted)}

/* 按钮行 */
.speaking-prompts-button-container{display:flex;justify-content:flex-end;gap:12px;margin-top:8px}
.speaking-prompts-cancel-btn{padding:9px 24px;font-size:.92em;border:1px solid rgba(140,120,180,.14);border-radius:var(--dp-r-btn);background:transparent;color:var(--text-muted);cursor:pointer;transition:all var(--dp-ease)}
.speaking-prompts-cancel-btn:hover{background:rgba(123,97,255,.06);color:var(--dp-t-sec);border-color:rgba(123,97,255,.25)}
.speaking-prompts-submit-btn{padding:9px 24px;font-size:.92em;border:none;border-radius:var(--dp-r-btn);background:var(--dp-primary);color:#fff;cursor:pointer;font-weight:500;transition:all var(--dp-ease)}
.speaking-prompts-submit-btn:hover{background:var(--dp-primary-hover);transform:translateY(-1px);box-shadow:0 4px 14px rgba(123,97,255,.25)}

/* === AI 弹窗 === */
.sp-ai-field{margin-bottom:18px}
.sp-ai-field label{display:block;margin-bottom:7px;font-size:.88em;font-weight:600;color:var(--dp-t-sec)}
.sp-ai-textarea{width:100%;padding:11px 16px;font-size:.92em;line-height:1.75;border:1px solid rgba(140,120,180,.16);border-radius:var(--dp-r-btn);background:var(--background-primary);color:var(--text-normal);resize:vertical;box-sizing:border-box;font-family:inherit;transition:border-color .25s,box-shadow .25s;min-height:110px}
.sp-ai-textarea:hover{border-color:rgba(140,120,180,.28)}
.sp-ai-textarea:focus{outline:none;border-color:var(--dp-primary);box-shadow:0 0 0 3px rgba(123,97,255,.1)}
.sp-ai-textarea::placeholder{color:var(--dp-t-muted)}

/* 文件夹选择器 */
.sp-folder-row{display:flex;gap:10px;align-items:center}
.sp-folder-row select{flex:1;padding:9px 12px;font-size:.92em;border:1px solid rgba(140,120,180,.16);border-radius:var(--dp-r-btn);background:var(--background-primary);color:var(--text-normal);min-width:0;transition:border-color .25s}
.sp-folder-row select:hover{border-color:rgba(140,120,180,.28)}
.sp-folder-row input{flex:1;padding:9px 12px;font-size:.92em;border:1px solid rgba(140,120,180,.16);border-radius:var(--dp-r-btn);background:var(--background-primary);color:var(--text-normal);min-width:0;transition:border-color .25s}
.sp-folder-row input:hover{border-color:rgba(140,120,180,.28)}
.sp-folder-hint{margin-top:6px;font-size:.8em;color:var(--dp-primary);font-weight:500}
.sp-folder-note{margin-top:6px;font-size:.8em;color:var(--text-muted)}

.sp-ai-spinner{display:flex;align-items:center;gap:8px;padding:9px 24px;font-size:.92em;color:var(--dp-primary);font-weight:500}
@keyframes sp-ai-rotate{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
.sp-ai-spinner-icon svg{animation:sp-ai-rotate 1s linear infinite;width:18px;height:18px}
`;
  return s;
}

function isFolderPathValid(folder: string): string | null {
  if (!folder) return null;
  if (folder.startsWith("/")) return "路径不能以 / 开头";
  if (/[\\:*?"<>|]/.test(folder)) return "路径含非法字符：\\ : * ? \" < > |";
  if (!/^[a-zA-Z0-9\u4e00-\u9fff_\-\/]+$/.test(folder)) return "路径格式不正确";
  return null;
}

function buildFolderChooser(container: HTMLElement, app: App, defaultFolder: string) {
  const fs = container.createDiv({ cls: "sp-ai-field" });
  fs.createEl("label", { text: "存储文件夹" });
  const row = fs.createDiv({ cls: "sp-folder-row" });

  const dropdown = row.createEl("select");
  const folderSet = new Set<string>();
  folderSet.add("SpeakingPrompts");
  const collectFolders = (folder: TFolder) => {
    for (const child of folder.children) {
      if (child instanceof TFolder) { folderSet.add(child.path); collectFolders(child); }
    }
  };
  collectFolders(app.vault.getRoot());
  for (const fp of Array.from(folderSet).sort()) { dropdown.createEl("option", { text: fp, value: fp }); }
  dropdown.value = defaultFolder;

  const customInput = row.createEl("input", { type: "text", placeholder: "或输入，如 面试/技术面" });

  fs.createEl("div", { cls: "sp-folder-note" }).setText("口条卡文件的默认存储路径(相对于 Vault 根目录)");

  const hint = fs.createEl("div", { cls: "sp-folder-hint" }); hint.hide();

  const update = () => {
    const trimmed = customInput.value.trim();
    const has = trimmed.length > 0;
    dropdown.style.opacity = has ? "0.45" : "";
    if (!has) { customInput.style.borderColor = ""; hint.hide(); return; }
    const err = isFolderPathValid(trimmed);
    if (err) { customInput.style.borderColor = "#FF7875"; hint.show(); hint.setText(err); hint.style.color = "#FF7875"; }
    else { customInput.style.borderColor = ""; hint.show(); hint.setText("手动填写的目录优先生效"); hint.style.color = ""; }
  };
  customInput.addEventListener("input", update);
  update();

  return {
    dropdown, customInput, hint,
    getSelected(): string { const c = customInput.value.trim(); return c || dropdown.value || "SpeakingPrompts"; },
  };
}

class CreateCardModal extends Modal {
  private inp: HTMLInputElement;
  private folder: ReturnType<typeof buildFolderChooser>;
  private cb: (t: string, folder: string) => void;

  constructor(app: App, cb: (t: string, folder: string) => void) { super(app); this.cb = cb; }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("speaking-prompts-modal");
    contentEl.createEl("h2", { text: "新建面试口条卡" });
    this.folder = buildFolderChooser(contentEl, this.app, "SpeakingPrompts");
    const ic = contentEl.createDiv({ cls: "speaking-prompts-input-container" });
    this.inp = ic.createEl("input", { type: "text", placeholder: "请输入面试题目名称...", cls: "speaking-prompts-title-input" });
    this.inp.addEventListener("keydown", e => { if (e.key === "Enter") this.submit(); if (e.key === "Escape") this.close(); });
    const br = contentEl.createDiv({ cls: "speaking-prompts-button-container" });
    br.createEl("button", { text: "取消", cls: "speaking-prompts-cancel-btn" }).addEventListener("click", () => this.close());
    br.createEl("button", { text: "新建", cls: "speaking-prompts-submit-btn" }).addEventListener("click", () => this.submit());
    this.inp.focus();
  }
  private submit() {
    const t = this.inp.value.trim();
    if (!t) { new Notice("请输入面试题目名称"); return; }
    const fp = this.folder.getSelected();
    const fe = isFolderPathValid(fp);
    if (fe) { new Notice(fe); return; }
    this.cb(t, fp);
    this.close();
  }
  onClose() { this.contentEl.empty(); }
}

class AIGenerateModal extends Modal {
  private tInp: HTMLInputElement; private kInp: HTMLTextAreaElement;
  private folder: ReturnType<typeof buildFolderChooser>;
  private sBtn: HTMLButtonElement; private cBtn: HTMLButtonElement;
  private spEl: HTMLElement; private busy = false;
  private onGen: (t: string, k: string, folder: string) => Promise<void>;
  private gs: () => SpeakingPromptsSettings;

  constructor(app: App, onGen: (t: string, k: string, folder: string) => Promise<void>, gs: () => SpeakingPromptsSettings) {
    super(app);
    this.onGen = onGen;
    this.gs = gs;
  }

  onOpen() {
    const { contentEl: c } = this;
    c.addClass("speaking-prompts-modal");

    c.createEl("h2", { text: "AI 生成口条卡" });

    const ts = c.createDiv({ cls: "sp-ai-field" });
    ts.createEl("label", { text: "面试题目" });
    this.tInp = ts.createEl("input", { type: "text", placeholder: "例如：请介绍一下你的项目经历", cls: "speaking-prompts-title-input" });

    const ks = c.createDiv({ cls: "sp-ai-field" });
    ks.createEl("label", { text: "知识点 / 关键信息" });
    this.kInp = ks.createEl("textarea", {
      placeholder: "例如：\n- 主导了公司核心交易系统重构\n- 日均订单量从10万增长到50万\n- 采用事件溯源模式保证数据一致性\n- P99延迟从2秒降到200毫秒",
      cls: "sp-ai-textarea",
    });
    this.kInp.rows = 8;

    this.folder = buildFolderChooser(c, this.app, this.gs().folderPath || "SpeakingPrompts");

    const br = c.createDiv({ cls: "speaking-prompts-button-container" });
    this.spEl = br.createDiv({ cls: "sp-ai-spinner" });
    const si = this.spEl.createSpan({ cls: "sp-ai-spinner-icon" });
    setIcon(si, "loader-2");
    this.spEl.createSpan({ text: " 生成中..." });
    this.spEl.hide();

    this.cBtn = br.createEl("button", { text: "取消", cls: "speaking-prompts-cancel-btn" });
    this.cBtn.addEventListener("click", () => { if (!this.busy) this.close(); });
    this.sBtn = br.createEl("button", { text: "AI 生成", cls: "speaking-prompts-submit-btn" });
    this.sBtn.addEventListener("click", () => this.doGen());

    this.tInp.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this.doGen(); }
      if (e.key === "Escape") this.close();
    });
    this.kInp.addEventListener("keydown", e => { if (e.key === "Escape") this.close(); });
    this.tInp.focus();
  }

  private async doGen() {
    if (this.busy) return;
    const t = this.tInp.value.trim(), k = this.kInp.value.trim();
    if (!t) { new Notice("请输入面试题目"); return; }
    if (!k) { new Notice("请输入知识点或关键信息"); return; }
    if (!this.gs().llmApiKey) { new Notice("请先在设置中配置 API Key"); return; }
    const folderPath = this.folder.getSelected();
    const folderErr = isFolderPathValid(folderPath);
    if (folderErr) { new Notice(folderErr); return; }
    this.setLoading(true);
    try { await this.onGen(t, k, folderPath); this.close(); } catch (e: any) { new Notice(e.message || "生成失败，请重试"); } finally { this.setLoading(false); }
  }

  private setLoading(v: boolean) { this.busy = v; this.sBtn.disabled = v; this.cBtn.disabled = v; v ? (this.sBtn.hide(), this.spEl.show()) : (this.sBtn.show(), this.spEl.hide()); }
  onClose() { this.contentEl.empty(); }
}

export default class SpeakingPromptsPlugin extends Plugin {
  settings: SpeakingPromptsSettings;
  private styleEl: HTMLStyleElement | null = null;

  async onload() {
    await this.loadSettings();
    this.styleEl = injectStyles();
    this.registerMarkdownPostProcessor((el) => { tryMarkCard(el); });
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => {
      setTimeout(() => {
        const views = document.querySelectorAll(".markdown-reading-view");
        views.forEach((view) => {
          const h1 = view.querySelector("h1");
          if (h1 && (h1.textContent||"").startsWith("题目：")) view.classList.add("speaking-prompts-card");
        });
      }, 100);
    }));
    this.addCommand({ id: "create-speaking-card", name: "新建口条卡", callback: () => this.activateCreateCard() });
    this.addCommand({ id: "ai-generate-speaking-card", name: "AI 生成口条卡", callback: () => this.activateAIGenerate() });
    this.addRibbonIcon("pen-tool", "新建口条卡", () => this.activateCreateCard());
    this.addRibbonIcon("brain", "AI 生成口条卡", () => this.activateAIGenerate());
    this.addSettingTab(new SpeakingPromptsSettingTab(this.app, this));
  }
  onunload() { if (this.styleEl) { this.styleEl.remove(); this.styleEl = null; } }
  activateCreateCard() { new CreateCardModal(this.app, (t, folder) => this.createCard(t, folder)).open(); }
  activateAIGenerate() { new AIGenerateModal(this.app, (t, k, folder) => this.doAIGenerate(t, k, folder), () => this.settings).open(); }

  async doAIGenerate(topic: string, knowledge: string, folderPath: string) {
    const { system, user } = buildAIPrompt(topic, knowledge);
    const resp = await callLLM(this.settings, system, user);
    const r = parseAIResponse(resp);
    if (!r) throw new Error("AI 返回格式异常，请重试");
    const title = topic.length > 50 ? topic.slice(0, 50) : topic;
    const fp = folderPath.trim() || "SpeakingPrompts";
    if (!this.app.vault.getAbstractFileByPath(fp)) await this.app.vault.createFolder(fp);
    let fn = `${title}.md`, fpath = `${fp}/${fn}`;
    if (this.app.vault.getAbstractFileByPath(fpath)) { fn = `${title}_${Date.now()}.md`; fpath = `${fp}/${fn}`; }
    const file = await this.app.vault.create(fpath, generateAICardTemplate(title, r));
    await this.app.workspace.getLeaf(false).openFile(file);
    new Notice(`AI 口条卡 "${title}" 生成成功`);
  }

  async createCard(title: string, folderPath: string) {
    const fp = folderPath.trim() || "SpeakingPrompts";
    if (!this.app.vault.getAbstractFileByPath(fp)) await this.app.vault.createFolder(fp);
    const fpath = `${fp}/${title}.md`;
    if (this.app.vault.getAbstractFileByPath(fpath)) { new Notice(`文件 "${title}.md" 已存在`); return; }
    const file = await this.app.vault.create(fpath, generateCardTemplate(title));
    await this.app.workspace.getLeaf(false).openFile(file);
    new Notice(`口条卡 "${title}" 创建成功`);
  }

  async loadSettings() { this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData()); }
  async saveSettings() { await this.saveData(this.settings); }
}

class SpeakingPromptsSettingTab extends PluginSettingTab {
  plugin: SpeakingPromptsPlugin;
  constructor(app: App, p: SpeakingPromptsPlugin) { super(app, p); this.plugin = p; }
  display() {
    const c = this.containerEl; const p = this.plugin; c.empty();
    c.createEl("h2", { text: "Speaking Prompts 设置" });
    c.createEl("h3", { text: "存储设置" });
    new Setting(c).setName("存储文件夹").setDesc("口条卡文件的默认存储路径（相对于 Vault 根目录）").addText(t => t.setPlaceholder("SpeakingPrompts").setValue(p.settings.folderPath).onChange(async v => { p.settings.folderPath = v.trim() || "SpeakingPrompts"; await p.saveSettings(); }));
    c.createEl("h3", { text: "AI 大模型配置" });
    const keys = Object.keys(PROVIDER_CONFIG);
    new Setting(c).setName("模型提供商").setDesc("选择后自动填充 Base URL 和推荐模型").addDropdown(d => { for (const k of keys) d.addOption(k,k); d.setValue(p.settings.llmProvider||"DeepSeek"); d.onChange(async v => { p.settings.llmProvider=v; const cfg=PROVIDER_CONFIG[v]; if(cfg&&v!=="自定义"){p.settings.llmBaseUrl=cfg.baseUrl;p.settings.llmModel=cfg.defaultModel;} await p.saveSettings(); this.display(); }); });
    new Setting(c).setName("Base URL").setDesc("API 端点地址").addText(t => t.setPlaceholder("https://api.deepseek.com").setValue(p.settings.llmBaseUrl).onChange(async v => { p.settings.llmBaseUrl=v.trim(); await p.saveSettings(); }));
    let api: HTMLInputElement;
    new Setting(c).setName("API Key").setDesc("API 密钥").addText(t => { t.setPlaceholder("sk-...").setValue(p.settings.llmApiKey).onChange(async v => { p.settings.llmApiKey=v.trim(); await p.saveSettings(); }); api=t.inputEl; api.type="password"; });
    const cur = p.settings.llmProvider; const cfg = PROVIDER_CONFIG[cur];
    if (cfg?.models.length) {
      const opts: Record<string,string> = {}; for (const m of cfg.models) opts[m]=m; opts.__custom__="自定义输入...";
      new Setting(c).setName("模型名称").setDesc("选择预设模型或自定义输入").addDropdown(d => { for (const [v,l] of Object.entries(opts)) d.addOption(v,l); d.setValue(cfg.models.includes(p.settings.llmModel)?p.settings.llmModel:"__custom__"); d.onChange(async v => { if(v!=="__custom__"){p.settings.llmModel=v; await p.saveSettings(); this.display();} }); });
    }
    new Setting(c).setName("自定义模型").setDesc("手动输入模型名称").addText(t => t.setPlaceholder(cur==="DeepSeek"?"deepseek-v4-pro":"输入模型名称").setValue(p.settings.llmModel).onChange(async v => { p.settings.llmModel=v.trim(); await p.saveSettings(); }));
  }
}
