import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_BASE_URL, SUPPORT_EMAIL, type AgentSource } from "./api";
import {
  ArticleCard, Button, CareGuideView, Chips, Collapsible, HistoryRow, PageHeading, openUrl,
} from "./components";
import {
  articles, careGuideFor, diagnosisTitle, diseaseGuides, isHealthy, normalize, plainAnswer, type Diagnosis,
} from "./content";
import type { HistoryItem, Settings } from "./storage";
import { colors, icons, ui } from "./theme";

const PRIVACY_URL = API_BASE_URL ? `${API_BASE_URL}/privacy` : "";

/* ---------------------------------------------------------------- Welcome */

export function WelcomeScreen({ initialName, onSubmit }: { initialName: string; onSubmit: (name: string) => string | null }) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  return (
    <ScrollView contentContainerStyle={st.welcome} keyboardShouldPersistTaps="handled">
      <Image source={icons.logo} style={{ width: 120, height: 120, alignSelf: "center" }} resizeMode="contain" />
      <Text style={[ui.eyebrow, { textAlign: "center" }]}>DURIAN AI</Text>
      <Text style={[ui.h1, { textAlign: "center" }]}>Kiểm tra lá sầu riêng</Text>
      <Text style={[ui.body, { textAlign: "center" }]}>Nhập tên hoặc biệt danh để bắt đầu nhận diện. Không cần tạo tài khoản.</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Tên hoặc biệt danh" maxLength={100}
        style={ui.input} autoCapitalize="words" returnKeyType="done" onSubmitEditing={() => setError(onSubmit(name))} />
      {error ? <Text style={st.errorBox}>{error}</Text> : null}
      <Button label="Bắt đầu" onPress={() => setError(onSubmit(name))} />
      {PRIVACY_URL ? <Text style={[ui.notice, { textAlign: "center" }]}>
        Khi nhận diện, ảnh lá và tên được gửi tới máy chủ. <Text style={ui.link} onPress={() => openUrl(PRIVACY_URL)}>Chính sách riêng tư</Text>
      </Text> : null}
    </ScrollView>
  );
}

/* ------------------------------------------------------------------- Home */

export function HomeScreen(props: {
  imageUri: string | null; busy: boolean; error: string | null; status: string; recent: HistoryItem[];
  onCamera: () => void; onGallery: () => void; onPredict: () => void; onAgent: () => void; onDiseases: () => void;
  onOpenHistory: (item: HistoryItem) => void; onDeleteHistory: (item: HistoryItem) => void; onClearHistory: () => void;
}) {
  const { imageUri, busy } = props;
  return (
    <View style={{ gap: 16 }}>
      <View style={[ui.card, st.hero]}>
        <Text style={[ui.eyebrow, { textAlign: "center" }]}>CHẨN ĐOÁN BẰNG HÌNH ẢNH</Text>
        <Text style={[st.heroTitle]}>Kiểm tra lá sầu riêng</Text>
        <Text style={[ui.body, { textAlign: "center" }]}>Chụp rõ một lá, đủ sáng và căn lá trong khung hướng dẫn. Ảnh chọn từ thư viện có thể cắt sát lá trước khi gửi.</Text>
        <View style={st.stage}>
          {imageUri ? <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
            : <Image source={icons.diagnose} style={st.placeholder} />}
          <View style={[st.corner, st.tl]} /><View style={[st.corner, st.tr]} />
          <View style={[st.corner, st.bl]} /><View style={[st.corner, st.br]} />
        </View>
        {props.error ? <Text style={st.errorBox} accessibilityRole="alert">{props.error}</Text> : null}
        <View style={{ gap: 12 }}>
          {imageUri ? <Button label={busy ? "Đang phân tích ảnh…" : "Nhận diện ảnh này"} onPress={props.onPredict} disabled={busy}
            busy={busy ? <><ActivityIndicator color="#fff" /><Text style={ui.primaryText}>Đang phân tích ảnh…</Text></> : undefined} /> : null}
          <Button label={imageUri ? "Chụp ảnh khác" : "Chụp ảnh nhận diện"} icon={icons.camera} onPress={props.onCamera} disabled={busy}
            kind={imageUri ? "secondary" : "primary"} />
          <Button label={imageUri ? "Chọn ảnh khác" : "Chọn ảnh từ thư viện"} icon={icons.diagnose} onPress={props.onGallery} disabled={busy} kind="secondary" />
        </View>
        <View style={st.status}><View style={st.dot} /><Text style={st.statusText}>{props.status}</Text></View>
      </View>

      <View style={st.quickGrid}>
        <QuickCard icon={icons.knowledge} title="Trợ lý AI" text="Hỏi đáp về bệnh lá" onPress={props.onAgent} />
        <QuickCard icon={icons.disease} title="Tra cứu bệnh" text="4 lớp đang hỗ trợ" onPress={props.onDiseases} />
      </View>

      <View style={{ gap: 10 }}>
        <View style={ui.sectionTitle}>
          <Text style={ui.h2}>Gần đây</Text>
          {props.recent.length ? <Pressable onPress={props.onClearHistory}><Text style={ui.textButton}>Xóa</Text></Pressable> : null}
        </View>
        {props.recent.length ? props.recent.map((item) => (
          <HistoryRow key={item.id} item={item} onOpen={() => props.onOpenHistory(item)} onDelete={() => props.onDeleteHistory(item)} />
        )) : <Text style={ui.empty}>Chưa có lần nhận diện nào. Chụp hoặc chọn ảnh để bắt đầu.</Text>}
      </View>
    </View>
  );
}

