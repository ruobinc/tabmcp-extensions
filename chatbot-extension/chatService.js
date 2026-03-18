import { loadSettings } from "./settingsManager.js";
import { getActiveFilters } from "./filterManager.js";
import { parseChatResponse } from "./chatResponseParser.js";

const BASE_URL = "http://localhost:8000/api";

// メモリ内で会話履歴を管理
let messageHistory = [];

function buildTableauContext(context = {}) {
  const filters = getActiveFilters();
  const hasFilters = filters.datasource_luids.length > 0 || filters.view_ids.length > 0;
  const hasContext = context.source === "tableau";

  if (!hasContext && !hasFilters) return null;

  return {
    dashboard_name: context.dashboard || "",
    worksheet_names: context.worksheets || [],
    datasource_luids: filters.datasource_luids,
    view_ids: filters.view_ids,
  };
}

function buildPayload({ context = {}, responseMode = "standard" }) {
  const timestamp = new Date().toISOString();
  const settings = loadSettings();

  return {
    messages: messageHistory,
    timestamp: timestamp,
    aws_region: settings.awsRegion,
    aws_bearer_token: settings.awsBearerToken,
    bedrock_model_id: settings.bedrockModelId,
    max_tokens: settings.maxTokens,
    // Tableau設定
    tableau_server: settings.tableauServer || null,
    tableau_site_name: settings.tableauSiteName || null,
    tableau_auth: settings.tableauAuth || null,
    tableau_jwt_sub_claim: settings.tableauJwtSubClaim || null,
    tableau_connected_app_client_id: settings.tableauConnectedAppClientId || null,
    tableau_connected_app_client_secret: settings.tableauConnectedAppClientSecret || null,
    tableau_connected_app_secret_value: settings.tableauConnectedAppSecretValue || null,
    tableau_pat_name: settings.tableauPatName || null,
    tableau_pat_value: settings.tableauPatValue || null,
    response_mode: responseMode,
    // Tableauダッシュボードコンテキスト（フィルター含む）
    tableau_context: buildTableauContext(context),
  };
}

async function requestChat({ context = {}, responseMode = "standard", signal }) {
  const payload = buildPayload({ context, responseMode });

  console.log("FastAPI Request:", {
    url: `${BASE_URL}/chat`,
    messageCount: messageHistory.length,
    timestamp: payload.timestamp,
    responseMode: responseMode,
  });

  const startTime = performance.now();
  const response = await fetch(`${BASE_URL}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload),
    signal,
  });
  const elapsedMs = performance.now() - startTime;

  console.log("FastAPI Response Status:", response.status);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`FastAPI error (${response.status}): ${errorData.detail || "Unknown error"}`);
  }

  const data = await response.json();
  console.log("FastAPI Response Data:", {
    success: data.success,
    messageLength: data.message?.length || 0,
    traceCount: Array.isArray(data.trace) ? data.trace.length : 0,
  });

  const parsed = parseChatResponse(data);
  parsed.elapsedMs = Math.round(elapsedMs);
  return parsed;
}

function appendAssistantMessage(content) {
  messageHistory.push({
    role: "assistant",
    content,
  });
  console.log(
    "Response preview:",
    content.substring(0, 100) + (content.length > 100 ? "..." : "")
  );
}

/**
 * FastAPI チャットエンドポイントを使用してチャット応答を取得
 */
export async function getChatReply({ message, context = {}, responseMode = "standard", signal }) {
  // ユーザーメッセージを履歴に追加
  messageHistory.push({
    role: "user",
    content: message
  });

  try {
    const parsed = await requestChat({ context, responseMode, signal });
    appendAssistantMessage(parsed.message);
    return parsed;
  } catch (error) {
    if (error?.name === "AbortError") {
      const lastMessage = messageHistory.at(-1);
      if (lastMessage?.role === "user" && lastMessage.content === message) {
        messageHistory.pop();
      }
    }

    console.error("FastAPI Error:", error);
    console.error("Error details:", {
      name: error.name,
      message: error.message,
      historyLength: messageHistory.length
    });
    throw error;
  }
}

export async function retryLastTurn({ context = {}, responseMode = "standard", signal } = {}) {
  const lastMessage = messageHistory.at(-1);
  const previousMessage = messageHistory.at(-2);

  if (!lastMessage || !previousMessage || lastMessage.role !== "assistant" || previousMessage.role !== "user") {
    throw new Error("No completed turn to retry");
  }

  const removedAssistant = messageHistory.pop();

  try {
    const parsed = await requestChat({ context, responseMode, signal });
    appendAssistantMessage(parsed.message);
    return {
      ...parsed,
      retriedUserMessage: previousMessage.content,
      previousAssistantMessage: removedAssistant.content,
    };
  } catch (error) {
    messageHistory.push(removedAssistant);
    console.error("Retry Error:", error);
    throw error;
  }
}

/**
 * 会話をリセット
 */
export function resetConversation() {
  messageHistory = [];
  console.log("Conversation reset");
}
