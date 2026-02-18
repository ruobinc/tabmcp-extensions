/**
 * チャットダイアログ — displayDialogAsyncで開かれるチャットUI
 * initializeDialogAsync() で初期化し、親から渡されたTableauコンテキストを受け取る
 */

import { getChatReply, resetConversation, retryLastTurn } from "./chatService.js";
import { initSettingsPanel } from "./settingsManager.js";
import { initFilterBar } from "./filterManager.js";
import { getUserFacingErrorMessage } from "./errorMessageMapper.js";
import { normalizeChatReply } from "./chatReplyNormalizer.js";
import { formatBotReplyForMode } from "./chatResponseModeFormatter.js";
import {
  createTurnId,
  getUserBubbleClass,
  classifyRequestError,
} from "./messageActionState.js";
import { getPreferredTheme, applyTheme, toggleTheme } from "./themeManager.js";
import { initTracePanel } from "./tracePanel.js";
import { initMessageRenderer } from "./messageRenderer.js";

const messagesEl = document.getElementById("messages");
const composerEl = document.getElementById("composer");
const promptEl = document.getElementById("prompt");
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

let tracePanel = null;
let renderer = null;

const state = {
  history: [],
  context: {},
  welcomeVisible: true,
  sending: false,
  traceLog: [],
  tracePanelOpen: false,
  unseenTraceCount: 0,
  lastElapsedMs: null,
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
  const userWrapper = renderer.addMessage("user", trimmed, {
    turnId,
    userStatus: "normal",
  });
  promptEl.value = "";
  autoResize();

  const thinkingEl = renderer.addThinking();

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
    const botWrapper = renderer.addMessage("bot", formattedMessage, {
      turnId,
      messageKind: "reply",
    });
    state.lastCompletedTurn.botWrapper = botWrapper;
    completedTurn = state.lastCompletedTurn;
    tracePanel.appendTraceEvents(normalizedReply.trace, reply.elapsedMs);
  } catch (error) {
    thinkingEl.remove();
    const errorType = classifyRequestError(error);
    if (errorType === "cancelled") {
      markUserMessageCancelled(userWrapper);
      renderer.addMessage("bot", "送信をキャンセルしました。", {
        messageKind: "notice",
      });
    } else {
      console.error("Chat error:", error);
      const errorMessage = getUserFacingErrorMessage(error);
      renderer.addMessage("bot", errorMessage, {
        messageKind: "notice",
      });
    }
  } finally {
    state.activeRequest = null;
    setSending(false);
    if (completedTurn?.botWrapper) {
      renderer.createBotMessageActions(completedTurn.botWrapper, completedTurn.botText, {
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

  const retryThinkingEl = renderer.addThinking();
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
    renderer.renderMarkdownInto(botBubble, formattedMessage);
    targetTurn.botText = formattedMessage;
    tracePanel.appendTraceEvents(normalizedReply.trace, reply.elapsedMs);
  } catch (error) {
    const errorType = classifyRequestError(error);
    renderer.renderMarkdownInto(botBubble, previousText);
    if (errorType === "cancelled") {
      renderer.addMessage("bot", "再試行をキャンセルしました。", {
        messageKind: "notice",
      });
    } else {
      console.error("Retry error:", error);
      const errorMessage = getUserFacingErrorMessage(error);
      renderer.addMessage("bot", errorMessage, {
        messageKind: "notice",
      });
    }
  } finally {
    retryThinkingEl.remove();
    botWrapper.style.display = "";
    state.activeRequest = null;
    setSending(false);
    renderer.createBotMessageActions(botWrapper, targetTurn.botText, {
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
  state.lastElapsedMs = null;
  state.turnSequence = 0;
  state.lastCompletedTurn = null;
  tracePanel.updateTraceBadge();
  tracePanel.closeTracePanel();
  tracePanel.renderTraceList();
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
}

async function init() {
  applyTheme(getPreferredTheme());
  setResponseMode("standard");

  renderer = initMessageRenderer({
    messagesEl,
    state,
    onRetry: handleRetry,
    onBeforeMessage: hideWelcome,
  });

  bindEvents();
  autoResize();
  setSendButtonMode("send");
  updateSendButton();
  initSettingsPanel();
  initFilterBar();

  tracePanel = initTracePanel({
    traceBtn,
    tracePanelEl,
    traceBackdropEl,
    traceCloseBtn,
    traceListEl,
    traceBadge,
    state,
  });

  if (window.lucide) {
    lucide.createIcons();
  }

  // Aceternity Text Generate Effect on welcome
  initWelcomeAnimations();

  await initTableauDialog();
}

window.addEventListener("DOMContentLoaded", init);
