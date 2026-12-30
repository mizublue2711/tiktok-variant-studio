# Báo cáo Rà soát & Chuẩn hóa Nội dung Tiếng Việt — Kingfoodmart Demo

> **Trạng thái:** Đã chốt (Giai đoạn 1 → Giai đoạn 2)  
> **Mục tiêu:** Chuẩn hóa 100% văn bản tiếng Việt trên Landing Page Demo Kingfoodmart trước khi tách module đa ngôn ngữ `src/demo/kingfoodmart/i18n/` (`VI | EN`) và gắn nút chuyển ngữ trên Navbar.

---

## Quyết định Quy chuẩn Đã Chốt (Final Decisions)

1. **Loại bỏ hoàn toàn từ `"thực chiến"`** — thay bằng **`demo`** hoặc **`bản mẫu`**:
   - Badge Sảnh 3D: **`BẢN MẪU · {spotlightItem.tag}`**
   - Lời chốt Mục 05: *"Đây là bản demo dựng từ dữ liệu công khai của chiến dịch Đại tiệc cuối năm Kingfoodmart..."*
   - Meta description (`index.html`): *"Demo Kingfoodmart: từ 1 dữ liệu gốc tạo 11 biến thể video & 3 tỷ lệ (9:16, 4:5, 1:1) trong 5–10 phút/clip, khóa Safe-Zone 0 lỗi đè chữ."*
2. **Thống nhất đối tượng & đơn vị:**
   - Dùng **`đội ngũ Marketing`** (thay cho `team Marketing` / `team`) và giữ **`brand`** ở Mục 04–05.
   - Dùng thống nhất **`5–10 phút/clip`** (thay cho `phút/bản`, `5 – 10 Phút / Bản`) và **`1–2 tiếng/clip`** trong bảng so sánh.
   - Metrics Sảnh 3D: `11` (`Biến thể video`) · `3` (`Tỷ lệ khung hình`) · `5–10` (`Phút/clip`).
3. **Giữ nguyên & đổi nhãn:**
   - Giữ nguyên nhãn `beats`: **`Hook / Body / Proof / CTA`**.
   - Đổi nhãn SVG 02: `TỐC ĐỘ XUẤT XƯỞNG` → **`TỐC ĐỘ SẢN XUẤT`**.
   - Đổi CTA Navbar: `Bấm chạy thử ngay` → **`Chạy thử ngay`** (đồng bộ Desktop & Mobile).
   - Đổi nhãn ma trận biến thể: `6 BẢN TIÊU BIỂU` → **`6 / 11 BẢN TIÊU BIỂU`**.
4. **Khắc phục triệt để lỗi hiểu nhầm, lộ thuật ngữ kỹ thuật & không nhất quán:**
   - Bảng so sánh Cột 2: `Cách dựng thủ công hiện tại` → **`Cách dựng video thủ công cũ`**.
   - Hàng 2 bảng so sánh: **`Nhân bản A/B Test (Đổi tệp khách)`** · *"...nhấn giá rẻ, combo gia đình, hàng tươi sống..."*; Hàng 4: **`Vùng an toàn (Safe-Zone)`**.
   - Xóa sạch chuỗi kỹ thuật nội bộ: `kingfood.png` → **`Mặt tiền siêu thị`**; `#FFD2BB` → **`nền kem ấm`** / **`nền kem thương hiệu`**; `Đỉnh BG & Chữ` → **`Nền đầu & Tiêu đề`**; `Mốc Sàn Xanh` → **`Cố định sàn xanh`**; `KFM-HOOK-05 · PAN DỌC FULL BG XUỐNG SÀN XANH` → **`MÔ PHỎNG LẮP RÁP · TỪ MẶT TIỀN ĐẾN THÀNH PHẨM`**.
   - Đồng nhất **`Cá Saba Na Uy`** (chip Scrollytelling + hóa đơn `RECEIPT_ITEMS`) và **`Kingfoodmart`** trong mọi câu văn xuôi (`KINGFOODMART` chỉ dùng trong mockup UI/logo).
   - Chip Safe-Zone ở Mục 02 động theo tỷ lệ: `9:16` → **`✓ Safe-Zone TikTok: 0 lỗi đè chữ`**, `4:5` / `1:1` → **`✓ Vùng an toàn: 0 lỗi đè chữ`**.
   - Rút gọn nhãn ở Mục 02 & Mục 04 để không tràn khung khi dịch EN: `XEM TRƯỚC · HOOK 3S`, `Sao chép cấu hình Hook`, `Chạy thử theo dữ liệu chiến dịch`, `Liên hệ chạy thử ↗`, caption đáy SVG 01 (`Tận dụng tài nguyên sẵn có`) & SVG 03 (`Tối ưu nhanh theo số liệu thực tế`).
   - Đồng bộ SEO `<title>` (~64 ký tự), `<meta description>` (~146 ký tự), JSON-LD và Semantic Fallback HTML trong `#root` của `public/demo/kingfoodmart/index.html`.

