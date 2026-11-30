# Nội dung Google Play Console – Durian AI

## Main store listing

**App name** (≤ 30 ký tự): `Durian AI – Bệnh lá sầu riêng`

**Short description** (≤ 80 ký tự):
`Chụp ảnh lá sầu riêng để nhận diện đốm rong, cháy lá, thán thư và hỏi trợ lý AI.`

**Full description**:

```
Durian AI giúp nhà vườn và kỹ thuật viên kiểm tra nhanh tình trạng lá sầu riêng chỉ bằng một tấm ảnh.

TÍNH NĂNG
• Chụp hoặc chọn ảnh lá sầu riêng để nhận diện.
• Nhận diện 4 trạng thái: đốm rong, cháy lá, thán thư và lá khỏe.
• Hiển thị độ tin cậy và xác suất cho từng loại.
• Gợi ý hướng xử lý, chăm sóc ban đầu cho từng bệnh.
• Nghe kết quả bằng giọng đọc tiếng Việt.
• Hỏi Trợ lý AI để được giải thích thêm về kết quả và cách chăm sóc, có trích nguồn tài liệu kỹ thuật.
• Không cần tạo tài khoản, chỉ cần nhập tên hoặc biệt danh.

CÁCH DÙNG
1. Chụp rõ một lá, đủ sáng, lá nằm giữa khung hình.
2. Bấm "Nhận diện ảnh này" và xem kết quả.
3. Nghe kết quả hoặc hỏi thêm Trợ lý AI.

LƯU Ý
Kết quả chỉ mang tính tham khảo, không thay thế chẩn đoán của cán bộ bảo vệ thực vật. Hãy liên hệ người có chuyên môn trước khi sử dụng thuốc bảo vệ thực vật. Ứng dụng cần kết nối Internet để nhận diện.

Mô hình nhận diện MobileNetV2 được huấn luyện trên ảnh lá sầu riêng thu thập tại vườn ở Tây Nguyên.
```

**Graphics**
- App icon 512×512: `play-icon-512.png`
- Feature graphic 1024×500: `feature-graphic-1024x500.png`
- Phone screenshots: tối thiểu 2 ảnh (chụp từ APK trên điện thoại): màn hình chụp ảnh, kết quả, trợ lý AI.

**Category**: Tools (hoặc Education) · **Contact email**: tranthihuyenaaaaa@gmail.com
**Privacy policy**: https://durian-ai-recognition.vercel.app/privacy

## App content

| Mục | Trả lời |
|---|---|
| Privacy policy | https://durian-ai-recognition.vercel.app/privacy |
| Ads | No, my app does not contain ads |
| App access | All functionality is available without special access (không có đăng nhập) |
| Content rating | Category: Utility/Productivity/Other. Không bạo lực, tình dục, ngôn ngữ thô tục, cờ bạc, chất cấm. Có tương tác người dùng? Không (người dùng không chat với nhau). Có nội dung do AI tạo: Có |
| Target audience | 18+ |
| News app | No |
| Government app | No |
| Financial features | None |
| Health app | No (ứng dụng nông nghiệp, không phải sức khỏe con người) |
| Generative AI | Có – Trợ lý AI dùng Gemini; trong app có nút "Báo cáo câu trả lời không phù hợp" gửi email tới hỗ trợ |

## Data safety

**Does your app collect or share user data?** Yes

**Is all data encrypted in transit?** Yes (HTTPS)

**Do you provide a way for users to request data deletion?** Yes – qua email hỗ trợ ghi trong chính sách riêng tư.

| Loại dữ liệu | Collected | Shared | Bắt buộc? | Mục đích | Ghi chú |
|---|---|---|---|---|---|
| Photos (Photos and videos) | Yes | No | Required | App functionality | Ảnh lá gửi tới máy chủ để nhận diện, không lưu (lịch sử máy chủ đang tắt) → đánh dấu *processed ephemerally* |
| Name (Personal info) | Yes | No | Required | App functionality | Tên/biệt danh, lưu trên thiết bị, gửi kèm yêu cầu nhận diện |
| Other user-generated content (App activity) | Yes | Yes – Google Gemini | Optional | App functionality | Chỉ khi người dùng tự gửi câu hỏi cho Trợ lý AI; gửi câu hỏi + kết quả nhận diện, không gửi ảnh |

Không thu thập: vị trí, danh bạ, định danh thiết bị, quảng cáo, thông tin tài chính, sức khỏe.

> Nếu sau này bật lưu lịch sử Supabase, phải sửa mục Photos thành "lưu trữ" và cập nhật chính sách riêng tư.

## Release

1. Testing → Internal testing → Create new release → tải `.aab` → thêm email người thử.
2. Release notes: `Phiên bản đầu tiên: nhận diện 4 trạng thái lá sầu riêng, đọc kết quả và Trợ lý AI.`
3. Nếu tài khoản là cá nhân: Closed testing ≥ 12 người thử trong 14 ngày liên tục trước khi xin Production.
