# LNC4TL — Kế hoạch nâng cấp Quản lý Thu chi & Tự động bắt giao dịch

> **Trạng thái:** Draft để review — chưa sửa code.
> **Ngày:** 25/10/2026
> **Phạm vi:** Ứng dụng desktop Lưu Nhật Các (Tauri + React + SQLite) dùng cho 2 người (T & L).
> **Mục tiêu tài liệu:** Phân tích hiện trạng, đề xuất mô hình quản lý thu chi sâu hơn, và kế hoạch triển khai từng phase nhỏ, có thể review/duyệt trước khi code.

---

## 0. Tóm tắt một trang

### 0.1. Kết luận nhanh

Ứng dụng hiện tại là một **sổ thu chi cá nhân/nhóm 2 người** chạy local-first, có nền tảng tốt:

- Tauri v2 + React + TypeScript + SQLite.
- Đã có phân tách T/L, danh mục thu/chi, kho vàng, đồng bộ Google Drive/Apps Script.
- Giao diện Tab5 trực quan, có tổng quan dòng tiền, cơ cấu danh mục, lịch sử giao dịch.

Tuy nhiên, để **quản lý thu chi sâu** và **tự động bắt thông báo chuyển/nhận tiền**, mô hình dữ liệu hiện tại còn quá phẳng:

- Mỗi giao dịch chỉ có: ngày, người, loại thu/chi, danh mục, số tiền, số chỉ vàng, ghi chú.
- **Chưa có tài khoản/ví** (ngân hàng, tiền mặt, thẻ tín dụng, ví điện tử, sổ tiết kiệm).
- **Chưa phân biệt** chi tiêu vs chuyển khoản nội bộ vs mua tài sản vs trả nợ vs hoàn tiền.
- **Chưa có inbox giao dịch**, chưa có trạng thái chờ duyệt, chưa có chống trùng, chưa có quy tắc tự phân loại.
- **Chưa có ngân sách, hóa đơn định kỳ, đối soát sao kê, báo cáo net worth**.
- Đồng bộ Cloud là full snapshot + last-write-wins, chưa có change log, chưa có token bảo vệ Apps Script.

### 0.2. Đề xuất cốt lõi

Xây theo **4 lớp**, không nhảy thẳng vào “đọc thông báo”:

1. **Capture** — nhập tay, dán thông báo, CSV, SMS/push qua companion Android, email, iOS Shortcuts.
2. **Classify** — chuẩn hóa, bóc tách, chống trùng, quy tắc, độ tin cậy, inbox chờ duyệt.
3. **Control** — tài khoản, ngân sách, hóa đơn định kỳ, đối soát, khóa kỳ.
4. **Insight** — cashflow, net worth, tiết kiệm, dự báo, công bằng vợ chồng, mục tiêu.

**Nguyên tắc quan trọng nhất:** thông báo ngân hàng chỉ là **nguồn dữ liệu thô**, không được ghi thẳng vào sổ cái. Mọi thông báo phải đi qua **Inbox → Parser → Dedupe → Rules → Review/Auto-confirm → Ledger**. Lý do: thông báo có thể thiếu, sai, trùng, hoặc là chuyển khoản nội bộ — nếu ghi thẳng sẽ làm hỏng báo cáo tài chính.

### 0.3. Lộ trình khuyến nghị

| Giai đoạn | Nội dung | Thời lượng ước tính | Giá trị |
|---|---|---|---|
| **R1 — Nền tảng đúng** | Schema v2, tài khoản, phân loại giao dịch, nhập tay thông minh, inbox, quy tắc, báo cáo/ngân sách cơ bản | 5–7 tuần (part-time) | Sổ thu chi đúng bản chất, dùng được ngay |
| **R2 — Tự động hóa** | Android companion đọc notification + SMS, desktop receiver, tray/autostart, iOS Shortcuts, email | 4–6 tuần | Tự bắt 80–95% giao dịch |
| **R3 — Hoàn thiện** | Sync v2, đối soát sao kê, bảo mật, pilot 4 tuần, đóng gói | 3–4 tuần | Ổn định, tin cậy, bàn giao |

> Ước tính cho **1 người làm part-time 12–15 giờ/tuần**, đã tính buffer 25%. Nếu làm full-time, có thể rút ngắn còn khoảng 1/2–2/3.

### 0.4. Ba quyết định cần chốt trước khi code

1. **Điện thoại của T và L là Android hay iPhone?** Đây là yếu tố quyết định kênh tự động.
2. **Ngân hàng/ví nào đang dùng?** Mỗi ngân hàng có mẫu thông báo khác nhau; cần biết để làm parser.
3. **Mức độ riêng tư giữa 2 người?** Sổ chung hay có khoản cá nhân không hiển thị cho người kia?

---

## 1. Mục tiêu, phạm vi, giả định

### 1.1. Mục tiêu SMART

| Mã | Mục tiêu | Cách đo | Mốc |
|---|---|---|---|
| G1 | Giảm thời gian ghi chép mỗi giao dịch | Giây/giao dịch | Từ ~60s còn <10s |
| G2 | Tự động bắt giao dịch | Tỷ lệ giao dịch có nguồn tự động | ≥80% sau pilot |
| G3 | Phân loại đúng | Tỷ lệ giao dịch auto-confirm không bị sửa | ≥90% |
| G4 | Không trùng dữ liệu | Tỷ lệ giao dịch trùng trong báo cáo | <0,5% |
| G5 | Đối soát được | Chênh lệch số dư cuối kỳ với sao kê | = 0 cho tài khoản đã đối soát |
| G6 | Kiểm soát chi tiêu | Tỷ lệ danh mục có ngân sách tháng | ≥80% chi tiêu |
| G7 | Hiểu bức tranh tài chính | Có net worth, cashflow, dự báo cuối tháng | Cập nhật hằng ngày |
| G8 | An toàn dữ liệu | Backup + restore thành công | 100% kỳ kiểm tra |

### 1.2. Phạm vi

**Trong phạm vi:**

- Quản lý thu chi của 2 người T & L, có tài khoản riêng và tài khoản chung.
- Bắt giao dịch từ: nhập tay, dán thông báo, SMS, push notification ngân hàng/ví, email (nếu có), CSV/XLSX sao kê.
- Phân loại, chống trùng, quy tắc, inbox duyệt.
- Ngân sách, hóa đơn định kỳ, mục tiêu tiết kiệm, đối soát, báo cáo.
- Đồng bộ giữa máy T và máy L.
- Bảo mật, backup, audit.

**Ngoài phạm vi (giai đoạn này):**

- Đăng nhập ngân hàng tự động, lưu mật khẩu/OTP, scraping app ngân hàng.
- Hạch toán doanh nghiệp, thuế, hóa đơn điện tử.
- Đầu tư chứng khoán chuyên sâu, crypto portfolio đa tài sản.
- Multi-household, nhiều hộ gia đình, phân quyền phức tạp.
- Ứng dụng mobile đầy đủ (companion chỉ làm nhiệm vụ bắt và chuyển tiếp).
- OCR hóa đơn/PDF sao kê (có thể làm sau).

### 1.3. Giả định

- Mỗi người có một máy Windows chạy app LNC4TL; dữ liệu đồng bộ qua Google Drive/Apps Script hoặc thư mục cloud.
- Ít nhất một người dùng Android để cài companion app; nếu cả hai dùng iPhone, phương án SMS qua Shortcuts + dán tay là chính.
- Ngân hàng có gửi SMS hoặc push notification biến động số dư; không phụ thuộc API ngân hàng.
- Người dùng chấp nhận mô hình **human-in-the-loop**: giao dịch độ tin cậy thấp sẽ vào inbox chờ duyệt.
- Dữ liệu tài chính là dữ liệu nhạy cảm; ưu tiên lưu local, không gửi lên server bên thứ ba nếu không cần.

---

## 2. Phân tích phần mềm hiện tại

### 2.1. Kiến trúc hiện tại

```
┌─────────────────────────────────────────────────────────────┐
│                    LNC4TL Desktop (Tauri v2)                │
│                                                             │
│  React 18 + TypeScript + Vite + Tailwind                    │
│  ├─ Tab1 Daily Dashboard                                    │
│  ├─ Tab2 Couple Synastry                                    │
│  ├─ Tab3 Feng Shui Calendar                                 │
│  ├─ Tab4 Full Chart                                         │
│  └─ Tab5 Expense (thu chi + kho vàng + cloud sync)          │
│                                                             │
│  Core engine (thuần TS)                                     │
│  ├─ calendar_engine, tuvi_engine, synastry_engine           │
│  └─ expense_engine (tính tổng, lọc, vàng, merge)            │
│                                                             │
│  Data layer                                                 │
│  └─ db.ts (SQLite qua @tauri-apps/plugin-sql)               │
│                                                             │
│  Rust backend (rất mỏng)                                    │
│  ├─ open_external_url                                       │
│  ├─ read/write_sync_json                                    │
│  └─ get_device_owner (hard-code tên máy/MAC)                │
└─────────────────────────────────────────────────────────────┘
             │                                   │
             ▼                                   ▼
   SQLite local (lnc4tl.db)          Google Drive / Apps Script
   ├─ events                         ├─ transactions_T.json
   ├─ journals                       ├─ transactions_L.json
   ├─ ai_readings                    ├─ app_version.json
   ├─ transactions                   └─ (chưa có token bảo vệ)
   └─ gold_vault
```

### 2.2. Luồng dữ liệu thu chi hiện tại

```
Người dùng bấm "Thêm Nguồn Thu / Thêm Khoản Chi"
        │
        ▼
TransactionModal (ngày, người, loại, danh mục, số tiền, số chỉ vàng, ghi chú)
        │
        ▼
upsertTransaction() → SQLite transactions
        │
        ├─ nếu goldChi > 0 → tự ghi gold_vault (id = gv_<txId>)
        │
        └─ nếu đã cấu hình cloud → exportLocalSnapshotsToCloud()
                │
                ├─ Apps Script: gửi full snapshot, server merge LWW
                └─ Thư mục máy: ghi transactions_T.json / transactions_L.json

Tab5 đọc lại → calculateExpenseSummary() → thẻ tổng quan, cơ cấu, lịch sử
```

### 2.3. Chức năng hiện có trong Tab5

| Nhóm | Chức năng | Đánh giá |
|---|---|---|
| Tổng quan | Tổng thu, tổng chi, tích lũy ròng, tỷ lệ tiết kiệm, thanh tương quan | Tốt, trực quan |
| Danh mục | Cơ cấu thu/chi theo danh mục, tách T/L | Tốt nhưng danh mục hard-code |
| Lịch sử | Lọc tất cả/thu/chi, sửa, xóa | Cơ bản |
| Kho vàng | Mua/bán, tồn kho, thương hiệu, lịch sử | Tốt cho nhu cầu tích lũy |
| Đồng bộ | Google Drive/Apps Script, đồng bộ 07:00, thủ công | Có nhưng chưa đủ an toàn/ổn định |
| Thiết bị | Nhận diện máy T/L | Hard-code, dễ sai |
| Tử vi tài bạch | Lời khuyên theo ngày | Đặc sắc, giữ nguyên |

### 2.4. Điểm mạnh

1. **Local-first, offline tốt**: SQLite trên máy, không phụ thuộc server.
2. **Đúng bài toán cá nhân/hộ gia đình**: tách T/L, kho vàng, giao diện tiếng Việt.
3. **ID dạng string/UUID**: thuận lợi cho đồng bộ, tránh trùng ID tự tăng.
4. **Có tombstone `deletedIds`**: bước đầu xử lý xóa khi sync.
5. **Tauri nhẹ, dễ đóng gói NSIS**, đã có auto-update qua Drive.
6. **Code core thuần TS**, có thể test độc lập, không phụ thuộc React.
7. **Tab5 đã có “khung” UI tốt**: có thể mở rộng thành nơi quản lý tài chính thực sự.

### 2.5. Điểm yếu & nợ kỹ thuật

