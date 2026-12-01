import AsyncStorage from "@react-native-async-storage/async-storage";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import type { Diagnosis } from "./content";

const NAME_KEY = "durian_ai_user_name";
const SETTINGS_KEY = "durian_ai_settings";
const HISTORY_KEY = "durian_ai_history";
export const HISTORY_LIMIT = 20;

export type Settings = { autoSpeak: boolean; rate: number; voice: string };
export const defaultSettings: Settings = { autoSpeak: true, rate: 0.9, voice: "" };

export type HistoryItem = Diagnosis & { id: string; at: string; image: string };

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export const loadName = () => AsyncStorage.getItem(NAME_KEY).then((v) => v || "").catch(() => "");
export const saveName = (name: string) => AsyncStorage.setItem(NAME_KEY, name);

export const loadSettings = () => readJson<Settings>(SETTINGS_KEY, defaultSettings);
export const saveSettings = (settings: Settings) => AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)).catch(() => undefined);

export async function loadHistory(): Promise<HistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    const items = raw ? JSON.parse(raw) : [];
    return Array.isArray(items) ? items.filter((item) => item && typeof item === "object" && item.id) : [];
  } catch {
    return [];
  }
}

export async function saveHistory(items: HistoryItem[]) {
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, HISTORY_LIMIT)));
}

/** Small JPEG thumbnail kept inline (like the web app's localStorage history). */
export async function makeThumbnail(uri: string): Promise<string> {
  try {
    const context = ImageManipulator.manipulate(uri);
    context.resize({ width: 480 });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
    return saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : "";
  } catch {
    return "";
  }
}

export function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
