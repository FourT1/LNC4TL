# LNC4TL — Kế hoạch hoàn thiện engine và tri thức Tử Vi Đẩu Số

**Bản dự thảo để duyệt · 03/12/2026 · Mốc kiểm tra `0171710`**

Mục tiêu là đưa bốn khối trong PDF *Hệ Thống Kiến Thức Tử Vi Đẩu Số* vào đúng nơi sử dụng. Engine tính dữ liệu lá số và vận hạn có thể kiểm thử. Kho tri thức giải thích quy tắc, dị bản và cách luận. Đại Sư AI diễn giải theo dữ kiện đã nhận. Bản này chốt phạm vi, file dự kiến, luồng xử lý và điều kiện nghiệm thu từng đợt.

## 1. Phạm vi và kết quả cần đạt

| Khối theo PDF | Kết quả trong ứng dụng |
| --- | --- |
| 1. Dịch học và cấu trúc lá số | Hồ sơ sinh được diễn giải theo quy ước rõ ràng. Lá số trả Cung Thân, vị trí các vòng sao, dữ kiện Mệnh–Cục và Can Chi. AI tra được Ngũ hành, Nạp âm và các quan hệ đã duyệt. |
| 2. Sao và tinh hệ | Tra được 14 chính tinh, độ sáng, các bộ phụ tinh và các cách cục được kiểm chứng. Kết luận về cách cục truy được về cung, sao và điều kiện áp dụng. |
| 3. Tương tác cung và Tứ Hóa | Chọn được cung gốc để xem liên hệ, chuyển cung và truy đường Phi Hóa. Tách Tứ Hóa Sinh Niên, Phi Hóa theo can cung và Tự Hóa theo quy ước đã duyệt. |
| 4. Vận hạn, ứng kỳ và định giờ sinh | Tính riêng Đại Vận, Lưu Niên, Tiểu vận, Lưu Nguyệt, Lưu Nhật. Đưa được căn cứ trùng điệp theo thời gian. Có chế độ so sánh giờ sinh khả dĩ bằng mốc đã xảy ra. |

Phạm vi áp dụng cho lá số đầy đủ, luận tự động trên màn hình lá số và hội thoại Đại Sư AI. Tab Nhật Vận, So sánh cặp đôi, Trạch Cát và Thu Chi hiện dùng chung engine nên cần kiểm tra hồi quy. Tích hợp sâu các quy tắc mới vào điểm số của các tính năng này là quyết định riêng.

## 2. Kiến trúc và luồng dữ liệu

1. Hồ sơ cung cấp ngày sinh, chỉ số giờ và giới tính. Khi bổ sung giờ chính xác hoặc múi giờ, lớp lịch chuẩn hóa theo quy ước đã duyệt rồi mới truyền vào `iztro`.
2. `tuvi_engine.ts` là điểm vào cho việc lập lá số và lấy vận hạn. Mã phụ thuộc `iztro` nằm tại đây. Mô-đun trả dữ liệu TypeScript của ứng dụng, theo chỉ số cung nhất quán.
3. Mô-đun phân tích cung nhận lá số và cung gốc. Nó trả quan hệ cung, đường Tứ Hóa và các quy tắc cách cục khớp dữ liệu. Mô-đun vận hạn dùng các lớp đã tính để xét các khoảng thời gian được hỏi.
4. Lớp ngữ cảnh AI nhận chủ đề, khoảng thời gian, cung liên quan và dữ kiện từ engine. Kho tri thức chọn nội dung giải thích tương ứng. Cùng một cách biểu diễn dữ kiện được dùng cho chat và luận tự động.
5. Prompt giao cho AI nhiệm vụ diễn giải, hỏi dữ kiện còn thiếu khi cần và nêu giả định ảnh hưởng đến kết quả. Trường phái, phiên bản quy tắc và thời điểm tính được lưu cùng căn cứ liên quan để có thể đối chiếu.

Tiếp tục dùng `getNatalChart` và `getDailyHoroscope` cho các điểm gọi hiện có. Mở rộng dữ liệu theo hướng tương thích. Chỉ thêm điểm vào phân tích mới khi có luồng sử dụng cụ thể. Đưa các bảng tĩnh về `src/data/` và giữ phép tính thuần TypeScript trong `src/core/`.

