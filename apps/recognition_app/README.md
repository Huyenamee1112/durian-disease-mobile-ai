# Recognition App

Ứng dụng web mobile-first nhận diện bệnh lá sầu riêng bằng Flask và PyTorch.

## Mục tiêu

- Nhận ảnh từ camera hoặc thư viện ảnh trên điện thoại.
- Chạy DINOv2 hoặc MobileNetV2 trên Flask backend.
- Hiển thị bệnh dự đoán, độ tin cậy và khuyến nghị xử lý.
- Kết nối AI Agent để giải thích kết quả và hỗ trợ hỏi đáp.
- Đọc kết quả bằng Web Speech API và lưu lịch sử gần đây trên trình duyệt.

## Thư mục

- `app.py`: Flask routes.
- `model_service.py`: tiền xử lý và PyTorch inference.
- `agent_service.py`: gọi LLM qua backend hoặc trả lời fallback cục bộ.
- `history_service.py`: lưu lịch sử lên bảng Supabase riêng nếu được cấu hình.
- `templates/`, `static/`: giao diện mobile-first.

## Chạy local

```bash
cd apps/recognition_app
MODEL_BACKEND=dinov2 ../../.venv/bin/python app.py
```

Mở `http://127.0.0.1:5001`. Dùng `MODEL_BACKEND=mobilenetv2` để chạy mô hình nhẹ hơn.

AI Agent trực tuyến dùng ba biến môi trường `AI_AGENT_BASE_URL`, `AI_AGENT_API_KEY`,
`AI_AGENT_MODEL`. Khi chưa cấu hình, endpoint sử dụng câu trả lời fallback an toàn.

Để lưu lịch sử Supabase, chạy `schema.sql` rồi cấu hình `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_HISTORY_TABLE=diagnosis_history` và tạo bucket riêng
`durian-diagnosis` (hoặc đặt `SUPABASE_DIAGNOSIS_BUCKET`) trên server.
Không đưa service-role key hoặc khóa LLM xuống JavaScript.


## Điều hướng và dữ liệu trên thiết bị

- Chẩn đoán: chụp/chọn ảnh, nhận diện và nghe kết quả.
- Bệnh: tìm kiếm bốn nhóm kết quả, mở từng mục để xem hướng dẫn quan sát.
- Lịch sử: lưu tối đa 20 kết quả mới với ảnh JPEG thu nhỏ và chi tiết dự đoán;
  mở lại, xóa từng bản ghi hoặc xóa tất cả sau xác nhận. Trang chủ hiện ba lần gần nhất.
  Bản ghi cũ thiếu chi tiết vẫn hiển thị tóm tắt.
- Kiến thức: hướng dẫn chụp ảnh, hiểu độ tin cậy và theo dõi triệu chứng, kèm nguồn tham khảo.
- Cài đặt (bánh răng trên đầu trang): chọn giọng tiếng Việt do thiết bị cung cấp,
  tốc độ đọc và tự đọc sau nhận diện (bật mặc định, có thể tắt). Không cần Google Cloud TTS.

Lịch sử dùng khóa localStorage `durianHistory`, cài đặt dùng `durianSettings`.
Dữ liệu này thuộc trình duyệt/nguồn truy cập hiện tại, không tự đồng bộ giữa thiết bị.
Xóa dữ liệu trình duyệt sẽ mất lịch sử; khi hết dung lượng, ứng dụng báo không lưu được.
Giọng đọc phụ thuộc hệ điều hành; tự đọc có thể bị trình duyệt chặn cho tới khi người dùng tương tác.

Kiểm tra thủ công trên điện thoại: chuyển bốn tab và Cài đặt; tìm bệnh không có kết quả;
nhận diện rồi mở lại lịch sử; xóa/hủy xóa; tải lại trang để kiểm tra lưu cài đặt;
nghe thử và đọc kết quả; kiểm tra khi thiết bị chưa có giọng tiếng Việt.

### Bài đọc chọn lọc

Danh mục tại `static/articles.js` gồm 6 tài liệu từ khuyến nông, tạp chí VAAS và UC IPM,
được kiểm tra ngày 24/10/2026. Mỗi mục có nguồn, tóm tắt biên tập, liên kết HTTPS,
chủ đề, loại tài liệu và ngày xuất bản khi đã xác minh. Danh mục được chọn thủ công,
không tự cập nhật tin tức. Không sao chép ảnh hay toàn văn từ nguồn bên ngoài.