---

## Bảng Rà soát & Chuẩn hóa Chi tiết theo Section

### 1. Navbar & Interlude (`KingfoodmartDemoApp.tsx`)

| Vị trí (File / Mục) | Nội dung tiếng Việt cũ | Vấn đề / Nguy cơ hiểu nhầm | Nội dung tiếng Việt chuẩn (Đã chốt) |
| :--- | :--- | :--- | :--- |
| Navbar Brand | `Kingfoodmart Campaign Engine` | Chuẩn thương hiệu, nhất quán với `og:site_name`. | `Kingfoodmart Campaign Engine` |
| Navbar CTA (Desktop) | `Bấm chạy thử ngay` | Hơi dài & khẩu ngữ so với bản mobile (`Chạy thử ngay`). | **`Chạy thử ngay`** *(đồng bộ Desktop & Mobile)* |
| Navbar Links | `Sảnh 3D` · `Hành trình` · `Thử Hook` · `So sánh` · `Liên hệ` | Ngắn gọn, rõ ràng. | *(Giữ nguyên)* |
| Interlude Tag | `100% · KẾT THÚC PHẦN XEM TỰ ĐỘNG` | `xem tự động` dễ hiểu nhầm là video tự phát. | **`100% · KẾT THÚC HÀNH TRÌNH CUỘN`** |
| Interlude H2 | `Đã xong phần xem tự động — Dừng tay bấm thử tỷ lệ & đổi Hook trực tiếp bên dưới` | Câu dài, lặp ý. | **`Xem xong quy trình rồi — Trực tiếp thử tỷ lệ & đổi Hook bên dưới`** |
| Interlude Sub | `Tự do chuyển 9:16 · 4:5 · 1:1, bật giả lập nút TikTok, nghe âm thanh hoặc gõ tiêu đề Hook riêng cho chiến dịch.` | Chưa khớp tên nút bên dưới (`Mô phỏng giao diện TikTok`). | **`Tự do chuyển 9:16 · 4:5 · 1:1, bật mô phỏng giao diện TikTok, nghe âm thanh hoặc nhập tiêu đề Hook riêng.`** |

### 2. 00 Sảnh 3D (`CinemaCylinderLobby.tsx`)

| Vị trí (File / Mục) | Nội dung tiếng Việt cũ | Vấn đề / Nguy cơ hiểu nhầm | Nội dung tiếng Việt chuẩn (Đã chốt) |
| :--- | :--- | :--- | :--- |
| Badge | `DEMO THỰC CHIẾN · {spotlightItem.tag}` | Loại bỏ từ `"thực chiến"`. | **`BẢN MẪU · {spotlightItem.tag}`** |
| H1 | `Từ 1 dữ liệu gốc → 11 biến thể Video & 3 tỷ lệ đa kênh.` | Không nhất quán viết hoa `Video`. | **`Từ 1 dữ liệu gốc → 11 biến thể video & 3 tỷ lệ đa kênh.`** |
| Metrics | `11` (`Biến thể Video`) · `3` (`Tỷ lệ Đa nền tảng`) · `5 – 10` (`Phút / Bản`) | Không nhất quán đơn vị (`Bản` vs `clip`) & khoảng trắng. | **`11`** (`Biến thể video`) · **`3`** (`Tỷ lệ khung hình`) · **`5–10`** (`Phút/clip`) |
| Nút xem clip | `▶ Xem trọn clip` | Ngắn gọn, tự nhiên. | *(Giữ nguyên)* |
| Scroll Cue | `Cuộn xuống để xem hành trình đóng gói tự động ↓` | Hơi dài ở đáy màn hình đầu. | **`Cuộn để xem hành trình lắp ráp ↓`** |
| Skip Inline | `Tới thẳng Trạm Thử Hook ↗` | Rõ ràng, ngắn gọn. | *(Giữ nguyên)* |

