/**
 * 設定管理モジュール
 *
 * フィールド定義を SETTINGS_SCHEMA に一元管理。
 * 追加・削除はこの配列を編集するだけで HTML / ロジック両方に反映される。
 */

const STORAGE_KEY = "tabmcp-settings";

/* --------------------------------------------------------------------------
   スキーマ定義  — フィールドを追加・削除するときはここだけ触る
   -------------------------------------------------------------------------- */

/** @type {Array<{
 *   id: string,            // セクション内で一意のキー (localStorage キーにも使用)
 *   section: string,       // セクション ID
 *   label: string,         // 表示ラベル
 *   type: "text"|"password"|"number"|"url"|"select",
 *   placeholder?: string,
 *   options?: Array<{value:string, label:string}>,  // type="select" 時のみ
 *   min?: number, max?: number,                      // type="number" 時のみ
 * }>}
 */
const SETTINGS_FIELDS = [
  // --- AWS Bedrock ---
  { id: "awsRegion",       section: "bedrock", label: "リージョン",     type: "text",     placeholder: "us-west-2" },
  { id: "awsBearerToken",  section: "bedrock", label: "Bearer Token",  type: "password",  placeholder: "ABSK..." },
  { id: "bedrockModelId",  section: "bedrock", label: "モデル ID",     type: "text",     placeholder: "global.anthropic.claude-sonnet-..." },
  { id: "maxTokens",       section: "bedrock", label: "Max Tokens",   type: "number",   placeholder: "10000", min: 1, max: 200000 },

  // --- Tableau Server ---
  { id: "tableauServer",   section: "tableau", label: "サーバー URL",  type: "url",      placeholder: "https://prod-apnortheast-a.online.tableau.com" },
  { id: "tableauSiteName", section: "tableau", label: "サイト名",      type: "text",     placeholder: "my-site" },
  { id: "tableauAuth",     section: "tableau", label: "認証方式",      type: "select",   options: [
    { value: "direct-trust", label: "Direct Trust" },
    { value: "pat",          label: "Personal Access Token" },
  ]},

  // --- Personal Access Token ---
  { id: "tableauPatName",  section: "pat",     label: "PAT 名",       type: "text",     placeholder: "my-pat" },
  { id: "tableauPatValue", section: "pat",     label: "PAT 値",       type: "password",  placeholder: "xxxxxxxx==" },

  // --- Connected App (JWT) ---
  { id: "tableauJwtSubClaim",          section: "jwt", label: "JWT Sub Claim",  type: "text",     placeholder: "user@example.com" },
  { id: "tableauConnectedAppClientId", section: "jwt", label: "Client ID",      type: "text",     placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" },
  { id: "tableauConnectedAppClientSecret", section: "jwt", label: "Client Secret", type: "password", placeholder: "xxxxxxxx-xxxx-..." },
  { id: "tableauConnectedAppSecretValue",  section: "jwt", label: "Secret Value",  type: "password", placeholder: "xxxxxxxxxxxxxxxx=" },
];

/** セクションの見出し・アイコン定義 */
const SECTIONS = [
  { id: "bedrock", title: "AWS Bedrock",            icon: "cloud",            color: "text-cyan-400/60" },
  { id: "tableau", title: "Tableau Server",          icon: "layout-dashboard",  color: "text-violet-400/60" },
  { id: "pat",     title: "Personal Access Token",   icon: "key-round",         color: "text-amber-400/60",   visibleWhen: { tableauAuth: "pat" } },
  { id: "jwt",     title: "Connected App (JWT)",     icon: "shield-check",      color: "text-emerald-400/60", visibleWhen: { tableauAuth: "direct-trust" } },
];

/* --------------------------------------------------------------------------
   デフォルト値 — placeholder に実値を表示し、DEFAULTS は空にする（セキュリティ）
   -------------------------------------------------------------------------- */

const DEFAULTS = {
  awsRegion: "",
  awsBearerToken: "",
  bedrockModelId: "",
  maxTokens: 10000,
  tableauServer: "",
  tableauSiteName: "",
  tableauAuth: "direct-trust",
  tableauPatName: "",
  tableauPatValue: "",
  tableauJwtSubClaim: "",
  tableauConnectedAppClientId: "",
  tableauConnectedAppClientSecret: "",
  tableauConnectedAppSecretValue: "",
};

/* --------------------------------------------------------------------------
   永続化 (localStorage)
   -------------------------------------------------------------------------- */

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

function saveSettings(values) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
}