## 3. Các lõi và engine cần cập nhật

### 3.1. Lõi lịch pháp, giờ sinh và Dịch học

**File dự kiến** `src/core/calendar_engine.ts`, `src/core/types.ts`, `src/data/rules_dictionary.json`. Chỉ mở rộng `src/core/auth.ts`, `src/data/profile_store.ts`, lớp lưu/đồng bộ hồ sơ và trường nhập ngày giờ theo phạm vi múi giờ được duyệt.

- Dùng chung cách chuẩn hóa ngày sinh dương lịch và ngày xem. Đưa ngày âm, cờ tháng nhuận, Tiết khí và Can Chi vào dữ kiện của lá số khi cần luận. Ghi rõ quy ước đổi năm, đổi ngày tại giờ Tý và cách an sao khi sinh trong tháng nhuận. Đợt đầu tái sử dụng hành vi hiện tại và ghi nhận quy ước thực tế của thư viện.
- Giữ chỉ số giờ 0–12 là đầu vào hợp lệ của hồ sơ cũ. Nếu hỗ trợ người sinh ngoài múi giờ mặc định, thêm giờ/phút và múi giờ IANA dưới dạng dữ kiện tùy chọn, kèm trạng thái độ chính xác. Bảo tồn ngày giờ gốc, xác định ngày và chỉ số giờ dùng để an sao theo quy ước được duyệt. Dữ liệu cũ thiếu giờ/phút vẫn lập lá số theo chỉ số đã lưu.
- Tái sử dụng bảng 60 Nạp âm và bảng tương sinh/tương khắc. Đối chiếu bảng tính chất 10 Can, 12 Chi và các quan hệ Tam hợp, Nhị hợp, Tam hội, Lục xung, Lục hại, Tương hình. Trạch Nhật tiếp tục dùng quan hệ tuổi–ngày theo quy ước của tính năng đó. Phân biệt Ngũ hành cục, Nạp âm năm sinh và Ngũ hành của sao/cung trong kiểu dữ liệu lẫn câu trả lời.
- Bổ sung tài liệu Vượng–Tướng–Hưu–Tù–Tử, phản sinh/phản khắc và Mệnh–Cục. Chỉ đưa vào phép tính các quan hệ có đủ dữ kiện và quy tắc được duyệt. Ghi rõ quy tắc dùng mùa hoặc tiết khí để xét vượng suy theo nguồn đã chọn.

**Nghiệm thu** gồm ca Tý sớm/Tý muộn, tháng nhuận, hai ngày kề Tết, ngày sinh không hợp lệ và hồ sơ cũ. Ca có múi giờ cần bao gồm đổi ngày và thời điểm đổi giờ mùa hè nếu múi giờ đó áp dụng. Kiểm tra cả dữ liệu đã chuẩn hóa và lá số sinh ra.

### 3.2. Lõi lập lá số và dữ liệu sao

**File dự kiến** `src/core/tuvi_engine.ts`, `src/core/types.ts`, `src/data/rules_dictionary.json`. `src/views/Tab4_FullChart.tsx` lấy thêm trường khi cần trình bày dữ kiện đã tính.