Mục Kiến thức hỗ trợ tìm theo tên/nội dung/nguồn và lọc chủ đề. Kết quả nhận diện
gợi ý tối đa hai tài liệu theo tên lớp; đây là bài tham khảo, không phải bằng chứng
xác nhận chẩn đoán. Khi thêm tài liệu, cập nhật số lượng trên tiêu đề thư viện và
kiểm tra lại URL, phạm vi áp dụng, ngày đăng trước khi xuất bản.


### Cài đặt trên máy mới

Cài Python 3.12, tạo môi trường ảo và cài các thư viện:

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r apps/recognition_app/requirements-torch.txt
```

Trọng số mô hình và dữ liệu huấn luyện không được đưa lên Git. Cần đặt checkpoint
tin cậy đúng đường dẫn trước khi nhận diện:

- DINOv2: `ai/models/dinov2/field_balanced110_unfreeze2/dinov2_vits14_field_4class_best.pth`.
- MobileNetV2: `ai/models/mobilenetv2/supabase_4class_20261003_balanced110/mobilenetv2_supabase_4class_best.pth`.

DINOv2 dùng `torch.hub` để nạp mã backbone từ `facebookresearch/dinov2` ở lần đầu,
cần kết nối mạng hoặc đặt `DINOV2_HUB_REPO` phù hợp với bộ nhớ đệm đã chuẩn bị.
Giao diện có thể mở khi chưa có checkpoint nhưng chức năng nhận diện cần mô hình.


## Giọng Google tiếng Việt bằng gTTS

Giống cách đọc tiếng Việt trong CoffeeAgent: dùng gTTS với lang="vi", slow=False,
dọn Markdown và ký hiệu trước khi đọc. Chỉ dự án sầu riêng được sửa.
Đây là giọng Google Translate qua thư viện gTTS, không phải Google Cloud
Text-to-Speech/Neural2. Không cần API key, thẻ hoặc Billing.

### Cài và chạy

Tại thư mục gốc dự án:

```bash
.venv/bin/python -m pip install -r apps/recognition_app/requirements-torch.txt
cd apps/recognition_app
PORT=5002 MODEL_BACKEND=dinov2 ../../.venv/bin/python app.py
```

Cài đặt trong app: Nguồn giọng đọc → Google · Tiếng Việt (gTTS), hoặc chọn
Giọng thiết bị. Lựa chọn FPT cũ tự chuyển sang gTTS; lựa chọn Giọng thiết bị và
tùy chọn tự đọc của người dùng vẫn được giữ. gTTS không có danh sách giọng
Bắc/Trung/Nam như FPT. Tốc độ được điều khiển khi phát MP3 bằng playbackRate.

### Luồng demo và bộ nhớ đệm

- POST /api/predict chỉ nhận diện; không gọi TTS. Giao diện hiện kết quả trước,
  sau đó gửi POST /api/tts độc lập và lưu lịch sử; không chờ giọng đọc mới hiện kết quả.
- POST /api/tts nhận text (3–2000 ký tự), trả audio_url cùng cached.
  Backend tạo MP3 trước khi trả URL, không có vòng polling URL bên ngoài.
- GET /api/tts/audio/<sha256>.mp3 phát MP3 từ cache cùng nguồn với ứng dụng.
- MP3 được lưu ở apps/recognition_app/instance/tts_audio/, tên hash theo nội dung
  đã dọn + phiên bản giọng. Cache tối đa 128 MP3, 7 ngày; dọn khi tạo file mới.
  Thư mục instance đã bị Git ignore. Nội dung trùng dùng lại MP3 sau cả restart
  server; khi cache hết hạn/bị dọn, nhấn Nghe sẽ tạo lại.
- Ghi file tạm rồi đổi tên nguyên tử; file tạo dở không được phục vụ.
  Trong một process, yêu cầu trùng chờ cùng kết quả; tối đa 2 lượt tạo đồng thời.
  Nhiều worker có thể vẫn tạo trùng vì chưa dùng cache/khóa phân tán.
- Timeout mỗi kết nối/đọc mạng: 4/8 giây. Backend kiểm tra ngân sách 25 giây
  giữa các chunk; một request mạng đang chờ có thể vượt ngân sách thêm tới timeout
  mạng. Frontend chờ tối đa 40 giây cho yêu cầu/khởi phát âm thanh, tải MP3 tối đa
  15 giây. Khi lỗi/hết thời gian, thông báo và dùng giọng thiết bị nếu hỗ trợ.
- Nghe/Dừng và chuyển tab hủy request/chờ phát phía trình duyệt, không phát trễ
  hoặc chồng giọng. Backend có thể tiếp tục hoàn thành và lưu cache request đã nhận.
- Khi trình duyệt chặn autoplay, giữ MP3 sẵn sàng và hiện thanh phát để bấm ▶;
  không tự chuyển sang giọng thiết bị trong trường hợp này.

### Chuẩn bị buổi báo cáo

1. Có Internet khi tạo nội dung mới; nghe thử trước trên đúng điện thoại/trình duyệt.
2. Chạy nhận diện và nghe trước các kết quả dự định demo để tạo cache.
3. Thử Nghe lại, Dừng, đổi tab trong lúc đang tạo, chế độ mất mạng và autoplay.
4. Giữ giọng thiết bị làm dự phòng. MP3 đã có trên backend vẫn phát được khi backend
   truy cập được và cache còn tồn tại; mất kết nối điện thoại–backend thì phải dùng
   giọng thiết bị.

gTTS phụ thuộc dịch vụ bên ngoài, có thể chậm hoặc giới hạn truy cập; không đảm bảo
chất lượng/dịch vụ như Google Cloud. Không cần đăng ký Billing nhưng cũng không
có cam kết hạn mức hay SLA. Xem https://gtts.readthedocs.io/en/latest/module.html.

### Kiểm tra

```bash
cd apps/recognition_app
../../.venv/bin/python -m unittest test_app.py test_tts.py
```

Chạy kiểm tra frontend từ thư mục gốc:

```bash
node --test apps/recognition_app/test_speech.cjs
```

Backend kiểm tra input, đọc tiếng Việt, cache bền vững, lỗi mạng, ghi nguyên tử,
đồng thời, dọn cache và nhận diện không phụ thuộc TTS. Các test này mock dịch vụ
bên ngoài; cần nghe thử online riêng trước demo.

## Hướng dẫn xử lý có nguồn

Catalog knowledge_base/care_guides.json và care_service.py cung cấp hướng dẫn
biên tập cho bốn lớp, dùng chung ở kết quả nhận diện và Tra cứu bệnh.
Mỗi bước có tham chiếu nguồn; phần Nguồn tham khảo ghi cơ quan, mục/trang và ngày
đối chiếu. Các bước chụp ảnh/ghi nhận diễn biến là gợi ý của app, gắn nhãn riêng.
Xem knowledge_base/SOURCES.md để kiểm tra phạm vi nguồn và nguyên tắc biên tập.

POST /api/predict bổ sung care_guide, speech_guidance và cập nhật guidance.
Độ tin cậy thấp hoặc nhãn không xác định chỉ nhận hướng dẫn kiểm tra lại.
Nhãn Cháy lá không suy ra tác nhân hoặc thuốc từ ảnh.
Hướng dẫn không có đơn thuốc, liều hay cam kết khỏi bệnh.

Lịch sử mới giữ bản hướng dẫn và nguồn tại thời điểm nhận diện. Bản ghi cũ thiếu
hướng dẫn dùng catalog hiện tại theo label; bản ghi không có label dùng hướng dẫn
xác nhận lại. gTTS chỉ đọc tóm tắt và lưu ý, không đọc danh sách URL.
Đây là catalog chọn lọc, không phải RAG/Agent tự tra tài liệu hoặc nguồn tự cập nhật.

Kiểm tra backend: chạy python -m unittest test_app.py test_tts.py test_care.py
trong apps/recognition_app bằng Python của .venv.

Trong tab Bệnh, mở từng thẻ để xem hình dạng/màu sắc, vị trí/diễn biến, điểm dễ nhầm và hướng xử lý. Tìm kiếm bao gồm mô tả hình dạng vết bệnh; các nhận xét kiểm tra lá khỏe là gợi ý quan sát của ứng dụng.

### Trợ lý Gemini

Thêm vào `.env` ở thư mục gốc dự án (đã được Git bỏ qua), hoặc `apps/recognition_app/.env`:

```dotenv
GEMINI_API_KEY=dan_khoa_cua_ban_o_day
GEMINI_MODEL=gemini-3.1-flash-lite
```

Khởi động lại backend. Mở **Trợ lý AI**, hỏi về chăm sóc cây hoặc kết quả nhận diện.
Chat giữ tối đa 6 cặp hỏi đáp trong bộ nhớ trang, không lưu hội thoại vào lịch sử trình duyệt.
**Cuộc trò chuyện mới** xóa ngữ cảnh chat và lấy kết quả nhận diện mới nhất.
Nút **Nghe trả lời** đọc tối đa 2.000 ký tự bằng hệ thống gTTS/giọng thiết bị hiện có.
Khóa chỉ dùng ở backend; không gửi khóa qua chat, không commit `.env`.
Câu hỏi, hội thoại và ngữ cảnh bệnh được gửi tới Google; không gửi ảnh hoặc thông tin cá nhân trong lịch sử nhận diện.
Nguồn dưới câu trả lời lấy từ tài liệu đã biên tập của ứng dụng khi được trích dẫn; chưa có tìm kiếm web trực tiếp.
Khi thiếu khóa, hết quota, lỗi quyền hoặc mất mạng, app báo rõ và giữ câu hỏi để gửi lại.
Không tự động chuyển sang dịch vụ trả phí. Hạn mức và chi phí phụ thuộc dự án Google được cấu hình.
API dùng [generateContent chính thức](https://ai.google.dev/api/generate-content).

### Khung chụp và xác nhận ảnh

Camera web có khung lá mờ đổi ngang/dọc; chỉ ảnh từ video được lưu, không có đường viền.
Camera trực tiếp cần HTTPS hoặc localhost và quyền camera. Nếu không khả dụng, app mở bộ chụp/chọn ảnh của thiết bị; khung web không thể phủ lên camera gốc điện thoại.
Cả ảnh chụp và tải lên phải mở được trong trình duyệt, sau đó người dùng kiểm tra lá rõ, đúng chiều quan sát và trọn trong ảnh rồi đánh dấu xác nhận mới bật Nhận diện.
Có nút xoay trái/phải 90°; file thực tế được xoay trước khi gửi model. Mỗi lần đổi/xoay ảnh cần xác nhận lại.
Đây là kiểm tra thủ công, chưa tự phát hiện lá/độ mờ/hướng lá. Không chặn ảnh ngang theo tỷ lệ rộng/cao.
Luồng API nhận diện không thay đổi; bước xác nhận áp dụng tại giao diện web.
Kiểm thử: `node --test apps/recognition_app/test_capture.cjs apps/recognition_app/test_speech.cjs`.

### Trang chào nhập tên (không cần tài khoản)

Trang `/` yêu cầu nhập tên/biệt danh (1–100 ký tự), rồi chuyển tới `/app`. Có liên kết Đổi tên trong app. Tên được giữ trong phiên trình duyệt và gắn với kết quả/lịch sử nhận diện; đây là tên tự khai, không xác thực danh tính. Cấu hình `FLASK_SECRET_KEY` cố định để giữ phiên qua lần khởi động lại; nếu bỏ trống, app tạo và giữ khóa trong `instance/session_secret.key` (được bỏ qua bởi Git). Để lưu tên trên Supabase hiện có, chạy câu `alter table ... add column ... user_name` trong `schema.sql` trước khi sử dụng. Chưa chạy thay đổi schema trên dịch vụ từ bước sửa mã này.

### Bộ lọc ảnh của app thu thập

`image_quality.py` được tái sử dụng từ app thu thập, chạy mặc định trước model bệnh: ảnh nhỏ hơn 224px ở cạnh ngắn (kích thước đầu vào của model; đổi bằng `IMAGE_MIN_SIDE`, app thu thập vẫn giữ 480px cho dữ liệu huấn luyện), quá tối/chói, ít chi tiết hoặc không đạt quy tắc màu lá/da/bầu trời bị từ chối HTTP422 và không lưu lịch sử. Bộ lọc hoàn toàn cục bộ, không dùng Gemini. Đây là heuristic, có thể bỏ sót đồ vật màu xanh hoặc loại nhầm lá bệnh ít xanh; không xác thực loài. Bộ lọc nhị phân ở `leaf_filter.py` vẫn chỉ chạy nếu có LEAF_FILTER_CHECKPOINT; chưa có checkpoint huấn luyện nên hiện chưa bật. Không thay đổi kết quả thí nghiệm lịch sử.

### Mã khách và mã phiên tự động

Tên là thông tin khách tự nhập. App tạo UUID `visitor_id` theo hồ sơ trình duyệt, lưu trong cookie có chữ ký, HttpOnly, SameSite=Lax, hạn một năm. Không dùng tên để nhận dạng và không định danh thiết bị vật lý. Mỗi lần gửi tên hợp lệ qua trang chào tạo UUID `usage_session_id` mới; các lần nhận diện tiếp theo trong phiên dùng chung mã đó. Hết phiên trình duyệt và vào lại tạo phiên mới; trình duyệt có thể khôi phục cookie phiên khi khôi phục cửa sổ. Đổi trình duyệt, xóa cookie hoặc cookie hết hạn tạo khách mới. Các tab cùng hồ sơ trình duyệt chia sẻ phiên; đây không phải cơ chế xác thực/phân quyền.

Kết quả API và lịch sử local giữ hai mã này; lịch sử 20 lần vẫn chung theo trình duyệt, chưa tách danh sách theo phiên. Supabase cần chạy các câu lệnh thêm cột/index trong `schema.sql` để lưu mã; chưa thực thi migration trên dịch vụ. Đặt FLASK_SECRET_KEY cố định khi triển khai nhiều tiến trình/máy chủ; khóa local dự phòng không đưa vào Git và phải giữ qua lần khởi động lại. Gemini vẫn chỉ dùng trong trợ lý AI.

## Deploy Vercel (backend cho app Android)

Giống app thu thập: import repository trên Vercel, chọn

- Root Directory: `apps/recognition_app`
- Framework Preset: `Other` (Vercel tự nhận Flask qua biến `app` trong `app.py`)
- Build/Output Command: để trống; Install Command: `pip install -r requirements.txt`

Vercel không chứa được PyTorch, nên `requirements.txt` chỉ gồm thư viện nhẹ và nhận diện chạy
bằng **MobileNetV2 dạng ONNX** (`models/mobilenetv2_4class.onnx`, export từ checkpoint `.pth`
gốc; đã đối chiếu 68 ảnh test: trùng nhãn 68/68, độ chính xác 86.76% như bản PyTorch). DINOv2 không chạy trên Vercel.
Máy cá nhân vẫn dùng PyTorch: `pip install -r requirements-torch.txt`.

Biến môi trường trên Vercel:

| Biến | Giá trị |
|---|---|
| `FLASK_SECRET_KEY` | **Bắt buộc**, chuỗi ngẫu nhiên ≥ 32 ký tự (`python3 -c 'import secrets;print(secrets.token_hex(32))'`) |
| `MODEL_BACKEND` | `mobilenetv2` |
| `SESSION_COOKIE_SECURE` | `1` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Cho Trợ lý AI (tùy chọn) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Lưu lịch sử (tùy chọn) |

Sau khi deploy, mở `https://<project>.vercel.app/api/health` phải thấy `"ok": true` và
`"available_models": ["mobilenetv2"]`. Dùng URL này cho `EXPO_PUBLIC_API_BASE_URL` của app mobile.

Giới hạn Vercel: request tối đa 4.5 MB (app mobile tự thu nhỏ ảnh về cạnh dài 1600 px trước khi gửi);
lần gọi đầu sau một thời gian nghỉ có thể chậm vài giây do khởi động lạnh. Nếu muốn đổi checkpoint,
chạy lại `ai/scripts/export_mobilenet_onnx.py` rồi `vercel deploy --prod` từ thư mục này. File `.onnx` không nằm trên GitHub (repo công khai), nên phải deploy bằng Vercel CLI từ máy có file model, không dùng auto-deploy từ Git.
