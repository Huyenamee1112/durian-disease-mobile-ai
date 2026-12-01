# Durian AI Mobile (React Native / Expo)

Đây là ứng dụng Android native cho Google Play. Nó chỉ là giao diện di động;
mọi nhận diện chạy bằng checkpoint **MobileNetV2** tại backend Flask đã deploy. Gemini chỉ được gọi
khi người dùng chủ động mở **Trợ lý AI** và gửi câu hỏi tới endpoint `/api/agent`.

## Điều kiện trước khi build

1. Backend đã chạy trên Vercel (xem `../recognition_app/README.md`, mục Deploy Vercel);
   `https://durian-ai-recognition.vercel.app/api/health` phải trả JSON `ok: true`.
2. Tạo file `.env` từ `.env.example`, rồi đặt URL backend HTTPS, không có dấu `/`
   ở cuối. Không dùng `localhost` trên điện thoại.
3. Trong `app.json`, thay `android.package` bằng package ID duy nhất đã chốt, ví dụ
   `vn.edu.iuh.durianai`. **Không đổi ID này sau lần phát hành đầu tiên trên Play.**

## Chạy thử

```bash
cd apps/mobile
npm install
npx expo start
```

Dùng Expo Go để kiểm tra giao diện. Các quyền camera/chọn ảnh được hỏi khi người dùng bấm nút.
Chạy được trên Expo Go không thay thế việc kiểm tra bản Android release với backend thật.

## Xuất bản Android

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android --profile preview
eas build --platform android --profile production
```

- `preview` tạo APK để cài thử nội bộ.
- `production` tạo Android App Bundle (`.aab`) để tải lên Google Play Console.
- Lần đầu EAS hỏi tạo Android keystore: lưu thông tin/backup keystore theo hướng dẫn của
  Expo; mất khóa có thể làm không thể cập nhật app đã phát hành.

## Trước khi gửi Google Play

- Test trực tiếp ảnh lá, ảnh không phải lá, lỗi mất mạng và trợ lý AI trên APK release.
- Chuẩn bị icon 512×512, feature graphic 1024×500, screenshots, mô tả ngắn/dài,
  email hỗ trợ và URL chính sách riêng tư HTTPS.
- Khai báo Data safety trung thực: tên người dùng, ảnh và kết quả có thể được gửi về
  backend để nhận diện/lưu lịch sử; câu hỏi trợ lý có thể gửi Gemini. Không ghi “offline”.
- Khai báo quyền Camera và mục đích nhận diện lá. Không yêu cầu quyền không dùng.
- Tải `.aab` lên **Internal testing** trước; chỉ phát hành Production sau khi test đạt.

## Cấu trúc

Giao diện bám theo bản web (`apps/recognition_app`): 4 tab Chẩn đoán · Bệnh · Lịch sử · Kiến thức,
Cài đặt, màn hình kết quả có hướng dẫn kèm nguồn và Trợ lý AI hội thoại nhiều lượt.

| File | Nội dung |
|---|---|
| `App.tsx` | Trạng thái, điều hướng tab, nút Back Android, nhận diện, lịch sử, trợ lý |
| `src/screens.tsx` | Các màn hình: Welcome, Home, Result, Diseases, History, Knowledge, Settings, AgentSheet |
| `src/components.tsx` | TopBar, BottomNav, CareGuideView, ArticleCard, HistoryRow… |
| `src/api.ts` | Gọi `/api/predict`, `/api/agent` (ảnh gửi bằng `File` của expo-file-system) |
| `src/storage.ts` | Tên, cài đặt, lịch sử 20 lần (ảnh thu nhỏ base64) trong AsyncStorage |
| `src/speech.ts` | Giọng đọc của thiết bị (`expo-speech`) |
| `src/content/` | Hướng dẫn bệnh và bài đọc, đồng bộ từ web: `node scripts/sync-content.mjs` |

## Cấu hình Android

- Expo SDK 57, target/compile SDK **36** (yêu cầu của Google Play từ 31/08/2026).
- Quyền: chỉ `CAMERA` và `INTERNET`. Chọn ảnh dùng Android Photo Picker nên không xin quyền
  đọc ảnh; quyền ảnh/micro/bộ nhớ/hiển thị đè bị chặn trong `app.json` (`blockedPermissions`).
- Icon, adaptive icon, splash: `assets/`; icon 512×512 cho trang Play: `store/play-icon-512.png`.

## Giới hạn hiện tại

- App không nhúng trọng số MobileNetV2; backend phải đang hoạt động và kết nối được.
- Bản mobile luôn gửi `model=mobilenetv2`; không dùng DINOv2 cho luồng nhận diện trên điện thoại.
- Đọc kết quả dùng TTS của thiết bị (`expo-speech`), không gọi Gemini.
- Ảnh bị backend từ chối chất lượng/không phải lá sẽ hiện thông báo từ server; app không tự
  chẩn đoán lá cục bộ.