- Từ kết quả `iztro`, giữ `isBodyPalace`, các vị trí thuộc vòng Thái Tuế, vòng Bác Sĩ theo Lộc Tồn, Tràng Sinh và các vòng bổ sung cần dùng. Cung Thân, Thân chủ và Mệnh chủ là các trường riêng. Sao thuộc vòng và phụ tinh gốc giữ thông tin nguồn để tránh tính một tín hiệu hai lần.
- Giữ khóa sao ổn định cho tra cứu và đối chiếu kèm tên tiếng Việt để hiển thị. Lập bảng tên tương đương đã kiểm chứng cho các cặp chính tả như Thiên Hỷ/Thiên Hỉ, Thiên Diêu/Thiên Riêu, Tả Phù/Tả Phụ. Xác minh riêng trường hợp Đào Hoa/Hàm Trì và Thai Phụ/Đài Phụ theo nguồn trước khi gộp tên. Dùng cùng khóa khi tra mô tả sao, lọc ngữ cảnh và nhận diện Tứ Hóa.
- Với 14 chính tinh, lưu độ sáng theo vị trí đã an và tra metadata về Ngũ hành, Hóa khí, nghĩa nền theo nguồn. Kiểm kê độ phủ của Lục Cát, Lục Sát, các bộ Đào hoa, Quyền/Danh, Tài/Phúc, Hình/Ám/Cô và Tuần/Triệt. Ghi riêng mục thư viện đã an, app đã truyền, kho đã giải nghĩa và mục còn thiếu nguồn an sao.
- Tách mô tả bố cục Thiên Bàn/Địa Bàn và nguyên lý an sao vào kho tri thức. Xây phép kiểm tra cấu trúc dựa trên lá số đã tính, ví dụ vị trí Kình Dương và Đà La so với Lộc Tồn theo quy ước đang dùng.

**Nghiệm thu** gồm lá số đủ 12 cung và 14 chính tinh, một vị trí Cung Thân trên lá số hợp lệ, tên sao nhất quán qua các lớp và trường hợp Tứ Hóa rơi vào phụ tinh. Kiểm tra app vẫn đọc được dữ liệu trước khi bổ sung trường.

### 3.3. Engine quan hệ cung, cách cục và Tứ Hóa Phi Tinh

**File dự kiến** `src/core/tuvi_engine.ts`, `src/core/types.ts` và mô-đun thuần TS `src/core/tuvi_palace_analysis.ts` nếu cần chứa quy tắc phân tích. Gọi `iztro` qua điểm vào engine cho các phép thư viện đã hỗ trợ.

- Đầu vào là lá số, cung gốc và phiên bản quy tắc. Trả Bản cung, hai cung Tam hợp, Xung chiếu, hai Giáp cung và Nhị hợp. Vị trí tính theo chỉ số 12 cung và giữ Can Chi của cung thật. Phân biệt quan hệ vị trí với luận tác động của quan hệ đó.
- Lập Thái Cực tạo phép ánh xạ chức năng mới cho 12 cung quanh cung gốc, đồng thời giữ nhãn gốc để đối chiếu. Ca đối chiếu theo PDF dùng Phu Thê làm Mệnh tạm, Quan Lộc của người phối ngẫu tương ứng Phúc Đức gốc và Tài Bạch của họ tương ứng Thiên Di gốc.
- Phi Hóa trả từng đường gồm cung phát, Can cung phát, loại Hóa, sao nhận Hóa và cung nhận. Tái sử dụng phép tra của `iztro` và kiểm tra bằng ca mẫu trước khi thêm quy tắc. Tứ Hóa Sinh Niên dùng Can năm sinh và mang nguồn riêng. Các đường từ cùng cung phát vẫn giữ đủ Lộc, Quyền, Khoa, Kỵ khi có căn cứ xác định.
- Tự Hóa kiểm tra cung phát, cung nhận và đối cung theo từng quy tắc đã duyệt. Lưu điều kiện kích hoạt và phân loại ly tâm/hướng tâm cùng nguồn. Trường hợp dữ kiện hoặc quy tắc còn thiếu cần trả trạng thái để AI chỉ giải thích phần xác định được.
- Tạo luật nhận diện có điều kiện cho Tử Phủ Vũ Tướng Liêm, Sát Phá Tham, Cơ Nguyệt Đồng Lương, Cự Nhật, Vô Chính Diệu, đắc Tam Không và Sát tinh đắc địa. Mỗi luật chỉ rõ các sao, vị trí, độ sáng, điều kiện kèm theo và ngoại lệ. Giữ cách mượn sao đối cung hiện tại ở mức dữ kiện phụ trợ và nêu rõ sao mượn thuộc cung nào.

**Nghiệm thu** gồm phép xoay cung, ca Phi Hóa có cung phát khác cung nhận, ca Tự Hóa thuộc mỗi loại sau khi đã duyệt quy ước và ca thiếu điều kiện để nhận diện cách cục. Mỗi kết quả phải chỉ được cung và sao làm căn cứ.

