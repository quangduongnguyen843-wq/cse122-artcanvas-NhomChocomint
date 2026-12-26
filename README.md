# ArtCanvas — Nhật Ký Họa Sĩ & Triển Lãm Nhỏ

Đồ án **CSE122 — Phát triển ứng dụng Web cơ bản**: hệ thống hỗ trợ giảng dạy và học tập
môn Mỹ thuật (bố cục, màu sắc, phối cảnh) với 4 vai trò **Khách / Học sinh / Giáo viên / Quản trị viên**.

- **Công nghệ:** HTML5, CSS3 thuần, Vanilla JavaScript (ES6+) — không React/Vue/Bootstrap/Tailwind.
- **Dữ liệu:** JSON Server chạy tại `http://localhost:3000` với file `db.json`.
- **Phong cách:** Tạp chí / Editorial — giấy ngà `#FAF8F5`, mực `#1C1917`, đỏ son `#C2410C`,
  xanh chàm `#1E3A5F`, xanh rêu `#3F6212`; tiêu đề Playfair Display, nội dung Inter.

---

## 1. Cấu trúc thư mục

```
artcanvas/
├── index.html                    # Tự chuyển hướng sang visitor-art-overview.html
├── db.json                       # 9 bảng dữ liệu mẫu tiếng Việt (JSON Server)
├── README.md
├── css/
│   └── common.css                # Biến thiết kế, layout, component, 3 trạng thái, flashcard, quiz
├── js/
│   ├── api.js                    # apiGet/apiPost/apiPatch/apiDelete + phiên đăng nhập localStorage
│   └── layout.js                 # Tự render Topbar/Sidebar theo data-role, Demo Switcher, toast, modal
│
├── visitor-art-overview.html     # Khách: tổng quan mỹ thuật
├── visitor-gallery-preview.html  # Khách: triển lãm tiêu biểu (isFeatured)
├── visitor-gallery-3d.html       # Khách: phòng tranh 3D (CSS 3D transforms, toàn màn hình bằng nút hoặc phím F)
├── visitor-still-life.html       # Khách: dạy vẽ tĩnh vật (bàn xoay khối CSS 3D: xoay, zoom, sáng – bóng đổ, góc nhìn)
├── visitor-art-feedback.html     # Khách: góp ý & cảm nhận (feedbacks)
│
├── student-dashboard.html        # HS: góc học tập (flashcard + quiz demo có sẵn)
├── student-canvas.html           # HS: xưởng vẽ canvas (brushPresets + colorPalettes)
├── student-practice.html         # HS: luyện vẽ tĩnh vật 3D trên canvas (xoay, zoom, sáng – bóng đổ, xếp hoa quả & bình lọ) + dạy vẽ tích hợp
├── student-gallery.html          # HS: phòng tranh cá nhân (so sánh Trước & Sau)
├── student-submission.html       # HS: nộp bài & phiên bản
│
├── teacher-dashboard.html        # GV: bảng điều khiển
├── teacher-theory-manage.html    # GV: quản lý lý thuyết (lessons + flashcards + quiz)
├── teacher-assignment.html       # GV: ra bài tập
├── teacher-grading.html          # GV: chấm điểm & nhận xét + treo tranh vào phòng 3D
├── teacher-class-analysis.html   # GV: phân tích lớp học
│
├── admin-dashboard.html          # Admin: bảng điều khiển hệ thống
├── admin-user-management.html    # Admin: quản lý người dùng (khóa mềm)
└── admin-catalog-config.html     # Admin: cấu hình genres / colorPalettes / brushPresets
```

## 2. Cài đặt & chạy (2 bước)

**Bước 1 — Bật JSON Server** (cần Node.js; mở terminal tại thư mục dự án):

```bash
npx json-server@0.17.4 --watch db.json --port 3000
```

> Ghim bản `0.17.4` vì cú pháp `--watch` thuộc dòng 0.x. Kiểm tra nhanh: mở
> `http://localhost:3000/users` trên trình duyệt phải thấy JSON.

**Bước 2 — Mở giao diện.** Khuyến nghị dùng tiện ích **Live Server** của VS Code
(chuột phải `index.html` → *Open with Live Server*, địa chỉ `http://127.0.0.1:5500`).
Mở trực tiếp file bằng trình duyệt vẫn chạy, nhưng Live Server ổn định hơn cho `fetch`.

`index.html` tự chuyển sang `visitor-art-overview.html`. Mọi trang đều có thanh
**"Chuyển nhanh vai trò"** (góc dưới Sidebar, hoặc trên Topbar với Khách) để test đủ 4 vai trò.

### Xử lý lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Trang báo "Không kết nối được JSON Server" | Chưa chạy Bước 1, hoặc sai cổng 3000. Bấm **Thử lại** sau khi bật server. |
| `npx json-server` báo lỗi tham số `--watch` | Bạn đang dùng bản 1.x — chạy đúng lệnh ghim `json-server@0.17.4`. |
| Cổng 3000 bị chiếm | Đổi `--port 3001` và sửa `API_BASE` trong `js/api.js` cho khớp. |
| Đã thêm `?demo=1` nhưng sửa dữ liệu không thấy ở trang khác | Ở máy lập trình viên (localhost) chế độ Demo luôn nạp lại `db.json`; thêm `?demo=1` chủ yếu dành cho GitHub Pages. Trên máy có JSON Server thì bỏ cờ này để mọi thay đổi ghi thẳng vào `db.json`. |