| # | Vấn đề | Biểu hiện | Tác động | Ưu tiên |
|---|---|---|---|---|
| 1 | Mô hình giao dịch quá phẳng | Chỉ có expense/income, không có account, counterparty, source, status | Không thể quản lý sâu, không đối soát được | P0 |
| 2 | Không có tài khoản/ví | Mọi giao dịch không gắn với ngân hàng/ví nào | Không biết tiền đang ở đâu, không tính net worth | P0 |
| 3 | Nhầm lẫn chuyển khoản & chi tiêu | Chuyển tiền qua lại, nạp ví, rút ATM đều bị tính là chi | Báo cáo sai, double counting | P0 |
| 4 | Vàng vừa là chi vừa là tài sản | Mua vàng ghi expense + gold_vault | Tỷ lệ tiết kiệm bị bóp méo | P0 |
| 5 | Danh mục hard-code | `DEFAULT_INCOME/EXPENSE_CATEGORIES` trong TS | Muốn thêm danh mục phải sửa code | P1 |
| 6 | Không có ngân sách | Chỉ xem quá khứ | Không kiểm soát được chi tiêu tương lai | P1 |
| 7 | Không có hóa đơn định kỳ | Không nhắc tiền nhà, internet, bảo hiểm | Dễ trễ hạn, không dự báo được | P1 |
| 8 | Không có inbox/ingestion | Chỉ nhập tay | Không tự động hóa được | P0 |
| 9 | Sync full snapshot + LWW | Gửi toàn bộ, merge theo `updatedAt` | Xung đột, mất dữ liệu khi 2 máy sửa | P1 |
| 10 | Apps Script không token | Ai có URL cũng đọc/ghi được | Lộ dữ liệu tài chính | P0 |
| 11 | Không có background service | Auto sync chỉ chạy khi mở app | Bỏ lỡ giao dịch, sync trễ | P1 |
| 12 | File quá lớn | `db.ts` ~1.565 dòng, `Tab5_Expense.tsx` ~1.334 dòng | Khó bảo trì, dễ regression | P1 |
| 13 | Không có test | Không có thư mục test, không có fixture | Sửa parser/sync dễ hỏng | P0 |
| 14 | Không có import sao kê | Chỉ nhập tay | Không đối soát được với ngân hàng | P1 |
| 15 | Nhận diện thiết bị hard-code | Tên máy/MAC trong Rust | Đổi máy, đổi card mạng là sai | P1 |
| 16 | Không có audit/khóa kỳ | Sửa/xóa tùy ý | Không truy vết, sync conflict khó xử lý | P1 |
| 17 | Không có data quality | Không biết giao dịch nào thiếu phân loại | Inbox backlog, báo cáo thiếu tin cậy | P1 |
| 18 | Không có mã hóa DB | SQLite plaintext | Mất máy là lộ toàn bộ tài chính | P2 |

### 2.6. Đánh giá độ trưởng thành (định tính)

| Năng lực | Hiện tại | Mục tiêu sau R1 | Mục tiêu sau R3 |
|---|---|---|---|
| Capture (bắt giao dịch) | 2/5 — nhập tay | 4/5 — nhập tay thông minh + dán thông báo | 5/5 — tự động đa kênh |
| Classification (phân loại) | 1/5 — chọn tay | 4/5 — rules + confidence + inbox | 5/5 — tự học từ lịch sử |
| Control (kiểm soát) | 0/5 — không có | 4/5 — ngân sách + định kỳ + khóa kỳ | 5/5 — dự báo + cảnh báo |
| Insight (hiểu biết) | 2/5 — tổng tháng | 4/5 — cashflow + net worth | 5/5 — dự báo + tối ưu |
| Automation | 0/5 | 2/5 — bán tự động | 5/5 — tự động có kiểm soát |
| Data governance | 1/5 | 3/5 — backup + audit | 5/5 — mã hóa + change log |

### 2.7. Hàm ý cho nâng cấp

1. **Không thể chỉ “thêm chức năng đọc notification”** lên mô hình hiện tại. Phải nâng cấp sổ cái trước, nếu không tự động hóa sẽ khuếch đại sai số.
2. **Ưu tiên tính đúng của số liệu** hơn tính năng hào nhoáng: tài khoản, loại giao dịch, chuyển khoản nội bộ, hoàn tiền, mua tài sản.
3. **Tách Ingestion khỏi Ledger**: inbox thô là nơi chứa dữ liệu chưa tin cậy; ledger chỉ chứa dữ liệu đã xác nhận.
4. **Làm kênh dễ trước**: nhập tay thông minh + dán thông báo + CSV. Companion Android làm sau khi schema và parser ổn định.
5. **Bảo mật là yêu cầu chức năng**, không phải việc làm sau: token, mã hóa, quyền thiết bị, backup.

---

## 3. Phương án quản lý thu chi sâu

### 3.1. Khung 4 lớp

```
┌──────────────────────────────────────────────────────────────┐
│ 1. CAPTURE — Bắt giao dịch                                   │
│    Nhập tay · Dán thông báo · Android push/SMS · iOS SMS     │
│    Email · CSV/XLSX sao kê · (tương lai: API ngân hàng)      │
└──────────────────────────┬───────────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────────┐
│ 2. CLASSIFY — Hiểu giao dịch                                 │
│    Chuẩn hóa → Bóc tách → Chống trùng → Quy tắc → Độ tin cậy │
│    Inbox: chờ duyệt / tự xác nhận / bỏ qua / nghi trùng      │
└──────────────────────────┬───────────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────────┐
│ 3. CONTROL — Kiểm soát tài chính                             │
│    Tài khoản · Ngân sách · Hóa đơn định kỳ · Đối soát       │
│    Khóa kỳ · Mục tiêu tiết kiệm · Công bằng vợ chồng         │
└──────────────────────────┬───────────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────────┐
│ 4. INSIGHT — Hiểu và ra quyết định                           │
│    Cashflow · Net worth · Tiết kiệm · Dự báo · Xu hướng      │
│    Danh mục · Merchant · Sức khỏe tài chính · Gợi ý          │
└──────────────────────────────────────────────────────────────┘
```

### 3.2. Mô hình tài chính hộ gia đình

Thay vì chỉ có “thu” và “chi”, dùng **sổ cái kép mở rộng** với 8 loại giao dịch:

| Kind | Bản chất | Ảnh hưởng P&L | Ảnh hưởng net worth | Ví dụ |
|---|---|---|---|---|
| `income` | Tiền kiếm được | + Thu nhập | + Tài sản | Lương, thưởng, lãi tiết kiệm |
| `expense` | Tiêu dùng | + Chi phí | - Tài sản | Ăn uống, xăng, hóa đơn |
| `transfer` | Chuyển giữa tài khoản của mình | Không | Không | Bank → ví, bank → tiết kiệm, ATM |
| `asset_buy` | Đổi tiền mặt lấy tài sản | Không (chỉ phí giao dịch) | Không đổi (chỉ đổi cơ cấu) | Mua vàng, mua chứng chỉ quỹ |
| `asset_sell` | Bán tài sản lấy tiền | Chỉ lãi/lỗ | Không đổi (chỉ đổi cơ cấu) | Bán vàng, bán quỹ |
| `liability_draw` | Vay/tiêu thẻ tín dụng | Không | + Tiền mặt, + Nợ | Rút thẻ, vay tiêu dùng |
| `liability_repay` | Trả nợ | Chỉ lãi/phí | - Tiền mặt, - Nợ | Trả gốc thẻ tín dụng |
| `refund` | Hoàn tiền | - Chi phí (giảm) | + Tài sản | Shopee hoàn tiền |
| `adjustment` | Điều chỉnh đối soát | Tùy chọn | Tùy chọn | Chênh lệch sao kê |

> **Đây là thay đổi quan trọng nhất về nghiệp vụ.** Nếu không tách `transfer` và `asset_buy`, báo cáo thu chi sẽ luôn sai khi có chuyển khoản qua lại, nạp ví, rút ATM, mua vàng, trả thẻ tín dụng.

### 3.3. Phân loại giao dịch theo tài khoản

| Tình huống | Cách ghi đúng | Cách ghi sai thường gặp |
|---|---|---|
| Chuyển từ VCB sang Momo | `transfer` VCB → Momo | Ghi expense “Nạp ví” |
| Rút ATM | `transfer` VCB → Tiền mặt; phí ATM là `expense` | Ghi expense toàn bộ |
| Mua vàng | `asset_buy` Tiền mặt → Kho vàng; phí là expense | Ghi expense “Mua vàng” |
| Bán vàng | `asset_sell` Kho vàng → Tiền mặt; lãi/lỗ mới vào P&L | Ghi income toàn bộ |
| Trả thẻ tín dụng | `liability_repay` Bank → Thẻ; lãi/phí là expense | Ghi expense “Trả thẻ” |
| Quẹt thẻ mua hàng | `expense` trên tài khoản thẻ | Bỏ qua vì “chưa trừ tiền” |
| Gửi tiết kiệm | `transfer` Bank → Sổ tiết kiệm | Ghi expense |
| Vay tiền | `liability_draw` → Tiền mặt | Ghi income |
| Trả nợ gốc | `liability_repay` | Ghi expense |
| Shopee hoàn tiền | `refund` link với expense gốc | Ghi income |
| Chuyển tiền cho vợ/chồng | `transfer` giữa 2 người, loại khỏi P&L | Ghi expense hoặc income |

### 3.4. Tài khoản & net worth

**Loại tài khoản:**

- `bank` — tài khoản ngân hàng.
- `cash` — tiền mặt.
- `ewallet` — Momo, ZaloPay, ShopeePay.
- `credit_card` — thẻ tín dụng (là khoản nợ).
- `savings` — sổ tiết kiệm, tiền gửi có kỳ hạn.
- `investment` — vàng, quỹ, chứng khoán.
- `loan` — khoản vay (là khoản nợ).
- `other`.

**Công thức:**

```
Số dư tài khoản = Opening balance
                + Σ income/asset_sell/liability_draw/refund vào tài khoản
                - Σ expense/asset_buy/liability_repay/transfer ra khỏi tài khoản
                + Σ transfer vào
                - Σ transfer ra

Net worth = Σ tài sản (bank + cash + wallet + savings + investment + gold)
          - Σ nợ (credit card + loan)
```

**Nguyên tắc:**

- Không cần nhập số dư ban đầu chính xác ngay; có thể nhập sau và đối soát.
- Số dư hiển thị là **tính toán** từ giao dịch; số dư sao kê là **snapshot** để đối chiếu.
- Chênh lệch giữa tính toán và sao kê → tạo `adjustment` có ghi chú, không sửa lịch sử.
- Giá trị vàng dùng giá thị trường tại thời điểm xem; lưu `price_snapshot` để tính lãi/lỗ.

### 3.5. Xử lý các trường hợp đặc biệt

#### 3.5.1. Chuyển khoản nội bộ

- **Định nghĩa:** tiền đi từ tài khoản thuộc hộ gia đình này sang tài khoản khác cũng thuộc hộ gia đình này.
- **Cách phát hiện:**
  1. Số tài khoản đích trùng với một tài khoản đã đăng ký.
  2. Tên người nhận trùng với tên T/L hoặc alias.
  3. Nội dung có “chuyển khoản”, “nạp ví”, “rút tiền”, “tiết kiệm”.
  4. Hai giao dịch cùng số tiền, ngược chiều, trong ±10 phút.
- **Hành động:** tạo cặp `transfer_group_id`, đánh dấu `exclude_from_report = 1`.
- **Nếu chỉ bắt được một phía:** trạng thái `pending_transfer`; khi phía còn lại xuất hiện thì tự ghép; nếu quá 24h thì nhắc review.
- **Chuyển giữa T và L:** coi là nội bộ hộ gia đình, không phải thu nhập/chi tiêu của hộ.

#### 3.5.2. Thẻ tín dụng

- Khi quẹt thẻ: ghi `expense` trên tài khoản `credit_card` (làm tăng dư nợ).
- Khi thanh toán thẻ: ghi `liability_repay` từ bank → credit_card; không phải expense.
- Lãi, phí thường niên, phí trả chậm: `expense`.
- Đối soát với sao kê thẻ để đảm bảo không thiếu giao dịch.

#### 3.5.3. Tiền mặt & ví điện tử

- Rút ATM: `transfer` bank → cash; phí `expense`.
- Nạp ví: `transfer` bank → ewallet.
- Chi tiêu bằng ví: `expense` trên ewallet.
- Không ghi trùng cả lúc nạp ví và lúc chi.

#### 3.5.4. Tiết kiệm & đầu tư

- Gửi tiết kiệm: `transfer` bank → savings.
- Lãi tiết kiệm: `income` (hoặc `asset_buy` nếu nhập gốc, tùy cách chọn).
- Mua vàng: `asset_buy`; bán vàng: `asset_sell`.
- Chỉ phần chênh lệch (lãi/lỗ) và phí mới vào P&L.
- Báo cáo “Tiết kiệm” nên tách: tiền để dành (savings rate) và tăng trưởng tài sản (asset growth).

#### 3.5.5. Hoàn tiền & hủy giao dịch

- Hoàn tiền: `refund` liên kết `original_transaction_id`; giảm chi phí, không tăng thu nhập.
- Hủy giao dịch: đánh dấu `voided`, không xóa cứng; audit log giữ lại.
- Nếu không tìm được giao dịch gốc: tạo `refund` chưa liên kết, nhắc review.

