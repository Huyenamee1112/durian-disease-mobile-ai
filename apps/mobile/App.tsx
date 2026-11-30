import AsyncStorage from "@react-native-async-storage/async-storage";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Speech from "expo-speech";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, Alert, Image, Linking, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
// SafeAreaView của react-native chỉ có tác dụng trên iOS; Android 15+ bắt buộc edge-to-edge.
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
const NAME_KEY = "durian_ai_user_name";
const SUPPORT_EMAIL = "tranthihuyenaaaaa@gmail.com";

type Probability = { name: string; probability: number };
type Diagnosis = {
  label: string; disease_name: string; confidence: number; probabilities: Probability[];
  guidance?: string; speech_guidance?: string; uncertain?: boolean; model?: string;
};

type ApiResponse<T> = { ok: boolean; message?: string } & T;

// Vercel từ chối request > 4.5 MB, nên ảnh được thu nhỏ trước khi gửi.
const MAX_UPLOAD_EDGE = 1600;
const PREDICT_TIMEOUT_MS = 60_000;
const AGENT_TIMEOUT_MS = 45_000;

function apiError(payload: { message?: string }, fallback: string) {
  return payload.message || fallback;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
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

function networkMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.name === "AbortError") return "Máy chủ phản hồi quá lâu. Kiểm tra mạng rồi thử lại.";
  if (error instanceof TypeError) return "Không kết nối được máy chủ. Kiểm tra Internet rồi thử lại.";
  return error instanceof Error ? error.message : fallback;
}

export default function App() {
  return <SafeAreaProvider><DurianApp /></SafeAreaProvider>;
}

