"""Disease label metadata shared by the PyTorch and ONNX runtimes (no heavy imports)."""

LABELS = {
    "Leaf_Algal": {
        "name": "Đốm rong",
        "summary": "Lá có dấu hiệu nghi mắc bệnh đốm rong.",
        "guidance": "Theo dõi vùng đốm, giữ vườn thông thoáng và nhờ cán bộ nông nghiệp kiểm tra trước khi xử lý.",
    },
    "Leaf_Blight": {
        "name": "Cháy lá",
        "summary": "Lá có dấu hiệu nghi mắc bệnh cháy lá.",
        "guidance": "Kiểm tra độ ẩm, khả năng thoát nước và mức độ lan rộng trên các lá lân cận.",
    },
    "Leaf_Colletotrichum": {
        "name": "Thán thư",
        "summary": "Lá có dấu hiệu nghi mắc bệnh thán thư.",
        "guidance": "Cách ly lá bệnh nếu phù hợp và liên hệ người có chuyên môn để xác nhận biện pháp xử lý.",
    },
    "Leaf_Healthy": {
        "name": "Lá khỏe",
        "summary": "Mô hình chưa phát hiện dấu hiệu rõ của ba bệnh đang hỗ trợ.",
        "guidance": "Tiếp tục theo dõi cây; chụp lại nếu lá xuất hiện triệu chứng mới hoặc ảnh hiện tại chưa rõ.",
    },
}