#### 3.5.6. Vay & trả nợ

- Vay: `liability_draw` (tiền vào + nợ tăng), không phải income.
- Trả nợ: tách gốc (`liability_repay`) và lãi (`expense`).
- Nếu ngân hàng chỉ báo tổng số tiền trả, review để tách.

#### 3.5.7. Ngoại tệ

- Lưu `currency`, `amount_original`, `fx_rate`, `amount_vnd`.
- Báo cáo dùng VND; lãi/lỗ tỷ giá ghi nhận khi quy đổi.
- Giai đoạn đầu có thể chỉ hỗ trợ VND, nhưng schema phải sẵn sàng.

### 3.6. Inbox & human-in-the-loop

**Trạng thái của một sự kiện thô:**

| Trạng thái | Ý nghĩa | Hành động |
|---|---|---|
| `pending` | Mới nhận, chưa parse | Tự động parse |
| `parsed` | Parse thành công, chờ phân loại | Rules/auto-confirm |
| `needs_review` | Độ tin cậy thấp hoặc thiếu thông tin | Người dùng duyệt |
| `auto_confirmed` | Đủ tin cậy, đã ghi sổ | Có thể sửa |
| `duplicate` | Nghi trùng | Gộp hoặc bỏ qua |
| `linked` | Đã ghép với giao dịch khác | Xem cặp transfer/refund |
| `failed` | Không parse được | Sửa tay hoặc bổ sung mẫu |
| `ignored` | Người dùng bỏ qua | Lưu để học |

**Quy tắc UX:**

- Badge số lượng inbox trên sidebar.
- Mỗi item hiển thị: nguồn, thời gian, số tiền, chiều, tài khoản, người nhận, độ tin cậy, lý do.
- Thao tác nhanh: `Enter` xác nhận, `E` sửa, `X` bỏ qua, `R` tạo quy tắc.
- Bulk approve chỉ cho item ≥90% và không có dấu hiệu bất thường.
- Không bao giờ tự động xác nhận giao dịch >20 triệu hoặc giao dịch đến từ người lạ nếu chưa có quy tắc rõ ràng.
- Hiển thị “vì sao phân loại như vậy” (rule nào, merchant nào, lịch sử nào).

### 3.7. Rules & auto-categorization

**Thứ tự ưu tiên:**

1. Quy tắc người dùng tạo (priority cao nhất).
2. Merchant/counterparty dictionary.
3. Mẫu ngân hàng (bank template) + loại giao dịch.
4. Keyword rules.
5. Lịch sử cùng counterparty.
6. Danh mục mặc định theo chiều thu/chi.

**Cấu trúc rule:**

```json
{
  "name": "Shopee → Mua sắm",
  "priority": 10,
  "match": {
    "channel": ["notification", "sms"],
    "sender": ["Shopee", "SPX"],
    "keywords": ["shopee", "don hang"],
    "direction": "out",
    "amountMin": 0,
    "amountMax": 50000000,
    "accountLast4": ["1234"]
  },
  "action": {
    "kind": "expense",
    "categoryId": "shopping",
    "personId": "L",
    "tags": ["online"],
    "autoConfirm": true
  }
}
```

**Gợi ý rule:**

- Sau 3 lần người dùng gán cùng counterparty → cùng category, hiện gợi ý “Tạo quy tắc?”.
- Sau khi tạo rule, cho phép “Áp dụng cho giao dịch tương tự chưa phân loại” với preview.
- Rule có `hit_count`, `last_hit_at`, `enabled`; có thể tạm dừng.

**Độ tin cậy (confidence):**

| Yếu tố | Điểm |
|---|---|
| Bóc được số tiền | +40 |
| Bóc được chiều thu/chi | +20 |
| Tài khoản khớp tài khoản đã đăng ký | +15 |
| Bóc được ngày/giờ | +10 |
| Bóc được counterparty | +10 |
| Có mã giao dịch ngân hàng | +5 |

- `>= 90`: auto-confirm nếu không có cờ bất thường.
- `60–89`: vào inbox review.
- `< 60`: `failed`/review, không ghi sổ.

### 3.8. Chống trùng (dedupe)

**Ba lớp:**

1. **Raw hash** — `sha256(channel|sender|normalized_body|minute)`; chặn cùng một thông báo gửi lại.
2. **Business key** — `sha256(direction|amount|account_last4|occurred_minute)`; chặn cùng giao dịch từ nhiều kênh.
3. **Bank reference** — nếu có `FT...`, `Ref...`, `Mã GD...` thì so khớp chính xác.

**Quy tắc cross-channel:**

- Cùng chiều, cùng số tiền, cùng tài khoản, trong ±5 phút → nghi trùng.
- Ưu tiên nguồn: `push` > `sms` > `email` > `manual_paste` > `csv`.
- Nếu không chắc (2 giao dịch thật giống nhau trong 5 phút), **giữ cả hai** nhưng gắn cờ `possible_duplicate` để người dùng quyết định.
- Không tự động xóa giao dịch đã duyệt; chỉ gộp khi có bằng chứng (bank ref hoặc balance liên tiếp).

### 3.9. Ngân sách & kiểm soát

**Các phương pháp hỗ trợ:**

- **Phong bì (envelope):** mỗi danh mục có hạn mức tháng; hết thì dừng.
- **50/30/20:** nhu cầu thiết yếu / mong muốn / tiết kiệm.
- **Zero-based:** mọi đồng thu nhập đều được phân bổ.
- **Quỹ chìm (sinking fund):** Tết, du lịch, sửa nhà, bảo hiểm, mua sắm lớn.
- **Ngân sách chung + tiền tiêu riêng:** mỗi người có allowance hàng tháng.

**Tính năng:**

- Hạn mức theo tháng, theo danh mục, theo người (T/L/cả hai).
- Rollover tùy chọn.
- Cảnh báo 50/80/100/120%.
- Dự báo cuối tháng dựa trên tốc độ chi hiện tại.
- “Safe to spend”: số tiền có thể tiêu mỗi ngày mà không phá ngân sách.
- So sánh tháng này vs tháng trước vs cùng kỳ năm trước.
- Phát hiện tăng giá subscription.

### 3.10. Mô hình vợ chồng

**Phân loại chi tiêu:**

- `personal_T`, `personal_L`, `shared`.
- Tài khoản: riêng T, riêng L, chung.

**Cách chia:**

- 50/50.
- Theo tỷ lệ thu nhập.
- Tùy chỉnh từng khoản.
- “Người trả trước, người kia hoàn lại” (settlement).

**Báo cáo công bằng:**

- Ai đã trả bao nhiêu cho chi tiêu chung.
- Chênh lệch cần cân đối.
- Gợi ý chuyển khoản (không tự động tạo giao dịch nếu chưa xác nhận).
- Mục tiêu chung: quỹ khẩn cấp, du lịch, Tết, mua nhà.

**Lưu ý về riêng tư:**

- Mặc định là sổ chung, cả hai thấy dữ liệu.
- Nếu muốn “khoản riêng không hiển thị cho người kia”, cần mã hóa riêng/DB riêng — **không chỉ ẩn UI**, vì sync sẽ vẫn mang dữ liệu sang máy kia. Giai đoạn này chỉ hỗ trợ lọc hiển thị, không hứa hẹn riêng tư tuyệt đối.

### 3.11. Báo cáo & insight

| Báo cáo | Nội dung | Tần suất |
|---|---|---|
| Cashflow | Thu, chi, tiết kiệm, tỷ lệ, theo tháng | Hằng ngày |
| Net worth | Tài sản - nợ, biến động, cơ cấu | Hằng tuần |
| Budget vs actual | Hạn mức, đã chi, còn lại, dự báo | Hằng ngày |
| Recurring | Hóa đơn sắp tới, quá hạn, subscription | Hằng tuần |
| Category trend | Xu hướng 6–12 tháng | Hằng tháng |
| Merchant | Top nơi chi tiêu, tần suất | Hằng tháng |
| Couple | Đóng góp, chênh lệch, mục tiêu | Hằng tháng |
| Data quality | Chưa phân loại, nghi trùng, chưa đối soát | Hằng tuần |
| Forecast | Số dư cuối tháng, safe-to-spend | Hằng ngày |

**Chỉ số sức khỏe tài chính:**

- Tỷ lệ tiết kiệm.
- Quỹ khẩn cấp (số tháng chi tiêu).
- Tỷ lệ nợ/thu nhập.
- Tỷ lệ chi tiêu thiết yếu.
- Mức độ đa dạng thu nhập.
- Tiến độ mục tiêu.

### 3.12. Nghi thức “đóng tháng”

Cuối mỗi tháng, app hướng dẫn 5 bước:

1. **Đối soát tài khoản:** nhập số dư sao kê, xử lý chênh lệch.
2. **Dọn inbox:** xác nhận/bỏ qua các giao dịch còn treo.
3. **Kiểm tra chuyển khoản nội bộ:** đảm bảo không bị tính vào thu/chi.
4. **Chốt ngân sách:** xem danh mục vượt, ghi chú lý do.
5. **Khóa kỳ:** snapshot net worth, khóa sửa đổi (có thể mở lại nếu cần).

Lợi ích: giảm sync conflict, tạo thói quen kiểm soát, dữ liệu lịch sử ổn định.

---

## 4. Phương án tự động bắt thông báo chuyển/nhận tiền

### 4.1. Nguyên tắc

1. **Chỉ đọc thông báo mà người dùng đã cho phép**, không đăng nhập ngân hàng, không lưu mật khẩu/OTP.
2. **Không ghi thẳng vào sổ cái**; luôn qua inbox.
3. **Idempotent**: cùng một sự kiện gửi nhiều lần chỉ tạo một bản ghi.
4. **Offline-first**: điện thoại mất mạng vẫn giữ hàng đợi, gửi lại sau.
5. **Mã hóa**: nội dung thông báo chứa số tiền, tên người, số tài khoản → phải mã hóa khi truyền và khi lưu.
6. **Có thể tắt/pause** bất cứ lúc nào.

### 4.2. Ma trận kênh

| Kênh | Cơ chế | Độ phủ | Độ trễ | Công sức | Rủi ro | Khuyến nghị |
|---|---|---|---|---|---|---|
| Nhập tay | Form | 100% | Tức thì | Thấp | Sai sót | **MVP** |
| Dán thông báo | Copy text → parser | 100% | Tức thì | Thấp | Phụ thuộc người dùng | **MVP** |
| Android NotificationListener | Đọc push của app ngân hàng/ví | Cao (nếu bật push) | <5s | Trung bình | OEM kill, đổi format | **Core R2** |
| Android SMS | Đọc SMS biến động số dư | Cao | <10s | Trung bình | Play policy, sender rác | **Core R2** |
| iOS Shortcuts (SMS) | Automation khi nhận SMS → POST | Trung bình | <2 phút | Thấp | Chỉ SMS, cần xác nhận | **Nếu có iPhone** |
| Email/Gmail Apps Script | Quét email ngân hàng | Thấp–TB | 5–15 phút | Thấp | Ít ngân hàng gửi đủ | **Fallback R2** |
| CSV/XLSX sao kê | Import file | 100% | Theo tháng | Thấp | Thủ công | **Đối soát R1** |
| Windows Phone Link | Đọc notification mirror | TB | <10s | Cao | Cần package identity, không ổn định | **Spike 2 ngày, không core** |
| Bank API/Aggregator | Casso/SePay/ngân hàng | Tùy | Real-time | Cao | Pháp lý, chi phí, ToS | **Chỉ đánh giá** |
| OCR hóa đơn | Chụp ảnh → OCR | Chứng từ | Sau | Trung bình | Sai số | **Later** |

### 4.3. So sánh 3 phương án

#### Phương án A — Chỉ Windows (Phone Link + đọc notification)

- **Ưu:** không cần app Android; dùng Phone Link có sẵn.
- **Nhược:** Windows `UserNotificationListener` thường yêu cầu package identity (MSIX); Phone Link không đảm bảo mirror mọi notification; format thay đổi; khó debug; không bắt được khi điện thoại không kết nối.
- **Kết luận:** chỉ làm **spike 2 ngày** để kiểm chứng; không đưa vào critical path.

#### Phương án B — Android companion + desktop receiver (khuyến nghị)

- **Ưu:** đọc được push notification của mọi app ngân hàng/ví; SMS; hoạt động cả khi app desktop đóng (queue); kiểm soát quyền rõ ràng; độ trễ thấp.
- **Nhược:** phải làm app Android; pin optimization; cần cài sideload; bảo trì parser.
- **Kết luận:** **core của R2**.

