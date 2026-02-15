/**
 * チャットダイアログ — displayDialogAsyncで開かれるチャットUI
 * initializeDialogAsync() で初期化し、親から渡されたTableauコンテキストを受け取る
 */

import { getChatReply, resetConversation, retryLastTurn } from "./chatService.js";
import { initSettingsPanel } from "./settingsManager.js";
import { initFilterBar } from "./filterManager.js";
import { openSlackModal } from "./slackModal.js";
import { getUserFacingErrorMessage } from "./errorMessageMapper.js";
import { normalizeChatReply } from "./chatReplyNormalizer.js";
import { formatBotReplyForMode } from "./chatResponseModeFormatter.js";
import {
  createTurnId,
  canShowRetryAction,
  getUserBubbleClass,
  shouldRenderBotActions,
  classifyRequestError,
} from "./messageActionState.js";

/* ==========================================================================
   Theme Management
   ========================================================================== */

const THEME_KEY = "tabmcp-theme";

function getPreferredTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved) return saved;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const btn = document.getElementById("theme-btn");
  if (!btn) return;
  const icon = btn.querySelector("i");
  if (icon) {
    icon.setAttribute("data-lucide", theme === "light" ? "moon" : "sun");
    if (window.lucide) lucide.createIcons({ nodes: [btn] });
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
}

const messagesEl = document.getElementById("messages");
const composerEl = document.getElementById("composer");
const promptEl = document.getElementById("prompt");
const toolbarEl = document.getElementById("toolbar");
const quickPromptsBtn = document.getElementById("quick-prompts-btn");
const quickPromptsDropdown = document.getElementById("quick-prompts-dropdown");
const welcomeEl = document.getElementById("welcome");
const sendBtn = document.getElementById("send-btn");
const resetBtn = document.getElementById("reset-btn");
const traceBtn = document.getElementById("trace-btn");
const traceBadge = document.getElementById("trace-badge");
const tracePanelEl = document.getElementById("trace-panel");
const traceBackdropEl = document.getElementById("trace-backdrop");
const traceCloseBtn = document.getElementById("trace-close");
const traceListEl = document.getElementById("trace-list");
const responseModeBtn = document.getElementById("response-mode-btn");
const responseModeDropdown = document.getElementById("response-mode-dropdown");

const TRACE_INITIAL_ROWS = 5;
const TRACE_ROWS_STEP = 10;

const state = {
  history: [],
  context: {},
  welcomeVisible: true,
  sending: false,
  traceLog: [],
  tracePanelOpen: false,
  unseenTraceCount: 0,
  responseMode: "standard",
  turnSequence: 0,
  activeRequest: null,
  lastCompletedTurn: null,
};

/* ==========================================================================
   Aceternity Text Generate Effect
   ========================================================================== */

function textGenerateEffect(element, text, baseDelay = 0) {
  element.innerHTML = "";
  const words = text.split(" ");
  words.forEach((word, i) => {
    const span = document.createElement("span");
    span.className = "text-gen-word";
    span.textContent = word;
    span.style.animationDelay = `${baseDelay + i * 0.06}s`;
    element.appendChild(span);
    if (i < words.length - 1) {
      element.appendChild(document.createTextNode(" "));
    }
  });
}

function initWelcomeAnimations() {
  const titleEl = document.getElementById("welcome-title");
  const descEl = document.getElementById("welcome-desc");
  if (titleEl) {
    textGenerateEffect(titleEl, "Tableau AI Assistant", 0.2);
  }
  if (descEl) {
    textGenerateEffect(descEl, "ダッシュボードのデータ分析、KPIの要約、インサイトの発見をお手伝いします。", 0.8);
  }
}

/* ==========================================================================
   Core UI Functions
   ========================================================================== */

