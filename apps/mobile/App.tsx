import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { ApiError, SUPPORT_EMAIL, askAgent, predict, type ChatTurn } from "./src/api";
import { BottomNav, TopBar, type Screen } from "./src/components";
import { CaptureModal } from "./src/capture";
import { speechTextFor, type Diagnosis } from "./src/content";
import {
  AgentSheet, DiseasesScreen, HistoryScreen, HomeScreen, KnowledgeScreen, ResultScreen, SettingsScreen, WelcomeScreen,
  type ChatMessage,
} from "./src/screens";
import { onSpeakingChange, speak, stopSpeech, vietnameseVoices } from "./src/speech";
import {
  HISTORY_LIMIT, defaultSettings, loadHistory, loadName, loadSettings, makeThumbnail, newId, saveHistory,
  saveName as persistName, saveSettings, type HistoryItem, type Settings,
} from "./src/storage";
import { colors } from "./src/theme";

// Vercel từ chối request > 4.5 MB, nên ảnh được thu nhỏ trước khi gửi.
const MAX_UPLOAD_EDGE = 1600;

export default function App() {
  return <SafeAreaProvider><DurianApp /></SafeAreaProvider>;
}

function DurianApp() {
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [voices, setVoices] = useState<{ identifier: string; name: string }[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [screen, setScreen] = useState<Screen>("home");
  const [resultOrigin, setResultOrigin] = useState<Screen>("home");
  const [settingsOrigin, setSettingsOrigin] = useState<Screen>("home");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("Sẵn sàng nhận diện online");
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [resultImage, setResultImage] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [chatDiagnosis, setChatDiagnosis] = useState<Diagnosis | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [asking, setAsking] = useState(false);
  const [agentStatus, setAgentStatus] = useState("");
  const chatHistory = useRef<ChatTurn[]>([]);

  useEffect(() => {
    Promise.all([loadName(), loadSettings(), loadHistory()]).then(([savedName, savedSettings, savedHistory]) => {
      setName(savedName); setSettings(savedSettings); setHistory(savedHistory); setReady(true);
    });
    vietnameseVoices().then((list) => setVoices(list.map((v) => ({ identifier: v.identifier, name: v.name }))));
    // Android có thể đóng app khi mở camera (máy ít RAM). Khi app mở lại, lấy lại ảnh vừa chụp
    // thay vì bắt người dùng chụp lại từ đầu.
    ImagePicker.getPendingResultAsync().then((pending) => {
      if (pending && "assets" in pending && !pending.canceled && pending.assets?.[0]) {
        setScreen("home");
        prepareImage(pending.assets[0]);
      }
    }).catch(() => undefined);
    return onSpeakingChange(setSpeaking);
  }, []);

  const navigate = useCallback((next: Screen) => {
    stopSpeech();
    setScreen(next);
  }, []);

  // Android back button: close sheet → leave result → go to home → exit.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (captureOpen) { setCaptureOpen(false); return true; }
      if (agentOpen) { setAgentOpen(false); stopSpeech(); return true; }
      if (renaming && name) { setRenaming(false); return true; }
      if (screen === "result") { navigate(resultOrigin); return true; }
      if (screen === "settings") { navigate(settingsOrigin); return true; }
      if (screen !== "home") { navigate("home"); return true; }
      return false;
    });
    return () => sub.remove();
  }, [captureOpen, agentOpen, renaming, name, screen, resultOrigin, settingsOrigin, navigate]);

  function updateSettings(next: Settings) {
    setSettings(next); saveSettings(next);
  }

  function submitName(raw: string) {
    const cleaned = raw.trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned.length > 100) return "Bạn nhập tên hoặc biệt danh từ 1 đến 100 ký tự nhé.";
    persistName(cleaned).catch(() => undefined);
    setName(cleaned); setRenaming(false);
    return null;
  }

  async function pickImage(useCamera: boolean) {
    if (busy) return;
    // Chụp: camera trong app có khung căn lá (giống bản web), app không bị Android đóng khi mở camera.
    if (useCamera) { stopSpeech(); setCaptureOpen(true); return; }
    // Thư viện ảnh dùng Android Photo Picker: không cần (và không xin) quyền đọc ảnh.
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9, allowsEditing: true });
    if (result.canceled) return;
    await prepareImage(result.assets[0]);
  }

  async function prepareImage(asset: { uri: string; width: number; height: number }) {
    try {
      const context = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width || 0, asset.height || 0) > MAX_UPLOAD_EDGE) {
        context.resize(asset.width >= asset.height ? { width: MAX_UPLOAD_EDGE } : { height: MAX_UPLOAD_EDGE });
      }
      // Luôn xuất lại JPEG: giảm dung lượng, xử lý HEIC và xoay ảnh theo EXIF.
      const rendered = await context.renderAsync();
      const output = await rendered.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
      setImageUri(output.uri); setError(null);
      setStatus("Ảnh đã sẵn sàng. Nhấn Nhận diện ảnh này.");
    } catch {
      setError("Không xử lý được ảnh. Hãy chụp hoặc chọn ảnh khác.");
    }
  }

  async function runPrediction() {
    if (!imageUri || busy) return;
    setBusy(true); setError(null); setStatus("Đang gửi ảnh tới mô hình…");
    try {
      const result = await predict(imageUri, name);
      const thumbnail = await makeThumbnail(imageUri);
      const entry: HistoryItem = { ...result, id: newId(), at: new Date().toISOString(), image: thumbnail };
      const nextHistory = [entry, ...history].slice(0, HISTORY_LIMIT);
      setHistory(nextHistory);
      saveHistory(nextHistory).catch(() => Alert.alert("Không lưu được lịch sử", "Bộ nhớ thiết bị có thể đã đầy."));
      setDiagnosis(result); setResultImage(imageUri); setResultOrigin("home");
      setImageUri(null); setStatus(`Đã nhận diện bằng ${result.model || "MobileNetV2"}`);
      setScreen("result");
      if (settings.autoSpeak) speak(speechTextFor(result), settings);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Vui lòng thử lại.";
      if (err instanceof ApiError && err.status === 422) setImageUri(null);
      setError(message); setStatus("Chưa nhận diện được. Xem thông báo phía trên.");
    } finally {
      setBusy(false);
    }
  }

  function openHistory(item: HistoryItem, origin: Screen) {
    if (!item.probabilities) return;
    setDiagnosis(item); setResultImage(item.image); setResultOrigin(origin);
    navigate("result");
  }

  function deleteHistory(item: HistoryItem) {
    Alert.alert("Xóa lần nhận diện này?", item.disease_name, [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa", style: "destructive", onPress: () => {
        const next = history.filter((entry) => entry.id !== item.id);
        setHistory(next); saveHistory(next).catch(() => undefined);
      } },
    ]);
  }

  function clearHistory() {
    if (!history.length) return;
    Alert.alert("Xóa toàn bộ lịch sử?", "Các lần nhận diện lưu trên điện thoại này sẽ bị xóa.", [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa tất cả", style: "destructive", onPress: () => { setHistory([]); saveHistory([]).catch(() => undefined); } },
    ]);
  }

  function openAgent() {
    if (!chatHistory.current.length) setChatDiagnosis(diagnosis);
    setAgentOpen(true);
  }

  function resetChat() {
    stopSpeech();
    chatHistory.current = []; setMessages([]); setAgentStatus(""); setChatDiagnosis(diagnosis);
  }

  async function sendQuestion(question: string) {
    if (asking) return false;
    setAsking(true); setAgentStatus("Trợ lý đang trả lời…");
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    try {
      const reply = await askAgent(question, chatDiagnosis, chatHistory.current);
      setMessages((prev) => [...prev, { role: "assistant", text: reply.answer, sources: reply.sources, question }]);
      chatHistory.current = [...chatHistory.current, { role: "user" as const, content: question }, { role: "assistant" as const, content: reply.answer }].slice(-12);
      setAgentStatus("Đã trả lời. Bạn có thể hỏi tiếp hoặc nhấn Nghe trả lời.");
      return true;
    } catch (err) {
      setMessages((prev) => prev.slice(0, -1));
      setAgentStatus(err instanceof Error ? err.message : "Không gửi được câu hỏi.");
      return false;
    } finally {
      setAsking(false);
    }
  }

  // Google Play AI-generated content policy: người dùng phải báo cáo được nội dung AI không phù hợp.
  async function reportAnswer(message: ChatMessage) {
    const subject = "Báo cáo câu trả lời Trợ lý AI - Durian AI";
    const body = `Câu hỏi: ${message.question || ""}\n\nCâu trả lời của trợ lý:\n${message.text.slice(0, 1500)}\n\nLý do báo cáo: `;
    try {
      await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    } catch {
      Alert.alert("Báo cáo nội dung", `Hãy gửi email mô tả câu trả lời không phù hợp tới ${SUPPORT_EMAIL}.`);
    }
  }

  if (!ready) return <SafeAreaView style={styles.safe}><StatusBar style="dark" /></SafeAreaView>;

  if (!name || renaming) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        <WelcomeScreen initialName={name} onSubmit={submitName} />
      </SafeAreaView>
    );
  }

  const tab: Screen = screen === "result" ? resultOrigin : screen === "settings" ? "home" : screen;
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <TopBar onSettings={() => { if (screen !== "settings") setSettingsOrigin(screen); navigate("settings"); }} />
      <View style={styles.greeting}>
        <Text style={styles.greetingText} numberOfLines={1}>Xin chào, {name}</Text>
        <Text style={styles.rename} onPress={() => setRenaming(true)}>Đổi tên</Text>
      </View>
      <ScrollView key={screen} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {screen === "home" ? (
          <HomeScreen imageUri={imageUri} busy={busy} error={error} status={status} recent={history.slice(0, 3)}
            onCamera={() => pickImage(true)} onGallery={() => pickImage(false)} onPredict={runPrediction}
            onAgent={openAgent} onDiseases={() => navigate("diseases")}
            onOpenHistory={(item) => openHistory(item, "home")} onDeleteHistory={deleteHistory} onClearHistory={clearHistory} />
        ) : null}
        {screen === "result" && diagnosis ? (
          <ResultScreen result={diagnosis} image={resultImage} speaking={speaking}
            onBack={() => navigate(resultOrigin)} onSpeak={() => speak(speechTextFor(diagnosis), settings)} onStop={stopSpeech}
            onAgent={openAgent} onRetry={() => { setImageUri(null); navigate("home"); }} />
        ) : null}
        {screen === "diseases" ? <DiseasesScreen onBack={() => navigate("home")} /> : null}
        {screen === "history" ? (
          <HistoryScreen items={history} onOpen={(item) => openHistory(item, "history")} onDelete={deleteHistory} onClear={clearHistory}
            onBack={() => navigate("home")} />
        ) : null}
        {screen === "knowledge" ? <KnowledgeScreen onBack={() => navigate("home")} /> : null}
        {screen === "settings" ? (
          <SettingsScreen settings={settings} voices={voices} speaking={speaking} userName={name} onChange={updateSettings}
            onTest={() => speak("Xin chào, Durian AI hỗ trợ bạn kiểm tra dấu hiệu bệnh trên lá sầu riêng.", settings)}
            onStop={stopSpeech} onRename={() => setRenaming(true)} onBack={() => navigate(settingsOrigin)} />
        ) : null}
      </ScrollView>
      <BottomNav active={tab} onChange={navigate} />
      <CaptureModal visible={captureOpen} onClose={() => setCaptureOpen(false)}
        onCaptured={(photo) => { setCaptureOpen(false); navigate("home"); prepareImage(photo); }} />
      <AgentSheet visible={agentOpen} diagnosis={chatDiagnosis} messages={messages} asking={asking} status={agentStatus}
        speaking={speaking} onClose={() => { stopSpeech(); setAgentOpen(false); }} onSend={sendQuestion} onReset={resetChat}
        onListen={(text) => speak(text, settings)} onStop={stopSpeech} onReport={reportAnswer} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  greeting: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 6, gap: 10 },
  greetingText: { flex: 1, fontSize: 15, color: "#3c4d43" },
  rename: { color: colors.green, fontWeight: "700", textDecorationLine: "underline", fontSize: 15, padding: 4 },
  page: { padding: 16, paddingBottom: 32 },
});
