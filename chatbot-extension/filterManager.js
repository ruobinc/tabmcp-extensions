/**
 * フィルターマネージャー — DS/Viewフィルター状態管理とUI制御
 */

import { loadSettings } from "./settingsManager.js";

const BASE_URL = "http://localhost:8000/api";
const FILTER_STORAGE_KEY = "tabmcp-filters";

// フィルター状態
let dsItems = [];
let viewItems = [];
let selectedDsIds = new Set();
let selectedViewIds = new Set();
let dsLoaded = false;
let viewLoaded = false;

/**
 * 保存済みフィルター選択を復元
 */
function restoreFilters() {
  try {
    const saved = JSON.parse(localStorage.getItem(FILTER_STORAGE_KEY) || "{}");
    if (saved.datasources) selectedDsIds = new Set(saved.datasources);
    if (saved.views) selectedViewIds = new Set(saved.views);
  } catch {
    // ignore
  }
}

/**
 * フィルター選択をlocalStorageに保存
 */
function saveFilters() {
  const data = {
    datasources: [...selectedDsIds],
    views: [...selectedViewIds],
  };
  localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(data));
}

/**
 * Tableau認証情報からリクエストペイロードを構築
 */
function buildAuthPayload() {
  const s = loadSettings();
  if (!s.tableauServer || !s.tableauSiteName || !s.tableauAuth) return null;

  return {
    tableau_server: s.tableauServer,
    tableau_site_name: s.tableauSiteName,
    tableau_auth: s.tableauAuth,
    tableau_pat_name: s.tableauPatName || null,
    tableau_pat_value: s.tableauPatValue || null,
    tableau_jwt_sub_claim: s.tableauJwtSubClaim || null,
    tableau_connected_app_client_id: s.tableauConnectedAppClientId || null,
    tableau_connected_app_client_secret: s.tableauConnectedAppClientSecret || null,
    tableau_connected_app_secret_value: s.tableauConnectedAppSecretValue || null,
  };
}

/**
 * サーバーからリソース一覧を取得
 */
async function fetchResources(endpoint) {
  const payload = buildAuthPayload();
  if (!payload) {
    throw new Error("Tableau設定が未入力です。設定画面で入力してください。");
  }

  const resp = await fetch(`${BASE_URL}/tableau/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    throw new Error(`取得に失敗しました (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.success) {
    throw new Error("取得に失敗しました。認証設定を確認してください。");
  }
  return data.items;
}

/**
 * ドロップダウン内のチェックボックスリストをレンダリング
 */
function renderDropdownItems(contentEl, items, selectedIds, onChangeCallback) {
  contentEl.innerHTML = "";

  if (items.length === 0) {
    contentEl.innerHTML = '<p class="text-[11px] text-white/25 px-2 py-3 text-center font-body">項目が見つかりません</p>';
    return;
  }

  const listEl = document.createElement("div");
  listEl.className = "space-y-0.5";

  items.forEach((item) => {
    const label = document.createElement("label");
    label.className = "filter-item";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = item.id;
    cb.checked = selectedIds.has(item.id);
    cb.addEventListener("change", () => {
      if (cb.checked) {
        selectedIds.add(item.id);
      } else {
        selectedIds.delete(item.id);
      }
      onChangeCallback();
      saveFilters();
    });

    const nameSpan = document.createElement("span");
    nameSpan.className = "filter-item-label";
    nameSpan.textContent = item.name;
    nameSpan.title = item.name;

    label.appendChild(cb);
    label.appendChild(nameSpan);
    listEl.appendChild(label);
  });

  contentEl.appendChild(listEl);

  // 全選択 / 全解除ボタン
  const actions = document.createElement("div");
  actions.className = "filter-actions";

  const selectAll = document.createElement("button");
  selectAll.type = "button";
  selectAll.className = "filter-action-btn";
  selectAll.textContent = "全選択";
  selectAll.addEventListener("click", () => {
    items.forEach((item) => selectedIds.add(item.id));
    contentEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => (cb.checked = true));
    onChangeCallback();
    saveFilters();
  });

  const deselectAll = document.createElement("button");
  deselectAll.type = "button";
  deselectAll.className = "filter-action-btn";
  deselectAll.textContent = "全解除";
  deselectAll.addEventListener("click", () => {
    selectedIds.clear();
    contentEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => (cb.checked = false));
    onChangeCallback();
    saveFilters();
  });

  actions.appendChild(selectAll);
  actions.appendChild(deselectAll);
  contentEl.appendChild(actions);
}