#### Phương án C — Cloud/email/CSV

- **Ưu:** không cần companion; dễ triển khai; CSV phủ 100%.
- **Nhược:** email không phủ hết; CSV thủ công; cloud có rủi ro dữ liệu.
- **Kết luận:** **fallback + đối soát**, không thay thế hoàn toàn.

**Khuyến nghị cuối:** B là trục chính; C là lưới an toàn; A chỉ spike.

### 4.4. Kiến trúc đích

```
┌──────────────────────┐        ┌──────────────────────────┐
│ Android companion    │        │ iOS Shortcuts (SMS)      │
│ - NotificationListener│        │ - Personal Automation    │
│ - SMS Receiver       │        │ - POST JSON              │
│ - Room queue         │        └────────────┬─────────────┘
│ - Foreground service │                     │
└──────────┬───────────┘                     │
           │ encrypted batch                 │
           ▼                                 ▼
┌───────────────────────────────────────────────────────────┐
│ Desktop LNC4TL — Ingest Server (Rust, local HTTP)         │
│ - Pairing/auth (device token, HMAC, AES-GCM)              │
│ - Raw event store (SQLite ingestion_events)               │
│ - Parser registry + versioning                            │
│ - Dedupe + Rules + Confidence                             │
│ - Inbox API cho UI                                        │
└──────────────────────────┬────────────────────────────────┘
                           ▼
┌───────────────────────────────────────────────────────────┐
│ Ledger v2 (SQLite)                                        │
│ accounts · transactions · transfers · budgets · goals     │
│ audit_log · period_locks · change_log                     │
└──────────────────────────┬────────────────────────────────┘
                           ▼
┌───────────────────────────────────────────────────────────┐
│ Reports / Budgets / Sync v2 / Backup                      │
└───────────────────────────────────────────────────────────┘
```

**Thành phần phụ:**

- **Email/Gmail Apps Script** → ghi candidate vào Drive/inbox JSON → desktop pull.
- **CSV/XLSX** → import wizard → inbox/ledger.
- **Cloud relay (tùy chọn)** → chỉ lưu ciphertext, desktop pull và giải mã; dùng khi điện thoại và desktop khác mạng.

### 4.5. Luồng end-to-end

```
1. Ngân hàng gửi push/SMS
2. Companion bắt notification/SMS
3. Lọc theo allowlist (app ngân hàng/ví, sender SMS)
4. Tạo event: id, channel, sender, title, body, received_at
5. Lưu queue local (Room), mã hóa
6. Gửi batch tới desktop (LAN/Tailscale/relay)
7. Desktop xác thực, giải mã, lưu raw event (pending)
8. Parser bóc tách: direction, amount, account, time, counterparty, ref
9. Dedupe (raw hash + business key + bank ref)
10. Rules/merchant/history → category, person, account, kind
11. Confidence:
    - >=90 và không bất thường → auto-confirm → ledger
    - 60–89 → inbox review
    - <60 → failed/review
12. UI cập nhật badge, báo cáo, ngân sách
13. Sync v2 đẩy thay đổi sang máy còn lại
14. Audit log ghi lại mọi thay đổi
```

### 4.6. Thiết kế parser

**Pipeline:**

```
raw text
  → normalize (Unicode, khoảng trắng, chữ hoa/thường)
  → tokenize/segment
  → chọn template (channel + sender/package + bank code)
  → extract fields
  → validate (amount > 0, direction, date)
  → confidence
  → candidate JSON
```

**Trường cần bóc:**

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| `direction` | Có | in/out; “ghi có” = vào, “ghi nợ” = ra |
| `amount` | Có | Không lấy nhầm số dư |
| `occurred_at` | Có | dd/mm/yyyy HH:mm; suy năm nếu thiếu |
| `account_last4` | Nên có | “TK ...1234”, “thẻ ...1234” |
| `counterparty` | Nên có | “ND:”, “Nội dung:”, tên người nhận |
| `balance` | Tùy | “SD:”, “Số dư:” |
| `fee` | Tùy | “phí”, “fee” |
| `bank_ref` | Tùy | “FT...”, “Ref...”, “Mã GD” |
| `currency` | Tùy | Mặc định VND |

**Chuẩn hóa số tiền:**

- `1.000.000đ`, `1,000,000 VND`, `1000000`, `1tr`, `1 triệu`, `50k`, `50 nghìn`.
- Xử lý dấu âm/dương, “-”, “+”, “ghi nợ”, “ghi có”.
- Không lấy số sau “SD:”, “Số dư:”, “Balance”.
- Nếu có nhiều số, ưu tiên số gần nhãn “PS”, “Số tiền”, “GD”, hoặc số có dấu +/-.

**Chuẩn hóa ngày giờ:**

- `dd/mm/yyyy`, `dd-mm-yyyy`, `dd/mm/yy`, `dd/mm HH:mm`.
- Múi giờ `Asia/Ho_Chi_Minh`; lưu ISO có offset.
- Nếu thiếu năm, dùng năm hiện tại; nếu ngày > hôm nay + 1, lùi năm.

**Mẫu ngân hàng:**

- Tạo registry `templates/{bank}.ts` với `id`, `version`, `match(sender/package)`, `parse(text)`.
- Mỗi mẫu có fixture test riêng.
- Fallback generic parser cho mẫu mới.
- Khi parse fail, lưu raw text + lý do; UI cho phép “dạy” parser bằng cách sửa tay và lưu mẫu? (Giai đoạn sau: rule-based correction, không cần ML.)

### 4.7. Chống trùng & ghép cặp

**Dedupe key:**

```
raw_hash      = sha256(channel | sender | normalized_body | minute)
business_key  = sha256(direction | amount | account_last4 | occurred_minute)
bank_ref_key  = sha256(bank_code | bank_ref)
```

**Ghép transfer:**

- Outgoing từ account A, incoming vào account B, cùng amount, trong ±10 phút.
- Nếu account B thuộc hộ gia đình → `transfer_group_id`.
- Nếu là T → L → vẫn là nội bộ hộ.
- Nếu không chắc → inbox hỏi “Đây có phải chuyển khoản nội bộ?”.

**Ghép refund:**

- Incoming cùng amount với expense trước đó trong 30 ngày, cùng counterparty → gợi ý refund.
- Nếu không chắc → review.

### 4.8. Pairing & bảo mật

**Pairing:**

1. Desktop tạo mã QR chứa: `version`, `host`, `port`, `device_id`, `shared_key` (base64), `expires_at`.
2. Android quét QR, lưu key vào Android Keystore/EncryptedSharedPreferences.
3. Desktop lưu `token_hash` vào DB và key vào Windows Credential Manager.
4. QR hết hạn sau 5 phút; chỉ hiển thị khi người dùng mở màn hình pairing.

**Truyền dữ liệu:**

- MVP: LAN + AES-GCM (shared key) + HMAC-SHA256 + timestamp/nonce.
- Không mở port ra Internet.
- Nếu cần ngoài LAN: dùng Tailscale/WireGuard (khuyến nghị) hoặc cloud relay chỉ lưu ciphertext.
- Không dùng HTTP plaintext cho nội dung thông báo.

**Server endpoint:**

| Method | Path | Mục đích |
|---|---|---|
| GET | `/health` | Kiểm tra sống |
| POST | `/v1/pair` | (tùy chọn) xác nhận pairing |
| POST | `/v1/events` | Gửi batch event |
| POST | `/v1/heartbeat` | Trạng thái thiết bị |
| GET | `/v1/ping` | Độ trễ |

**Chống replay:** nonce + timestamp ±5 phút + cache nonce; rate limit theo device.

### 4.9. Độ tin cậy

- **Foreground service** trên Android + notification “đang chạy”.
- **Boot receiver** để tự khởi động lại.
- **Battery optimization whitelist** + hướng dẫn theo hãng (Xiaomi, Oppo, Samsung).
- **Queue local** 7 ngày; retry exponential: 1m, 5m, 15m, 1h, 6h.
- **Ack sau khi desktop commit DB**, không ack khi mới nhận.
- **Heartbeat** mỗi 15 phút; desktop cảnh báo nếu offline >24h.
- **Dedupe ở desktop** kể cả khi companion gửi lại.
- **Parser version** + test corpus; cảnh báo khi tỷ lệ fail tăng.

### 4.10. iOS

- iOS **không cho app đọc notification của app khác**.
- Giải pháp:
  1. **Shortcuts Personal Automation** trigger “Message” khi nhận SMS từ sender ngân hàng → lấy nội dung → POST tới desktop/relay. Có thể yêu cầu xác nhận tùy phiên bản iOS.
  2. **Manual paste** vào app desktop.
  3. **Email** nếu ngân hàng gửi email.
- Không hứa hẹn tự động 100% trên iOS; ghi rõ giới hạn trong UI.

### 4.11. Email/Gmail Apps Script

- Dùng Apps Script chạy trong tài khoản Google của người dùng:
  - Trigger 5 phút/lần.
  - `GmailApp.search('from:(...) newer_than:2d')`.
  - Parse email → candidate JSON.
  - Ghi vào Drive `lnc4tl_inbox/` hoặc trả qua `doPost` action `pull_inbox`.
- Ưu điểm: không cần OAuth trong desktop, tận dụng hạ tầng Apps Script sẵn có.
- Nhược điểm: chỉ hoạt động nếu ngân hàng gửi email; Google đọc được nội dung (trừ khi mã hóa).
- Bảo mật: token riêng, không để URL public không bảo vệ.

### 4.12. CSV/XLSX & đối soát

- Hỗ trợ CSV/XLSX trước; PDF sau.
- Wizard:
  1. Chọn file.
  2. Chọn tài khoản.
  3. Map cột (date, amount, debit, credit, description, balance, ref).
  4. Preview 20 dòng.
  5. Phát hiện trùng với giao dịch đã có.
  6. Import.
- Template riêng cho từng ngân hàng (VCB, TCB, MB, ACB, BIDV, TPBank...).
- Sau import: đối soát số dư cuối kỳ; tạo adjustment nếu lệch.

### 4.13. Bank API/Aggregator

- Việt Nam chưa có open banking phổ biến cho cá nhân.
- Casso/SePay và một số aggregator cung cấp webhook biến động số dư, nhưng:
  - Thường yêu cầu đăng ký doanh nghiệp/trả phí.
  - Có thể yêu cầu chia sẻ thông tin đăng nhập ngân hàng → rủi ro bảo mật/pháp lý.
  - ToS ngân hàng có thể không cho phép.
- **Khuyến nghị:** chỉ đánh giá sau R3; nếu dùng, ưu tiên nhà cung cấp có hợp đồng rõ ràng, webhook ký, không lưu credential.
- Không đưa vào critical path.

### 4.14. Spike Windows Phone Link (2 ngày)

**Mục tiêu:** kiểm chứng có thể đọc notification mirror trên Windows mà không cần app Android.

**Cách làm:**

1. Bật Phone Link, mirror notification từ điện thoại Android.
2. Viết thử một app C#/WinUI hoặc Rust dùng `UserNotificationListener` (nếu có package identity).
3. Kiểm tra có thấy notification ngân hàng không, có đọc được text không.
4. Ghi kết quả vào ADR.

**Tiêu chí go/no-go:**

- Go nếu đọc được ≥80% notification ngân hàng, không cần MSIX phức tạp, độ trễ <10s.
- No-go nếu cần package identity, thiếu notification, hoặc format không ổn định.

> Kỳ vọng thực tế: **no-go**; chỉ làm để loại trừ phương án, không đầu tư nhiều.

---

## 5. Thiết kế dữ liệu

### 5.1. ERD mức cao

```
accounts 1 ─── N transactions N ─── 1 categories
                    │
                    ├── N ingestion_events (raw → linked)
                    ├── 0..1 transactions (transfer pair qua transfer_group_id)
                    └── 0..1 transactions (refund link qua original_transaction_id)

rules N ─── 1 categories
budgets N ─── 1 categories
recurring_bills N ─── 1 accounts
devices 1 ─── N ingestion_events
goals N ─── 0..1 accounts
account_balance_snapshots N ─── 1 accounts
period_locks (theo tháng)
change_log (sync v2)
audit_log (mọi thay đổi)
```

### 5.2. Thay đổi bảng `transactions`

Giữ nguyên bảng hiện tại để tương thích, bổ sung cột (SQLite `ALTER TABLE ADD COLUMN`):