function QuickCard({ icon, title, text, onPress }: { icon: number; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [ui.card, st.quick, pressed && { opacity: 0.85 }]}>
      <Image source={icon} style={{ width: 44, height: 44, borderRadius: 13 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: "800", fontSize: 15, color: colors.ink }}>{title}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{text}</Text>
      </View>
    </Pressable>
  );
}

/* ----------------------------------------------------------------- Result */

export function ResultScreen({ result, image, speaking, onBack, onSpeak, onStop, onAgent, onRetry }: {
  result: Diagnosis; image: string; speaking: boolean; onBack: () => void; onSpeak: () => void; onStop: () => void;
  onAgent: () => void; onRetry: () => void;
}) {
  const care = careGuideFor(result);
  const healthy = isHealthy(result);
  const related = articles.filter((article) => article.tags.includes(result.disease_name)).slice(0, 2);
  return (
    <View style={{ gap: 12 }}>
      <View style={st.resultHeader}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Quay lại" style={st.back}><Text style={st.backText}>‹</Text></Pressable>
        <Text style={ui.h2}>Kết quả nhận diện</Text>
      </View>
      {image ? <Image source={{ uri: image }} style={st.resultImage} resizeMode="cover" /> : null}
      <View style={[ui.card, st.diagnosis]}>
        <Image source={icons.disease} style={{ width: 54, height: 54, borderRadius: 16 }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.muted }}>Kết quả tham khảo</Text>
          <Text style={[st.disease, healthy && { color: colors.green }]}>{diagnosisTitle(result)}</Text>
          <Text style={{ color: colors.muted }}>Độ tin cậy: <Text style={{ color: colors.green, fontWeight: "800" }}>{Math.round(result.confidence * 100)}%</Text></Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Button label="Nghe kết quả" icon={icons.speak} kind="ghost" onPress={onSpeak} /></View>
        {speaking ? <View style={{ flex: 0.6 }}><Button label="Dừng đọc" kind="ghost" onPress={onStop} /></View> : null}
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Button label="Hỏi trợ lý AI" icon={icons.knowledge} kind="secondary" onPress={onAgent} /></View>
        <View style={{ flex: 1 }}><Button label="Chụp ảnh khác" icon={icons.camera} kind="ghost" onPress={onRetry} /></View>
      </View>
      {result.uncertain ? <Text style={st.warning}>Độ tin cậy còn thấp. Hãy chụp lại ảnh rõ hơn hoặc nhờ chuyên gia kiểm tra.</Text> : null}
      <View style={[ui.card, { padding: 18, gap: 8 }]}>
        <Text style={ui.h3}>Hướng dẫn tham khảo có nguồn</Text>
        <Text style={ui.body}>{care?.summary || result.guidance}</Text>
        <CareGuideView guide={care} />
      </View>
      {related.length ? <View style={{ gap: 10 }}>
        <Text style={ui.h3}>Đọc thêm về kết quả</Text>
        {related.map((article) => <ArticleCard key={article.id} article={article} compact />)}
      </View> : null}
      <View style={[ui.card, { padding: 18, gap: 10 }]}>
        <Text style={ui.h3}>Xác suất theo từng lớp</Text>
        {result.probabilities.map((item) => {
          const percent = Math.round(item.probability * 100);
          return (
            <View key={item.name} style={st.probRow}>
              <Text style={st.probName}>{item.name}</Text>
              <View style={st.track}><View style={[st.bar, { width: `${Math.max(1, percent)}%` }]} /></View>
              <Text style={st.percent}>{percent}%</Text>
            </View>
          );
        })}
      </View>
      <Text style={[ui.notice, { textAlign: "center" }]}>Nhận diện bởi {result.model || "MobileNetV2"}. Kết quả chỉ mang tính tham khảo.</Text>
    </View>
  );
}