### Chế độ Demo tĩnh (không cần Node)

Thêm `?demo=1` vào URL (hoặc truy cập bản publish trên GitHub Pages) → trang dùng
bản `db.json` nạp về, mọi thao tác thêm/sửa/xóa lưu trong `localStorage` của trình duyệt
và báo "Đã nạp dữ liệu Demo" ở thanh trạng thái đầu trang. Dùng `?demo=0` để tắt cờ.

## 3. Quy ước dữ liệu (`db.json`)

9 bảng: `users`, `genres`, `lessons`, `assignments`, `artworks`, `reviews`, `brushPresets`, `feedbacks`, `colorPalettes`.

- **Khóa ngoại:** `lessons.genreId/teacherId`, `assignments.genreId/teacherId`,
  `artworks.studentId/assignmentId/paletteId/brushPresetId`, `reviews.artworkId/teacherId`.
- **Không xóa cứng dữ liệu nghiệp vụ** — dùng trạng thái:
  - Chung: `status: "active" | "archived" | "disabled"`.
  - Tác phẩm: `status: "draft" | "submitted" | "graded" | "revised"`.
- **Trước & Sau sửa:** bản sửa có `parentArtworkId` trỏ về bản gốc và `version` tăng dần.
- **Triển lãm khách:** chỉ trưng bày tác phẩm `isFeatured: true`, kèm nhận xét từ `reviews`.
- **Bố trí phòng tranh 3D:** thầy cô sắp tranh ngay trên `teacher-grading.html`, dữ liệu ghi vào
  `artworks[].exhibit = { active, wall, order, note, spotlight, updatedAt }`
  (`wall`: `back` \| `left` \| `right`; sức chứa 3/2/2) và luôn đồng bộ `isFeatured = active`
  để trang Khách cũ không cần đổi bộ lọc.
- **Hai cách xem phòng tranh:** `visitor-gallery-preview.html` (lưới ảnh, giữ nguyên) và
  `visitor-gallery-3d.html` (đi bộ trong phòng, có nút **Toàn màn hình** / phím **F**); trang HS
  `student-gallery.html` nối sang bản 3D bằng cụm `sg-viewswitch`.
- **Dạy vẽ tĩnh vật cho Khách:** `visitor-still-life.html` dựng khối bằng CSS 3D thuần
  (xoay, phóng to, dời đèn, bóng đổ, góc nhìn dựng sẵn) — bản rút gọn của `student-practice.html`.
- **Dạy vẽ tích hợp trong `student-practice.html`:** ngoài bàn vẽ canvas, trang HS có khối kiến thức
  ngay dưới stage — `sp-tones` (năm bậc sáng tối), `sp-steps` (bốn bước dựng hình), `sp-tips` (ba mẹo đọc
  bóng / chọn góc / thang xám) — và bảng **Gợi ý quan sát** `#sp-coach` do `updateCoach()` trong
  `js/student-practice.js` viết lại mỗi lần xoay, đổi đèn hoặc bật/tắt bóng đổ.
- **Bàn xếp tĩnh vật (`student-practice.html`):** thẻ **Tự xếp: hoa quả & bình** chuyển stage sang chế độ xếp bàn.
  Thư viện `OBJECTS` trong `js/student-practice.js` có 6 loại quả (táo, cam, lê, chuối, chanh, nho) và
  4 bình/lọ (bình hoa tròn, lọ cao, chai thủy tinh, bình có quai) dựng bằng `latheMesh` + `tubeMesh`,
  chọn qua lưới `sp-palette`. Bàn xếp nằm ở `scene.items` (`{ id, obj, x, z, s, rot }`, kẹp trong ±2.4):
  bấm vật trên bàn để chọn, kéo để xếp lại, `Cỡ`/`Nghiêng`, **Nhân đôi / Bỏ vật / Xếp mẫu / Dọn bàn**,
  `Shift` + phím mũi tên đẩy từng nấc, `Delete` bỏ vật, `Esc` bỏ chọn. `updateCoach()` có nhánh riêng cho
  chế độ xếp (số vật, thiếu bình cao làm tâm điểm, vật lồng nhau, tương quan cao thấp và trước sau).
- **Flashcard / Quiz:** nhúng trong `lessons[].flashcards` và `lessons[].quiz`.
- **Phiên đăng nhập giả lập:** `localStorage` khóa `artcanvas.currentUser`
  (`getCurrentUser` / `setCurrentUser` / `logout` trong `js/api.js`).

## 4. Quy ước giao diện & khung trang