### 3. 01 Scrollytelling (`ScrollytellingRail.tsx` & `data.ts`)

| Vị trí (File / Mục) | Nội dung tiếng Việt cũ | Vấn đề / Nguy cơ hiểu nhầm | Nội dung tiếng Việt chuẩn (Đã chốt) |
| :--- | :--- | :--- | :--- |
| Parting Meta | `KFM-HOOK-05 · PAN DỌC FULL BG XUỐNG SÀN XANH` | Lọt thuật ngữ kỹ thuật nội bộ. | **`MÔ PHỎNG LẮP RÁP · TỪ MẶT TIỀN ĐẾN THÀNH PHẨM`** |
| Parting Headline | `TỪ 1 DỮ LIỆU GỐC` / `LẮP RÁP TỰ ĐỘNG` | Mạnh mẽ, súc tích. | *(Giữ nguyên)* |
| Chip trái (Nấc 2/3) | `-40%` · `Cá Saba Nauy` | Chưa đồng nhất với hóa đơn. | **`-40%` · `Cá Saba Na Uy`** |
| Chip phải (Nấc 3) | `-50%` · `Lì xì Hộp Quà 3D` | Rõ ràng. | *(Giữ nguyên)* |
| Hóa đơn (`RECEIPT_ITEMS`) | `Cá saba Nauy 300g` | Khác chữ hoa/thường & chính tả với chip trái. | **`Cá Saba Na Uy 300g`** |
| Thước đo (`RAIL_STEPS`) | `Đỉnh BG & Chữ` · `Rơi qua Mặt Tiền` · `Mốc Sàn Xanh` · `Menu Giảm Giá` | Lọt viết tắt `BG`, khó hiểu khi chưa thấy hình. | **`Nền đầu & Tiêu đề`** (`Mở đầu`) · **`Rơi qua mặt tiền`** (`Sản phẩm`) · **`Cố định sàn xanh`** (`Hộp quà`) · **`Hoàn thiện Deal`** (`Giao diện`) |

### 4. 02 Trạm Thử (`PlaygroundSection.tsx`)