/* --------------------------------------------------------------- Diseases */

export function DiseasesScreen({ onBack }: { onBack: () => void }) {
  const [term, setTerm] = useState("");
  const filtered = useMemo(() => diseaseGuides.filter((guide) => normalize([
    guide.name, guide.intro, guide.summary, guide.differential,
    ...(guide.symptoms || []).map((v) => v.text), ...(guide.steps || []).map((v) => v.text), ...(guide.appearance || []).map((v) => v.text),
  ].join(" ")).includes(normalize(term.trim()))), [term]);
  return (
    <View style={{ gap: 12 }}>
      <PageHeading eyebrow="THƯ VIỆN BỆNH LÁ" title="Hiểu dấu hiệu trên lá" text="Nhận biết hình dạng vết bệnh, đối chiếu dấu hiệu và xem hướng xử lý có nguồn." onBack={onBack} />
      <TextInput value={term} onChangeText={setTerm} placeholder="Tìm bệnh hoặc triệu chứng: đốm, cháy…" style={ui.input} />
      {filtered.map((guide) => (
        <Collapsible key={guide.name} title={guide.name || ""} subtitle={guide.short_description} hint="Mở để xem dấu hiệu và cách xử lý">
          <CareGuideView guide={guide} detailed />
        </Collapsible>
      ))}
      {!filtered.length ? <Text style={ui.empty}>Không tìm thấy nội dung phù hợp.</Text> : null}
      <Text style={ui.notice}>Dấu hiệu có thể trùng nhau. Cần kiểm tra thực tế để xác định nguyên nhân trước khi xử lý.</Text>
    </View>
  );
}

/* ---------------------------------------------------------------- History */

export function HistoryScreen({ items, onOpen, onDelete, onClear, onBack }: {
  onBack: () => void;
  items: HistoryItem[]; onOpen: (item: HistoryItem) => void; onDelete: (item: HistoryItem) => void; onClear: () => void;
}) {
  return (
    <View style={{ gap: 10 }}>
      <PageHeading eyebrow="NHẬT KÝ CỦA BẠN" title="Lịch sử nhận diện" text="Ảnh và kết quả được lưu trên điện thoại này." onBack={onBack} />
      <View style={ui.sectionTitle}>
        <Text style={{ color: colors.muted }}>{items.length} lần nhận diện</Text>
        {items.length ? <Pressable onPress={onClear}><Text style={ui.textButton}>Xóa tất cả</Text></Pressable> : null}
      </View>
      {items.length ? items.map((item) => (
        <HistoryRow key={item.id} item={item} onOpen={() => onOpen(item)} onDelete={() => onDelete(item)} />
      )) : <Text style={ui.empty}>Chưa có lần nhận diện nào. Chụp hoặc chọn ảnh để bắt đầu.</Text>}
      <Text style={ui.notice}>Lưu tối đa 20 lần gần nhất. Gỡ ứng dụng hoặc xóa dữ liệu ứng dụng sẽ xóa nhật ký trên thiết bị này.</Text>
    </View>
  );
}