- Mỗi trang khai báo `<body data-role="visitor|student|teacher|admin" data-page="tên-file" data-resource="bảng" data-query="…">`.
- `js/layout.js` tự dựng **Topbar gọn + Footer điều hướng** cho Khách, **Sidebar + Header**
  (mobile có nút ☰ đóng/mở) cho 3 vai trò còn lại, và tự đánh dấu menu `active`.
- `data-resource` + `data-query`: layout tự gọi API đầu trang và hiển thị đúng
  **Loading → Empty / Error (có nút Thử lại) / OK** trong `#api-status` — mọi màn hình con phải giữ đủ 3 trạng thái này.
- Component dùng chung trong `css/common.css`: `.btn`, `.card` / `.frame-card` (khung tranh),
  `.badge`, `.table-editorial`, `.form-group`, `.modal`, `.toast`, `.state-loading/.state-empty/.state-error`,
  `.flashcard` (lật 3D), `.quiz`, `.palette` (dải màu).
- Demo hoạt động của flashcard + trắc nghiệm nằm sẵn trong `student-dashboard.html`.

## 5. Phân công 3 thành viên (mỗi người 5 trang)

| Thành viên | Trang phụ trách | Mảng chính |
|---|---|---|
| **Thành viên 1** | `visitor-art-overview`, `visitor-gallery-preview`, `visitor-art-feedback`, `student-dashboard`, `student-gallery` | Khách + phía xem của Học sinh |
| **Thành viên 2** | `student-canvas`, `student-submission`, `teacher-dashboard`, `teacher-assignment`, `teacher-grading` | Canvas, nộp bài, chấm điểm |
| **Thành viên 3** | `teacher-theory-manage`, `teacher-class-analysis`, `admin-dashboard`, `admin-user-management`, `admin-catalog-config` | Nội dung, thống kê, Admin |

**File chung** (`css/common.css`, `js/api.js`, `js/layout.js`, `db.json`): chỉ sửa qua
PR riêng có cả nhóm review — trang của ai người nấy chỉ thêm CSS/JS riêng trong file của mình
hoặc file `css/<tên-trang>.css`, `js/<tên-trang>.js` mới.

## 6. Quy tắc Git

**Nhánh:**

- `main` — bản ổn định, chỉ nhận merge từ `dev` khi cả nhóm duyệt.
- `dev` — nhánh tích hợp chung, merge feature vào đây trước.
- `feature/<tên-trang>` — ví dụ `feature/student-canvas`, `feature/admin-user-management`.
- `fix/<mô-tả-ngắn>` cho sửa lỗi, `chore/<mô-tả>` cho việc nền (cập nhật db.json, README…).

**Quy trình:** tách nhánh từ `dev` → code → commit → push → mở Pull Request vào `dev`
→ 1 thành viên khác review → merge. Không push thẳng vào `main`.

**Conventional Commit** (tiếng Việt hoặc Anh đều được, miễn đúng prefix):

```
feat(student-canvas): thêm bảng chọn preset nét bút
fix(api): báo lỗi rõ khi JSON Server chưa chạy
style(common): chỉnh badge trạng thái revised sang đỏ son
docs(readme): bổ sung hướng dẫn chạy json-server 0.17.4
chore(db): thêm bản ghi feedbacks mẫu
refactor(layout): tách hàm render sidebar
```

## 7. Kịch bản demo nghiệm thu

1. Mở `index.html` → tự vào **Tổng quan Mỹ thuật** (Khách) — thanh API báo đã kết nối.
2. Footer → **Triển lãm Tiêu biểu**: thấy tranh `isFeatured` kèm nhận xét giáo viên.
3. Demo Switcher → **Học sinh**: Góc học tập có flashcard lật + trắc nghiệm chạy được.
   Mục **Luyện vẽ tĩnh vật**: kéo chuột để xoay, lăn chuột để zoom, đổi góc sáng và bật/tắt nét;
   bảng **Gợi ý quan sát** đổi theo từng thao tác, bên dưới là năm bậc sáng tối + bốn bước dựng hình.
   Bấm thẻ **Tự xếp: hoa quả & bình** → chọn **Xếp mẫu** hoặc thêm từng vật từ lưới *Hoa quả / Bình, lọ*,
   kéo vật trên bàn để xếp, thử **Nhân đôi**, **Cỡ**, `Shift` + mũi tên rồi đọc bảng Gợi ý quan sát nhận xét
   về tương quan cao thấp và trước sau của nhóm.
4. Demo Switcher → **Giáo viên**: Chấm điểm thấy hàng đợi `status=submitted`. Ngay trên bảng chấm điểm có
   khối **Bố trí Phòng tranh 3D**: bật treo một tác phẩm, chọn tường/thứ tự, viết chú thích bảng tên, chọn
   tác phẩm tâm điểm rồi mở **Phòng tranh 3D** (Khách) kiểm tra — tranh hiện đúng tường và đúng thứ tự.
5. Demo Switcher → **Admin**: Quản lý người dùng thấy đủ 5 tài khoản, thử khóa mềm 1 tài khoản.
6. Tắt JSON Server, tải lại trang bất kỳ → trạng thái **Error** hiện hướng dẫn + nút Thử lại.