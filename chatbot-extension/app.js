/**
 * ボタンUI — Extensionゾーンに表示し、クリックでチャットダイアログを開く
 */

const chatBtn = document.getElementById("chat-btn");
const statusEl = document.getElementById("status");

let tableauContext = {};
let dialogOpen = false;

async function initTableau() {
  if (!window.tableau || !tableau.extensions) {
    statusEl.textContent = "Tableau未接続（ブラウザモード）";
    return;
  }

  try {
    await tableau.extensions.initializeAsync();
    const dashboard = tableau.extensions.dashboardContent?.dashboard;
    const name = dashboard ? dashboard.name : "Unknown";
    const worksheets = dashboard ? dashboard.worksheets.map(ws => ws.name) : [];
    tableauContext = { source: "tableau", dashboard: name, worksheets };
    statusEl.textContent = `Dashboard: ${name}`;
  } catch (error) {
    console.error("Tableau initialization error:", error);
    statusEl.textContent = "Tableau初期化エラー";
  }
}

function openChatDialog() {
  if (dialogOpen) return;
  if (!window.tableau || !tableau.extensions || !tableau.extensions.ui) {
    // Extensions API未接続時 — 直接ダイアログページを新タブで開く
    window.open("./chat-dialog.html", "_blank", "width=520,height=720");
    return;
  }

  dialogOpen = true;
  const payload = JSON.stringify(tableauContext);

  tableau.extensions.ui.displayDialogAsync(
    "./chat-dialog.html",
    payload,
    { width: 500, height: 700, dialogStyle: tableau.DialogStyle.Modeless }
  ).then(() => {
    dialogOpen = false;
  }).catch((error) => {
    dialogOpen = false;
    if (error.errorCode === tableau.ErrorCodes.DialogClosedByUser) {
      console.log("ダイアログが閉じられた");
    } else {
      console.error("Dialog error:", error);
    }
  });
}

function init() {
  chatBtn.addEventListener("click", openChatDialog);

  if (window.lucide) {
    lucide.createIcons();
  }

  initTableau();
}

window.addEventListener("DOMContentLoaded", init);
