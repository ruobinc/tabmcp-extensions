/**
 * メッセージ描画 — チャットUI上のメッセージ表示・アクション管理
 */

import { openSlackModal } from "./slackModal.js";
import {
  canShowRetryAction,
  getUserBubbleClass,
  shouldRenderBotActions,
} from "./messageActionState.js";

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

export function initMessageRenderer({ messagesEl, state, onRetry, onBeforeMessage }) {

  function removePreviousMessageActions() {
    const prevActions = messagesEl.querySelector(".msg-actions");
    if (prevActions) prevActions.remove();
  }

  function createBotMessageActions(wrapper, safeText, { turnId, messageKind = "reply", rawMarkdown = "" } = {}) {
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
    slackBtn.innerHTML = '<svg viewBox="0 0 54 54" xmlns="http://www.w3.org/2000/svg" class="w-3 h-3" fill="currentColor" aria-hidden="true"><path d="M19.712.133a5.381 5.381 0 0 0-5.376 5.387 5.381 5.381 0 0 0 5.376 5.386h5.376V5.52A5.381 5.381 0 0 0 19.712.133m0 14.365H5.376A5.381 5.381 0 0 0 0 19.884a5.381 5.381 0 0 0 5.376 5.387h14.336a5.381 5.381 0 0 0 5.376-5.387 5.381 5.381 0 0 0-5.376-5.386"/><path d="M53.76 19.884a5.381 5.381 0 0 0-5.376-5.386 5.381 5.381 0 0 0-5.376 5.386v5.387h5.376a5.381 5.381 0 0 0 5.376-5.387m-14.336 0V5.52A5.381 5.381 0 0 0 34.048.133a5.381 5.381 0 0 0-5.376 5.387v14.364a5.381 5.381 0 0 0 5.376 5.387 5.381 5.381 0 0 0 5.376-5.387"/><path d="M34.048 54a5.381 5.381 0 0 0 5.376-5.387 5.381 5.381 0 0 0-5.376-5.386h-5.376v5.386A5.381 5.381 0 0 0 34.048 54m0-14.365h14.336a5.381 5.381 0 0 0 5.376-5.386 5.381 5.381 0 0 0-5.376-5.387H34.048a5.381 5.381 0 0 0-5.376 5.387 5.381 5.381 0 0 0 5.376 5.386"/><path d="M0 34.249a5.381 5.381 0 0 0 5.376 5.386 5.381 5.381 0 0 0 5.376-5.386v-5.387H5.376A5.381 5.381 0 0 0 0 34.249m14.336 0v14.364A5.381 5.381 0 0 0 19.712 54a5.381 5.381 0 0 0 5.376-5.387V34.249a5.381 5.381 0 0 0-5.376-5.387 5.381 5.381 0 0 0-5.376 5.387"/></svg>';
    slackBtn.addEventListener("click", () => openSlackModal(safeText, rawMarkdown));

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
        onRetry(turnId);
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

    if (onBeforeMessage) onBeforeMessage();
    const safeText = typeof text === "string" ? text : String(text ?? "");

    const wrapper = document.createElement("div");
    wrapper.className = `flex ${role === "user" ? "justify-end" : "flex-col items-start"} animate-message-in`;
    if (turnId) wrapper.dataset.turnId = turnId;
    wrapper.dataset.messageKind = messageKind;

    const row = document.createElement("div");
    row.className = `flex items-start gap-3 max-w-[85%] ${role === "user" ? "flex-row-reverse" : ""}`;

    const avatar = document.createElement("div");
    if (role === "bot") {
      avatar.className = "bot-avatar mt-0.5";
      avatar.innerHTML = '<i data-lucide="bot" class="w-3.5 h-3.5 text-cyan-400"></i>';
    } else {
      avatar.className = "user-avatar mt-0.5";
      avatar.innerHTML = '<i data-lucide="user-round" class="w-3.5 h-3.5 text-indigo-300"></i>';
    }
    row.appendChild(avatar);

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

    if (role === "bot" && shouldRenderBotActions({ role, messageKind })) {
      createBotMessageActions(wrapper, safeText, { turnId, messageKind, rawMarkdown: safeText });
    }

    if (recordHistory) {
      state.history.push({ role, text: safeText, messageKind, turnId });
    }
    return wrapper;
  }

  function addThinking() {
    if (onBeforeMessage) onBeforeMessage();
    const wrapper = document.createElement("div");
    wrapper.className = "flex justify-start animate-message-in";

    const row = document.createElement("div");
    row.className = "flex items-start gap-3";

    // Thinking container with pulse rings + sparkles
    const container = document.createElement("div");
    container.className = "thinking-container";

    const avatar = document.createElement("div");
    avatar.className = "bot-avatar mt-0";
    avatar.innerHTML = '<i data-lucide="bot" class="w-3.5 h-3.5 text-cyan-400"></i>';

    // 2 pulse rings
    for (let i = 0; i < 2; i++) {
      const ring = document.createElement("span");
      ring.className = "thinking-ring";
      container.appendChild(ring);
    }

    // 4 sparkle particles
    for (let i = 0; i < 4; i++) {
      const sparkle = document.createElement("span");
      sparkle.className = "thinking-sparkle";
      container.appendChild(sparkle);
    }

    container.appendChild(avatar);
    row.appendChild(container);
    wrapper.appendChild(row);
    messagesEl.appendChild(wrapper);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    if (window.lucide) {
      lucide.createIcons({ nodes: [wrapper] });
    }

    return wrapper;
  }

  return { addMessage, addThinking, createBotMessageActions, renderMarkdownInto };
}