### 3.4. Engine vận hạn và ứng kỳ

**File dự kiến** `src/core/tuvi_engine.ts`, `src/core/types.ts`, `src/core/ai/tuvi_context_engine.ts`. Tách phần tìm điểm trùng điệp sang `src/core/tuvi_timing.ts` khi pha ứng kỳ có điểm gọi và dữ kiện kiểm thử.

- Ánh xạ Đại Vận, Tiểu vận và Lưu Niên từ các trường riêng decadal, age và yearly của `iztro`. Dùng khoảng tuổi và cung Đại Vận từ kết quả tại mốc xem, kèm tuổi mụ theo cùng quy ước. Kiểm tra chiều thuận/nghịch theo Âm Dương Nam Nữ trên bộ ca đã duyệt. Tiểu vận giữ riêng với cung lưu theo năm.
- Biểu diễn riêng từng lớp thời gian trong dữ liệu. Tiên Thiên là lớp gốc. Đại Vận (10 năm), Lưu Niên, Lưu Nguyệt và Lưu Nhật là các lớp động. Tiểu vận có vai trò đối chiếu riêng trong năm. Mỗi lớp mang mốc tính, cung chủ, Can Chi, danh sách Hóa và sao Lưu đã có dữ liệu.
- Bổ sung dữ kiện Lưu Thái Tuế, Lưu Lộc Tồn/Kình/Đà/Mã, Lưu Khốc/Hư và Lưu Tang/Hổ. Kiểm kê tên thư viện trả về, cấu trúc sao lưu theo lớp và vòng năm. Ví dụ, Tang Môn/Bạch Hổ nằm trong vòng năm ở ca mẫu, còn danh sách sao Lưu hiện tại có tên rút gọn như Lưu Lộc, Lưu Dương, Lưu Đà và Lưu Mã. Các sao thư viện chưa an phải có quy tắc và ca đối chiếu trước khi bổ sung.
- Hiểu đúng mốc câu hỏi. Ngày cụ thể dùng đúng ngày đó và phân biệt với ngày đang mở trên màn hình. Khoảng tháng ghi rõ dương hay âm, xử lý giao tháng âm và tháng nhuận. Nếu tóm tắt theo tháng dương, lấy các đoạn thuộc những tháng âm thực sự giao nhau hoặc nêu rõ mốc nào được dùng để lấy mẫu.
- Khi tìm ứng kỳ, xuất danh sách khoảng thời gian với căn cứ có thể truy lại. Mỗi tín hiệu ghi cung, sao, Tứ Hóa, tầng và khoảng hiệu lực. Tách tín hiệu hỗ trợ và cản trở để AI diễn giải mức độ, nhất là khi tín hiệu trái chiều. Giai đoạn đầu dùng quy tắc đã duyệt và ví dụ dương tính/âm tính trước khi cân nhắc chấm điểm.

**Nghiệm thu** gồm ca Tiểu vận khác Lưu Niên, ngày trước/sau đổi năm, tháng dương cắt qua hai tháng âm, ngày được hỏi khác ngày đang xem, ca có hai lớp trùng và ca tín hiệu trái chiều. Kiểm tra lại khi đổi giới tính, ngày/giờ sinh, mốc xem, quy ước hoặc phiên bản dữ liệu.

### 3.5. Engine đối chiếu giờ sinh

**File dự kiến** `src/core/tuvi_birth_time.ts` khi đã duyệt phương pháp. Tái sử dụng engine lập lá số và vận hạn cho từng giờ ứng viên. `src/core/ai/tuvi_context_engine.ts` đưa kết quả đối chiếu vào hội thoại khi người dùng hỏi định giờ sinh.