function hideWelcome() {
  if (!state.welcomeVisible) return;
  state.welcomeVisible = false;
  if (welcomeEl) {
    welcomeEl.style.transition = "opacity 0.3s ease, transform 0.3s ease";
    welcomeEl.style.opacity = "0";
    welcomeEl.style.transform = "translateY(-10px)";
    setTimeout(() => {
      welcomeEl.style.display = "none";
    }, 300);
  }
}

function renderMarkdownInto(element, text) {
  if (window.marked && window.DOMPurify) {
    marked.setOptions({
      breaks: true,
      gfm: true,
      headerIds: false,
      mangle: false
    });

    const rawHtml = marked.parse(text);
    const cleanHtml = DOMPurify.sanitize(rawHtml, {
      ALLOWED_TAGS: ["p", "br", "strong", "em", "u", "s", "code", "pre", "a", "ul", "ol", "li", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "table", "thead", "tbody", "tr", "th", "td"],
      ALLOWED_ATTR: ["href", "target", "rel", "class"]
    });
    element.innerHTML = cleanHtml;
  } else {
    element.textContent = text;
  }
}

function removePreviousMessageActions() {
  const prevActions = messagesEl.querySelector(".msg-actions");
  if (prevActions) prevActions.remove();
}

function createBotMessageActions(wrapper, safeText, { turnId, messageKind = "reply" } = {}) {
  if (!wrapper || !shouldRenderBotActions({ role: "bot", messageKind })) return;

  removePreviousMessageActions();

  const actions = document.createElement("div");
  actions.className = "msg-actions";

  const copyBtn = document.createElement("button");
  copyBtn.className = "msg-action-btn";
  copyBtn.dataset.tooltip = "コピー";
  copyBtn.innerHTML = '<i data-lucide="copy" class="w-3 h-3"></i>';
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(safeText);
      copyBtn.dataset.tooltip = "コピー済み";
      copyBtn.innerHTML = '<i data-lucide="check" class="w-3 h-3"></i>';
      if (window.lucide) lucide.createIcons({ nodes: [copyBtn] });
      setTimeout(() => {
        copyBtn.dataset.tooltip = "コピー";
        copyBtn.innerHTML = '<i data-lucide="copy" class="w-3 h-3"></i>';
        if (window.lucide) lucide.createIcons({ nodes: [copyBtn] });
      }, 2000);
    } catch {
      // no-op
    }
  });

  const slackBtn = document.createElement("button");
  slackBtn.className = "msg-action-btn";
  slackBtn.dataset.tooltip = "Slack投稿";
  slackBtn.innerHTML = '<i data-lucide="slack" class="w-3 h-3"></i>';
  slackBtn.addEventListener("click", () => openSlackModal(safeText));

  const retryVisible = canShowRetryAction({
    role: "bot",
    turnId,
    latestTurnId: state.lastCompletedTurn?.turnId || null,
    sending: state.sending,
  });
  let retryBtn = null;
  if (retryVisible) {
    retryBtn = document.createElement("button");
    retryBtn.className = "msg-action-btn msg-retry-btn";
    retryBtn.dataset.tooltip = "もう一度試す";
    retryBtn.innerHTML = '<i data-lucide="rotate-ccw" class="w-3 h-3"></i>';
    retryBtn.addEventListener("click", () => {
      handleRetry(turnId);
    });
  }

  actions.appendChild(copyBtn);
  actions.appendChild(slackBtn);
  if (retryBtn) actions.appendChild(retryBtn);
  wrapper.appendChild(actions);

  if (window.lucide) {
    lucide.createIcons({ nodes: [actions] });
  }
}

