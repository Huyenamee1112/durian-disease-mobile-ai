# AI – dữ liệu, huấn luyện và model

Pipeline huấn luyện mô hình nhận diện 4 nhãn lá sầu riêng: `Leaf_Algal` (đốm rong),
`Leaf_Blight` (cháy lá), `Leaf_Colletotrichum` (thán thư), `Leaf_Healthy` (lá khỏe).

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `scripts/` | Tải dữ liệu từ Supabase, lọc trùng, dựng tập train/val/test, export ONNX |
| `training/` | Script huấn luyện MobileNetV2, DINOv2, Hybrid ResNet-Transformer, bộ lọc lá |
| `kaggle/` | Kernel huấn luyện trên Kaggle (DINOv3, ResNet50-Transformer) |
| `notebooks/` | Notebook thực nghiệm (ViT baseline) |
| `data/` | Dataset cục bộ – **không đưa lên Git** |
| `models/` | Checkpoint (`.pth`, không đưa lên Git) và báo cáo đánh giá (`*_report.json`) |
| `kaggle_outputs/` | Kết quả tải về từ Kaggle – không đưa lên Git |

## Model đang triển khai

MobileNetV2 – `models/mobilenetv2/supabase_4class_20261003_balanced110/`
(huấn luyện trên `data/supabase_4class_20261003_balanced110_processed`).

| Tập | Accuracy |
|---|---|
| Val | 85.9% |
| Test (ảnh đã tiền xử lý) | 91.2% |
| Test (ảnh gốc, qua API production) | 86.8% |

Checkpoint được export sang ONNX để chạy trên Vercel, kết quả trùng 68/68 ảnh test:

```bash
.venv/bin/pip install onnx
.venv/bin/python ai/scripts/export_mobilenet_onnx.py
```

## Luồng

1. `apps/data_collection_app` thu ảnh + nhãn → Supabase.
2. `scripts/download_supabase_dataset.py`, `remove_duplicate_submissions.py` → `data/`.
3. `scripts/build_training_datasets.py`, `build_processed_field_dataset.py` → tập train/val/test.
4. `training/train_*.py` → `models/<model>/<run>/`.
5. `scripts/export_mobilenet_onnx.py` → `apps/recognition_app/models/`.
