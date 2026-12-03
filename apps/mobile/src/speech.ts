import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from "expo-audio";
import * as Speech from "expo-speech";

import { API_BASE_URL } from "./api";
import type { Settings } from "./storage";

type Listener = (speaking: boolean) => void;
const listeners = new Set<Listener>();
let speaking = false;
let session = 0; // bumps on every speak/stop so stale async work can bail out
let player: AudioPlayer | null = null;
let deviceVoices: Promise<Speech.Voice[]> | null = null;

const SERVER_CHUNK = 1800; // /api/tts accepts up to 2000 characters
const TTS_TIMEOUT_MS = 30_000;

function setSpeaking(value: boolean) {
  speaking = value;
  listeners.forEach((listener) => listener(value));
}

export function onSpeakingChange(listener: Listener) {
  listeners.add(listener);
  listener(speaking);
  return () => { listeners.delete(listener); };
}

export function vietnameseVoices(): Promise<Speech.Voice[]> {
  deviceVoices ??= Speech.getAvailableVoicesAsync()
    .then((voices) => voices.filter((voice) => voice.language?.toLowerCase().replace("_", "-").startsWith("vi")))
    .catch(() => []);
  return deviceVoices;
}

/**
 * Many Android phones (Xiaomi, Oppo, ...) ship a TTS engine without Vietnamese, and
 * expo-speech then silently reads Vietnamese with an English voice. Use the phone's
 * voice only when it really has a Vietnamese one; otherwise use the server's
 * Vietnamese voice (same gTTS voice as the web app).
 */
export async function speak(text: string, settings: Settings) {
  const id = ++session;
  stopPlayback();
  const clean = text.trim();
  if (!clean) return setSpeaking(false);
  setSpeaking(true);

  const voices = await vietnameseVoices();
  if (id !== session) return;
  if (voices.length || !API_BASE_URL) return speakOnDevice(clean, settings, voices);

  try {
    await speakFromServer(clean, settings, id);
    if (id === session) setSpeaking(false);
  } catch {
    // Offline or server busy: the device voice is better than silence.
    if (id === session) speakOnDevice(clean, settings, voices);
  }
}

export function stopSpeech() {
  session++;
  stopPlayback();
  setSpeaking(false);
}

function stopPlayback() {
  Speech.stop();
  if (player) {
    try { player.pause(); player.remove(); } catch { /* already released */ }
    player = null;
  }
}

function speakOnDevice(text: string, settings: Settings, voices: Speech.Voice[]) {
  const voice = voices.find((v) => v.identifier === settings.voice) || voices[0];
  Speech.speak(text.slice(0, 3900), {
    language: "vi-VN",
    rate: settings.rate,
    voice: voice?.identifier,
    onDone: () => setSpeaking(false),
    onStopped: () => setSpeaking(false),
    onError: () => setSpeaking(false),
  });
}

function chunks(text: string) {
  const parts: string[] = [];
  let current = "";
  for (const sentence of text.match(/[^.!?\n]+[.!?\n]*/g) || [text]) {
    if ((current + sentence).length > SERVER_CHUNK && current) {
      parts.push(current.trim());
      current = "";
    }
    current += sentence.length > SERVER_CHUNK ? sentence.slice(0, SERVER_CHUNK) : sentence;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

async function fetchAudioUrl(text: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}/api/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    const payload = await response.json() as { ok?: boolean; audio_url?: string };
    if (!response.ok || !payload.ok || !payload.audio_url) throw new Error("tts unavailable");
    return `${API_BASE_URL}${payload.audio_url}`;
  } finally {
    clearTimeout(timer);
  }
}

async function speakFromServer(text: string, settings: Settings, id: number) {
  await setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  const parts = chunks(text);
  let next = fetchAudioUrl(parts[0]);
  for (let i = 0; i < parts.length; i++) {
    const url = await next;
    if (id !== session) return;
    if (i + 1 < parts.length) next = fetchAudioUrl(parts[i + 1]); // prefetch while playing
    await play(url, settings.rate, id);
    if (id !== session) return;
  }
}

function play(uri: string, rate: number, id: number) {
  return new Promise<void>((resolve, reject) => {
    const current = createAudioPlayer({ uri });
    player = current;
    let started = false;
    // SharedObject event typing does not resolve under this tsconfig; the event exists at runtime.
    const emitter = current as unknown as {
      addListener(event: "playbackStatusUpdate", cb: (status: AudioStatus) => void): { remove(): void };
    };
    const sub = emitter.addListener("playbackStatusUpdate", (status) => {
      if (id !== session) { sub.remove(); return resolve(); }
      if (status.isLoaded && !started) {
        started = true;
        current.setPlaybackRate(rate);
        current.play();
      }
      if (status.didJustFinish) {
        sub.remove();
        if (player === current) { current.remove(); player = null; }
        resolve();
      }
    });
    setTimeout(() => {
      if (!started && id === session) { sub.remove(); reject(new Error("audio did not load")); }
    }, TTS_TIMEOUT_MS);
  });
}