- Đầu vào gồm ngày sinh, phạm vi giờ khả dĩ, thông tin độ chính xác, nơi/múi giờ nếu cần và mốc sự kiện do người dùng cung cấp. Mỗi mốc giữ loại sự kiện, khoảng thời gian và độ chắc của thời điểm.
- Lập lá số cho các giờ ứng viên. So cùng một tập mốc như công việc, thi cử, tình cảm và biến cố đã xảy ra. Hình dáng và tính cách chỉ dùng theo phương pháp đã duyệt và ghi rõ mức căn cứ. Trả điểm khớp, mốc bác bỏ, lý do và trường hợp đồng hạng hoặc thiếu dữ kiện.
- Hội thoại hỏi thêm mốc giúp phân biệt ứng viên khi cần. Hồ sơ chỉ cập nhật giờ sinh khi người dùng chọn và xác nhận kết quả. Chạy thử trên hồ sơ giả lập trước khi dùng các ca đối chiếu thực tế đã được phép sử dụng.

**Nghiệm thu** gồm ca hai khung giờ liền nhau, ca qua ranh giờ Tý, ca mốc chỉ biết tháng hoặc năm và ca các mốc mâu thuẫn. Cùng một dữ liệu và phiên bản quy tắc cho cùng kết quả.

## 4. Kho tri thức và ngữ cảnh chạy trong ứng dụng

**File dự kiến** `src/core/ai/tuvi_knowledge_base.ts`, `src/core/ai/tuvi_context_engine.ts`, `src/core/ai/master_tuvi_prompts.ts`, `src/core/ai/gateway_config.ts`. Đặt nội dung tra cứu dài theo chủ đề trong `src/data/tuvi/` khi cần tách khỏi bộ chọn hiện tại.

| Phần | Thay đổi cần thực hiện |
| --- | --- |
| Nội dung tra cứu | Bổ sung bốn khối theo PDF. Mỗi mục có tên, từ đồng nghĩa, điều kiện áp dụng, ví dụ, nguồn và thông tin trường phái. Các mục về dịch tượng hiện đại gắn sao/tổ hợp với nhiều bối cảnh nghề nghiệp và giải thích điều kiện diễn giải. |
| Bộ chọn tri thức | Ưu tiên thuật ngữ kỹ thuật trong câu hỏi hiện tại, chẳng hạn Phi cung Tứ Hóa, Lập Thái Cực, Tự Hóa hoặc định giờ sinh. Chuẩn hóa dấu và từ đồng nghĩa. Dùng ngữ cảnh cũ để bổ sung ý còn thiếu và xếp đoạn theo liên quan trong dung lượng cho phép. |
| Dữ liệu ngữ cảnh | Truyền các cung đã chọn, lý do chọn cung, mốc tra, lớp vận, sao và đường Hóa theo cùng cấu trúc. Kiểm tra tên sao trước khi lọc. Khi người dùng hỏi một sao cụ thể, giữ sao đó nếu xuất hiện trên lá số kể cả khi sao nằm ngoài danh sách tạp diệu ưu tiên. |
| Chat và luận tự động | Dùng chung cấu trúc dữ kiện và cùng chỉ dẫn về cách viện dẫn sao/cung. Chat theo chủ đề và lịch sử hội thoại. Luận tự động dùng bộ chủ đề tổng quan cố định để chọn tri thức. Kiểm tra phần hướng dẫn bắt buộc khi người dùng đã tùy chỉnh persona. |
| Bộ nhớ đệm | Kiểm tra khóa cache lá số, ngữ cảnh năm, hồ sơ gia đình và kết quả AI. Khóa mới phản ánh những đầu vào làm thay đổi kết quả, như giới tính, ngày/giờ, mốc xem và phiên bản quy tắc. Tái sử dụng dữ liệu đã tính khi cùng đầu vào và giữ lịch sử hội thoại cũ đọc được. |

Chạy ca tra cứu có dấu và không dấu. Kiểm thử các câu “Phi cung Tứ Hóa là gì?”, “Lập Thái Cực từ cung Phu Thê”, “Tự Hóa hướng tâm khác ly tâm thế nào?”, “Tiểu vận năm 2026 ở cung nào?” và “Tôi không chắc giờ sinh, có thể đối chiếu từ các mốc đã qua không?”. Kiểm tra payload gửi đi chứa đúng đoạn tri thức, dữ kiện lá số và phạm vi thời gian. Kiểm tra riêng câu hỏi chỉ cần giải thích lý thuyết và câu hỏi yêu cầu luận lá số cá nhân.