/* -------------------------------------------------------------- Knowledge */

const guides = [
  { title: "01 · Chụp ảnh để nhận diện tốt hơn", body: ["Chọn một lá, lau sạch ống kính, chụp dưới ánh sáng tự nhiên và tránh bóng đổ. Lấy nét rõ cả vùng bị tổn thương; không dùng bộ lọc màu.", "Nếu kết quả chưa chắc chắn, chụp lại mặt trước, mặt sau và thêm ảnh toàn cây để trao đổi với chuyên gia."] },
  { title: "02 · Hiểu kết quả và độ tin cậy", body: ["Độ tin cậy là điểm dự đoán của mô hình, không phải xác suất cây chắc chắn mắc bệnh. Mô hình chỉ phân biệt bốn nhóm đang hỗ trợ; ảnh ngoài phạm vi vẫn có thể bị phân loại sai.", "Lá được dự đoán khỏe vẫn cần theo dõi nếu cây có biểu hiện bất thường."] },
  { title: "03 · Theo dõi vườn sau khi nhận diện", body: ["Ghi ngày chụp, vị trí cây, tình trạng tưới và thời tiết. So sánh các lá lân cận, theo dõi vết tổn thương có lan rộng không.", "Giữ tán thông thoáng và tránh tưới làm ướt lá kéo dài là những nguyên tắc quản lý bệnh lá nói chung."], link: { text: "Tham khảo UC IPM: nguyên tắc quản lý thán thư ↗", url: "https://ipm.ucanr.edu/home-and-landscape/anthracnose/", note: "Nguồn về bệnh trên cây cảnh nói chung; không phải phác đồ cho sầu riêng." } },
  { title: "04 · Khi nào cần người có chuyên môn?", body: ["Khi vết bệnh lan nhanh, nhiều lá rụng, cây héo hoặc triệu chứng tái diễn, hãy liên hệ cán bộ bảo vệ thực vật. Mang theo ảnh lá, ảnh toàn cây và lịch chăm sóc.", "Không chọn thuốc hoặc liều lượng chỉ dựa trên kết quả AI."] },
];