function addMessage(role, text, options = {}) {
  const {
    turnId = null,
    messageKind = "reply",
    userStatus = "normal",
    recordHistory = true,
  } = options;

  hideWelcome();
  const safeText = typeof text === "string" ? text : String(text ?? "");

  const wrapper = document.createElement("div");
  wrapper.className = `flex ${role === "user" ? "justify-end" : "flex-col items-start"} animate-message-in`;
  if (turnId) wrapper.dataset.turnId = turnId;
  wrapper.dataset.messageKind = messageKind;

  const row = document.createElement("div");
  row.className = `flex items-start gap-3 max-w-[85%] ${role === "user" ? "flex-row-reverse" : ""}`;

  // Avatar
  const avatar = document.createElement("div");
  if (role === "bot") {
    avatar.className = "bot-avatar mt-0.5";
    avatar.innerHTML = '<i data-lucide="bot" class="w-3.5 h-3.5 text-cyan-400"></i>';
  } else {
    avatar.className = "user-avatar mt-0.5";
    avatar.innerHTML = '<i data-lucide="user-round" class="w-3.5 h-3.5 text-indigo-300"></i>';
  }
  row.appendChild(avatar);

  // Bubble
  const bubble = document.createElement("div");
  if (role === "bot") {
    bubble.className = "bot-message prose-dark";
    renderMarkdownInto(bubble, safeText);
  } else {
    bubble.className = getUserBubbleClass(userStatus);
    bubble.textContent = safeText;
  }

  row.appendChild(bubble);
  wrapper.appendChild(row);
  messagesEl.appendChild(wrapper);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  if (window.lucide) {
    lucide.createIcons({ nodes: [wrapper] });
  }

  // 最新のボットメッセージにアクション行を追加
  if (role === "bot" && shouldRenderBotActions({ role, messageKind })) {
    createBotMessageActions(wrapper, safeText, { turnId, messageKind });
  }

  if (recordHistory) {
    state.history.push({ role, text: safeText, messageKind, turnId });
  }
  return wrapper;
}

function createNextTurnId() {
  state.turnSequence += 1;
  return createTurnId(state.turnSequence);
}

function markUserMessageCancelled(wrapper) {
  if (!wrapper) return;
  const bubble = wrapper.querySelector(".user-bubble, .user-bubble-cancelled");
  if (bubble) {
    bubble.className = getUserBubbleClass("cancelled");
  }
}

function updateTraceBadge() {
  if (!traceBadge) return;
  const count = state.unseenTraceCount;
  traceBadge.textContent = String(count);
  traceBadge.classList.toggle("hidden", count <= 0);
}

function toTraceText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  return String(value);
}

function normalizeTraceEvent(event) {
  const tablePreview = event?.table_preview || null;
  const columns = Array.isArray(tablePreview?.columns) ? tablePreview.columns.map(toTraceText) : [];
  const rows = Array.isArray(tablePreview?.rows)
    ? tablePreview.rows
      .filter((row) => Array.isArray(row))
      .map((row) => row.map(toTraceText))
    : [];

  return {
    sequence: Number(event?.sequence) || state.traceLog.length + 1,
    toolName: toTraceText(event?.tool_name || "unknown-tool"),
    queryText: toTraceText(event?.query_text || ""),
    status: event?.status === "error" ? "error" : "success",
    errorMessage: toTraceText(event?.error_message || ""),
    totalRows: Number(event?.total_rows) || rows.length,
    hasMore: Boolean(event?.has_more),
    columns,
    rows,
    visibleRows: Math.min(TRACE_INITIAL_ROWS, rows.length),
  };
}

function openTracePanel() {
  if (!tracePanelEl || !traceBackdropEl) return;
  state.tracePanelOpen = true;
  tracePanelEl.classList.add("open");
  traceBackdropEl.classList.add("open");
  state.unseenTraceCount = 0;
  updateTraceBadge();
}

function closeTracePanel() {
  if (!tracePanelEl || !traceBackdropEl) return;
  state.tracePanelOpen = false;
  tracePanelEl.classList.remove("open");
  traceBackdropEl.classList.remove("open");
}

function toggleTracePanel() {
  if (state.tracePanelOpen) {
    closeTracePanel();
  } else {
    openTracePanel();
  }
}

function appendTraceEvents(events) {
  if (!Array.isArray(events) || events.length === 0) return;
  const normalized = events.map((event) => normalizeTraceEvent(event));
  state.traceLog.push(...normalized);

  if (!state.tracePanelOpen) {
    state.unseenTraceCount += normalized.length;
    updateTraceBadge();
  }

  renderTraceList();
}