## 5. Ba skill cần cập nhật

| Skill | Nội dung cập nhật | Điểm áp dụng trong app |
| --- | --- | --- |
| [master-tuvi-knowledge](../.agents/skills/master-tuvi-knowledge/SKILL.md) | Tổ chức mục lục theo bốn khối PDF. Thêm cách tra quy tắc, nguồn, trường phái và dị bản. Bổ sung chỉ dẫn đọc đường Hóa và đánh giá ứng kỳ. Giữ các nhóm phong thủy và đối chiếu gia đình ở vị trí phù hợp. | Nội dung được duyệt dùng làm nguồn cho `tuvi_knowledge_base.ts` và dữ liệu tra cứu trong app. Skill trỏ về mục dữ liệu chuẩn để hạn chế hai bản nội dung lệch nhau. |
| [master-tuvi-ai](../.agents/skills/master-tuvi-ai/SKILL.md) | Giữ giọng văn và bố cục ba phần cho bài luận đầy đủ. Câu hỏi lý thuyết trả thẳng thuật ngữ. Câu hỏi lá số cá nhân nêu cung, sao và tầng thời gian làm căn cứ. Thêm mẫu đối thoại cho Phi Hóa, ứng kỳ có tín hiệu trái chiều và người chưa chắc giờ sinh. | Phản ánh vào persona trong `gateway_config.ts` và mẫu yêu cầu trong `master_tuvi_prompts.ts`. Kiểm tra cả chat, luận tự động và persona đã tùy chỉnh. |
| [master-tuvi-guardrails](../.agents/skills/master-tuvi-guardrails/SKILL.md) | Sửa mục hiện khuyên tránh nói “chưa có dữ liệu”. Với biến số chưa có, nêu rõ điều cần biết hoặc lý do chỉ luận được một phần. Thêm yêu cầu phân biệt lá số gốc/lưu, Tiểu vận/Lưu Niên, dữ kiện tính được/diễn giải và kết quả/phỏng đoán giờ sinh. Xác nhận viết tắt khi chúng làm đổi người, cung hoặc thời điểm. | Đưa quy tắc bắt buộc vào phần hướng dẫn dùng chung để chế độ tự động và chat xử lý giống nhau. Lịch sử trò chuyện và dữ liệu hồ sơ được đọc như dữ kiện của phiên. |

Các file skill phục vụ hướng dẫn xây dựng và bảo trì. Hành vi người dùng thấy phụ thuộc vào nội dung thực tế được nạp qua kho và prompt khi ứng dụng chạy. Trong mỗi đợt chỉ cập nhật những phần skill có dữ liệu hoặc quy tắc đã được nghiệm thu cho đợt đó.

## 6. Thứ tự triển khai đề xuất

| Đợt | Phạm vi | Điều kiện nghiệm thu |
| --- | --- | --- |
| **1. Sửa dữ kiện chắc chắn** | Giữ Cung Thân và các vòng sao đã có, chuẩn hóa tên sao, tách Tiểu vận khỏi Lưu Niên, dùng đúng ngày xem. Kiểm tra điểm gọi cũ và ngữ cảnh AI. | Bộ lá số mẫu khớp dữ kiện thư viện. Dữ kiện mới hiện đúng trong payload. Các luồng hiện có chạy được với hồ sơ cũ. |
| **2. Đồng bộ kho tri thức và skills** | Dịch học, lịch pháp, sao và tinh hệ, quan hệ cung, vận hạn và ví dụ dịch tượng. Nâng bộ chọn theo chủ đề. Phản ánh quy tắc diễn giải và xử lý thiếu dữ liệu vào chat và luận tự động. | Các truy vấn thuộc bốn khối lấy đúng nội dung. Nội dung thuộc phương pháp đang chờ duyệt được ghi nhận là mục tham chiếu, chưa gán kết luận cá nhân. |
| **3. Luận cung và Phi Hóa** | Tam Phương Tứ Chính, Giáp cung, Nhị hợp, Lập Thái Cực, Phi Hóa theo can cung. Sau khi chốt nguồn thì bổ sung Tự Hóa và các cách cục có ca mẫu. | Mỗi kết luận truy được về cung, sao, điều kiện và phiên bản quy tắc. Có ca đối chiếu đúng và ca gần đúng nhưng thiếu điều kiện. |
| **4. Vận hạn và ứng kỳ** | Hoàn thiện sao Lưu còn thiếu, xử lý mốc âm/dương, đưa trùng điệp nhiều tầng vào truy vấn một khoảng thời gian. | Mốc trả về khớp lịch và có căn cứ theo từng tầng. Phần báo cáo phản ánh xung đột giữa các tín hiệu. |
| **5. Hiệu chỉnh giờ sinh và đối chiếu sự kiện** | Bổ sung dữ kiện giờ/phút và múi giờ nếu được duyệt. So sánh ứng viên giờ sinh và cung cấp luồng xác nhận. | Hồ sơ cũ đọc được, hồ sơ mới giữ đầu vào gốc và các ca định giờ có thể giải thích, kể cả khi đồng hạng. |

