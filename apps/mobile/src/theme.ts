import { StyleSheet } from "react-native";

// Same palette as apps/recognition_app/static/styles.css
export const colors = {
  green: "#08783f",
  green2: "#13a65b",
  greenDark: "#075d31",
  pale: "#e9f8ef",
  ink: "#10251a",
  muted: "#64736b",
  line: "#dce8e0",
  danger: "#a43b1f",
  bg: "#f9fcfa",
  card: "#ffffff",
  warnBg: "#fff3dc",
  warnText: "#815000",
};

export const icons = {
  diagnose: require("../assets/ui/diagnose.png"),
  disease: require("../assets/ui/disease.png"),
  history: require("../assets/ui/history.png"),
  knowledge: require("../assets/ui/knowledge.png"),
  camera: require("../assets/ui/camera.png"),
  speak: require("../assets/ui/speak.png"),
  logo: require("../assets/ui/logo.png"),
};

const shadow = {
  shadowColor: "#124027",
  shadowOpacity: 0.1,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3,
};

export const ui = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 24, borderWidth: 1, borderColor: "#edf3ef", ...shadow },
  infoCard: { backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 8 },
  eyebrow: { fontSize: 11, fontWeight: "800", color: colors.green, letterSpacing: 1.4 },
  h1: { fontSize: 28, fontWeight: "800", color: colors.ink, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: "800", color: colors.ink },
  h3: { fontSize: 17, fontWeight: "800", color: colors.ink },
  body: { fontSize: 15, color: colors.muted, lineHeight: 23 },
  notice: { fontSize: 12, color: colors.muted, lineHeight: 19, paddingVertical: 10, paddingHorizontal: 4 },
  link: { color: colors.green, fontSize: 14, fontWeight: "700", lineHeight: 22 },
  primary: { minHeight: 54, borderRadius: 16, backgroundColor: colors.green2, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10, paddingHorizontal: 14 },
  primaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  secondary: { minHeight: 54, borderRadius: 16, borderWidth: 2, borderColor: "#11934e", backgroundColor: "#fff", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10, paddingHorizontal: 14 },
  secondaryText: { color: colors.greenDark, fontWeight: "800", fontSize: 16 },
  ghost: { minHeight: 50, borderRadius: 16, backgroundColor: colors.pale, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10, paddingHorizontal: 14 },
  ghostText: { color: colors.green, fontWeight: "800", fontSize: 15 },
  buttonIcon: { width: 32, height: 32, borderRadius: 9 },
  disabled: { opacity: 0.55 },
  input: { minHeight: 48, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.line, borderRadius: 13, paddingHorizontal: 14, fontSize: 15, color: colors.ink },
  sectionTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  textButton: { color: colors.green, fontWeight: "700", fontSize: 15, padding: 6 },
  empty: { padding: 20, textAlign: "center", color: colors.muted, backgroundColor: "#fff", borderRadius: 18, fontSize: 14 },
});
