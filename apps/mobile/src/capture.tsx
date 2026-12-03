// In-app camera with a leaf guide frame (same idea as the web capture panel).
// The frame is drawn over the preview only; it is not part of the saved photo.
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors } from "./theme";

export type CapturedPhoto = { uri: string; width: number; height: number };

export function CaptureModal({ visible, onClose, onCaptured }: {
  visible: boolean; onClose: () => void; onCaptured: (photo: CapturedPhoto) => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const [error, setError] = useState("");

  async function shoot() {
    if (!camera.current || taking) return;
    setTaking(true); setError("");
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.9, skipProcessing: false });
      if (!photo?.uri) throw new Error("no photo");
      onCaptured({ uri: photo.uri, width: photo.width, height: photo.height });
    } catch {
      setError("Chưa chụp được ảnh. Hãy thử lại.");
    } finally {
      setTaking(false);
    }
  }

  function close() {
    setReady(false); setError("");
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} statusBarTranslucent>
      <SafeAreaView style={st.root} edges={["top", "bottom", "left", "right"]}>
        <View style={st.header}>
          <Text style={st.title}>Căn lá trước khi chụp</Text>
          <Pressable onPress={close} hitSlop={12} accessibilityRole="button"><Text style={st.close}>Đóng</Text></Pressable>
        </View>

        {!permission ? <ActivityIndicator color="#fff" style={{ flex: 1 }} /> : !permission.granted ? (
          <View style={st.center}>
            <Text style={st.text}>Cần quyền camera để chụp lá.</Text>
            <Pressable style={st.primary} onPress={requestPermission}><Text style={st.primaryText}>Cho phép dùng camera</Text></Pressable>
          </View>
        ) : (
          <View style={st.stage}>
            <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setReady(true)}
              onMountError={() => setError("Không mở được camera. Hãy đóng và dùng Chọn ảnh từ thư viện.")} />
            <View pointerEvents="none" style={st.overlay}>
              <View style={[st.frame, landscape ? st.frameLandscape : st.framePortrait]}>
                <View style={[st.leaf, landscape ? st.leafLandscape : st.leafPortrait]} />
                <View style={[st.midrib, landscape ? st.midribLandscape : st.midribPortrait]} />
              </View>
            </View>
          </View>
        )}

        <View style={st.footer}>
          <Text style={st.text}>{error || (ready
            ? "Đặt trọn một lá trong khung, chụp thẳng mặt lá và giữ máy ổn định."
            : "Đang mở camera…")}</Text>
          <View style={st.row}>
            <Pressable style={st.ghost} onPress={() => setLandscape((v) => !v)} accessibilityRole="button">
              <Text style={st.ghostText}>Đổi khung {landscape ? "dọc" : "ngang"}</Text>
            </Pressable>
            <Pressable style={[st.shutter, (!ready || taking) && { opacity: 0.5 }]} disabled={!ready || taking} onPress={shoot}
              accessibilityRole="button" accessibilityLabel="Chụp ảnh">
              {taking ? <ActivityIndicator color={colors.green} /> : <View style={st.shutterInner} />}
            </Pressable>
            <View style={{ width: 110 }} />
          </View>
          <Text style={st.note}>Khung chỉ để căn ảnh, không xuất hiện trong ảnh gửi nhận diện.</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0c1a12" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 18, paddingVertical: 12 },
  title: { color: "#fff", fontSize: 18, fontWeight: "800" },
  close: { color: "#bfe8cf", fontSize: 16, fontWeight: "700" },
  stage: { flex: 1, overflow: "hidden", marginHorizontal: 12, borderRadius: 20, backgroundColor: "#000" },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  frame: { alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "rgba(255,255,255,0.55)", borderRadius: 24, borderStyle: "dashed" },
  framePortrait: { width: "70%", height: "82%" },
  frameLandscape: { width: "92%", height: "48%" },
  leaf: { position: "absolute", borderWidth: 3, borderColor: "#7CFFB2", borderRadius: 999 },
  leafPortrait: { width: "62%", height: "92%" },
  leafLandscape: { width: "92%", height: "62%" },
  midrib: { position: "absolute", backgroundColor: "rgba(124,255,178,0.6)" },
  midribPortrait: { width: 2, height: "86%" },
  midribLandscape: { height: 2, width: "86%" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  footer: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8, gap: 12 },
  text: { color: "#e8f5ec", fontSize: 15, textAlign: "center" },
  note: { color: "#9fbfab", fontSize: 12, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  ghost: { width: 110, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: "#4d7a5f", alignItems: "center" },
  ghostText: { color: "#d6f0df", fontWeight: "700", fontSize: 13 },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 5, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  shutterInner: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#fff" },
  primary: { backgroundColor: colors.green, paddingHorizontal: 22, paddingVertical: 14, borderRadius: 16 },
  primaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
