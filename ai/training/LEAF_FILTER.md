# Bộ lọc lá / không phải lá cục bộ

Trạng thái: đã có mã huấn luyện và tích hợp, CHƯA huấn luyện do thiếu bộ ảnh âm tính. Không có chỉ số độ chính xác hoặc checkpoint mới được tạo. Chưa cấu hình thì app vẫn dùng luồng phân loại bốn lớp hiện tại; không được mô tả là đã chặn ảnh người/đồ vật.

Chuẩn bị thư mục (mỗi ảnh chỉ xuất hiện trong một split):

    leaf_filter_data/
      train/leaf/          train/not_leaf/
      val/leaf/            val/not_leaf/
      test/leaf/           test/not_leaf/

`leaf` gồm lá sầu riêng xanh, vàng, nâu, bệnh và khỏe. `not_leaf` gồm người, bàn tay, phòng, đồ vật, quả, ảnh màn hình và các đối tượng không phù hợp. Nếu muốn từ chối lá cây khác, phải bổ sung chúng vào not_leaf và kiểm tra riêng khả năng phân biệt loài. Dùng ảnh do nhóm có quyền sử dụng; không lấy ảnh cá nhân trong chat tự động. Chia theo người/phiên chụp/vườn trước khi chạy; không lấy test bệnh hiện có làm train bộ lọc. Hash chỉ phát hiện trùng chính xác, không bảo đảm độc lập theo nhóm.

Mã yêu cầu ít nhất 10 ảnh mỗi lớp mỗi split để bắt lỗi thiếu dữ liệu; đây KHÔNG phải số lượng bảo đảm chất lượng. Nên thu nhiều nguồn thực tế và tăng dữ liệu khi kết quả held-out chưa đạt.

Chạy từ thư mục gốc:

    .venv/bin/python ai/training/train_leaf_filter.py --data /duong/dan/leaf_filter_data --output ai/models/leaf_filter/run01

MobileNetV2 ImageNet với backbone đóng băng, head hai lớp; CPU; seed42; tối đa15 epoch. Có thể cần tải trọng số ImageNet nếu cache chưa có. Tiền xử lý đồng nhất với suy luận. Chọn checkpoint/ngưỡng bằng validation: false acceptance của not_leaf ≤5% và recall lá ≥50%, chọn chênh recall−false_accept cao nhất. Các tiêu chí chỉ là cấu hình thăm dò, không phải cam kết chất lượng; cần xem lại theo yêu cầu triển khai. Nếu không đạt không lưu checkpoint. Test chỉ đánh giá checkpoint/ngưỡng đã chọn. Báo cáo và manifest lưu cạnh best.pth.

Sau khi xem kết quả held-out đạt yêu cầu, đặt biến môi trường:

    LEAF_FILTER_CHECKPOINT=/duong/dan/tuyet/doi/best.pth

Khởi động lại Flask. Khi đã cấu hình: ảnh bị từ chối trả422, lỗi bộ lọc trả503; cả hai đều không gọi model bệnh hoặc lưu lịch sử. Bộ lọc chạy cục bộ, không gọi Gemini/API ngoài khi suy luận. Gemini chỉ dùng Trợ lý AI. Chưa có bảo đảm chặn mọi ảnh ngoài phạm vi.