export function KnowledgeScreen({ onBack }: { onBack: () => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const filtered = articles.filter((article) => (!category || article.category === category)
    && normalize([article.title, article.source, article.summary, ...article.tags].join(" ")).includes(normalize(query.trim())));
  return (
    <View style={{ gap: 12 }}>
      <PageHeading eyebrow="CẨM NANG THỰC HÀNH" title="Chăm cây có cơ sở" text="Bắt đầu từ ảnh rõ và quan sát đúng." onBack={onBack} />
      <View style={ui.sectionTitle}><Text style={ui.h2}>Bài đọc chọn lọc</Text><Text style={{ color: colors.muted }}>{articles.length} tài liệu</Text></View>
      <Text style={ui.body}>Tóm tắt để chọn bài phù hợp, đọc đầy đủ tại nguồn gốc.</Text>
      <TextInput value={query} onChangeText={setQuery} placeholder="Tên bài, nguồn, thán thư…" style={ui.input} />
      <Chips options={["Tất cả", "Bệnh hại", "Chăm sóc", "Canh tác"]} value={category} onChange={setCategory} />
      <Text style={ui.notice}>{filtered.length} bài phù hợp</Text>
      {filtered.map((article) => <ArticleCard key={article.id} article={article} />)}
      {!filtered.length ? <Text style={ui.empty}>Chưa có bài phù hợp. Thử từ khóa khác hoặc chọn tất cả chủ đề.</Text> : null}
      <Text style={ui.notice}>Chọn lọc ngày 24/10/2026. Các bài có thể phản ánh khuyến cáo tại thời điểm xuất bản; hãy đối chiếu điều kiện vườn và hướng dẫn chuyên môn hiện hành.</Text>
      <Text style={[ui.h2, { marginTop: 8 }]}>Hướng dẫn dùng Durian AI</Text>
      {guides.map((guide, index) => (
        <Collapsible key={guide.title} title={guide.title} initiallyOpen={index === 0}>
          {guide.body.map((p) => <Text key={p} style={ui.body}>{p}</Text>)}
          {guide.link ? <><Text style={ui.link} onPress={() => openUrl(guide.link.url)}>{guide.link.text}</Text><Text style={ui.notice}>{guide.link.note}</Text></> : null}
        </Collapsible>
      ))}
    </View>
  );
}

/* --------------------------------------------------------------- Settings */

export function SettingsScreen({ settings, voices, speaking, userName, onChange, onTest, onStop, onRename, onBack }: {
  onBack: () => void;
  settings: Settings; voices: { identifier: string; name: string }[]; speaking: boolean; userName: string;
  onChange: (next: Settings) => void; onTest: () => void; onStop: () => void; onRename: () => void;
}) {
  const setRate = (delta: number) => onChange({ ...settings, rate: Math.min(1.3, Math.max(0.6, Math.round((settings.rate + delta) * 100) / 100)) });
  return (
    <View style={{ gap: 12 }}>
      <PageHeading eyebrow="TÙY CHỈNH TRẢI NGHIỆM" title="Cài đặt" text="Các lựa chọn được lưu trên điện thoại này." onBack={onBack} />
      <View style={ui.infoCard}>
        <Text style={ui.h2}>Giọng đọc tiếng Việt</Text>
        <View style={st.settingRow}>
          <Text style={{ flex: 1, fontSize: 15, color: colors.ink }}>Tự đọc sau khi nhận diện</Text>
          <Switch value={settings.autoSpeak} onValueChange={(autoSpeak) => onChange({ ...settings, autoSpeak })}
            trackColor={{ true: colors.green2, false: colors.line }} thumbColor="#fff" />
        </View>
        <Text style={st.label}>Tốc độ đọc: <Text style={{ color: colors.green, fontWeight: "800" }}>{settings.rate.toFixed(2)}×</Text></Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Button label="Chậm hơn" kind="ghost" onPress={() => setRate(-0.05)} disabled={settings.rate <= 0.6} /></View>
          <View style={{ flex: 1 }}><Button label="Nhanh hơn" kind="ghost" onPress={() => setRate(0.05)} disabled={settings.rate >= 1.3} /></View>
        </View>
        <Text style={st.label}>Giọng thiết bị</Text>
        {voices.length ? <Chips options={["Tất cả", ...voices.map((v) => v.name)]}
          value={voices.find((v) => v.identifier === settings.voice)?.name || ""}
          onChange={(name) => onChange({ ...settings, voice: voices.find((v) => v.name === name)?.identifier || "" })} />
          : <Text style={ui.notice}>Điện thoại chưa có giọng tiếng Việt, nên app dùng giọng tiếng Việt của máy chủ (cần Internet). Muốn đọc không cần mạng, cài giọng tiếng Việt trong Cài đặt Android → Chuyển văn bản thành giọng nói.</Text>}
        <Button label="Nghe thử giọng đọc" kind="secondary" icon={icons.speak} onPress={onTest} />
        {speaking ? <Button label="Dừng nghe thử" kind="ghost" onPress={onStop} /> : null}
        <Text style={ui.notice}>Nếu điện thoại có giọng tiếng Việt, app đọc ngay trên máy, không cần mạng. Nếu không, đoạn văn cần đọc (không gồm ảnh) được gửi lên máy chủ để tạo giọng đọc tiếng Việt.</Text>
      </View>
      <View style={ui.infoCard}>
        <Text style={ui.h2}>Tài khoản</Text>
        <Text style={ui.body}>Tên đang dùng: <Text style={{ fontWeight: "800", color: colors.ink }}>{userName}</Text></Text>
        <Button label="Đổi tên" kind="ghost" onPress={onRename} />
      </View>
      <View style={ui.infoCard}>
        <Text style={ui.h2}>Thông tin ứng dụng</Text>
        <Text style={ui.body}>Durian AI · Nhận diện bệnh lá sầu riêng</Text>
        <Text style={ui.body}>Mô hình nhận diện: MobileNetV2 (4 lớp)</Text>
        <Text style={ui.body}>Kết quả hỗ trợ tham khảo, cần kết hợp quan sát thực tế và ý kiến chuyên môn.</Text>
        {PRIVACY_URL ? <Text style={ui.link} onPress={() => openUrl(PRIVACY_URL)}>Chính sách riêng tư ↗</Text> : null}
        <Text style={ui.body}>Hỗ trợ: <Text style={ui.link} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => undefined)}>{SUPPORT_EMAIL}</Text></Text>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------ Agent sheet */

export type ChatMessage = { role: "user" | "assistant"; text: string; sources?: AgentSource[]; question?: string };

export function AgentSheet({ visible, diagnosis, messages, asking, status, speaking, onClose, onSend, onReset, onListen, onStop, onReport }: {
  visible: boolean; diagnosis: Diagnosis | null; messages: ChatMessage[]; asking: boolean; status: string; speaking: boolean;
  onClose: () => void; onSend: (question: string) => Promise<boolean>; onReset: () => void; onListen: (text: string) => void;
  onStop: () => void; onReport: (message: ChatMessage) => void;
}) {
  const [question, setQuestion] = useState("");
  useEffect(() => { if (!visible) setQuestion(""); }, [visible]);
  // Android (edge-to-edge): KeyboardAvoidingView không đẩy sheet trong Modal lên, nên tự nâng sheet
  // đúng bằng chiều cao bàn phím để ô nhập luôn nằm trên bàn phím.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow", (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const lastAnswer = [...messages].reverse().find((m) => m.role === "assistant");
  async function send() {
    const text = question.trim();
    if (!text || asking) return;
    if (await onSend(text)) setQuestion("");
  }
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={[st.backdrop, { paddingBottom: keyboard }]}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ width: "100%", maxHeight: "92%", flexShrink: 1 }}>
          <SafeAreaView edges={keyboard ? [] : ["bottom"]} style={[st.sheet, { flexShrink: 1 }]}>
            <View style={ui.sectionTitle}>
              <Text style={ui.h2}>Trợ lý AI</Text>
              <Pressable onPress={onClose} accessibilityRole="button"><Text style={ui.textButton}>Đóng</Text></Pressable>
            </View>
            {diagnosis?.disease_name ? <Text style={ui.notice}>Đang trao đổi về kết quả: {diagnosis.disease_name}. Tạo cuộc trò chuyện mới để dùng kết quả mới nhất.</Text> : null}
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 10, paddingBottom: 6 }} keyboardShouldPersistTaps="handled">
              <View style={st.chatBox}>
                {!messages.length ? <Text style={ui.body}>Bạn muốn hỏi gì về sầu riêng? Hãy mô tả tình trạng cây để mình cùng kiểm tra.</Text> : null}
                {messages.map((message, index) => (
                  <View key={index} style={[st.bubble, message.role === "user" ? st.userBubble : st.botBubble]}>
                    <Text style={{ fontWeight: "800", color: colors.ink }}>{message.role === "user" ? "Bạn" : "Trợ lý"}</Text>
                    <Text style={{ color: "#243c2e", fontSize: 15, lineHeight: 22 }}>{message.role === "assistant" ? plainAnswer(message.text) : message.text}</Text>
                    {(message.sources || []).filter((src) => src.url?.startsWith("https://")).map((src) => (
                      <Text key={src.id} style={ui.link} onPress={() => openUrl(src.url)}>[{src.id}] {src.title}</Text>
                    ))}
                    {message.role === "assistant" ? <>
                      <Text style={{ fontSize: 12, color: colors.muted, fontStyle: "italic" }}>Câu trả lời do AI tạo, chỉ mang tính tham khảo.</Text>
                      <Text style={st.report} onPress={() => onReport(message)} accessibilityRole="button">⚑ Báo cáo câu trả lời không phù hợp</Text>
                    </> : null}
                  </View>
                ))}
              </View>
              {status ? <Text style={ui.notice}>{status}</Text> : null}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}><Button label="Nghe trả lời" kind="ghost" disabled={!lastAnswer} onPress={() => lastAnswer && onListen(plainAnswer(lastAnswer.text))} /></View>
              <View style={{ flex: 1 }}>{speaking ? <Button label="Dừng đọc" kind="ghost" onPress={onStop} />
                : <Button label="Trò chuyện mới" kind="ghost" onPress={onReset} disabled={asking} />}</View>
            </View>
            <TextInput value={question} onChangeText={setQuestion} multiline maxLength={2000}
              placeholder="Ví dụ: Tôi nên kiểm tra thêm dấu hiệu nào?" style={[ui.input, { minHeight: 80, paddingTop: 12, textAlignVertical: "top" }]} />
            <Button label="Gửi câu hỏi" onPress={send} disabled={asking || !question.trim()}
              busy={asking ? <><ActivityIndicator color="#fff" /><Text style={ui.primaryText}>Trợ lý đang trả lời…</Text></> : undefined} />
          </SafeAreaView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  welcome: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 14 },
  errorBox: { backgroundColor: "#fdf0eb", borderColor: "#f1c7b8", borderWidth: 1, color: colors.danger, padding: 14, borderRadius: 14, fontSize: 14, lineHeight: 21 },
  hero: { padding: 18, gap: 8 },
  heroTitle: { fontSize: 28, fontWeight: "900", color: colors.ink, textAlign: "center" },
  stage: { height: 260, marginVertical: 10, borderRadius: 20, backgroundColor: "#eef8f0", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  placeholder: { width: 112, height: 112, borderRadius: 30 },
  corner: { position: "absolute", width: 35, height: 35, borderColor: "#0ca44f" },
  tl: { left: 20, top: 20, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 12 },
  tr: { right: 20, top: 20, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 12 },
  bl: { left: 20, bottom: 20, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 12 },
  br: { right: 20, bottom: 20, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 12 },
  status: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#f0f7f3", padding: 12, borderRadius: 14, marginTop: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#16c15e", borderWidth: 3, borderColor: "#d7f5e2" },
  statusText: { flex: 1, color: colors.muted, fontSize: 13, fontWeight: "700" },
  quickGrid: { flexDirection: "row", gap: 12 },
  quick: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  resultHeader: { flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 44 },
  back: { position: "absolute", left: 0, paddingHorizontal: 10 },
  backText: { fontSize: 38, color: colors.ink, lineHeight: 42 },
  resultImage: { width: "100%", height: 300, borderRadius: 23, backgroundColor: colors.pale },
  diagnosis: { flexDirection: "row", gap: 14, padding: 18, alignItems: "center" },
  disease: { fontSize: 24, fontWeight: "900", color: colors.danger },
  warning: { padding: 14, borderRadius: 14, backgroundColor: colors.warnBg, color: colors.warnText, lineHeight: 21 },
  probRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  probName: { width: 92, fontSize: 13, color: colors.ink },
  track: { flex: 1, height: 9, borderRadius: 99, backgroundColor: "#e5ece7", overflow: "hidden" },
  bar: { height: "100%", borderRadius: 99, backgroundColor: colors.green2 },
  percent: { width: 44, textAlign: "right", fontWeight: "800", color: colors.ink },
  settingRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  label: { fontSize: 14, color: colors.ink, marginTop: 6 },
  backdrop: { flex: 1, backgroundColor: "rgba(8,30,18,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: "#fff", borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, gap: 10 },
  chatBox: { backgroundColor: colors.pale, borderRadius: 16, padding: 14, gap: 10, minHeight: 80 },
  bubble: { borderRadius: 14, padding: 12, gap: 4 },
  userBubble: { backgroundColor: "#fff", alignSelf: "flex-end", maxWidth: "92%" },
  botBubble: { backgroundColor: "#f7fcf9", borderWidth: 1, borderColor: colors.line },
  report: { color: colors.danger, fontSize: 14, fontWeight: "700", textDecorationLine: "underline", paddingVertical: 4 },
});