```sql
ALTER TABLE transactions ADD COLUMN kind TEXT NOT NULL DEFAULT 'expense';
-- kind: income | expense | transfer | asset_buy | asset_sell
--       | liability_draw | liability_repay | refund | adjustment

ALTER TABLE transactions ADD COLUMN account_id TEXT;
ALTER TABLE transactions ADD COLUMN to_account_id TEXT;
ALTER TABLE transactions ADD COLUMN counterparty TEXT DEFAULT '';
ALTER TABLE transactions ADD COLUMN counterparty_account TEXT DEFAULT '';
ALTER TABLE transactions ADD COLUMN bank_code TEXT DEFAULT '';
ALTER TABLE transactions ADD COLUMN fee INTEGER NOT NULL DEFAULT 0;
ALTER TABLE transactions ADD COLUMN currency TEXT NOT NULL DEFAULT 'VND';
ALTER TABLE transactions ADD COLUMN fx_rate REAL DEFAULT 1;
ALTER TABLE transactions ADD COLUMN amount_original INTEGER;
ALTER TABLE transactions ADD COLUMN occurred_at TEXT;
ALTER TABLE transactions ADD COLUMN source TEXT NOT NULL DEFAULT 'manual';
-- source: manual | manual_paste | notification | sms | email | csv | api
ALTER TABLE transactions ADD COLUMN source_ref TEXT DEFAULT '';
ALTER TABLE transactions ADD COLUMN raw_hash TEXT;
ALTER TABLE transactions ADD COLUMN raw_text TEXT DEFAULT '';
ALTER TABLE transactions ADD COLUMN status TEXT NOT NULL DEFAULT 'confirmed';
-- status: pending | needs_review | confirmed | voided
ALTER TABLE transactions ADD COLUMN confidence INTEGER NOT NULL DEFAULT 100;
ALTER TABLE transactions ADD COLUMN transfer_group_id TEXT;
ALTER TABLE transactions ADD COLUMN original_transaction_id TEXT;
ALTER TABLE transactions ADD COLUMN exclude_from_report INTEGER NOT NULL DEFAULT 0;
ALTER TABLE transactions ADD COLUMN visibility TEXT NOT NULL DEFAULT 'shared';
-- shared | personal_T | personal_L (chỉ là bộ lọc UI, không phải mã hóa)
ALTER TABLE transactions ADD COLUMN tags TEXT DEFAULT '';
ALTER TABLE transactions ADD COLUMN attachment_path TEXT;
ALTER TABLE transactions ADD COLUMN deleted_at TEXT;

CREATE INDEX IF NOT EXISTS idx_tx_kind_date ON transactions(kind, solar_date);
CREATE INDEX IF NOT EXISTS idx_tx_account_date ON transactions(account_id, solar_date);
CREATE INDEX IF NOT EXISTS idx_tx_status ON transactions(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tx_raw_hash
  ON transactions(raw_hash) WHERE raw_hash IS NOT NULL;
```

**Backfill:**

```sql
UPDATE transactions
SET kind = CASE WHEN type = 'income' THEN 'income' ELSE 'expense' END
WHERE kind IS NULL OR kind = 'expense';

UPDATE transactions
SET exclude_from_report = 1
WHERE kind IN ('transfer','asset_buy','asset_sell','liability_draw','liability_repay');
```

> Lưu ý: việc phân loại lại các giao dịch vàng lịch sử cần **preview trước khi áp dụng**; không tự ý đổi báo cáo cũ mà không thông báo.

### 5.3. Bảng `accounts`

```sql
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  -- bank | cash | ewallet | credit_card | savings | investment | loan | other
  institution TEXT DEFAULT '',
  masked_number TEXT DEFAULT '',
  owner_person_id TEXT NOT NULL DEFAULT 'both', -- T | L | both
  currency TEXT NOT NULL DEFAULT 'VND',
  opening_balance INTEGER NOT NULL DEFAULT 0,
  current_balance INTEGER,
  include_in_net_worth INTEGER NOT NULL DEFAULT 1,
  is_liability INTEGER NOT NULL DEFAULT 0,
  credit_limit INTEGER DEFAULT 0,
  statement_day INTEGER,
  due_day INTEGER,
  icon TEXT DEFAULT '',
  color TEXT DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
```

### 5.4. Bảng `ingestion_events`

```sql
CREATE TABLE IF NOT EXISTS ingestion_events (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,          -- notification | sms | email | csv | manual_paste | api
  device_id TEXT,
  sender TEXT DEFAULT '',
  package_name TEXT DEFAULT '',
  title TEXT DEFAULT '',
  body TEXT NOT NULL,
  received_at TEXT NOT NULL,
  raw_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  -- pending | parsed | needs_review | auto_confirmed | duplicate
  -- | linked | failed | ignored
  parser_id TEXT,
  parser_version TEXT,
  parsed_json TEXT,
  confidence INTEGER DEFAULT 0,
  transaction_id TEXT,
  error TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(channel, raw_hash)
);

CREATE INDEX IF NOT EXISTS idx_inbox_status
  ON ingestion_events(status, received_at DESC);
```

### 5.5. Bảng `rules`

