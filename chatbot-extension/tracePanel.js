/**
 * トレースパネル — MCP ツール実行の分析トレースを表示
 */

const TRACE_INITIAL_ROWS = 5;
const TRACE_ROWS_STEP = 10;

function toTraceText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  return String(value);
}

function normalizeTraceEvent(event, overrideSequence) {
  const tablePreview = event?.table_preview || null;
  const columns = Array.isArray(tablePreview?.columns) ? tablePreview.columns.map(toTraceText) : [];
  const rows = Array.isArray(tablePreview?.rows)
    ? tablePreview.rows
      .filter((row) => Array.isArray(row))
      .map((row) => row.map(toTraceText))
    : [];

  return {
    sequence: overrideSequence,
    toolName: toTraceText(event?.tool_name || "unknown-tool"),
    queryText: toTraceText(event?.query_text || ""),
    status: event?.status === "error" ? "error" : "success",
    errorMessage: toTraceText(event?.error_message || ""),
    totalRows: Number(event?.total_rows) || rows.length,
    hasMore: Boolean(event?.has_more),
    columns,
    rows,
    visibleRows: Math.min(TRACE_INITIAL_ROWS, rows.length),
    timestamp: toTraceText(event?.timestamp || ""),
  };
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

export function initTracePanel({ traceBtn, tracePanelEl, traceBackdropEl, traceCloseBtn, traceListEl, traceBadge, state }) {

  function updateTraceBadge() {
    if (!traceBadge) return;
    const count = state.unseenTraceCount;
    traceBadge.textContent = String(count);
    traceBadge.classList.toggle("hidden", count <= 0);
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

  function expandTraceRows(index) {
    const event = state.traceLog[index];
    if (!event) return;
    event.visibleRows = Math.min(event.visibleRows + TRACE_ROWS_STEP, event.rows.length);
    renderTraceList();
  }

  function updateElapsedDisplay() {
    const el = document.getElementById("trace-elapsed");
    if (!el) return;
    if (typeof state.lastElapsedMs === "number") {
      const sec = (state.lastElapsedMs / 1000).toFixed(1);
      el.textContent = `⏱ ${sec}s`;
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  }

  function renderTraceList() {
    if (!traceListEl) return;
    traceListEl.innerHTML = "";
    updateElapsedDisplay();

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

      const headerRight = document.createElement("div");
      headerRight.className = "trace-header-right";

      if (event.timestamp) {
        const time = document.createElement("span");
        time.className = "trace-timestamp";
        try {
          const d = new Date(event.timestamp);
          time.textContent = d.toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", hour12: false });
        } catch {
          time.textContent = "";
        }
        headerRight.appendChild(time);
      }

      const status = document.createElement("span");
      status.className = `trace-status ${event.status === "error" ? "trace-status-error" : "trace-status-success"}`;
      status.textContent = event.status === "error" ? "error" : "success";
      headerRight.appendChild(status);

      header.appendChild(tool);
      header.appendChild(headerRight);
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

  function appendTraceEvents(events, elapsedMs) {
    if (!Array.isArray(events) || events.length === 0) return;
    const baseSequence = state.traceLog.length;
    const normalized = events.map((event, index) =>
      normalizeTraceEvent(event, baseSequence + index + 1)
    );
    state.traceLog.push(...normalized);

    if (typeof elapsedMs === "number") {
      state.lastElapsedMs = elapsedMs;
    }

    if (!state.tracePanelOpen) {
      state.unseenTraceCount += normalized.length;
      updateTraceBadge();
    }

    renderTraceList();
  }

  // Event bindings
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

  // Initial render
  renderTraceList();
  updateTraceBadge();

  return { appendTraceEvents, renderTraceList, updateTraceBadge, closeTracePanel };
}
