import * as Speech from "expo-speech";

import type { Settings } from "./storage";

type Listener = (speaking: boolean) => void;
const listeners = new Set<Listener>();
let speaking = false;

function setSpeaking(value: boolean) {
  speaking = value;
  listeners.forEach((listener) => listener(value));
}

export function onSpeakingChange(listener: Listener) {
  listeners.add(listener);
  listener(speaking);
  return () => { listeners.delete(listener); };
}

/** Device text-to-speech (no network, no server). */
export function speak(text: string, settings: Settings) {
  Speech.stop();
  if (!text.trim()) return;
  setSpeaking(true);
  Speech.speak(text.slice(0, 3900), {
    language: "vi-VN",
    rate: settings.rate,
    voice: settings.voice || undefined,
    onDone: () => setSpeaking(false),
    onStopped: () => setSpeaking(false),
    onError: () => setSpeaking(false),
  });
}

export function stopSpeech() {
  Speech.stop();
  setSpeaking(false);
}

export async function vietnameseVoices() {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    return voices.filter((voice) => voice.language?.toLowerCase().startsWith("vi"));
  } catch {
    return [];
  }
}
