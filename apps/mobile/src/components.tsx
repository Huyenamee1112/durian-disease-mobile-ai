import { useState, type ReactNode } from "react";
import { Alert, Image, Linking, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Article, CareEntry, CareGuide, CareSource } from "./content";
import type { HistoryItem } from "./storage";
import { colors, icons, ui } from "./theme";

export type Screen = "home" | "diseases" | "history" | "knowledge" | "settings" | "result";

export async function openUrl(url?: string) {
  if (!url || !url.startsWith("https://")) return;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Không mở được liên kết", url);
  }
}

export function Button({ label, onPress, kind = "primary", icon, disabled, busy }: {
  label: string; onPress: () => void; kind?: "primary" | "secondary" | "ghost";
  icon?: ImageSourcePropType; disabled?: boolean; busy?: ReactNode;
}) {
  const box = kind === "primary" ? ui.primary : kind === "secondary" ? ui.secondary : ui.ghost;
  const text = kind === "primary" ? ui.primaryText : kind === "secondary" ? ui.secondaryText : ui.ghostText;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [box, disabled && ui.disabled, pressed && { opacity: 0.85 }]}>
      {busy || <>{icon ? <Image source={icon} style={ui.buttonIcon} /> : null}<Text style={text}>{label}</Text></>}
    </Pressable>
  );
}

export function TopBar({ onSettings }: { onSettings: () => void }) {
  return (
    <View style={s.topbar}>
      <Image source={icons.logo} style={s.brand} resizeMode="contain" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.brandName}>DURIAN AI</Text>
        <Text style={s.brandTag}>Trợ lý thông minh cho bệnh lá sầu riêng</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Cài đặt" onPress={onSettings} style={s.iconButton}>
        <Text style={s.gear}>⚙</Text>
      </Pressable>
    </View>
  );
}

const tabs: { key: Screen; label: string; icon: ImageSourcePropType }[] = [
  { key: "home", label: "Chẩn đoán", icon: icons.diagnose },
  { key: "diseases", label: "Bệnh", icon: icons.disease },
  { key: "history", label: "Lịch sử", icon: icons.history },
  { key: "knowledge", label: "Kiến thức", icon: icons.knowledge },
];

export function BottomNav({ active, onChange }: { active: Screen; onChange: (screen: Screen) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.nav, { paddingBottom: 7 + insets.bottom }]}>
      {tabs.map((tab) => {
        const selected = tab.key === active;
        return (
          <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => onChange(tab.key)} style={s.navItem}>
            <Image source={tab.icon} style={[s.navIcon, !selected && { opacity: 0.6 }]} />
            <Text style={[s.navLabel, selected && { color: colors.green, fontWeight: "800" }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PageHeading({ eyebrow, title, text, onBack }: { eyebrow: string; title: string; text: string; onBack?: () => void }) {
  return (
    <View style={{ gap: 6, paddingTop: 6, paddingBottom: 8 }}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Quay lại" hitSlop={10}
          style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4, paddingVertical: 4, marginBottom: 2 }}>
          <Text style={{ fontSize: 30, lineHeight: 32, color: colors.green }}>‹</Text>
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.green }}>Quay lại</Text>
        </Pressable>
      ) : null}
      <Text style={ui.eyebrow}>{eyebrow}</Text>
      <Text style={ui.h1}>{title}</Text>
      <Text style={ui.body}>{text}</Text>
    </View>
  );
}

export function Collapsible({ title, subtitle, hint, initiallyOpen = false, children }: {
  title: string; subtitle?: string; hint?: string; initiallyOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={ui.infoCard}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((v) => !v)} style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={[s.collapseTitle, { flex: 1 }]}>{title}</Text>
          <Text style={s.chevron}>{open ? "▴" : "▾"}</Text>
        </View>
        {subtitle ? <Text style={s.small}>{subtitle}</Text> : null}
        {hint && !open ? <Text style={[s.small, { color: colors.green }]}>{hint}</Text> : null}
      </Pressable>
      {open ? <View style={{ gap: 8, marginTop: 6 }}>{children}</View> : null}
    </View>
  );
}