function DurianApp() {
  const [name, setName] = useState("");
  const [draftName, setDraftName] = useState("");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState("image/jpeg");
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [loading, setLoading] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [answeredQuestion, setAnsweredQuestion] = useState("");
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(NAME_KEY).then((saved) => {
      if (saved) { setName(saved); setDraftName(saved); }
    });
  }, []);

  const speechText = useMemo(() => {
    if (!diagnosis) return "";
    const title = diagnosis.label === "Leaf_Healthy" ? "Lá khỏe" : `Nghi mắc ${diagnosis.disease_name}`;
    return `${title}. Độ tin cậy ${Math.round(diagnosis.confidence * 100)} phần trăm. ${diagnosis.speech_guidance || diagnosis.guidance || ""}`;
  }, [diagnosis]);

  async function saveName() {
    const cleaned = draftName.trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned.length > 100) {
      Alert.alert("Kiểm tra tên", "Hãy nhập tên hoặc biệt danh từ 1 đến 100 ký tự.");
      return;
    }
    await AsyncStorage.setItem(NAME_KEY, cleaned);
    setName(cleaned);
  }

  async function pickImage(useCamera: boolean) {
    // Thư viện ảnh dùng Android Photo Picker: không cần (và không xin) quyền đọc ảnh.
    if (useCamera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Cần quyền truy cập", "Hãy cho phép dùng camera để chụp lá.");
        return;
      }
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9, allowsEditing: false })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9, allowsEditing: false });
    if (result.canceled) return;
    const asset = result.assets[0];
    let uploadUri = asset.uri;
    try {
      const longEdge = Math.max(asset.width || 0, asset.height || 0);
      const context = ImageManipulator.manipulate(asset.uri);
      if (longEdge > MAX_UPLOAD_EDGE) {
        context.resize(asset.width >= asset.height ? { width: MAX_UPLOAD_EDGE } : { height: MAX_UPLOAD_EDGE });
      }
      // Luôn xuất lại JPEG: giảm dung lượng, xử lý HEIC và xoay ảnh theo EXIF.
      const rendered = await context.renderAsync();
      const output = await rendered.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
      uploadUri = output.uri;
    } catch {
      Alert.alert("Không xử lý được ảnh", "Hãy chụp hoặc chọn ảnh khác.");
      return;
    }
    setImageUri(uploadUri);
    setImageMime("image/jpeg");
    setDiagnosis(null);
    setAnswer("");
    setAssistantOpen(false);
  }

  async function predict() {
    if (!imageUri || loading) return;
    if (!API_BASE_URL) {
      Alert.alert("Chưa có máy chủ", "Chưa cấu hình EXPO_PUBLIC_API_BASE_URL. Hãy đặt URL backend (Vercel) rồi build lại app.");
      return;
    }
    setLoading(true);
    try {
      const data = new FormData();
      data.append("image", {
        uri: imageUri,
        name: `durian-leaf-${Date.now()}.jpg`,
        type: imageMime,
      } as unknown as Blob);
      // Bản Android chỉ dùng checkpoint MobileNetV2 đã huấn luyện của dự án.
      // Gemini không tham gia luồng này; chỉ endpoint /api/agent mới dùng Gemini.
      data.append("model", "mobilenetv2");
      data.append("user_name", name);
      const response = await fetchWithTimeout(`${API_BASE_URL}/api/predict`, { method: "POST", body: data }, PREDICT_TIMEOUT_MS);
      const payload = await readJson<{ result: Diagnosis }>(response);
      if (!response.ok || !payload.ok || !payload.result) throw new Error(apiError(payload, "Không thể nhận diện ảnh."));
      setDiagnosis(payload.result);
    } catch (error) {
      Alert.alert("Chưa nhận diện được", networkMessage(error, "Vui lòng thử lại."));
    } finally {
      setLoading(false);
    }
  }

  async function askAssistant() {
    const text = question.trim();
    if (!text || !diagnosis || asking) return;
    if (!API_BASE_URL) return;
    setAsking(true);
    try {
      const response = await fetchWithTimeout(`${API_BASE_URL}/api/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, diagnosis, history: [] }),
      }, AGENT_TIMEOUT_MS);
      const payload = await readJson<{ answer?: string; response?: string }>(response);
      if (!response.ok || !payload.ok) throw new Error(apiError(payload, "Trợ lý chưa phản hồi."));
      setAnswer(payload.answer || payload.response || "Trợ lý chưa có câu trả lời phù hợp.");
      setAnsweredQuestion(text);
      setQuestion("");
    } catch (error) {
      Alert.alert("Không gửi được câu hỏi", networkMessage(error, "Vui lòng thử lại."));
    } finally {
      setAsking(false);
    }
  }

  // Google Play AI-generated content policy: người dùng phải báo cáo được nội dung AI không phù hợp.
  async function reportAnswer() {
    const subject = "Báo cáo câu trả lời Trợ lý AI - Durian AI";
    const body = `Câu hỏi: ${answeredQuestion}\n\nCâu trả lời của trợ lý:\n${answer.slice(0, 1500)}\n\nLý do báo cáo: `;
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Báo cáo nội dung", `Hãy gửi email mô tả câu trả lời không phù hợp tới ${SUPPORT_EMAIL}.`);
    }
  }

  if (!name) {
    return <SafeAreaView style={styles.safe}><StatusBar style="dark" /><View style={styles.welcome}>
      <Text style={styles.logo}>DURIAN AI</Text>
      <Text style={styles.hero}>Kiểm tra lá sầu riêng</Text>
      <Text style={styles.muted}>Nhập tên để bắt đầu nhận diện. Không cần tạo tài khoản.</Text>
      <TextInput value={draftName} onChangeText={setDraftName} placeholder="Tên hoặc biệt danh" maxLength={100} style={styles.input} autoCapitalize="words" />
      <Pressable onPress={saveName} style={styles.primary}><Text style={styles.primaryText}>Bắt đầu</Text></Pressable>
    </View></SafeAreaView>;
  }

  const diseaseTitle = diagnosis?.label === "Leaf_Healthy" ? "Lá khỏe" : `Nghi mắc ${diagnosis?.disease_name || ""}`;
  return <SafeAreaView style={styles.safe}><StatusBar style="dark" />
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.top}><Text style={styles.logo}>DURIAN AI</Text><Pressable onPress={() => setName("")}><Text style={styles.link}>Đổi tên</Text></Pressable></View>
      {!diagnosis ? <>
        <Text style={styles.eyebrow}>CHẨN ĐOÁN BẰNG HÌNH ẢNH</Text>
        <Text style={styles.title}>Kiểm tra lá sầu riêng</Text>
        <Text style={styles.subtitle}>Chụp rõ một lá, đủ sáng và giữ lá ở giữa khung hình.</Text>
        <View style={styles.preview}>{imageUri ? <Image source={{ uri: imageUri }} style={styles.previewImage} /> : <Text style={styles.previewHint}>Chưa chọn ảnh lá</Text>}</View>
        {imageUri ? <Pressable disabled={loading} onPress={predict} style={[styles.primary, loading && styles.disabled]}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Nhận diện ảnh này</Text>}</Pressable> : <View style={styles.actions}><Pressable onPress={() => pickImage(true)} style={styles.primary}><Text style={styles.primaryText}>Chụp ảnh nhận diện</Text></Pressable><Pressable onPress={() => pickImage(false)} style={styles.secondary}><Text style={styles.secondaryText}>Chọn ảnh từ thư viện</Text></Pressable></View>}
        {imageUri && <View style={styles.actions}><Pressable onPress={() => pickImage(true)} style={styles.secondary}><Text style={styles.secondaryText}>Chụp ảnh khác</Text></Pressable><Pressable onPress={() => pickImage(false)} style={styles.secondary}><Text style={styles.secondaryText}>Chọn ảnh khác</Text></Pressable></View>}
        <Text style={styles.note}>Ảnh phải là lá sầu riêng rõ nét; ảnh không phù hợp sẽ được từ chối trước khi mô hình bốn lớp nhận diện.</Text>
      </> : <>
        <Text style={styles.resultTitle}>Kết quả nhận diện</Text>
        {imageUri && <Image source={{ uri: imageUri }} style={styles.resultImage} />}
        <View style={styles.card}><Text style={styles.muted}>Kết quả tham khảo</Text><Text style={[styles.disease, diagnosis.label === "Leaf_Healthy" && styles.healthy]}>{diseaseTitle}</Text><Text style={styles.confidence}>Độ tin cậy: {Math.round(diagnosis.confidence * 100)}%</Text><Text style={styles.guidance}>{diagnosis.guidance}</Text></View>
        <View style={styles.card}><Text style={styles.cardTitle}>Xác suất theo từng lớp</Text>{diagnosis.probabilities.map((item) => <View key={item.name} style={styles.probRow}><Text style={styles.probName}>{item.name}</Text><View style={styles.track}><View style={[styles.bar, { width: `${Math.max(1, Math.round(item.probability * 100))}%` }]} /></View><Text style={styles.percent}>{Math.round(item.probability * 100)}%</Text></View>)}</View>
        <Pressable onPress={() => Speech.speak(speechText, { language: "vi-VN", rate: 0.9 })} style={styles.listen}><Text style={styles.listenText}>🔊  Nghe kết quả</Text></Pressable>
        <View style={styles.actions}><Pressable onPress={() => setAssistantOpen((open) => !open)} style={styles.secondary}><Text style={styles.secondaryText}>🤖  Hỏi trợ lý AI</Text></Pressable><Pressable onPress={() => { Speech.stop(); setDiagnosis(null); setImageUri(null); }} style={styles.secondary}><Text style={styles.secondaryText}>📷  Chụp ảnh khác</Text></Pressable></View>
        {assistantOpen && <View style={styles.card}><Text style={styles.cardTitle}>Trợ lý AI</Text><Text style={styles.muted}>Trợ lý chỉ hỗ trợ giải thích và chăm sóc; không thực hiện nhận diện ảnh.</Text><TextInput value={question} onChangeText={setQuestion} placeholder="Nhập câu hỏi về kết quả..." multiline style={[styles.input, styles.question]} /><Pressable disabled={asking} onPress={askAssistant} style={[styles.primary, asking && styles.disabled]}>{asking ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Gửi câu hỏi</Text>}</Pressable>{answer ? <><Text style={styles.answer}>{answer}</Text><Text style={styles.aiNote}>Câu trả lời do AI tạo, chỉ mang tính tham khảo.</Text><Pressable onPress={reportAnswer} accessibilityRole="button"><Text style={styles.report}>⚑  Báo cáo câu trả lời không phù hợp</Text></Pressable></> : null}</View>}
        <Text style={styles.model}>Nhận diện bởi {diagnosis.model || "MobileNetV2"}.</Text>
      </>}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f6fbf8" }, page: { padding: 20, gap: 16 }, welcome: { flex: 1, justifyContent: "center", padding: 28, gap: 18, backgroundColor: "#f6fbf8" }, top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }, logo: { color: "#087b42", fontWeight: "900", fontSize: 26, letterSpacing: .5 }, link: { color: "#087b42", fontWeight: "800", fontSize: 16, textDecorationLine: "underline" }, eyebrow: { color: "#64736a", textAlign: "center", fontWeight: "800", letterSpacing: 2, fontSize: 12, marginTop: 10 }, title: { color: "#102d1c", textAlign: "center", fontWeight: "900", fontSize: 32 }, hero: { color: "#102d1c", fontWeight: "900", fontSize: 35 }, subtitle: { color: "#64736a", textAlign: "center", fontSize: 18, lineHeight: 26 }, muted: { color: "#66766e", fontSize: 16, lineHeight: 23 }, preview: { height: 290, borderRadius: 28, backgroundColor: "#e5f5eb", overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#d0eadb" }, previewImage: { height: "100%", width: "100%", resizeMode: "cover" }, previewHint: { color: "#678073", fontWeight: "700", fontSize: 17 }, actions: { flexDirection: "row", gap: 10 }, primary: { flex: 1, minHeight: 56, paddingHorizontal: 16, backgroundColor: "#07934e", borderRadius: 18, alignItems: "center", justifyContent: "center" }, primaryText: { color: "#fff", fontWeight: "900", fontSize: 18 }, secondary: { flex: 1, minHeight: 56, paddingHorizontal: 10, backgroundColor: "#fff", borderWidth: 2, borderColor: "#139651", borderRadius: 18, alignItems: "center", justifyContent: "center" }, secondaryText: { color: "#076b38", fontWeight: "800", fontSize: 16, textAlign: "center" }, disabled: { opacity: .55 }, note: { color: "#607269", lineHeight: 20, fontSize: 13, textAlign: "center", marginTop: 4 }, input: { minHeight: 54, backgroundColor: "#fff", borderWidth: 1, borderColor: "#bed7c8", borderRadius: 14, fontSize: 17, paddingHorizontal: 16, color: "#102d1c" }, resultTitle: { textAlign: "center", color: "#102d1c", fontSize: 29, fontWeight: "900", marginVertical: 6 }, resultImage: { height: 390, borderRadius: 28, width: "100%", resizeMode: "cover" }, card: { backgroundColor: "#fff", borderRadius: 24, padding: 20, gap: 10, shadowColor: "#1c5938", shadowOpacity: .08, shadowRadius: 10, elevation: 2 }, disease: { color: "#ad3b21", fontSize: 29, fontWeight: "900" }, healthy: { color: "#087b42" }, confidence: { color: "#087b42", fontSize: 20, fontWeight: "800" }, guidance: { color: "#35483d", fontSize: 16, lineHeight: 23 }, cardTitle: { color: "#102d1c", fontSize: 22, fontWeight: "900" }, probRow: { flexDirection: "row", alignItems: "center", gap: 8 }, probName: { width: 90, color: "#163426", fontSize: 15 }, track: { flex: 1, height: 11, overflow: "hidden", borderRadius: 10, backgroundColor: "#e1e9e4" }, bar: { height: "100%", borderRadius: 10, backgroundColor: "#0ab358" }, percent: { width: 39, textAlign: "right", color: "#163426", fontWeight: "800" }, listen: { minHeight: 62, borderRadius: 20, backgroundColor: "#e4f8ea", alignItems: "center", justifyContent: "center" }, listenText: { fontSize: 20, color: "#076b38", fontWeight: "900" }, question: { minHeight: 90, paddingTop: 14, textAlignVertical: "top" }, answer: { color: "#243c2e", lineHeight: 23, fontSize: 16, marginTop: 4 }, model: { color: "#64736a", fontSize: 13, textAlign: "center", marginBottom: 12 }, aiNote: { color: "#66766e", fontSize: 13, fontStyle: "italic" }, report: { color: "#ad3b21", fontSize: 15, fontWeight: "700", textDecorationLine: "underline", paddingVertical: 6 },
});