Các mục về Dịch học và tri thức có thể chuẩn bị cùng đợt 1. Phi Hóa tính được từ dữ liệu hiện có được đưa vào đợt 3 sau khi ổn định khóa sao và chỉ số cung. Khả năng giải thích thuật ngữ trong đợt 2 có thể bàn giao sớm và ghi rõ phạm vi.

## 7. Các quyết định cần ghi khi duyệt

- Chọn nguồn và dị bản ưu tiên cho bảng Tứ Hóa, độ sáng, Nhị hợp, Tự Hóa, cách cục và sao Lưu. Đề xuất giữ cấu hình an sao hiện tại làm mốc tương thích, thêm quy tắc có nguồn và ca mẫu trước khi kích hoạt.
- Chốt quy ước Việt hóa lịch pháp quanh tiết khí, giao thừa, tháng nhuận và Tý muộn. Chọn phạm vi hỗ trợ người sinh ngoài Việt Nam và có cần giờ mặt trời địa phương hay không.
- Chốt bộ lá số và mốc sự kiện làm chuẩn, cùng phương pháp đánh giá ca định giờ sinh. PDF là danh mục năng lực. Những phần PDF chỉ nêu tên cần nguồn chi tiết hơn để mã hóa quy tắc.
- Chốt phạm vi đợt đầu. Đề xuất duyệt đợt 1 với các lỗi đã có ca tái hiện, sau đó duyệt nguồn quy tắc theo từng nhóm chức năng.

## 8. Kiểm tra và bàn giao sau khi triển khai

- Kiểm tra qua đúng các điểm vào mà Tab Lá số, Nhật Vận, Cặp đôi, Trạch Cát, Thu Chi và AI đang dùng. Dùng ca dữ liệu tổng hợp cho các kiểm thử hồi quy.
- Phân biệt ba lớp kiểm chứng gồm dữ liệu engine tính được, ngữ cảnh thật gửi cho AI và câu trả lời AI qua gateway. Với lỗi sai sao/cung, xác định lớp phát sinh trước khi sửa.
- Trước khi ghi các file đang có thay đổi cục bộ, đối chiếu lại bằng `git diff`. Các file đã thấy trong đợt rà soát gồm `master_tuvi_prompts.ts`, `gateway_config.ts`, `gateway_transport.ts` và `types.ts`. `tuvi_context_engine.ts`, `tuvi_knowledge_base.ts` cùng ba skill Tử Vi hiện chưa được Git theo dõi.
- Với các đợt sửa `src/`, chạy theo thứ tự `npx tsc --noEmit -p tsconfig.json`, `npm run build`, build Tauri và bộ cài NSIS, rồi mở bản release và xác nhận cửa sổ Lưu Nhật Các. Dùng `scripts/build-app.ps1` theo quy ước dự án. Khi bàn giao ghi SHA, file đã sửa, file còn dở, đường dẫn EXE, bộ cài và giờ build.

**Ghi chú duyệt**. Có thể ghi nhận xét trực tiếp vào từng mục. Triển khai tiếp sau khi chốt đợt và quy ước liên quan.