function expandTraceRows(index) {
  const event = state.traceLog[index];
  if (!event) return;
  event.visibleRows = Math.min(event.visibleRows + TRACE_ROWS_STEP, event.rows.length);
  renderTraceList();
}

function createTraceTable(event) {
  const tableWrap = document.createElement("div");
  tableWrap.className = "trace-table-wrap";

  const table = document.createElement("table");
  table.className = "trace-table";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  event.columns.forEach((column) => {
    const th = document.createElement("th");
    th.textContent = column;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  const visibleRows = event.rows.slice(0, event.visibleRows);
  visibleRows.forEach((row) => {
    const tr = document.createElement("tr");
    event.columns.forEach((_, colIndex) => {
      const td = document.createElement("td");
      td.textContent = row[colIndex] || "";
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  tableWrap.appendChild(table);
  return tableWrap;
}

function renderTraceList() {
  if (!traceListEl) return;
  traceListEl.innerHTML = "";

  if (state.traceLog.length === 0) {
    const empty = document.createElement("p");
    empty.className = "trace-empty";
    empty.textContent = "分析トレースはまだありません。";
    traceListEl.appendChild(empty);
    return;
  }

  state.traceLog.forEach((event, index) => {
    const card = document.createElement("article");
    card.className = "trace-card";

    const header = document.createElement("div");
    header.className = "trace-card-header";

    const tool = document.createElement("div");
    tool.className = "trace-tool";
    tool.textContent = `${event.sequence}. ${event.toolName}`;

    const status = document.createElement("span");
    status.className = `trace-status ${event.status === "error" ? "trace-status-error" : "trace-status-success"}`;
    status.textContent = event.status === "error" ? "error" : "success";

    header.appendChild(tool);
    header.appendChild(status);
    card.appendChild(header);

    const query = document.createElement("pre");
    query.className = "trace-query";
    query.textContent = event.queryText || "(queryなし)";
    card.appendChild(query);

    if (event.columns.length > 0 && event.rows.length > 0) {
      card.appendChild(createTraceTable(event));

      const meta = document.createElement("div");
      meta.className = "trace-table-meta";
      meta.textContent = `表示 ${Math.min(event.visibleRows, event.rows.length)} / ${event.totalRows} rows`;
      card.appendChild(meta);

      if (event.visibleRows < event.rows.length) {
        const moreBtn = document.createElement("button");
        moreBtn.type = "button";
        moreBtn.className = "trace-more-btn";
        moreBtn.dataset.traceIndex = String(index);
        moreBtn.textContent = "さらに表示";
        card.appendChild(moreBtn);
      } else if (event.hasMore) {
        const moreHint = document.createElement("p");
        moreHint.className = "trace-more-hint";
        moreHint.textContent = "追加行があります（次回応答で取得可能）";
        card.appendChild(moreHint);
      }
    } else if (event.errorMessage) {
      const error = document.createElement("p");
      error.className = "trace-error";
      error.textContent = event.errorMessage;
      card.appendChild(error);
    } else {
      const emptyResult = document.createElement("p");
      emptyResult.className = "trace-empty-result";
      emptyResult.textContent = "表形式プレビューなし";
      card.appendChild(emptyResult);
    }

    traceListEl.appendChild(card);
  });

  if (window.lucide) {
    lucide.createIcons({ nodes: [traceListEl] });
  }
}

function addThinking() {
  hideWelcome();

  const wrapper = document.createElement("div");
  wrapper.className = "flex justify-start animate-message-in";

  const row = document.createElement("div");
  row.className = "flex items-start gap-3";

  const avatar = document.createElement("div");
  avatar.className = "bot-avatar mt-0.5";
  avatar.innerHTML = '<i data-lucide="bot" class="w-3.5 h-3.5 text-cyan-400"></i>';

  const dots = document.createElement("div");
  dots.className = "flex items-center gap-1.5 py-3 px-1";
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement("span");
    dot.className = "typing-dot";
    dots.appendChild(dot);
  }

  row.appendChild(avatar);
  row.appendChild(dots);
  wrapper.appendChild(row);
  messagesEl.appendChild(wrapper);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  if (window.lucide) {
    lucide.createIcons({ nodes: [wrapper] });
  }

  return wrapper;
}

function autoResize() {
  promptEl.style.height = "auto";
  promptEl.style.height = `${promptEl.scrollHeight}px`;
}

function ensureSendButtonIconElement() {
  if (!sendBtn) return null;

  let icon = sendBtn.querySelector("i");
  if (icon) return icon;

  const existingSvg = sendBtn.querySelector("svg");
  if (existingSvg) {
    existingSvg.remove();
  } else {
    sendBtn.textContent = "";
  }

  icon = document.createElement("i");
  icon.className = "w-4 h-4";
  sendBtn.appendChild(icon);
  return icon;
}

function setSendButtonMode(mode) {
  if (!sendBtn) return;
  const icon = ensureSendButtonIconElement();
  const isStop = mode === "stop";
  sendBtn.classList.toggle("send-btn-stop", isStop);
  sendBtn.setAttribute("title", isStop ? "送信を停止" : "送信");
  sendBtn.setAttribute("aria-label", isStop ? "送信を停止" : "送信");
  if (icon) {
    icon.setAttribute("data-lucide", isStop ? "square" : "arrow-up");
  }
  if (window.lucide) {
    lucide.createIcons({ nodes: [sendBtn] });
  }
}

function updateSendButton() {
  if (state.sending) {
    sendBtn.disabled = !state.activeRequest?.controller;
    return;
  }
  const hasText = promptEl.value.trim().length > 0;
  sendBtn.disabled = !hasText;
}

function setSending(value) {
  state.sending = value;
  promptEl.disabled = value;
  const isAbortable = value && !!state.activeRequest?.controller;
  setSendButtonMode(isAbortable ? "stop" : "send");
  messagesEl.querySelectorAll(".msg-retry-btn").forEach((button) => {
    if (!(button instanceof HTMLButtonElement)) return;
    button.disabled = value;
  });
  updateSendButton();
}

function setResponseMode(mode) {
  const safeMode = mode === "executive" || mode === "analyst" ? mode : "standard";
  state.responseMode = safeMode;

  if (responseModeDropdown) {
    responseModeDropdown.querySelectorAll("[data-response-mode]").forEach((item) => {
      if (!(item instanceof HTMLElement)) return;
      const indicator = item.querySelector(".response-mode-indicator");
      if (indicator) {
        indicator.classList.toggle("active", item.dataset.responseMode === safeMode);
      }
    });
    responseModeDropdown.classList.add("hidden");
  }
}

async function handleSend(text) {
  const trimmed = text.trim();
  if (!trimmed || state.sending) return;

  const turnId = createNextTurnId();
  const controller = new AbortController();
  state.activeRequest = { kind: "send", turnId, controller };
  let completedTurn = null;

  setSending(true);
  const userWrapper = addMessage("user", trimmed, {
    turnId,
    userStatus: "normal",
  });
  promptEl.value = "";
  autoResize();

  const thinkingEl = addThinking();

  try {
    const reply = await getChatReply({
      message: trimmed,
      context: state.context,
      responseMode: state.responseMode,
      signal: controller.signal,
    });

    thinkingEl.remove();
    const normalizedReply = normalizeChatReply(reply);
    const formattedMessage = formatBotReplyForMode({
      message: normalizedReply.message,
      dualLens: normalizedReply.dualLens,
      responseMode: state.responseMode,
    });
    state.lastCompletedTurn = {
      turnId,
      userText: trimmed,
      botText: formattedMessage,
      botWrapper: null,
    };
    const botWrapper = addMessage("bot", formattedMessage, {
      turnId,
      messageKind: "reply",
    });
    state.lastCompletedTurn.botWrapper = botWrapper;
    completedTurn = state.lastCompletedTurn;
    appendTraceEvents(normalizedReply.trace);
  } catch (error) {
    thinkingEl.remove();
    const errorType = classifyRequestError(error);
    if (errorType === "cancelled") {
      markUserMessageCancelled(userWrapper);
      addMessage("bot", "送信をキャンセルしました。", {
        messageKind: "notice",
      });
    } else {
      console.error("Chat error:", error);
      const errorMessage = getUserFacingErrorMessage(error);
      addMessage("bot", errorMessage, {
        messageKind: "notice",
      });
    }
  } finally {
    state.activeRequest = null;
    setSending(false);
    if (completedTurn?.botWrapper) {
      createBotMessageActions(completedTurn.botWrapper, completedTurn.botText, {
        turnId: completedTurn.turnId,
        messageKind: "reply",
      });
    }
    promptEl.focus();
  }
}

async function handleRetry(turnId) {
  if (state.sending) return;
  if (!state.lastCompletedTurn) return;
  if (turnId !== state.lastCompletedTurn.turnId) return;

  const targetTurn = state.lastCompletedTurn;
  const botWrapper = targetTurn.botWrapper;
  if (!botWrapper) return;
  const botBubble = botWrapper.querySelector(".bot-message");
  if (!botBubble) return;

  const previousText = targetTurn.botText;
  const activeActions = botWrapper.querySelector(".msg-actions");
  if (activeActions) activeActions.remove();
  botWrapper.style.display = "none";

  const retryThinkingEl = addThinking();
  const controller = new AbortController();
  state.activeRequest = { kind: "retry", turnId, controller };
  setSending(true);

  try {
    const reply = await retryLastTurn({
      context: state.context,
      responseMode: state.responseMode,
      signal: controller.signal,
    });
    const normalizedReply = normalizeChatReply(reply);
    const formattedMessage = formatBotReplyForMode({
      message: normalizedReply.message,
      dualLens: normalizedReply.dualLens,
      responseMode: state.responseMode,
    });
    renderMarkdownInto(botBubble, formattedMessage);
    targetTurn.botText = formattedMessage;
    appendTraceEvents(normalizedReply.trace);
  } catch (error) {
    const errorType = classifyRequestError(error);
    renderMarkdownInto(botBubble, previousText);
    if (errorType === "cancelled") {
      addMessage("bot", "再試行をキャンセルしました。", {
        messageKind: "notice",
      });
    } else {
      console.error("Retry error:", error);
      const errorMessage = getUserFacingErrorMessage(error);
      addMessage("bot", errorMessage, {
        messageKind: "notice",
      });
    }
  } finally {
    retryThinkingEl.remove();
    botWrapper.style.display = "";
    state.activeRequest = null;
    setSending(false);
    createBotMessageActions(botWrapper, targetTurn.botText, {
      turnId: targetTurn.turnId,
      messageKind: "reply",
    });
    promptEl.focus();
  }
}

function handleReset() {
  if (state.activeRequest?.controller) {
    state.activeRequest.controller.abort();
  }
  state.activeRequest = null;

  resetConversation();
  state.history = [];
  state.welcomeVisible = true;
  state.traceLog = [];
  state.unseenTraceCount = 0;
  state.turnSequence = 0;
  state.lastCompletedTurn = null;
  updateTraceBadge();
  closeTracePanel();
  renderTraceList();
  setSending(false);

  messagesEl.innerHTML = "";
  if (welcomeEl) {
    welcomeEl.style.display = "";
    welcomeEl.style.opacity = "1";
    welcomeEl.style.transform = "none";
    messagesEl.appendChild(welcomeEl);
    initWelcomeAnimations();
  }

  if (window.lucide) {
    lucide.createIcons({ nodes: [messagesEl] });
  }
}

async function initTableauDialog() {
  if (!window.tableau || !tableau.extensions) return;

  try {
    const payload = await tableau.extensions.initializeDialogAsync();
    const context = JSON.parse(payload || "{}");
    if (context.source === "tableau") {
      state.context = context;
    } else if (context.dashboard) {
      state.context = { source: "tableau", dashboard: context.dashboard, worksheets: context.worksheets || [] };
    }
    console.log("Dialog initialized with context:", state.context);
  } catch (error) {
    console.error("Dialog initialization error:", error);
  }
}

function bindEvents() {
  composerEl.addEventListener("submit", (event) => {
    event.preventDefault();
    handleSend(promptEl.value);
  });

  promptEl.addEventListener("input", () => {
    autoResize();
    updateSendButton();
  });

  promptEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      handleSend(promptEl.value);
    }
  });

  // QuickPromptsドロップダウンのトグル
  if (quickPromptsBtn) {
    quickPromptsBtn.addEventListener("click", () => {
      quickPromptsDropdown.classList.toggle("hidden");
      quickPromptsBtn.classList.toggle("active", !quickPromptsDropdown.classList.contains("hidden"));
    });
  }

  // QuickPromptsの各項目クリック
  if (quickPromptsDropdown) {
    quickPromptsDropdown.querySelectorAll(".toolbar-dropdown-item").forEach((item) => {
      item.addEventListener("click", () => {
        quickPromptsDropdown.classList.add("hidden");
        quickPromptsBtn.classList.remove("active");
        handleSend(item.dataset.prompt || "");
      });
    });
  }

  // ツールバー外クリックでQuickPromptsドロップダウンを閉じる
  document.addEventListener("click", (e) => {
    if (quickPromptsBtn && !e.target.closest("#quick-prompts-btn") && !e.target.closest("#quick-prompts-dropdown")) {
      quickPromptsDropdown.classList.add("hidden");
      quickPromptsBtn.classList.remove("active");
    }
  });

  if (responseModeBtn && responseModeDropdown) {
    responseModeBtn.addEventListener("click", () => {
      responseModeDropdown.classList.toggle("hidden");
      responseModeBtn.classList.toggle("active", !responseModeDropdown.classList.contains("hidden"));
    });
    responseModeDropdown.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      const item = event.target.closest("[data-response-mode]");
      if (!item || !(item instanceof HTMLElement)) return;
      setResponseMode(item.dataset.responseMode || "standard");
      responseModeBtn.classList.remove("active");
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#response-mode-btn") && !e.target.closest("#response-mode-dropdown")) {
        responseModeDropdown.classList.add("hidden");
        responseModeBtn.classList.remove("active");
      }
    });
  }

  resetBtn.addEventListener("click", handleReset);
  sendBtn.addEventListener("click", (event) => {
    if (!state.activeRequest?.controller) return;
    event.preventDefault();
    state.activeRequest?.controller?.abort();
  });

  const themeBtn = document.getElementById("theme-btn");
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

  if (traceBtn) traceBtn.addEventListener("click", toggleTracePanel);
  if (traceCloseBtn) traceCloseBtn.addEventListener("click", closeTracePanel);
  if (traceBackdropEl) traceBackdropEl.addEventListener("click", closeTracePanel);

  if (traceListEl) {
    traceListEl.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      const btn = event.target.closest(".trace-more-btn");
      if (!btn) return;
      const index = Number(btn.dataset.traceIndex);
      if (Number.isNaN(index)) return;
      expandTraceRows(index);
    });
  }
}

async function init() {
  applyTheme(getPreferredTheme());
  setResponseMode("standard");
  bindEvents();
  autoResize();
  setSendButtonMode("send");
  updateSendButton();
  initSettingsPanel();
  initFilterBar();

  if (window.lucide) {
    lucide.createIcons();
  }

  // Aceternity Text Generate Effect on welcome
  initWelcomeAnimations();
  renderTraceList();
  updateTraceBadge();

  await initTableauDialog();
}

window.addEventListener("DOMContentLoaded", init);