| Vị trí (File / Mục) | Nội dung tiếng Việt cũ | Vấn đề / Nguy cơ hiểu nhầm | Nội dung tiếng Việt chuẩn (Đã chốt) |
| :--- | :--- | :--- | :--- |
| Eyebrow & Title | `02 // TRẠM XEM TRỌN CLIP & THỬ ĐỔI HOOK` · `Đổi tỷ lệ đa kênh & thử đổi Hook 3 giây đầu ngay trên trình duyệt` | Lặp từ `đổi` / `thử đổi`. | **`02 // TRẠM THỬ VIDEO & ĐỔI HOOK`** · **`Đổi tỷ lệ đa kênh & thử Hook 3 giây đầu ngay trên trình duyệt`** |
| Lead | `Dừng cuộn tại đây để xem trọn từng biến thể, bật/tắt tiếng, hoặc chủ động chọn 3 nút Hook mẫu / gõ tiêu đề riêng của chiến dịch.` | Hơi dài dòng. | **`Xem trọn từng biến thể, bật/tắt tiếng, chọn nhanh 3 mẫu Hook hoặc nhập tiêu đề riêng cho chiến dịch.`** |
| Safe-Zone Status Chip | `✓ Safe-Zone TikTok: 0 lỗi đè chữ` | Cố định chữ `TikTok` ngay cả ở tỷ lệ `4:5` / `1:1`. | `9:16`: **`✓ Safe-Zone TikTok: 0 lỗi đè chữ`** · `4:5` / `1:1`: **`✓ Vùng an toàn: 0 lỗi đè chữ`** |
| TikTok Overlay | `Đang follow` | Khác giao diện TikTok thực tế. | **`Đang Follow`** |
| Controls | `↻ Chỉ lặp 3s Hook` | Chưa nhất quán nhãn ngắn. | **`↻ Lặp Hook 3s`** |
| Matrix Head | `6 BẢN TIÊU BIỂU` | Người xem có thể thắc mắc so với `11 biến thể` ở Sảnh 3D. | **`6 / 11 BẢN TIÊU BIỂU`** |
| Hook Preview Tag | `LIVE PREVIEW · 3S HOOK` *(lặp 2 lần)* | Lặp & xen tiếng Anh giữa UI tiếng Việt. | Cluster head: **`TÙY CHỈNH NHANH`** · Card tag: **`XEM TRƯỚC · HOOK 3S`** |
| Copy Hook Button | `Sao chép cấu hình Hook này` | Thừa từ `này`. | **`Sao chép cấu hình Hook`** |
| Run Campaign Button | `Chạy thử với dữ liệu chiến dịch của bạn` | Quá dài, dễ tràn khi dịch EN. | **`Chạy thử theo dữ liệu chiến dịch`** |
| Brief Drawer CTA | `Đặt lịch chạy thử ↗` | Thực tế trỏ về `#contact`. | **`Liên hệ chạy thử ↗`** |
| Brief Copy Payload | `Yêu cầu test KINGFOODMART Campaign Engine — ...` | Dùng ALL CAPS trong văn xuôi. | **`Yêu cầu chạy thử Kingfoodmart Campaign Engine — ...`** |

### 5. 03 So sánh (`ComparisonWorkflowFooter.tsx`)

| Vị trí (File / Mục) | Nội dung tiếng Việt cũ | Vấn đề / Nguy cơ hiểu nhầm | Nội dung tiếng Việt chuẩn (Đã chốt) |
| :--- | :--- | :--- | :--- |
| Table Header Cột 2 | `Cách dựng thủ công hiện tại` | Dễ hiểu nhầm chính tác giả đang dựng thủ công ở hiện tại. | **`Cách dựng video thủ công cũ`** |
| Row 1 (Giá trị) | `1 – 2 tiếng / clip` vs `5 – 10 phút / clip` | Chưa đồng nhất khoảng trắng. | **`1–2 tiếng/clip`** vs **`5–10 phút/clip`** |
| Row 2 (Criterion) | `Thử nghiệm A/B Test (Đổi tệp khách)` | Lặp nghĩa `Thử nghiệm` & `Test`. | **`Nhân bản A/B Test (Đổi tệp khách)`** |
| Row 2 (Cột 3) | `...đánh vào giá rẻ, combo gia đình, hàng tươi sống...` | Khẩu ngữ. | **`...nhấn giá rẻ, combo gia đình, hàng tươi sống...`** |
| Row 4 (Criterion) | `Kiểm soát lỗi hiển thị (Safe-Zone)` | Chuẩn hóa thuật ngữ. | **`Vùng an toàn (Safe-Zone)`** |

### 6. 04 Quy trình & Infographic SVG (`WorkflowStackingSection.tsx`)

| Vị trí (File / Mục) | Nội dung tiếng Việt cũ | Vấn đề / Nguy cơ hiểu nhầm | Nội dung tiếng Việt chuẩn (Đã chốt) |
| :--- | :--- | :--- | :--- |
| Section Title | `Tương thích 100% với cách làm việc hiện tại của các Brand` | Gọn hơn, giữ `brand`. | **`Tương thích 100% với quy trình sẵn có của brand`** |
| Card 01 / 02 / 03 Copy | Dùng `team` / `team Marketing` / `5–10 phút/bản` | Đồng nhất đối tượng & đơn vị. | **`đội ngũ Marketing`** · **`5–10 phút/clip`** |
| SVG 01 Bottom Caption | `Nguồn đầu vào giữ nguyên từ team Marketing` | Dễ tràn khi dịch EN. | **`Tận dụng tài nguyên sẵn có`** |
| SVG 02 Speed Label | `TỐC ĐỘ XUẤT XƯỞNG` | Đổi nhãn theo chốt & tránh chạm bar. | **`TỐC ĐỘ SẢN XUẤT`** |
| SVG 03 Bottom Caption | `Phản ứng nhanh theo số liệu quảng cáo thực tế` | Dễ tràn khi dịch EN. | **`Tối ưu nhanh theo số liệu thực tế`** |