/* --------------------------------------------------------------------------
   UIレンダリング  — #settings-content にセクション＋フィールドを生成
   -------------------------------------------------------------------------- */

function renderSettingsUI(containerEl) {
  containerEl.innerHTML = "";

  SECTIONS.forEach((sec, secIdx) => {
    const fields = SETTINGS_FIELDS.filter(f => f.section === sec.id);
    if (fields.length === 0) return;

    // visibleWhen を持つセクションはラッパーで囲む（セパレータごと表示/非表示）
    const hasCondition = !!sec.visibleWhen;
    let wrapper = null;
    if (hasCondition) {
      wrapper = document.createElement("div");
      wrapper.dataset.authSection = sec.id;
      wrapper.className = "auth-section-wrapper";
    }
    const appendTarget = wrapper || containerEl;

    // セパレータ (2番目以降)
    if (secIdx > 0) {
      const sep = document.createElement("div");
      sep.className = "h-px bg-gradient-to-r from-transparent via-white/[0.06] to-transparent";
      appendTarget.appendChild(sep);
    }

    const section = document.createElement("section");
    // Header
    section.innerHTML = `
      <div class="flex items-center gap-2 mb-3">
        <i data-lucide="${sec.icon}" class="w-3.5 h-3.5 ${sec.color}"></i>
        <h3 class="text-xs font-display font-semibold uppercase tracking-widest text-white/40">${sec.title}</h3>
      </div>`;

    const fieldsWrap = document.createElement("div");
    fieldsWrap.className = "space-y-3";

    fields.forEach(f => {
      const fieldDiv = document.createElement("div");
      fieldDiv.className = "settings-field";

      const inputId = `setting-${f.id}`;
      let inputHTML;

      if (f.type === "select") {
        const opts = (f.options || []).map(o => `<option value="${o.value}">${o.label}</option>`).join("");
        inputHTML = `<select id="${inputId}" class="settings-input">${opts}</select>`;
      } else if (f.type === "password") {
        inputHTML = `
          <div class="relative">
            <input type="password" id="${inputId}" class="settings-input pr-9" placeholder="${f.placeholder || ""}" autocomplete="off">
            <button type="button" class="settings-eye-btn" data-target="${inputId}" title="表示/非表示">
              <i data-lucide="eye-off" class="w-3.5 h-3.5"></i>
            </button>
          </div>`;
      } else {
        const attrs = [
          `type="${f.type}"`,
          `id="${inputId}"`,
          `class="settings-input"`,
          f.placeholder ? `placeholder="${f.placeholder}"` : "",
          f.min != null ? `min="${f.min}"` : "",
          f.max != null ? `max="${f.max}"` : "",
          `autocomplete="off"`,
        ].filter(Boolean).join(" ");
        inputHTML = `<input ${attrs}>`;
      }

      fieldDiv.innerHTML = `
        <label for="${inputId}" class="settings-label">${f.label}</label>
        ${inputHTML}`;

      fieldsWrap.appendChild(fieldDiv);
    });

    section.appendChild(fieldsWrap);
    appendTarget.appendChild(section);

    if (wrapper) containerEl.appendChild(wrapper);
  });
}

/* --------------------------------------------------------------------------
   UIへの値の読み書き
   -------------------------------------------------------------------------- */

