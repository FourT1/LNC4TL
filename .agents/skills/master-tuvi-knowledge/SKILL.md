---
name: master-tuvi-knowledge
description: Khung tri thức Tử Vi Đẩu Số (Nam phái Tam Hợp kết hợp Bắc phái Tứ Hóa) và Phong Thủy cải vận dùng làm nền tảng tra cứu cho Đại Sư Tử Vi AI trong ứng dụng Lưu Nhật Các.
---

# Khung Tri Thức Tử Vi & Phong Thủy (`master-tuvi-knowledge`)

Tài liệu này là mục lục tra cứu chuẩn theo **4 Khối Kiến Thức Cốt Lõi** của Đại Sư Tử Vi AI, tách bạch hoàn toàn với quy chuẩn văn phong (`master-tuvi-ai`) và kỷ luật (`master-tuvi-guardrails`).

> **Nguồn dữ liệu chuẩn đang chạy trong ứng dụng:** [src/data/tuvi/knowledge_blocks.ts](file:///d:/4Tech/LNC4TL-main/src/data/tuvi/knowledge_blocks.ts) (tự động nạp chọn lọc bởi `src/core/ai/tuvi_knowledge_base.ts`). Khi cập nhật kiến thức mới, chỉnh trực tiếp tại `knowledge_blocks.ts` để tránh lệch 2 bản nội dung.

## Khối 1 — Nền tảng Dịch học & Cấu trúc lá số
1. **Âm Dương – Ngũ Hành (`yinyang_wuxing`)**: Tương sinh, tương khắc, phản sinh, phản khắc; 5 trạng thái vượng suy (*Vượng–Tướng–Hưu–Tù–Tử*); phân biệt **Bản mệnh Nạp âm (60 Hoa Giáp theo năm sinh)** vs **Ngũ hành Cục** vs **Can Chi cung**.
2. **Thiên Can – Địa Chi (`can_chi_relations`)**: 10 Can, 12 Chi và 6 quan hệ (*Tam hợp, Nhị hợp, Tam hội, Lục xung, Lục hại, Tương hình*).
3. **Lịch pháp, Cung Thân & 4 Vòng sao (`calendar_rings`)**: Dương–Âm, Tiết khí, tháng nhuận, Tý sớm/muộn, **Cung Thân (hậu vận)** và logic an 14 Chính tinh, vòng Thái Tuế, vòng Lộc Tồn/Bác Sĩ, vòng Tràng Sinh.
4. **Phong thủy cải vận (`fengshui_practical`)** & **Ghi chú Dị bản (`variants_note`, chỉ nạp khi user hỏi tới)**: Hướng/màu theo Ngũ hành Bản mệnh, cách hóa giải Hóa Kỵ/Sát tinh; ghi chú dị bản Can Canh/Nhâm/Quý, tháng nhuận, Tý muộn (ứng dụng lấy `iztro` làm chuẩn thống nhất với Tinh Bàn).

## Khối 2 — Hệ thống Sao & Tinh hệ (Trọng tâm Nam phái)
1. **14 Chính tinh & Độ sáng (`major_stars_14`)**: Ngũ hành, Hóa khí gốc và 6 bậc độ sáng (*Miếu–Vượng–Đắc–Lợi–Bình–Hãm*).
2. **Phụ tinh trọng yếu (`minor_star_groups`)**: Lục Cát, Lục Sát, bộ Đào hoa, bộ Quyền/Danh, bộ Tài/Phúc, bộ Hình/Ám/Cô và Tuần Không – Triệt Lộ.
3. **Cách cục & Tinh hệ (`star_formations`)**: *Tử Phủ Vũ Tướng Liêm, Sát Phá Tham, Cơ Nguyệt Đồng Lương, Cự Nhật*, cung *Vô Chính Diệu* mượn đối cung, *đắc Tam Không*, *Sát tinh đắc địa*.

## Khối 3 — Luật tương tác cung & Tứ Hóa Phi Tinh
1. **Kết nối cung & Lập Thái Cực (`palace_interaction`)**: *Tam Phương Tứ Chính*, *Giáp cung*, *Nhị hợp* và kỹ thuật *Lập Thái Cực (Chuyển cung)*.
2. **Tứ Hóa Sinh Niên, Phi Hóa & Tự Hóa (`four_transforms_phi_hoa`)**: Tứ Hóa năm sinh, *Phi cung Tứ Hóa* (truy nhân quả từ Can cung A sang cung B), và *Tự Hóa Ly tâm* vs *Tự Hóa Hướng tâm*.
3. **Đối chiếu gia đình & Cặp đôi (`family_synastry`)**: Tương sinh/khắc Ngũ hành Bản mệnh, giao cung Mệnh – Phu Thê – Phúc Đức và Tứ Hóa chiếu lẫn nhau.

## Khối 4 — Vận hạn, Ứng kỳ & Tư duy Dịch tượng hiện đại
1. **Vận hạn 4 tầng & Ứng kỳ (`timing_4_layers`)**: *Tiên Thiên → Đại Vận → Lưu Niên kết hợp Tiểu vận → Lưu Nguyệt & Lưu Nhật*, sao Lưu và nguyên tắc *Trùng điệp* chấm tháng cát/hung.
2. **Dịch tượng hiện đại (`modern_symbolism`)**: Chuyển hóa tượng sao cổ sang kinh tế/nghề nghiệp hiện đại (Hỏa–Linh → công nghệ/AI, Xương–Khúc → dữ liệu/truyền thông/hợp đồng số, Phủ–Vũ → tài sản thực...).
3. **Định giờ sinh (`birth_time_rectification`)**: Nguyên tắc đối chiếu hình dáng, tính cách và mốc sự kiện quá khứ để xác minh giờ sinh khả dĩ.