function EntryList({ entries, sources, numbered }: { entries: CareEntry[]; sources: CareSource[]; numbered: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      {entries.map((entry, index) => {
        const citations = (entry.source_ids || [])
          .map((id) => ({ id, index: sources.findIndex((source) => source.id === id) }))
          .filter((item) => item.index >= 0);
        return (
          <View key={`${index}-${entry.text.slice(0, 12)}`} style={{ flexDirection: "row", gap: 8 }}>
            <Text style={s.bullet}>{numbered ? `${index + 1}.` : "•"}</Text>
            <Text style={[s.careText, { flex: 1 }]}>
              {entry.title ? <Text style={{ fontWeight: "800", color: colors.ink }}>{entry.title}: </Text> : null}
              {entry.text}
              {citations.map((c) => (
                <Text key={c.id} style={s.citation} onPress={() => openUrl(sources[c.index].url)}> [{c.index + 1}]</Text>
              ))}
              {!citations.length ? <Text style={s.editorial}>{"  "}Gợi ý ghi nhận của ứng dụng</Text> : null}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Port of renderCareGuide() in the web app. */
export function CareGuideView({ guide, detailed = false }: { guide: CareGuide | null; detailed?: boolean }) {
  const [showSources, setShowSources] = useState(false);
  if (!guide) return null;
  const sources = guide.sources || [];
  const signs = detailed && guide.appearance?.length ? guide.appearance : guide.symptoms || [];
  return (
    <View style={{ gap: 8 }}>
      {guide.intro ? <Text style={s.careText}>{guide.intro}</Text> : null}
      <Text style={s.h4}>{detailed ? "Hình dạng và dấu hiệu nhận biết" : "Đối chiếu dấu hiệu"}</Text>
      <EntryList entries={signs} sources={sources} numbered={false} />
      <Text style={s.h4}>{detailed ? "Hướng dẫn xử lý từng bước" : "Việc nên làm"}</Text>
      <EntryList entries={guide.steps || []} sources={sources} numbered />
      {detailed && guide.differential ? <><Text style={s.h4}>Điểm dễ nhầm</Text><Text style={s.caution}>{guide.differential}</Text></> : null}
      {guide.seek_help ? <View style={s.help}><Text style={s.h4}>Khi nào cần hỗ trợ?</Text><Text style={s.careText}>{guide.seek_help}</Text></View> : null}
      {guide.caution ? <Text style={s.caution}>{guide.caution}</Text> : null}
      <Pressable onPress={() => setShowSources((v) => !v)} accessibilityRole="button">
        <Text style={ui.link}>{showSources ? "▴" : "▾"} Nguồn tham khảo ({sources.length})</Text>
      </Pressable>
      {showSources ? (
        <View style={{ gap: 10 }}>
          {sources.map((source, index) => (
            <View key={source.id} style={{ gap: 2 }}>
              <Text style={ui.link} onPress={() => openUrl(source.url)}>[{index + 1}] {source.title} ↗</Text>
              {[source.publisher, source.published, source.section].filter(Boolean).map((line) => (
                <Text key={line} style={s.small}>{line}</Text>
              ))}
            </View>
          ))}
          <Text style={s.small}>Nguồn được đối chiếu ngày {guide.checked_at}. Nội dung tham khảo, chưa thay thế kiểm tra tại vườn.</Text>
        </View>
      ) : null}
    </View>
  );
}

export function ArticleCard({ article, compact = false }: { article: Article; compact?: boolean }) {
  return (
    <View style={ui.infoCard}>
      <Text style={s.badge}>{article.category} · {article.type}</Text>
      <Text style={ui.h3}>{article.title}</Text>
      <Text style={s.small}>{article.source} · {article.date || "Ngày đăng: chưa xác minh"}</Text>
      {!compact ? <Text style={s.careText}>{article.summary}</Text> : null}
      <Text style={ui.link} onPress={() => openUrl(article.url)} accessibilityRole="link">
        {article.type.includes("PDF") ? "Mở tài liệu gốc (PDF) ↗" : "Đọc bài gốc ↗"}
      </Text>
    </View>
  );
}

export function HistoryRow({ item, onOpen, onDelete }: { item: HistoryItem; onOpen: () => void; onDelete: () => void }) {
  return (
    <View style={[ui.card, s.historyItem]}>
      <Pressable onPress={onOpen} style={s.historyOpen} accessibilityRole="button" accessibilityLabel={`Xem lại ${item.disease_name}`}>
        <Image source={item.image ? { uri: item.image } : icons.history} style={s.thumb} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontWeight: "800", color: colors.ink, fontSize: 15 }} numberOfLines={1}>{item.disease_name}</Text>
          <Text style={s.small}>{Math.round(item.confidence * 100)}% · {item.model || "MobileNetV2"}</Text>
          <Text style={s.small}>{new Date(item.at).toLocaleString("vi-VN")}</Text>
        </View>
      </Pressable>
      <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel={`Xóa lần nhận diện ${item.disease_name}`}>
        <Text style={ui.textButton}>Xóa</Text>
      </Pressable>
    </View>
  );
}

export function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((option) => {
        const key = option === "Tất cả" ? "" : option;
        const selected = key === value;
        return (
          <Pressable key={option} onPress={() => onChange(key)} accessibilityRole="button" accessibilityState={{ selected }}
            style={[s.chip, selected && { backgroundColor: colors.green, borderColor: colors.green }]}>
            <Text style={[s.chipText, selected && { color: "#fff" }]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  topbar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  brand: { width: 60, height: 60 },
  brandName: { color: "#175f46", fontSize: 24, fontWeight: "900", letterSpacing: 0.5 },
  brandTag: { color: "#637895", fontSize: 12, lineHeight: 16 },
  iconButton: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.pale, alignItems: "center", justifyContent: "center" },
  gear: { fontSize: 22, color: colors.green },
  nav: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.98)", borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 7, paddingHorizontal: 5 },
  navItem: { flex: 1, alignItems: "center", gap: 3, paddingVertical: 2 },
  navIcon: { width: 30, height: 30, borderRadius: 9 },
  navLabel: { fontSize: 11, color: "#85928b" },
  collapseTitle: { fontSize: 17, fontWeight: "800", color: "#175f46", lineHeight: 24 },
  chevron: { fontSize: 18, color: colors.green },
  small: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  h4: { fontSize: 15, fontWeight: "800", color: colors.ink, marginTop: 6 },
  careText: { fontSize: 14, color: "#3c4d43", lineHeight: 22 },
  bullet: { fontSize: 14, color: colors.green, fontWeight: "800", lineHeight: 22, minWidth: 16 },
  citation: { color: colors.green, fontWeight: "800" },
  editorial: { fontSize: 11, color: colors.muted, fontStyle: "italic" },
  caution: { fontSize: 13, color: colors.warnText, backgroundColor: colors.warnBg, padding: 12, borderRadius: 12, lineHeight: 20 },
  help: { backgroundColor: colors.pale, borderRadius: 14, padding: 12, gap: 4 },
  badge: { alignSelf: "flex-start", fontSize: 11, fontWeight: "800", color: colors.green, backgroundColor: colors.pale, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, overflow: "hidden" },
  historyItem: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 20 },
  historyOpen: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minWidth: 0 },
  thumb: { width: 62, height: 52, borderRadius: 12, backgroundColor: colors.pale },
  chip: { borderWidth: 1, borderColor: colors.line, backgroundColor: "#fff", borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 13, fontWeight: "700", color: colors.ink },
});