/**
 * ローディング表示
 */
function showLoading(contentEl) {
  contentEl.innerHTML = '<div class="filter-loading"><div class="spinner"></div><span class="text-[11px] text-white/30 font-body">読み込み中...</span></div>';
}

/**
 * エラー表示
 */
function showError(contentEl, message) {
  contentEl.innerHTML = `<p class="text-[11px] text-red-400/70 px-2 py-3 text-center font-body">${message}</p>`;
}

/**
 * ボタンのactive状態を更新
 */
function updateButtonState(btnEl, selectedIds, totalCount) {
  const isFiltering = selectedIds.size > 0 && selectedIds.size < totalCount;
  btnEl.classList.toggle("active", isFiltering);
}

/**
 * フィルターバーを初期化
 */
export function initFilterBar() {
  restoreFilters();

  const dsBtnEl = document.getElementById("ds-filter-btn");
  const dsDropdownEl = document.getElementById("ds-dropdown");
  const dsContentEl = document.getElementById("ds-dropdown-content");
  const viewBtnEl = document.getElementById("view-filter-btn");
  const viewDropdownEl = document.getElementById("view-dropdown");
  const viewContentEl = document.getElementById("view-dropdown-content");

  if (!dsBtnEl || !viewBtnEl) return;

  // DS ボタンクリック
  dsBtnEl.addEventListener("click", async () => {
    viewDropdownEl.classList.add("hidden");

    const isOpen = !dsDropdownEl.classList.contains("hidden");
    if (isOpen) {
      dsDropdownEl.classList.add("hidden");
      return;
    }

    dsDropdownEl.classList.remove("hidden");

    if (!dsLoaded) {
      showLoading(dsContentEl);
      try {
        dsItems = await fetchResources("datasources");
        dsLoaded = true;
        const validIds = new Set(dsItems.map((d) => d.id));
        selectedDsIds = new Set([...selectedDsIds].filter((id) => validIds.has(id)));
        renderDropdownItems(dsContentEl, dsItems, selectedDsIds, () => {
          updateButtonState(dsBtnEl, selectedDsIds, dsItems.length);
        });
        updateButtonState(dsBtnEl, selectedDsIds, dsItems.length);
      } catch (e) {
        showError(dsContentEl, e.message);
      }
    }
  });

  // View ボタンクリック
  viewBtnEl.addEventListener("click", async () => {
    dsDropdownEl.classList.add("hidden");

    const isOpen = !viewDropdownEl.classList.contains("hidden");
    if (isOpen) {
      viewDropdownEl.classList.add("hidden");
      return;
    }

    viewDropdownEl.classList.remove("hidden");

    if (!viewLoaded) {
      showLoading(viewContentEl);
      try {
        viewItems = await fetchResources("views");
        viewLoaded = true;
        const validIds = new Set(viewItems.map((v) => v.id));
        selectedViewIds = new Set([...selectedViewIds].filter((id) => validIds.has(id)));
        renderDropdownItems(viewContentEl, viewItems, selectedViewIds, () => {
          updateButtonState(viewBtnEl, selectedViewIds, viewItems.length);
        });
        updateButtonState(viewBtnEl, selectedViewIds, viewItems.length);
      } catch (e) {
        showError(viewContentEl, e.message);
      }
    }
  });

  // 外側クリックでドロップダウンを閉じる
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#ds-filter-btn") && !e.target.closest("#ds-dropdown")) {
      dsDropdownEl.classList.add("hidden");
    }
    if (!e.target.closest("#view-filter-btn") && !e.target.closest("#view-dropdown")) {
      viewDropdownEl.classList.add("hidden");
    }
  });
}

/**
 * 現在のフィルター選択を返す（chatServiceで使用）
 * 全選択 or 未選択の場合は空配列（=フィルタリングなし）
 */
export function getActiveFilters() {
  const dsFiltered = selectedDsIds.size > 0 && selectedDsIds.size < dsItems.length;
  const viewFiltered = selectedViewIds.size > 0 && selectedViewIds.size < viewItems.length;

  return {
    datasource_luids: dsFiltered ? [...selectedDsIds] : [],
    view_ids: viewFiltered ? [...selectedViewIds] : [],
  };
}
