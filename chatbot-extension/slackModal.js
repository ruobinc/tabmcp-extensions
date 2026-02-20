/**
 * Slackモーダル — Canvas作成 + Slack投稿の2フェーズUI
 */

const BASE_URL = "http://localhost:8000/api";

/**
 * Canvasモーダルを開く
 * @param {string} plainText - プレーンテキスト（投稿メッセージのデフォルト用）
 * @param {string} rawMarkdown - Markdown本文（Canvas内容用）
 */
export async function openSlackModal(plainText, rawMarkdown = "") {
  const markdownContent = rawMarkdown || plainText;

  // 既存モーダルがあれば削除
  const existing = document.getElementById("slack-modal-overlay");
  if (existing) existing.remove();

  // オーバーレイ
  const overlay = document.createElement("div");
  overlay.id = "slack-modal-overlay";
  overlay.className = "slack-modal-overlay";

  // モーダル本体
  const modal = document.createElement("div");
  modal.className = "slack-modal";

  // ヘッダー
  const header = document.createElement("div");
  header.className = "slack-modal-header";
  header.innerHTML = `
    <h3 class="slack-modal-title">Canvas作成 & Slack投稿</h3>
    <button class="slack-modal-close" id="slack-modal-close">
      <i data-lucide="x" class="w-4 h-4"></i>
    </button>
  `;

  // === フェーズ1: Canvas作成 ===
  const phase1 = document.createElement("div");
  phase1.id = "canvas-phase1";
  phase1.className = "slack-modal-content";

  // Canvasタイトル
  const titleLabel = document.createElement("label");
  titleLabel.className = "slack-modal-label";
  titleLabel.textContent = "Canvasタイトル";

  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.id = "canvas-title-input";
  titleInput.className = "slack-modal-select";
  const today = new Date().toLocaleDateString("ja-JP");
  titleInput.value = `AI分析レポート - ${today}`;

  // Markdownプレビュー
  const previewLabel = document.createElement("label");
  previewLabel.className = "slack-modal-label";
  previewLabel.textContent = "Canvas内容プレビュー";

  const previewArea = document.createElement("div");
  previewArea.id = "canvas-preview";
  previewArea.className = "slack-modal-preview prose-dark";
  if (window.marked && window.DOMPurify) {
    previewArea.innerHTML = DOMPurify.sanitize(marked.parse(markdownContent));
  } else {
    previewArea.textContent = markdownContent;
  }

  // チャンネル選択
  const channelLabel = document.createElement("label");
  channelLabel.className = "slack-modal-label";
  channelLabel.textContent = "投稿先チャンネル";

  const channelSelect = document.createElement("select");
  channelSelect.id = "slack-channel-select";
  channelSelect.className = "slack-modal-select";
  channelSelect.innerHTML = '<option value="">読み込み中...</option>';

  // フェーズ1 結果表示
  const phase1Result = document.createElement("div");
  phase1Result.id = "canvas-phase1-result";
  phase1Result.className = "slack-modal-result";
  phase1Result.style.display = "none";

  phase1.appendChild(titleLabel);
  phase1.appendChild(titleInput);
  phase1.appendChild(previewLabel);
  phase1.appendChild(previewArea);
  phase1.appendChild(channelLabel);
  phase1.appendChild(channelSelect);
  phase1.appendChild(phase1Result);

  // === フェーズ2: Slack投稿（初期は非表示） ===
  const phase2 = document.createElement("div");
  phase2.id = "canvas-phase2";
  phase2.className = "slack-modal-content";
  phase2.style.display = "none";

  // Canvas作成完了表示
  const canvasInfo = document.createElement("div");
  canvasInfo.id = "canvas-info";
  canvasInfo.className = "slack-modal-result slack-result-success";

  // 投稿メッセージ
  const msgLabel = document.createElement("label");
  msgLabel.className = "slack-modal-label";
  msgLabel.textContent = "投稿メッセージ";

  const msgArea = document.createElement("textarea");
  msgArea.id = "slack-post-message";
  msgArea.className = "slack-modal-textarea";
  msgArea.rows = 4;

  // フェーズ2 結果表示
  const phase2Result = document.createElement("div");
  phase2Result.id = "canvas-phase2-result";
  phase2Result.className = "slack-modal-result";
  phase2Result.style.display = "none";

  phase2.appendChild(canvasInfo);
  phase2.appendChild(msgLabel);
  phase2.appendChild(msgArea);
  phase2.appendChild(phase2Result);

  // フッター
  const footer = document.createElement("div");
  footer.className = "slack-modal-footer";

  const cancelBtn = document.createElement("button");
  cancelBtn.className = "slack-modal-btn slack-modal-btn-cancel";
  cancelBtn.textContent = "キャンセル";

  const createBtn = document.createElement("button");
  createBtn.id = "canvas-create-btn";
  createBtn.className = "slack-modal-btn slack-modal-btn-send";
  createBtn.textContent = "Canvas作成";
  createBtn.disabled = true;

  const postBtn = document.createElement("button");
  postBtn.id = "slack-post-btn";
  postBtn.className = "slack-modal-btn slack-modal-btn-send";
  postBtn.textContent = "Slackに投稿する";
  postBtn.style.display = "none";

  footer.appendChild(cancelBtn);
  footer.appendChild(createBtn);
  footer.appendChild(postBtn);

  modal.appendChild(header);
  modal.appendChild(phase1);
  modal.appendChild(phase2);
  modal.appendChild(footer);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  if (window.lucide) lucide.createIcons({ nodes: [modal] });

  // イベント: 閉じる
  const closeModal = () => overlay.remove();
  document.getElementById("slack-modal-close").addEventListener("click", closeModal);
  cancelBtn.addEventListener("click", closeModal);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });

  // チャンネル一覧取得
  try {
    const resp = await fetch(`${BASE_URL}/slack/channels`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    const data = await resp.json();

    if (data.success && data.channels.length > 0) {
      channelSelect.innerHTML = data.channels
        .map((ch) => `<option value="${ch.id}">#${ch.name}</option>`)
        .join("");
      createBtn.disabled = false;
    } else {
      channelSelect.innerHTML = '<option value="">チャンネルが見つかりません</option>';
      showResult(phase1Result, false, "Slackチャンネルを取得できませんでした。SLACK_BOT_TOKENの設定を確認してください。");
    }
  } catch {
    channelSelect.innerHTML = '<option value="">取得失敗</option>';
    showResult(phase1Result, false, "サーバーに接続できません。FastAPIサーバーが起動しているか確認してください。");
  }

  // イベント: Canvas作成
  createBtn.addEventListener("click", async () => {
    const title = titleInput.value.trim();
    const channelId = channelSelect.value;
    if (!title || !channelId) return;

    createBtn.disabled = true;
    createBtn.textContent = "Canvas作成中...";
    phase1Result.style.display = "none";

    try {
      const resp = await fetch(`${BASE_URL}/slack/canvas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          markdown_content: markdownContent,
          channel_id: channelId,
        }),
      });
      const data = await resp.json();

      if (data.success) {
        // フェーズ1を読み取り専用に
        titleInput.disabled = true;
        channelSelect.disabled = true;
        createBtn.textContent = "Canvas作成済み";

        // フェーズ2を表示
        if (data.permalink) {
          canvasInfo.innerHTML = `Canvas作成完了: <a href="${DOMPurify.sanitize(data.permalink)}" target="_blank" rel="noopener" class="canvas-link">${DOMPurify.sanitize(data.permalink)}</a>`;
        } else {
          canvasInfo.textContent = `Canvas作成完了（ID: ${data.canvas_id}）`;
        }

        const defaultMsg = data.permalink
          ? `分析レポートを共有します\n${data.permalink}`
          : `分析レポートを共有します（Canvas ID: ${data.canvas_id}）`;
        msgArea.value = defaultMsg;

        phase2.style.display = "block";
        postBtn.style.display = "inline-flex";
        createBtn.style.display = "none";
      } else {
        showResult(phase1Result, false, `Canvas作成失敗: ${data.error || "不明なエラー"}`);
        createBtn.disabled = false;
        createBtn.textContent = "Canvas作成";
      }
    } catch {
      showResult(phase1Result, false, "Canvas作成中にエラーが発生しました。");
      createBtn.disabled = false;
      createBtn.textContent = "Canvas作成";
    }
  });

  // イベント: Slack投稿
  postBtn.addEventListener("click", async () => {
    const channelId = channelSelect.value;
    const text = msgArea.value.trim();
    if (!channelId || !text) return;

    postBtn.disabled = true;
    postBtn.textContent = "送信中...";
    phase2Result.style.display = "none";

    try {
      const resp = await fetch(`${BASE_URL}/slack/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel_id: channelId, text }),
      });
      const data = await resp.json();

      if (data.ok) {
        const chName = channelSelect.options[channelSelect.selectedIndex].text;
        showResult(phase2Result, true, `${chName} に投稿しました`);
        postBtn.textContent = "投稿済み";
      } else {
        showResult(phase2Result, false, `投稿失敗: ${data.error || "不明なエラー"}`);
        postBtn.disabled = false;
        postBtn.textContent = "Slackに投稿する";
      }
    } catch {
      showResult(phase2Result, false, "送信中にエラーが発生しました。");
      postBtn.disabled = false;
      postBtn.textContent = "Slackに投稿する";
    }
  });
}

function showResult(el, success, message) {
  el.style.display = "block";
  el.className = `slack-modal-result ${success ? "slack-result-success" : "slack-result-error"}`;
  el.textContent = message;
}