function populateUI(values) {
  SETTINGS_FIELDS.forEach(f => {
    const el = document.getElementById(`setting-${f.id}`);
    if (!el) return;
    const val = values[f.id] ?? "";
    el.value = f.type === "number" ? (val || "") : val;
  });
}

function collectFromUI() {
  const values = {};
  SETTINGS_FIELDS.forEach(f => {
    const el = document.getElementById(`setting-${f.id}`);
    if (!el) return;
    values[f.id] = f.type === "number" ? (el.value ? Number(el.value) : DEFAULTS[f.id]) : el.value;
  });
  return values;
}

/* --------------------------------------------------------------------------
   認証方式に応じたセクション表示切り替え
   -------------------------------------------------------------------------- */

function updateAuthSections() {
  const authEl = document.getElementById("setting-tableauAuth");
  if (!authEl) return;
  const authValue = authEl.value;

  SECTIONS.forEach(sec => {
    if (!sec.visibleWhen) return;
    const wrapper = document.querySelector(`[data-auth-section="${sec.id}"]`);
    if (!wrapper) return;

    const [key, expected] = Object.entries(sec.visibleWhen)[0];
    const visible = authValue === expected;
    wrapper.classList.toggle("auth-section-hidden", !visible);
  });
}

/* --------------------------------------------------------------------------
   パネル開閉
   -------------------------------------------------------------------------- */

function initSettingsPanel() {
  const overlay   = document.getElementById("settings-overlay");
  const panel     = document.getElementById("settings-panel");
  const container = document.getElementById("settings-content");
  const btnOpen   = document.getElementById("settings-btn");
  const btnClose  = document.getElementById("settings-close");
  const btnSave   = document.getElementById("settings-save");
  const btnCancel = document.getElementById("settings-cancel");
  const backdrop  = document.getElementById("settings-backdrop");
  const toast     = document.getElementById("settings-toast");

  // フィールドUIを生成
  renderSettingsUI(container);

  // Lucide アイコンを再描画
  if (window.lucide) lucide.createIcons({ nodes: [container, toast] });

  // tableauAuth 変更時にセクション表示を更新
  const authSelect = document.getElementById("setting-tableauAuth");
  if (authSelect) {
    authSelect.addEventListener("change", updateAuthSections);
  }

  // パスワード表示切替
  container.addEventListener("click", (e) => {
    const btn = e.target.closest(".settings-eye-btn");
    if (!btn) return;
    const targetId = btn.dataset.target;
    const input = document.getElementById(targetId);
    if (!input) return;
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    const icon = btn.querySelector("i");
    if (icon) {
      icon.setAttribute("data-lucide", isPassword ? "eye" : "eye-off");
      if (window.lucide) lucide.createIcons({ nodes: [btn] });
    }
  });

  function openPanel() {
    populateUI(loadSettings());
    updateAuthSections();
    overlay.classList.remove("hidden");
    requestAnimationFrame(() => panel.classList.add("open"));
  }

  function closePanel() {
    panel.classList.remove("open");
    panel.addEventListener("transitionend", () => overlay.classList.add("hidden"), { once: true });
  }

  function showToast() {
    toast.classList.add("settings-toast-show");
    setTimeout(() => toast.classList.remove("settings-toast-show"), 2000);
  }

  btnOpen.addEventListener("click", openPanel);
  btnClose.addEventListener("click", closePanel);
  btnCancel.addEventListener("click", closePanel);
  backdrop.addEventListener("click", closePanel);

  btnSave.addEventListener("click", () => {
    const values = collectFromUI();
    saveSettings(values);
    showToast();
    setTimeout(closePanel, 800);
  });

  // Escキーで閉じる
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.classList.contains("hidden")) {
      closePanel();
    }
  });
}

/* --------------------------------------------------------------------------
   エクスポート
   -------------------------------------------------------------------------- */

export { loadSettings, initSettingsPanel, SETTINGS_FIELDS, DEFAULTS };