```sql
CREATE TABLE IF NOT EXISTS rules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100,
  enabled INTEGER NOT NULL DEFAULT 1,
  match_json TEXT NOT NULL,
  action_json TEXT NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 0,
  last_hit_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

### 5.6. Bảng `counterparties` (merchant dictionary)

```sql
CREATE TABLE IF NOT EXISTS counterparties (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL UNIQUE,
  aliases TEXT DEFAULT '',
  default_category_id TEXT,
  default_person_id TEXT,
  type TEXT DEFAULT 'merchant',
  -- merchant | person | bank | employer | government | other
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

### 5.7. Bảng `budgets`

```sql
CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  period_month TEXT NOT NULL,       -- YYYY-MM
  category_id TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'both', -- T | L | both
  limit_amount INTEGER NOT NULL,
  rollover INTEGER NOT NULL DEFAULT 0,
  alert_threshold INTEGER NOT NULL DEFAULT 80,
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(period_month, category_id, scope)
);
```

### 5.8. Bảng `recurring_bills`

```sql
CREATE TABLE IF NOT EXISTS recurring_bills (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  category_id TEXT NOT NULL,
  account_id TEXT,
  person_id TEXT,
  frequency TEXT NOT NULL,          -- weekly | monthly | quarterly | yearly
  day_of_month INTEGER,
  next_due_date TEXT NOT NULL,
  reminder_days INTEGER NOT NULL DEFAULT 3,
  auto_post INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

### 5.9. Bảng `account_balance_snapshots`

```sql
CREATE TABLE IF NOT EXISTS account_balance_snapshots (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  snapshot_date TEXT NOT NULL,
  balance INTEGER NOT NULL,
  source TEXT DEFAULT 'manual',     -- manual | statement | calculated
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(account_id, snapshot_date)
);
```

### 5.10. Bảng `devices`

```sql
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  platform TEXT NOT NULL,           -- windows | android | ios
  owner_person_id TEXT,
  token_hash TEXT NOT NULL,
  public_key TEXT,
  last_seen_at TEXT,
  last_battery INTEGER,
  queue_depth INTEGER,
  status TEXT NOT NULL DEFAULT 'active',
  paired_at TEXT,
  revoked_at TEXT
);
```

### 5.11. Bảng `audit_log`, `period_locks`, `goals`, `settings`

```sql
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor TEXT,
  before_json TEXT,
  after_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS period_locks (
  period_month TEXT PRIMARY KEY,    -- YYYY-MM
  locked_at TEXT NOT NULL,
  locked_by TEXT,
  note TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  target_amount INTEGER NOT NULL,
  current_amount INTEGER NOT NULL DEFAULT 0,
  target_date TEXT,
  account_id TEXT,
  icon TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

### 5.12. Bảng `change_log` (sync v2)

```sql
CREATE TABLE IF NOT EXISTS change_log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  op TEXT NOT NULL,                 -- upsert | delete
  payload_json TEXT,
  updated_at TEXT NOT NULL,
  device_id TEXT NOT NULL
);
```

### 5.13. Migration

**Nguyên tắc:**

1. **Backup trước migration**: dùng SQLite backup API hoặc `VACUUM INTO` để tạo file `backups/lnc4tl_v1_YYYYMMDD_HHMMSS.db`.
2. **Kiểm tra integrity**: `PRAGMA integrity_check;`.
3. **Chạy trong transaction** (SQLite DDL transactional).
4. **Ghi `schema_migrations`** với version + checksum.
5. **Kiểm tra invariants**:
   - Số lượng transaction trước/sau bằng nhau.
   - Tổng `amount`, `gold_chi` không đổi.
   - Không có ID trùng/null.
6. **Nếu lỗi**: restore backup, không để DB nửa vời.
7. **Dry-run**: chạy trên bản copy DB thật, xuất báo cáo “sẽ thay đổi gì” cho người dùng duyệt.

**Lộ trình version:**

| Version | Nội dung |
|---|---|
| v1 | Schema hiện tại |
| v2 | Accounts, kind, ingestion, rules, budgets, recurring, audit, devices |
| v3 | Sync change_log, period_locks, goals, encryption metadata |

### 5.14. Sync v2

**Vấn đề hiện tại:**

- Full snapshot mỗi lần → tốn băng thông, dễ conflict.
- Last-write-wins theo `updatedAt` → mất thay đổi nếu 2 máy sửa gần nhau.
- Chỉ sync transactions + gold; các bảng mới sẽ không sync nếu không mở rộng.
- Apps Script không token → lộ dữ liệu.

**Đề xuất:**

1. **Change log** thay vì full snapshot:
   - Mỗi write → append `change_log`.
   - Sync gửi `changes since last_seq`.
   - Server merge theo `(entity, id, updated_at, device_id)`.
   - Trả về changes từ máy kia.
2. **Tombstone** cho xóa (`op=delete`), không xóa cứng ngay.
3. **Schema version** trong payload; máy cũ không hiểu bản mới thì báo “cần cập nhật”.
4. **Token auth** cho Apps Script:
   - Shared secret lưu trong Script Properties.
   - Desktop gửi `X-LNC-Token`.
   - Từ chối request sai token.
   - Rotate token định kỳ.
5. **Period lock**: tháng đã khóa thì từ chối sửa từ xa; nếu cần sửa, mở khóa có audit.
6. **Conflict UI**: nếu cùng record bị sửa ở 2 máy, hiển thị 2 phiên bản, cho chọn.

**Giai đoạn chuyển tiếp:**

- Giữ file `transactions_T/L.json` để tương thích.
- Thêm file `household_v2.json` hoặc `changes_*.json`.
- Trong 1 release, app mới đọc được cả v1 và v2; app cũ bỏ qua file mới.
- Khuyến nghị nâng cấp cả 2 máy cùng ngày, tạm dừng sync trong lúc migration.

### 5.15. Backup & restore

- **Tự động**: mỗi ngày 1 bản, giữ 30 bản; trước migration 1 bản riêng.
- **Thủ công**: nút “Xuất backup” trong Settings.
- **Vị trí**: `%APPDATA%/com.lnc4tl.luunhatcac/backups/` (hoặc thư mục người dùng chọn).
- **Mã hóa**: backup chứa dữ liệu nhạy cảm; cân nhắc mã hóa bằng mật khẩu (AES-GCM) từ R3.
- **Restore**: kiểm tra version, integrity, preview số bản ghi; restore xong phải restart app.
- **Diễn tập**: mỗi tháng restore thử vào thư mục tạm, xác nhận dữ liệu.

---

## 6. Kế hoạch triển khai theo phase

### 6.1. Tổng quan

| Release | Phase | Tên | Thời lượng | Kết quả chính |
|---|---|---|---|---|
| R1 | P0 | Khảo sát & chốt yêu cầu | 2–3 ngày | Quyết định kênh, mẫu thông báo, phạm vi |
| R1 | P1 | Schema v2 + migration + backup + bảo mật sync | 6–8 ngày | Nền dữ liệu an toàn, có thể mở rộng |
| R1 | P2 | Ledger engine v2 | 6–8 ngày | Phân loại đúng thu/chi/chuyển khoản/tài sản/nợ |
| R1 | P3 | Nhập tay thông minh + parser + dedupe | 5–7 ngày | Dán thông báo → giao dịch trong <10s |
| R1 | P4 | Inbox + rules + auto-categorization | 6–8 ngày | Duyệt nhanh, tự phân loại có kiểm soát |
| R1 | P5 | Báo cáo v2 + ngân sách + định kỳ | 8–10 ngày | Kiểm soát chi tiêu, nhìn được net worth |
| R1 | P6 | CSV import + đối soát + công bằng vợ chồng | 6–8 ngày | Đối soát sao kê, settlement |
| R2 | P7 | Android companion (notification + SMS) | 10–14 ngày | Tự bắt giao dịch trên Android |
| R2 | P8 | Desktop ingest server + tray/autostart | 5–7 ngày | Nhận dữ liệu, chạy nền ổn định |
| R2 | P9 | iOS Shortcuts + email/Gmail | 4–6 ngày | Phủ thêm iPhone/email |
| R2 | P10 | Sync v2 + hardening | 5–7 ngày | Đồng bộ an toàn, chống mất dữ liệu |
| R3 | P11 | Pilot 4 tuần + UAT + tinh chỉnh | 10–15 ngày | Kiểm chứng thực tế, đạt KPI |
| R3 | P12 | Release v1.0 + vận hành | 3–5 ngày | Đóng gói, tài liệu, rollback |

> Tổng: **~76–106 ngày công**. Với part-time 12–15h/tuần, R1 khoảng 5–7 tuần, R2 khoảng 4–6 tuần, R3 khoảng 3–4 tuần.

### 6.2. P0 — Khảo sát & chốt yêu cầu (2–3 ngày)

**Mục tiêu:** hiểu đúng nhu cầu thực tế, chốt kênh và mẫu thông báo trước khi thiết kế.

**Việc nhỏ:**

1. Liệt kê thiết bị: T dùng điện thoại gì, L dùng gì; Windows/macOS; có dùng Phone Link không.
2. Liệt kê ngân hàng/ví: tên, có push, có SMS, có email, có sao kê CSV/XLSX.
3. Thu thập **30–50 mẫu thông báo** mỗi kênh (ẩn danh tên/số tài khoản).
4. Phỏng vấn L: thói quen ghi chép, khó chịu hiện tại, muốn thấy gì, có ngại cài app không.
5. Chốt phương pháp ngân sách: phong bì / 50-30-20 / zero-based.
6. Chốt mô hình riêng tư: sổ chung hoàn toàn hay có khoản riêng.
7. Chốt KPI và ngưỡng chấp nhận (xem mục 12).
8. Viết ADR-001 (channel), ADR-002 (ledger taxonomy), ADR-003 (sync/security).
9. Tạo thư mục fixture mẫu, quy ước ẩn danh.

**File/artifact:**

- `docs/discovery/channel-matrix.md`
- `docs/discovery/samples/` (đã ẩn danh)
- `docs/adr/ADR-001-channel-strategy.md`
- `docs/adr/ADR-002-ledger-taxonomy.md`

**Definition of Done:**

- Có danh sách kênh khả thi cho từng người.
- Có ít nhất 10 mẫu mỗi ngân hàng chính.
- Có chữ ký duyệt phạm vi R1.
- **Không viết code** trong phase này.

**Rủi ro:** bỏ qua bước này dễ dẫn đến làm sai kênh hoặc parser không đủ mẫu.

### 6.3. P1 — Schema v2 + migration + backup + bảo mật sync (6–8 ngày)

**Mục tiêu:** nền dữ liệu đúng, an toàn, có thể mở rộng mà không mất dữ liệu cũ.

**Việc nhỏ:**

1. Tách `db.ts` thành module:
   - `db/index.ts` (connection)
   - `db/migrations.ts`
   - `db/transactions.ts`
   - `db/accounts.ts`
   - `db/inbox.ts`
   - `db/rules.ts`
   - `db/budgets.ts`
   - `db/sync.ts`
2. Tạo `schema_migrations` + runner.
3. Thêm bảng/cột theo mục 5.
4. Viết migration v1 → v2, có dry-run và backup.
5. Viết script `scripts/backup-db.ps1` hoặc Rust command backup.
6. Thêm màn hình Settings: backup/restore, schema version, feature flags.
7. Sửa Apps Script: bắt buộc token, thêm action `ping`, `pull_inbox`, `push_changes`.
8. Thêm audit log cho thao tác sửa/xóa giao dịch.
9. Viết test migration trên DB mẫu.

**File/module ảnh hưởng:**

- `src/data/db.ts` → tách module.
- `src/core/types.ts` → type mới.
- `src-tauri/src/lib.rs` → command backup/restore nếu cần.
- `src/views/Tab5_Expense.tsx` → dùng API mới (tối thiểu).
- `scripts/`.

**Definition of Done:**

- DB cũ migrate thành công trên bản copy; invariants đạt.
- Backup/restore chạy được; restore xong app đọc đúng.
- Request sync sai token bị từ chối (401).
- `npx tsc --noEmit` 0 lỗi; `npm run build` OK; app chạy lại.
- Có test tự động cho migration.

**Rủi ro:** migration sai → mất dữ liệu. Giảm thiểu: backup + dry-run + test trên DB thật.

### 6.4. P2 — Ledger engine v2 (6–8 ngày)

**Mục tiêu:** tính đúng bản chất tài chính, tách thu/chi/chuyển khoản/tài sản/nợ.

**Việc nhỏ:**

1. Định nghĩa `LedgerEntry` và các hàm:
   - `classifyKind()`
   - `applyEntry()` / `reverseEntry()`
   - `pairTransfer()`
   - `matchRefund()`
   - `calculateAccountBalance()`
   - `calculateNetWorth()`
   - `calculateCashflow()`
2. Áp dụng taxonomy mục 3.2 vào tất cả trường hợp đặc biệt mục 3.5.
3. Tạo adapter tương thích `TransactionRecord` cũ.
4. Cập nhật `calculateExpenseSummary` để loại trừ transfer/asset/liability.
5. Viết test matrix: 30+ cases (ATM, nạp ví, thẻ tín dụng, vàng, vay, hoàn tiền...).
6. Cập nhật Tab5 dùng engine mới nhưng giữ UI cũ.
7. Ghi chú công thức tiếng Việt trong code.

**File/module:**

- `src/core/ledger/` (mới)
- `src/core/expense_engine.ts` (compat)
- `src/core/types.ts`
- `src/core/ledger/__tests__/`

**Definition of Done:**

- Tất cả case trong taxonomy cho kết quả P&L/net worth đúng.
- Báo cáo cũ không regression.
- Test coverage engine ≥80%.
- Không còn chỗ nào cộng trực tiếp `amount` mà không xét `kind`.

**Rủi ro:** thay đổi báo cáo cũ làm người dùng bất ngờ. Giải pháp: preview “trước/sau”, có toggle “giữ cách tính cũ trong 1 tháng”.

### 6.5. P3 — Nhập tay thông minh + parser + dedupe (5–7 ngày)

**Mục tiêu:** giảm thời gian nhập, bắt đầu có pipeline ingestion mà không cần app Android.

**Việc nhỏ:**

1. Tạo module `src/core/ingest/`:
   - `normalize.ts`
   - `amount.ts`
   - `datetime.ts`
   - `direction.ts`
   - `templates/vcb.ts`, `tcb.ts`, `mb.ts`, `generic.ts`
   - `parser.ts`
   - `dedupe.ts`
2. Xây UI “Dán thông báo”:
   - Textarea + nút “Phân tích”.
   - Preview: số tiền, chiều, ngày, tài khoản, counterparty, confidence.
   - Cho sửa trước khi lưu.
   - Lưu raw event + transaction.
3. Thêm nút “Nhập nhanh” trên Tab5 và hotkey (Ctrl+Shift+N).
4. Lưu `ingestion_events` với trạng thái.
5. Dedupe 3 lớp; hiển thị cảnh báo nếu nghi trùng.
6. Fixture test cho từng mẫu.
7. Ghi log parser fail để cải tiến.

**File/module:**

- `src/core/ingest/`
- `src/components/QuickCaptureModal.tsx` (mới)
- `src/data/db.ts` / `db/inbox.ts`
- `src/views/Tab5_Expense.tsx`

**Definition of Done:**

- Với 3 ngân hàng mẫu, parser đúng ≥90% trên fixture.
- Dán thông báo → preview → lưu <10 giây.
- Không tạo trùng khi dán lại cùng text.
- Không auto-confirm nếu confidence <90.
- Có test tự động cho amount/date/direction.

**Rủi ro:** mẫu thông báo đa dạng; giải pháp: generic parser + review + bổ sung fixture.

### 6.6. P4 — Inbox + rules + auto-categorization (6–8 ngày)

**Mục tiêu:** biến ingestion thành quy trình duyệt nhanh, có trí nhớ.

**Việc nhỏ:**

1. Tạo `InboxView`:
   - Tab: Chờ duyệt / Tự động / Nghi trùng / Lỗi / Đã bỏ qua.
   - Badge số lượng trên sidebar.
   - Card hiển thị nguồn, số tiền, chiều, tài khoản, confidence, lý do.
2. Thao tác: xác nhận, sửa, bỏ qua, đánh dấu chuyển khoản nội bộ, tạo rule.
3. Bulk approve cho item ≥90%.
4. Rule CRUD + ưu tiên + bật/tắt.
5. Merchant dictionary + gợi ý rule sau 3 lần gán giống nhau.
6. Auto-categorization pipeline: rule → merchant → template → history → default.
7. Audit log cho thay đổi.
8. Keyboard shortcuts.

**File/module:**

- `src/views/InboxView.tsx` (mới)
- `src/components/InboxItem.tsx` (mới)
- `src/components/RuleEditor.tsx` (mới)
- `src/core/rules/` (mới)
- `src/data/db/rules.ts`, `db/inbox.ts`

**Definition of Done:**

- Duyệt 1 item trung bình <30 giây.
- Rule tạo từ item hoạt động ngay cho item sau.
- Auto-categorization precision ≥90% trên tập test.
- Không có event “mồ côi” (không link transaction).
- Có audit.

**Rủi ro:** rule chồng chéo. Giải pháp: priority + log rule nào thắng + UI xem xung đột.

### 6.7. P5 — Báo cáo v2 + ngân sách + định kỳ (8–10 ngày)

**Mục tiêu:** từ “ghi chép” sang “kiểm soát và ra quyết định”.

**Việc nhỏ:**

1. Tạo `core/reports/`:
   - `cashflow.ts`
   - `networth.ts`
   - `budget.ts`
   - `recurring.ts`
   - `forecast.ts`
2. UI:
   - Dashboard tài chính: thu, chi, tiết kiệm, net worth, quỹ khẩn cấp.
   - Tab Ngân sách: hạn mức, đã chi, còn lại, cảnh báo.
   - Tab Định kỳ: hóa đơn sắp tới, quá hạn.
   - Tab Dự báo: cuối tháng, safe-to-spend.
3. CRUD ngân sách theo tháng/danh mục/người.
4. Phát hiện hóa đơn định kỳ từ lịch sử; gợi ý tạo.
5. Cảnh báo 50/80/100/120%.
6. Nghi thức đóng tháng + khóa kỳ.
7. Export CSV báo cáo.
8. Test tính toán với dữ liệu mẫu.

**File/module:**

- `src/core/reports/`
- `src/views/Tab5_Expense.tsx` → tách component
- `src/components/BudgetPanel.tsx`, `RecurringPanel.tsx`, `NetWorthPanel.tsx`
- `src/data/db/budgets.ts`, `db/recurring.ts`

**Definition of Done:**

- Báo cáo khớp sổ cái (reconcile).
- Chuyển khoản nội bộ không xuất hiện trong thu/chi.
- Ngân sách cảnh báo đúng ngưỡng.
- Khóa kỳ chặn sửa tháng đã khóa.
- Export CSV mở được bằng Excel.

**Rủi ro:** quá nhiều chỉ số gây rối. Giải pháp: dashboard 5 thẻ chính, chi tiết ở tab riêng.

### 6.8. P6 — CSV import + đối soát + công bằng vợ chồng (6–8 ngày)

**Mục tiêu:** đối soát với ngân hàng và giải quyết bài toán “ai trả gì”.

**Việc nhỏ:**

1. Import wizard CSV/XLSX:
   - Chọn file, chọn tài khoản.
   - Map cột, preview, dedupe.
   - Template ngân hàng.
2. Đối soát:
   - Nhập số dư sao kê.
   - So với số dư tính toán.
   - Tạo adjustment có ghi chú.
3. Báo cáo công bằng:
   - Ai trả bao nhiêu cho shared.
   - Chênh lệch, gợi ý settlement.
   - Xác nhận tạo giao dịch chuyển khoản.
4. Mục tiêu tiết kiệm (quỹ khẩn cấp, du lịch, Tết).
5. Test import file thật (ẩn danh).

**File/module:**

- `src/core/import/`
- `src/views/ImportWizard.tsx`
- `src/views/ReconcileView.tsx`
- `src/components/CoupleBalance.tsx`
- `src/data/db/accounts.ts`, `db/snapshots.ts`

**Definition of Done:**

- Import 1 tháng sao kê không tạo trùng.
- Sau đối soát, chênh lệch = 0.
- Settlement tính đúng, có preview trước khi tạo giao dịch.
- Mục tiêu hiển thị tiến độ.

**Rủi ro:** mỗi ngân hàng một format. Giải pháp: template + mapping thủ công + lưu template.

### 6.9. P7 — Android companion (notification + SMS) (10–14 ngày)

**Mục tiêu:** tự bắt giao dịch từ điện thoại Android, độ trễ thấp, hoạt động cả khi app desktop đóng.

**Phạm vi MVP:**

- Chỉ bắt notification/SMS từ **allowlist** do người dùng chọn.
- Không đọc toàn bộ notification.
- Không upload ảnh, không đọc danh bạ, không đọc tin nhắn ngoài allowlist.
- Có nút Pause/Resume.

**Việc nhỏ:**

1. Tạo project `companion-android/` (Kotlin, Jetpack Compose, minSdk 26, target 35).
2. Màn hình onboarding:
   - Giải thích quyền, cam kết bảo mật.
   - Chọn app ngân hàng/ví từ danh sách app đã cài.
   - Chọn sender SMS allowlist.
   - Cấp quyền Notification Access + SMS + notification runtime.
3. `NotificationListenerService`:
   - Lọc package allowlist.
   - Đọc `title`, `text`, `bigText`, `subText`, `textLines`.
   - Tạo event, hash, lưu Room.
4. `SmsReceiver`:
   - Lọc sender allowlist.
   - Chuẩn hóa sender (VCB, MBBANK...).
   - Tạo event.
5. `ForegroundService`:
   - Duy trì kết nối/queue.
   - Notification trạng thái + nút Pause.
   - Boot receiver.
6. Pairing:
   - Quét QR từ desktop.
   - Lưu shared key vào Android Keystore.
   - Hiển thị trạng thái, test gửi.
7. Gửi dữ liệu:
   - Batch 20 event, nén gzip, mã hóa AES-GCM, HMAC.
   - Retry exponential.
   - Ack sau khi desktop commit.
8. Màn hình trạng thái:
   - Kết nối, queue depth, last sync, battery, permission.
   - Hướng dẫn battery optimization theo hãng.
9. Log/debug: chỉ hiển thị metadata, không hiển thị full nội dung nhạy cảm.

**File/module:**

- `companion-android/app/src/main/java/.../NotificationListener.kt`
- `SmsReceiver.kt`
- `IngestWorker.kt`
- `PairingActivity.kt`
- `StatusScreen.kt`
- `Room` entities + DAO.

**Definition of Done:**

- Trong 24h test với 2 ngân hàng + 1 ví: bắt ≥95% giao dịch phát sinh.
- Không trùng khi gửi lại/restart.
- Queue hoạt động khi mất mạng 1 giờ.
- Pin tiêu hao <3%/ngày (đo thực tế).
- Không gửi notification ngoài allowlist.
- Pairing sai key bị từ chối.

**Rủi ro:**

- OEM kill service → foreground + battery whitelist + heartbeat.
- Android 13+ notification permission → onboarding rõ ràng.
- Play Store policy → sideload cá nhân, không publish; vẫn minh bạch quyền.
- Format ngân hàng đổi → parser version + alert.

### 6.10. P8 — Desktop ingest server + tray/autostart (5–7 ngày)

**Mục tiêu:** nhận dữ liệu an toàn, chạy nền, không cần mở app.

**Việc nhỏ:**

1. Thêm Rust HTTP server nhỏ (`axum` hoặc `tiny_http`):
   - Bind `0.0.0.0:8787` (chỉ khi bật).
   - `GET /health`, `POST /v1/events`, `POST /v1/heartbeat`.
   - Giới hạn body 64KB, rate limit.
2. Auth/decrypt:
   - `X-Device-Id`, `X-Timestamp`, `X-Nonce`, `X-Signature`.
   - AES-GCM + HMAC.
   - Replay cache.
3. Ghi event vào SQLite trước, trả 202; parse async.
4. Tray icon:
   - Hiện/ẩn cửa sổ.
   - Trạng thái sync/inbox.
   - Pause ingestion.
   - Thoát hẳn.
5. Close-to-tray + autostart (`tauri-plugin-autostart`).
6. Device Manager UI:
   - Danh sách thiết bị, last seen, battery, queue, revoke.
   - Tạo QR pairing.
7. Cảnh báo desktop nếu thiết bị offline >24h hoặc parser fail >10%.

**File/module:**

- `src-tauri/src/ingest/mod.rs`, `server.rs`, `auth.rs`, `pairing.rs`
- `src-tauri/src/tray.rs`
- `src/components/DeviceManager.tsx`
- `src-tauri/Cargo.toml`

**Definition of Done:**

- Companion → desktop <5 giây trong LAN.
- Desktop restart không mất event.
- Request sai chữ ký/token bị từ chối.
- App chạy tray, autostart, không chiếm taskbar khi thu nhỏ.
- Revoke thiết bị có hiệu lực ngay.

**Rủi ro:** Windows Firewall chặn → hướng dẫn mở rule; antivirus → ký app (nếu có).

### 6.11. P9 — iOS Shortcuts + email/Gmail (4–6 ngày)

**Mục tiêu:** phủ thêm iPhone và email, không cần app iOS.

**Việc nhỏ:**

1. Tạo Shortcut template:
   - Trigger Message từ sender ngân hàng.
   - Lấy nội dung, POST JSON tới desktop/relay.
   - Header token.
   - Hướng dẫn cài đặt từng bước.
2. Endpoint nhận iOS:
   - Cùng auth, nhưng đơn giản hóa (token + HMAC).
   - Rate limit.
3. Apps Script Gmail parser:
   - Trigger 5 phút.
   - Tìm email theo sender.
   - Parse → inbox JSON.
   - Token auth.
4. Desktop pull inbox định kỳ.
5. Tài liệu giới hạn iOS: không đọc được push app khác.
6. Test với SMS mẫu.

**File/module:**

- `integrations/ios/README.md`, `shortcut.json` (nếu xuất được)
- `integrations/apps-script/gmail_parser.gs`
- `src/data/db/sync.ts`

**Definition of Done:**

- SMS từ iPhone tạo event trong ≤2 phút.
- Email parser đúng ≥90% trên fixture.
- Không có token → 401.
- Tài liệu cài đặt rõ ràng, có ảnh minh họa.

**Rủi ro:** iOS yêu cầu xác nhận automation → chấp nhận; không hứa tự động 100%.

### 6.12. P10 — Sync v2 + hardening (5–7 ngày)

**Mục tiêu:** đồng bộ không mất dữ liệu, bảo mật, hiệu năng.

**Việc nhỏ:**

1. Implement `change_log` + sync theo changes.
2. Tombstone + conflict UI.
3. Schema version + compatibility check.
4. Token/secret rotation.
5. Mã hóa DB (SQLCipher) hoặc mã hóa file backup.
6. Log masking: không ghi full số tài khoản/tên.
7. Performance:
   - Index cho inbox, transactions.
   - Phân trang lịch sử.
   - Cache tính toán báo cáo.
8. Test tải: 50k giao dịch, 10k inbox.
9. Backup tự động + restore drill.
10. Cập nhật tài liệu vận hành.

**Definition of Done:**

- Mô phỏng 2 máy sửa/xóa/sync lệch giờ: không mất dữ liệu.
- Conflict hiển thị cho người dùng chọn.
- 50k giao dịch: mở Tab5 <1s, báo cáo <500ms.
- Backup/restore thành công.
- Log không lộ dữ liệu nhạy cảm.

### 6.13. P11 — Pilot 4 tuần + UAT (10–15 ngày)

**Mục tiêu:** kiểm chứng thực tế, đo KPI, sửa lỗi.

**Việc nhỏ:**

1. Chạy song song: app + sao kê ngân hàng.
2. Mỗi tuần:
   - Đối soát số dư.
   - Kiểm tra inbox backlog.
   - Đo capture rate, auto-confirm precision.
   - Ghi nhận lỗi parser.
3. Phỏng vấn L: có dùng được không, chỗ nào khó.
4. Sửa top 10 lỗi/khó chịu.
5. Tinh chỉnh rule, ngưỡng confidence.
6. Viết hướng dẫn sử dụng ngắn gọn.
7. Chốt go/no-go release.

**Definition of Done:**

- Capture rate ≥80%.
- Auto-confirm precision ≥90%.
- Duplicate rate <0,5%.
- Đối soát 2 tài khoản chính: chênh lệch = 0.
- L dùng được mà không cần T hỗ trợ mỗi lần.
- Không có lỗi mất dữ liệu.

### 6.14. P12 — Release v1.0 + vận hành (3–5 ngày)

**Việc nhỏ:**

1. Version bump, build NSIS, ký app (nếu có).
2. Viết migration guide + rollback.
3. Release notes tiếng Việt.
4. Cập nhật `AGENTS.md`/README.
5. Tạo runbook:
   - Parser fail.
   - Thiết bị offline.
   - Sync conflict.
   - Restore backup.
6. Bàn giao, hẹn lịch review tháng.

**Definition of Done:**

- Cả 2 máy cài bản mới, dữ liệu đúng.
- Có backup trước khi nâng cấp.
- Có tài liệu rollback.
- Có lịch kiểm tra định kỳ.

---

## 7. Backlog & ưu tiên

### 7.1. MoSCoW

| Ưu tiên | Hạng mục |
|---|---|
| **Must** | Schema v2, tài khoản, kind, transfer/asset/liability, backup, token sync, nhập tay thông minh, inbox, rules, báo cáo đúng, ngân sách cơ bản |
| **Should** | Android companion, desktop receiver, tray/autostart, CSV import, đối soát, công bằng vợ chồng, mục tiêu |
| **Could** | iOS Shortcuts, email, sync v2 change log, mã hóa DB, OCR hóa đơn, PDF sao kê, đa tiền tệ |
| **Won't (now)** | Đăng nhập ngân hàng, lưu OTP, scraping app, API aggregator trả phí, multi-household, mobile app đầy đủ |

### 7.2. User stories ưu tiên

| ID | Story | Acceptance criteria |
|---|---|---|
| US-01 | Là T, tôi muốn dán thông báo ngân hàng và có giao dịch trong 10 giây | Parse đúng số tiền/chiều/ngày; preview; lưu; không trùng |
| US-02 | Là L, tôi muốn thấy tiền của mình đang ở tài khoản nào | Danh sách tài khoản, số dư tính toán, biểu đồ net worth |
| US-03 | Là T, tôi muốn chuyển khoản qua lại không bị tính là chi | Tạo transfer, exclude khỏi P&L, hiển thị cặp |
| US-04 | Là L, tôi muốn biết tháng này còn bao nhiêu tiền ăn uống | Ngân sách danh mục, đã chi, còn lại, cảnh báo |
| US-05 | Là T, tôi muốn giao dịch tự động vào inbox để duyệt | Badge, danh sách, confidence, approve/edit/ignore |
| US-06 | Là L, tôi muốn app tự học “Shopee là mua sắm” | Rule suggestion sau 3 lần, áp dụng cho lần sau |
| US-07 | Là T, tôi muốn biết cuối tháng còn bao nhiêu tiền | Dự báo dựa trên định kỳ + chi tiêu trung bình |
| US-08 | Là L, tôi muốn biết ai đã trả chi phí chung | Báo cáo đóng góp, settlement |
| US-09 | Là T, tôi muốn đối soát với sao kê ngân hàng | Import CSV, so số dư, tạo adjustment |
| US-10 | Là L, tôi muốn dữ liệu không mất khi đổi máy | Backup/restore, sync v2, audit |
| US-11 | Là T, tôi muốn app tự bắt giao dịch khi tôi không mở máy | Companion + tray + queue |
| US-12 | Là L, tôi muốn biết thiết bị nào đang kết nối | Device manager, revoke, heartbeat |

---

## 8. Kế hoạch kiểm thử & UAT

### 8.1. Các tầng test

| Tầng | Nội dung | Công cụ |
|---|---|---|
| Unit | Parser, amount, date, direction, dedupe, ledger, budget | Vitest |
| Integration | DB migration, inbox → ledger, sync merge | Vitest + SQLite test DB |
| E2E | Nhập tay → inbox → approve → báo cáo | Playwright/WebDriver hoặc manual |
| Migration | DB v1 → v2 trên bản copy thật | Script + snapshot |
| Sync | 2 máy, offline, conflict, xóa | Simulation |
| Security | Auth, replay, tamper, rate limit | Test client |
| Performance | 50k transactions, 10k inbox | Benchmark |
| UAT | 4 tuần dùng thật, đối soát sao kê | Checklist |

### 8.2. Fixture corpus

- Mỗi ngân hàng/kênh: 10–20 mẫu.
- Bao gồm:
  - Có dấu/không dấu.
  - Số tiền có dấu chấm/phẩy, “k/tr/triệu”.
  - Có số dư (SD) để test không lấy nhầm.
  - Nhiều số tiền trong một tin.
  - Ngày thiếu năm, định dạng dd/mm/yy.
  - Tin có phí, hoàn tiền, giao dịch nước ngoài.
  - Tin OTP (phải bị loại).
  - Tin quảng cáo (phải bị loại).
- Lưu dạng JSON: `{ input, expected }`.
- Chạy trong CI/local trước mỗi release.

### 8.3. Tiêu chí UAT

- Tạo được giao dịch từ thông báo thật của ít nhất 2 ngân hàng.
- Sửa được danh mục, tài khoản, người.
- Chuyển khoản nội bộ không làm tăng chi.
- Ngân sách cảnh báo đúng.
- Báo cáo khớp sao kê.
- Không trùng khi bật cả SMS + push.
- Backup/restore thành công.
- L thao tác được không cần hướng dẫn.

---

## 9. Bảo mật, riêng tư, pháp lý

### 9.1. Threat model

| Rủi ro | Kịch bản | Giảm thiểu |
|---|---|---|
| Mất điện thoại | Người khác đọc queue/notification | Mã hóa queue, khóa màn hình, revoke thiết bị |
| App độc hại có Notification Access | Đọc trộm thông báo | Chỉ cấp quyền cho companion; allowlist; không cài app lạ |
| Thiết bị lạ trong LAN | Gửi event giả | Pairing token, HMAC, AES-GCM, rate limit |
| Lộ URL Apps Script | Đọc/ghi dữ liệu tài chính | Token bắt buộc, rotate, Drive private |
| Mất laptop | Đọc SQLite | Mã hóa DB/backup, mật khẩu Windows |
| Sync sai | Ghi đè dữ liệu | Change log, audit, backup, period lock |
| Log lộ dữ liệu | Số tài khoản/tên trong log | Mask, không log raw text ở production |

### 9.2. Nguyên tắc

- **Không lưu mật khẩu/OTP ngân hàng.**
- **Không đăng nhập ngân hàng thay người dùng.**
- **Chỉ đọc notification/SMS mà người dùng đã cho phép.**
- **Dữ liệu local là chính; cloud chỉ là kênh đồng bộ.**
- **Mã hóa khi truyền; cân nhắc mã hóa khi lưu.**
- **Có thể xóa toàn bộ dữ liệu thiết bị bất cứ lúc nào.**

### 9.3. Quyền riêng tư giữa 2 người

- Mặc định: sổ chung, cả hai thấy.
- Nếu muốn riêng tư thật:
  - Tạo profile/DB riêng, mã hóa bằng mật khẩu.
  - Không sync khoản riêng sang máy kia.
  - UI chỉ là lớp lọc, không đủ bảo mật.
- Cần thảo luận và đồng thuận trước khi triển khai.

### 9.4. Pháp lý

- Ứng dụng cá nhân, không phải dịch vụ tài chính.
- Không vi phạm điều khoản ngân hàng: không scraping, không lưu credential.
- Nếu dùng aggregator: kiểm tra hợp đồng, quyền riêng tư, điều khoản ngân hàng.
- Dữ liệu của vợ/chồng: cần sự đồng ý của cả hai.

---

## 10. Vận hành & giám sát

### 10.1. Dashboard vận hành

- Trạng thái sync (lần cuối, lỗi).
- Trạng thái thiết bị (last seen, battery, queue).
- Inbox backlog.
- Tỷ lệ parse fail 24h.
- Số nghi trùng.
- Dung lượng DB/backup.

### 10.2. Lịch định kỳ

| Tần suất | Việc |
|---|---|
| Hằng ngày | Sync, backup tự động, kiểm tra inbox |
| Hằng tuần | Đối soát, xem báo cáo, dọn nghi trùng |
| Hằng tháng | Đóng tháng, backup ngoài máy, restore drill |
| Hằng quý | Review rule, parser, quyền thiết bị |
| Hằng năm | Review mục tiêu, bảo mật, dung lượng |

### 10.3. Runbook

- **Parser fail:** xem raw text, cập nhật template, thêm fixture, release.
- **Thiết bị offline:** kiểm tra mạng, pin, quyền, foreground service, pairing.
- **Sync conflict:** xem audit, chọn phiên bản, khóa kỳ nếu cần.
- **Restore backup:** dừng app, backup hiện tại, restore, kiểm tra invariants, mở app.
- **Lộ token:** revoke thiết bị, rotate secret, cập nhật Apps Script.

---

## 11. Rủi ro & giảm thiểu

| # | Rủi ro | Xác suất | Tác động | Giảm thiểu |
|---|---|---|---|---|
| 1 | Format thông báo thay đổi | Cao | Trung bình | Parser version, generic fallback, fixture, alert |
| 2 | Android kill service | Cao | Cao | Foreground, battery whitelist, heartbeat, SMS fallback |
| 3 | Trùng SMS + push | Cao | Trung bình | Dedupe 3 lớp, cross-channel window |
| 4 | Phân loại sai | Cao | Trung bình | Confidence, review, không auto-confirm thấp |
| 5 | Migration mất dữ liệu | Thấp | Rất cao | Backup, dry-run, invariants, rollback |
| 6 | Sync conflict | Trung bình | Cao | Change log, audit, period lock |
| 7 | Lộ dữ liệu cloud | Trung bình | Rất cao | Token, private folder, encryption, rotate |
| 8 | Scope creep | Cao | Trung bình | Release gate, MoSCoW, pilot |
| 9 | iOS không tự động | Cao | Thấp | Shortcuts SMS + manual paste, ghi rõ |
| 10 | Ngân hàng không gửi SMS/push | Trung bình | Cao | CSV + email + nhập tay |
| 11 | Pin điện thoại tụt | Trung bình | Trung bình | Batch, backoff, foreground hợp lý |
| 12 | Người dùng không duyệt inbox | Trung bình | Cao | Bulk approve, nhắc nhở, UX tốt |

---

## 12. KPI & cách đo

| KPI | Baseline | Mục tiêu R1 | Mục tiêu R3 |
|---|---|---|---|
| Thời gian nhập 1 giao dịch | ~60s | <10s | <5s |
| Tỷ lệ giao dịch tự động | 0% | 0% (mới dán tay) | ≥80% |
| Auto-confirm precision | — | — | ≥90% |
| Tỷ lệ trùng | — | <1% | <0,5% |
| Inbox backlog | — | <10 item | <5 item |
| Đối soát chênh lệch | — | 0 cho 1 tài khoản | 0 cho tất cả |
| Tỷ lệ chi có ngân sách | 0% | ≥50% | ≥80% |
| Thời gian đóng tháng | — | <30 phút | <15 phút |
| Thiết bị online | — | — | ≥95% ngày |
| Hài lòng (1–5) | — | ≥3,5 | ≥4,5 |

---

## 13. Câu hỏi cần chốt

1. T và L dùng **Android hay iPhone**? Mỗi người dùng máy gì?
2. Danh sách **ngân hàng/ví** đang dùng? Ngân hàng nào có push/SMS/email?
3. Có sẵn lòng cài **companion Android** (sideload) không? Nếu iPhone, dùng Shortcuts được không?
4. Có cần **riêng tư** khoản cá nhân giữa 2 người không? Hay sổ chung hoàn toàn?
5. Phương pháp ngân sách mong muốn: **phong bì / 50-30-20 / zero-based**?
6. Có muốn quản lý **thẻ tín dụng, ví điện tử, sổ tiết kiệm, khoản vay** không?
7. Ưu tiên **nhanh có MVP** (5–7 tuần) hay **đầy đủ** (3–4 tháng)?
8. Dữ liệu cloud: chấp nhận **Google Drive/Apps Script** hay muốn **Tailscale/local only**?
9. Có cần **báo cáo thuế/doanh nghiệp** không? (Nếu có, phạm vi khác.)
10. Có muốn **nhập liệu bằng giọng nói/ảnh hóa đơn** trong tương lai không?

---

## 14. Việc cần làm trong 7 ngày tới

| Ngày | Việc | Kết quả |
|---|---|---|
| 1 | Trả lời 10 câu hỏi mục 13 | Chốt kênh, phạm vi, phương pháp |
| 2 | Liệt kê ngân hàng/ví + thiết bị | Bảng kênh thực tế |
| 3–4 | Thu thập 30–50 mẫu thông báo, ẩn danh | Fixture corpus |
| 5 | Review tài liệu này, ghi chú | Danh sách điều chỉnh |
| 6 | Chốt schema v2 + migration | Đặc tả P1 |
| 7 | Backup DB thật, chạy thử migration trên bản copy | Kết quả dry-run |

> Chưa code cho đến khi bạn duyệt kế hoạch và chốt các câu hỏi trên.

---

## Phụ lục A — Ví dụ thông báo & kỳ vọng parse

> Mẫu đã ẩn danh, chỉ minh họa.

### A.1. VCB SMS

```
VCB: TK 1234567890 biến động -1.000.000 VND 12/10/2026 14:30.
SD: 5.000.000 VND. ND: NGUYEN VAN A chuyen tien
```

Kỳ vọng:

```json
{
  "bank": "VCB",
  "direction": "out",
  "amount": 1000000,
  "occurredAt": "2026-10-12T14:30:00+07:00",
  "accountLast4": "7890",
  "counterparty": "NGUYEN VAN A",
  "balance": 5000000,
  "confidence": 100
}
```

### A.2. TCB push

```
Techcombank: TK 1903... -500,000 VND 12-10-2026 14:30.
So du: 10,000,000 VND. ND: Shopee
```

Kỳ vọng: `out`, `500000`, `accountLast4=1903`, `counterparty=Shopee`, `balance=10000000`.

### A.3. Momo

```
MoMo: Ban da thanh toan 50.000d cho Cua hang ABC.
```

Kỳ vọng: `out`, `50000`, `counterparty=Cua hang ABC`, confidence thấp hơn (không có tài khoản).

### A.4. Tin OTP (phải bị loại)

```
Ma OTP cua ban la 123456. Khong chia se ma nay.
```

Kỳ vọng: `ignored`, lý do `otp`.

### A.5. Tin quảng cáo (phải bị loại)

```
Uu dai 50% cho the tin dung. Dang ky ngay!
```

Kỳ vọng: `ignored`, lý do `marketing`.

---

## Phụ lục B — Từ điển dữ liệu

| Trường | Ý nghĩa | Ví dụ |
|---|---|---|
| `kind` | Bản chất giao dịch | `expense`, `transfer` |
| `account_id` | Tài khoản nguồn | `acc_vcb_t` |
| `to_account_id` | Tài khoản đích (transfer) | `acc_momo_t` |
| `source` | Kênh tạo | `sms`, `notification` |
| `status` | Trạng thái duyệt | `needs_review` |
| `confidence` | Độ tin cậy 0–100 | `92` |
| `raw_hash` | Hash chống trùng | `sha256:...` |
| `transfer_group_id` | Nhóm cặp transfer | `tg_...` |
| `exclude_from_report` | Loại khỏi P&L | `1` |
| `visibility` | Lọc hiển thị | `shared` |
| `period_month` | Kỳ ngân sách | `2026-10` |

---

## Phụ lục C — Nguyên tắc viết parser

1. Không dùng một regex khổng lồ; tách theo trường.
2. Luôn có fallback generic.
3. Không đoán số tiền nếu không chắc; đưa vào review.
4. Không lấy số dư làm số tiền.
5. Không auto-confirm giao dịch lớn/người lạ.
6. Mọi mẫu mới phải có fixture + test.
7. Parser version tăng khi thay đổi hành vi.
8. Ghi log lý do fail (không ghi full nội dung).
9. Ưu tiên tiếng Việt có dấu và không dấu.
10. Thà bỏ sót và nhập tay còn hơn ghi sai vào sổ.

---

## Phụ lục D — Checklist review trước khi code

- [ ] Đã chốt điện thoại Android/iPhone.
- [ ] Đã có danh sách ngân hàng/ví.
- [ ] Đã có 30–50 mẫu thông báo.
- [ ] Đã chốt mô hình tài khoản (có thẻ tín dụng/ví/tiết kiệm/vay không).
- [ ] Đã chốt cách xử lý vàng (asset hay expense).
- [ ] Đã chốt ngân sách (phong bì/50-30-20/zero-based).
- [ ] Đã chốt mức riêng tư.
- [ ] Đã chốt cloud (Apps Script/Tailscale/local).
- [ ] Đã backup DB thật.
- [ ] Đã duyệt phase P0–P1.