### 7. 05 Lời chốt & Footer (`ComparisonWorkflowFooter.tsx`)

| Vị trí (File / Mục) | Nội dung tiếng Việt cũ | Vấn đề / Nguy cơ hiểu nhầm | Nội dung tiếng Việt chuẩn (Đã chốt) |
| :--- | :--- | :--- | :--- |
| Title | `Sẵn sàng đưa vào chạy thử nghiệm ngay cho chiến dịch tiếp theo` | Lặp từ `thử nghiệm`. | **`Sẵn sàng triển khai chạy thử cho chiến dịch tiếp theo`** |
| Quote | `“Đây là bản thử nghiệm ... cùng team ... quy trình hiện tại của các brand ...”` | Thiếu tự tin & chưa nhất quán `team`/`thực chiến`. | **`“Đây là bản demo dựng từ dữ liệu công khai của chiến dịch Đại tiệc cuối năm Kingfoodmart. Khi đồng hành cùng đội ngũ Marketing, hệ thống đóng vai trò một trạm tăng tốc độc lập: giữ nguyên quy trình sẵn có của brand, nhưng giúp nhân bản nhanh biến thể video để liên tục thử nghiệm và tối ưu doanh thu thực tế.”`** |

### 8. Dữ liệu Trung tâm (`src/demo/kingfoodmart/data.ts`)

- Tách toàn bộ chuỗi hiển thị sang `src/demo/kingfoodmart/i18n/` (`types.ts`, `vi.ts`, `en.ts`, `context.tsx`); giữ `data.ts` thuần kỹ thuật.
- Sửa các tiêu đề/mô tả trong `vi.ts`:
  - `v05.title`: `Xe đẩy 3D nền #FFD2BB -50%` → **`Xe đẩy 3D nền kem ấm -50%`**
  - `LOBBY_ITEMS[2].title`: `Xe đẩy 3D nền kem #FFD2BB` → **`Xe đẩy 3D nền kem thương hiệu`**
  - `v11.title`: `Xe đẩy 3D + Mặt tiền kingfood.png -50%` → **`Xe đẩy 3D + Mặt tiền siêu thị -50%`**
  - `v05`, `v08`, `v11` (`shortDesc`): `KINGFOODMART` → **`Kingfoodmart`**
  - `RECEIPT_ITEMS[1]`: `Cá saba Nauy 300g` → **`Cá Saba Na Uy 300g`**
  - `beats`: Giữ nguyên **`Hook / Body / Proof / CTA`**

### 9. SEO / Meta & Semantic Fallback (`public/demo/kingfoodmart/index.html`)

| Vị trí | Nội dung cũ | Nội dung chuẩn (Đã chốt) |
| :--- | :--- | :--- |
| `<title>` / `og:title` / `twitter:title` | 98 ký tự (quá dài) | **`Tự động hóa video: 1 dữ liệu gốc ra 11 biến thể \| Kingfoodmart`** |
| `<meta description>` / `og:description` / `twitter:description` | 224 ký tự, chứa `"thực chiến"`, `"xuất xưởng"` | **`Demo Kingfoodmart: từ 1 dữ liệu gốc tạo 11 biến thể video & 3 tỷ lệ (9:16, 4:5, 1:1) trong 5–10 phút/clip, khóa Safe-Zone 0 lỗi đè chữ.`** |
| Semantic Fallback `#root` | Lặp các lỗi cũ (`Cách dựng thủ công hiện tại`, `kingfood.png`, `#FFD2BB`, `Đỉnh BG`, `thực chiến`, `xuất xưởng`) | Đồng bộ 100% theo `vi.ts` |
| `scripts/build_demo.mjs` | Không chứa text hiển thị | *(Không cần chỉnh sửa)* |
