# Durian AI – Nhận diện bệnh lá sầu riêng

Hệ thống nhận diện bệnh lá sầu riêng Tây Nguyên bằng thị giác máy tính, triển khai trên
thiết bị di động và có trợ lý AI hỗ trợ giải thích, tư vấn chăm sóc.

> Kết quả nhận diện chỉ mang tính tham khảo, không thay thế chẩn đoán của chuyên gia.

## Thành phần

```text
durian-disease-mobile-ai/
├── apps/
│   ├── data_collection_app/   Web thu thập ảnh + nhãn ngoài vườn (Flask, Vercel)
│   ├── recognition_app/       Backend nhận diện + web app (Flask, Vercel)
│   └── mobile/                App Android (React Native / Expo) cho Google Play
├── ai/                        Dữ liệu, script, huấn luyện và đánh giá model
└── docs/                      Kiến trúc hệ thống
```

| Thành phần | Công nghệ | Triển khai |
|---|---|---|
| Nhận diện | MobileNetV2 (4 lớp), chạy bằng ONNX Runtime | https://durian-ai-recognition.vercel.app |
| Trợ lý AI | Gemini, kèm tài liệu kỹ thuật có trích nguồn | endpoint `/api/agent` |
| Thu thập dữ liệu | Flask + Supabase Storage/Postgres | Vercel |
| Mobile | Expo SDK 57 (Android 16 / API 36) | Google Play (đang chuẩn bị) |

## Luồng hệ thống

1. `apps/data_collection_app`: thu ảnh lá, nhãn bệnh và metadata ngoài vườn → Supabase.
2. `ai/`: tải dữ liệu, dựng tập train/val/test, huấn luyện và so sánh model.
3. Model chọn (MobileNetV2) được export ONNX → `apps/recognition_app/models/`.
4. `apps/recognition_app`: API `/api/predict`, `/api/agent`, `/api/health` và giao diện web.
5. `apps/mobile`: chụp/chọn ảnh, gọi API, hiển thị kết quả, đọc kết quả và hỏi trợ lý.

## Chạy nhanh

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r apps/recognition_app/requirements-torch.txt
cd apps/recognition_app && ../../.venv/bin/python app.py      # http://localhost:5001
```

Chi tiết: [recognition_app](apps/recognition_app/README.md) ·
[mobile](apps/mobile/README.md) · [data_collection_app](apps/data_collection_app/README.md) ·
[ai](ai/README.md)

## Bảo mật

- Không commit `.env`, khóa API, trọng số model (`.pth`, `.onnx`) hay dữ liệu ảnh – repo đang công khai.
- Biến môi trường production được cấu hình trên Vercel.
