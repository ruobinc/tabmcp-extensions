/**
 * Slackモーダル — ボットの回答をSlackチャンネルに投稿するUI
 */

const BASE_URL = "http://localhost:8000/api";

/**
 * Slackモーダルを開く
 * @param {string} messageText - 投稿するボットメッセージのプレーンテキスト
 */
export async function openSlackModal(messageText) {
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
    <h3 class="slack-modal-title">Slackに投稿</h3>
    <button class="slack-modal-close" id="slack-modal-close">
      <i data-lucide="x" class="w-4 h-4"></i>
    </button>
  `;

  // コンテンツ
  const content = document.createElement("div");
  content.className = "slack-modal-content";

  // チャンネル選択
  const channelLabel = document.createElement("label");
  channelLabel.className = "slack-modal-label";
  channelLabel.textContent = "チャンネル";

  const channelSelect = document.createElement("select");
  channelSelect.id = "slack-channel-select";
  channelSelect.className = "slack-modal-select";
  channelSelect.innerHTML = '<option value="">読み込み中...</option>';

  // 本文
  const textLabel = document.createElement("label");
  textLabel.className = "slack-modal-label";
  textLabel.textContent = "投稿内容";

  const textArea = document.createElement("textarea");
  textArea.id = "slack-message-text";
  textArea.className = "slack-modal-textarea";
  textArea.value = messageText;
  textArea.rows = 10;

  // 結果表示エリア
  const resultEl = document.createElement("div");
  resultEl.id = "slack-result";
  resultEl.className = "slack-modal-result";
  resultEl.style.display = "none";

  // フッター
  const footer = document.createElement("div");
  footer.className = "slack-modal-footer";

  const cancelBtn = document.createElement("button");
  cancelBtn.className = "slack-modal-btn slack-modal-btn-cancel";
  cancelBtn.textContent = "キャンセル";

  const sendBtn = document.createElement("button");
  sendBtn.id = "slack-send-btn";
  sendBtn.className = "slack-modal-btn slack-modal-btn-send";
  sendBtn.textContent = "投稿する";
  sendBtn.disabled = true;

  footer.appendChild(cancelBtn);
  footer.appendChild(sendBtn);

  content.appendChild(channelLabel);
  content.appendChild(channelSelect);
  content.appendChild(textLabel);
  content.appendChild(textArea);
  content.appendChild(resultEl);

  modal.appendChild(header);
  modal.appendChild(content);
  modal.appendChild(footer);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  // Lucideアイコン更新
  if (window.lucide) lucide.createIcons({ nodes: [modal] });

  // イベント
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
      sendBtn.disabled = false;
    } else {
      channelSelect.innerHTML = '<option value="">チャンネルが見つかりません</option>';
      showResult(resultEl, false, "Slackチャンネルを取得できませんでした。SLACK_BOT_TOKENの設定を確認してください。");
    }
  } catch (error) {
    channelSelect.innerHTML = '<option value="">取得失敗</option>';
    showResult(resultEl, false, "サーバーに接続できません。FastAPIサーバーが起動しているか確認してください。");
  }

  // 送信
  sendBtn.addEventListener("click", async () => {
    const channelId = channelSelect.value;
    const text = textArea.value.trim();

    if (!channelId || !text) return;

    sendBtn.disabled = true;
    sendBtn.textContent = "送信中...";
    resultEl.style.display = "none";

    try {
      const resp = await fetch(`${BASE_URL}/slack/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel_id: channelId, text: text }),
      });
      const data = await resp.json();

      if (data.ok) {
        const chName = channelSelect.options[channelSelect.selectedIndex].text;
        showResult(resultEl, true, `${chName} に投稿しました`);
        sendBtn.textContent = "投稿済み";
      } else {
        showResult(resultEl, false, `投稿失敗: ${data.error || "不明なエラー"}`);
        sendBtn.disabled = false;
        sendBtn.textContent = "投稿する";
      }
    } catch (error) {
      showResult(resultEl, false, "送信中にエラーが発生しました。");
      sendBtn.disabled = false;
      sendBtn.textContent = "投稿する";
    }
  });
}

function showResult(el, success, message) {
  el.style.display = "block";
  el.className = `slack-modal-result ${success ? "slack-result-success" : "slack-result-error"}`;
  el.textContent = message;
}
