import { File } from "expo-file-system";

import type { Diagnosis } from "./content";

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
export const SUPPORT_EMAIL = "tranthihuyenaaaaa@gmail.com";
const PREDICT_TIMEOUT_MS = 60_000;
const AGENT_TIMEOUT_MS = 45_000;

type ApiResponse<T> = { ok: boolean; message?: string; code?: string } & Partial<T>;

export class ApiError extends Error {
  constructor(message: string, readonly status = 0, readonly code?: string) { super(message); }
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError("Máy chủ phản hồi quá lâu. Kiểm tra mạng rồi thử lại.");
    }
    throw new ApiError("Không kết nối được máy chủ. Kiểm tra Internet rồi thử lại.");
  } finally {
    clearTimeout(timer);
  }
}

async function readJson<T>(response: Response): Promise<ApiResponse<T>> {
  try {
    return await response.json() as ApiResponse<T>;
  } catch {
    const message = response.status === 413
      ? "Ảnh quá lớn để gửi lên máy chủ. Hãy chụp lại."
      : `Máy chủ đang gặp sự cố (mã ${response.status}). Vui lòng thử lại sau.`;
    return { ok: false, message } as ApiResponse<T>;
  }
}

function requireServer() {
  if (!API_BASE_URL) throw new ApiError("Chưa cấu hình EXPO_PUBLIC_API_BASE_URL. Hãy đặt URL backend rồi build lại app.");
}

export async function predict(imageUri: string, userName: string): Promise<Diagnosis> {
  requireServer();
  const data = new FormData();
  // Expo SDK 54+ dùng expo/fetch: không nhận part kiểu {uri,name,type} của RN,
  // phải gửi File (implements Blob) của expo-file-system.
  data.append("image", new File(imageUri) as unknown as Blob, `durian-leaf-${Date.now()}.jpg`);
  data.append("model", "mobilenetv2");
  data.append("user_name", userName);
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/predict`, { method: "POST", body: data }, PREDICT_TIMEOUT_MS);
  const payload = await readJson<{ result: Diagnosis }>(response);
  if (!response.ok || !payload.ok || !payload.result) {
    throw new ApiError(payload.message || "Không thể nhận diện ảnh.", response.status, payload.code);
  }
  return payload.result;
}

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type AgentSource = { id: string; title: string; url?: string };
export type AgentReply = { answer: string; sources: AgentSource[] };

export async function askAgent(question: string, diagnosis: Diagnosis | null, history: ChatTurn[]): Promise<AgentReply> {
  requireServer();
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/agent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, diagnosis: diagnosis || {}, history: history.slice(-12) }),
  }, AGENT_TIMEOUT_MS);
  const payload = await readJson<{ answer: string; source: string; sources: AgentSource[] }>(response);
  if (!response.ok || !payload.ok) throw new ApiError(payload.message || "Trợ lý chưa phản hồi.", response.status, payload.code);
  if (payload.source && payload.source !== "gemini") throw new ApiError(payload.answer || "Trợ lý chưa sẵn sàng.");
  return { answer: payload.answer || "Trợ lý chưa có câu trả lời phù hợp.", sources: payload.sources || [] };
}
