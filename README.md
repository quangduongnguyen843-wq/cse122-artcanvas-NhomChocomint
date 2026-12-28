# ArtCanvas — Nhật Ký Họa Sĩ & Triển Lãm Nhỏ

Đồ án môn **CSE122 — Phát triển ứng dụng Web cơ bản (BTL-34)** của **Nhóm Chocomint**: hệ thống web hỗ trợ giảng dạy, luyện vẽ và trưng bày tác phẩm Mỹ thuật với 4 vai trò **Khách tham quan / Học sinh / Giáo viên / Quản trị viên**.

- **Bản Demo trực tuyến (GitHub Pages):** https://quangduongnguyen843-wq.github.io/cse122-artcanvas-NhomChocomint/
- **Kho mã nguồn GitHub:** https://github.com/quangduongnguyen843-wq/cse122-artcanvas-NhomChocomint
- **Công nghệ:** HTML5, CSS3 thuần, Vanilla JavaScript (ES6+), WebGL Three.js r147 nội bộ (`js/vendor/three.min.js`) cho Bảo tàng 3D; không dùng framework frontend.
- **Dữ liệu (Mock API):** JSON Server (`db.json`, cổng `3000`) kèm chế độ **Demo tĩnh** tự động fallback qua `localStorage` khi mở trên GitHub Pages.

---

## 1. Tính năng nổi bật

- **Hệ thống Chủ đề Danh họa & Dark Mode kính mờ:** Chuyển đổi giao diện theo các kiệt tác hội họa thế giới và Việt Nam (Van Gogh, Monet, Da Vinci, danh họa Việt Nam...) kết hợp chế độ Dark Mode kính mờ mượt mà.
- **Bảo tàng Triển lãm tranh 3D góc nhìn thứ nhất (WebGL · Three.js r147):**
  - Hành lang vòm gạch đỏ với 4 ngọn đuốc lập lòe; bấm **"Xem toàn bộ triển lãm"** mở tung cánh cửa đôi bước thẳng vào **Đại sảnh 3 khu trưng bày (23 tác phẩm)**: *Khu I · Kiệt tác Hội họa Thế giới* (tâm điểm **Nàng Mona Lisa** giữa phòng kèm hàng rào cọc đồng dây nhung đỏ), *Khu II · Mỹ thuật Hiện đại Việt Nam* (*Bác Hồ ở chiến khu Việt Bắc, Kết nạp Đảng ở Điện Biên Phủ, Gióng, Ra đảo, Em Thúy...*) và *Khu III · Tác phẩm Học sinh*.
  - Đồ họa **ACES Filmic + sRGB**, đèn rọi tranh ấm **3000K**, vật liệu **PBR** (sàn đá tối bóng mờ có vân, tường than phào chỉ nổi, khung mạ vàng nhiều cấp, cột đá cẩm thạch 24 rãnh, ghế gỗ óc chó, cọc đồng & dây nhung đỏ), 2 chế độ sáng/tối, nút tối ưu chất lượng **⚙ Cao / ⚙ Thấp**, di chuyển WASD/chuột/FPS/bản đồ mini và hộp ngắm tranh phóng to `100%–300%`.
  - **12 khách tham quan 3D bằng model `.glb` có khung xương & animation thật (CC0 1.0 · Quaternius):** đa dạng độ tuổi và trang phục lịch sự (3 khách đứng ngắm Mona Lisa phía ngoài dây chắn, đoàn **1 cô giáo + 3 học sinh đồng phục**, cặp đôi trò chuyện, 2 khách ngồi nghỉ trên ghế gỗ óc chó, khách dạo chậm); tự tránh tường/vật thể/người khác và né góc nhìn khi người dùng ngắm tranh cận cảnh.
- **Playlist 5 bản nhạc nền phát liên tục không ngắt trang:** Khung ứng dụng liên tục (`index.html` + `js/music.js`) dành cho Khách, Học sinh và Giáo viên; **tự động bật nhạc khi bước vào Bảo tàng 3D** (khách có thể bấm ⏸ dừng bất cứ lúc nào), tự lặp lại 1 bài đang chọn, không tự nhảy bài, có chế độ **Piano Offline** dự phòng và giữ nhạc chạy xuyên suốt khi chuyển trang.
- **Không gian học & thực hành Mỹ thuật toàn diện:**
  - Flashcard lật 3D, bài giảng có video & trắc nghiệm kiểm tra kiến thức.
  - **Xưởng vẽ Canvas** tự do, **Xưởng tô màu theo mẫu 75 bức** (`Easy / Medium / Hard`), và **Luyện vẽ tĩnh vật 3D** có bảng gợi ý quan sát trực tiếp.
  - **Mô hình AI hỗ trợ học tập:** Trợ lý gợi ý đề tài tự luyện **AI-3 chu trình 7 bước** (`js/ai-advisor.js`) và cửa sổ trợ lý nổi **AI Art / Cô Lucy** (`js/student-ai-chat.js`).
- **Luồng Giáo viên & Quản trị viên chặt chẽ:** Ra bài tập, ngân hàng đề, chấm điểm/nhận xét, gắn tranh lên tường Phòng 3D, phân tích lớp học, quản lý tài khoản khóa mềm và cấu hình danh mục thể loại / bảng màu / nét cọ.

---

## 2. Phân công thành viên (Nhóm Chocomint)

| Thành viên | Vai trò chính | Mảng phụ trách chính |
|---|---|---|
| **Nguyễn Minh Anh** *(Nhóm trưởng)* | **Giáo viên** | Hệ thống các trang Giáo viên (`teacher-*.html`, `js/teacher-*.js`, `css/teacher.css`), Luyện vẽ tĩnh vật 3D (`student-practice.html`, `visitor-still-life.html`), chấm điểm & bố trí triển lãm 3D |
| **Ngô Phan Tuệ Minh** | **Học sinh** | Các trang Học sinh (`student-dashboard.html`, `student-canvas.html`, `student-coloring.html` với 75 mẫu tô màu, `student-gallery.html`, `student-submission.html`), trợ lý nổi AI Art / Cô Lucy, khung Dark Mode kính mờ & menu dùng chung, trang xác thực/lỗi phụ (`login/register/forgot-password/403/404.html`), tài liệu chuẩn hóa Git (`docs/git-workflow.md`) |
| **Nguyễn Quang Dương** | **Khách & Quản trị viên** | Các trang Khách & Admin (`visitor-art-overview.html`, `visitor-gallery-preview.html`, `visitor-gallery-3d.html`, `visitor-art-feedback.html`, `admin-*.html`, `auth.html`), Bảo tàng 3D 3 khu PBR & 12 khách tham quan GLB (`js/gallery-3d.js`, `js/museum-visitors.js`), Playlist 5 nhạc nền xuyên suốt & tự động bật khi vào 3D (`index.html`, `js/music.js`), chủ đề danh họa (`js/themes.js`), mô hình AI-3 chu trình 7 bước (`js/ai-advisor.js`), phân quyền khóa vai trò, CSDL `db.json`, proxy máy chủ & triển khai bản Demo |

---

## 3. Cấu trúc thư mục

```text
cse122-artcanvas-NhomChocomint/
├── index.html                    # Khung ứng dụng liên tục giữ Playlist nhạc nền xuyên suốt
├── auth.html                     # Cổng đăng nhập & tự đăng ký Học sinh / Giáo viên
├── login.html / register.html    # Trang đăng nhập, đăng ký, quên mật khẩu & lỗi 403/404
├── forgot-password.html / 403.html / 404.html
├── db.json                       # CSDL mẫu tiếng Việt (JSON Server)
├── docs/
│   └── git-workflow.md           # Quy chuẩn nhánh, commit và PR theo Mục 16
├── .github/
│   └── pull_request_template.md  # Mẫu Pull Request bắt buộc kiểm tra checklist
├── scripts/
│   └── start-web-lan.mjs         # Máy chủ web + proxy /_api/* sang JSON Server (cổng 5500)
├── assets/
│   ├── gallery/                  # 10 kiệt tác thế giới & bảo vật Mỹ thuật Việt Nam độ phân giải cao
│   ├── models/visitors/          # 6 model người 3D GLB có khung xương (CC0 1.0 · Quaternius) + manifest 12 khách
│   └── themes/ / coloring/ ...   # Ảnh chủ đề danh họa, 75 mẫu tô màu (SVG/JPG), tư liệu mỹ thuật
├── css/
│   ├── common.css                # Design system, layout, Dark Mode, AI Art widget, nhạc nền
│   ├── gallery-3d.css            # Giao diện Bảo tàng 3D góc nhìn thứ nhất & hộp ngắm tranh
│   ├── visitor.css / student.css / teacher.css
├── js/
│   ├── api.js                    # CRUD API, chế độ Demo tĩnh, phiên đăng nhập localStorage
│   ├── auth.js                   # Xác thực phân quyền (hỗ trợ băm SHA-256 cho Admin)
│   ├── layout.js                 # Tự dựng Topbar/Sidebar, Dark Mode, cài đặt & AI Art nổi
│   ├── themes.js                 # Chủ đề danh họa thế giới & Việt Nam, vỏ shell liên tục
│   ├── music.js                  # Trình phát Playlist 5 bản nhạc lặp 1 bài, tự bật khi vào Bảo tàng 3D
│   ├── gallery-3d.js             # Engine Bảo tàng 3D 3 khu PBR & ánh sáng 3000K (Three.js r147)
│   ├── museum-visitors.js        # Hệ thống 12 khách tham quan 3D GLB (AI di chuyển, ngồi ghế, né góc nhìn)
│   ├── ai-advisor.js             # Mô hình AI-3 gợi ý đề tài tự luyện theo chu trình 7 bước
│   ├── vendor/                   # Three.js r147 + GLTFLoader, DRACOLoader, SkeletonUtils đóng gói nội bộ
│   ├── visitor.js                # Nghiệp vụ giao diện Khách & hiệu ứng parallax nền
│   ├── student-*.js              # Nghiệp vụ Học sinh (dashboard, canvas, coloring, practice, gallery, submission, ai-chat)
│   ├── teacher-*.js              # Nghiệp vụ Giáo viên (dashboard, theory, assignment, grading, analysis, ...)
│   └── admin-*.js                # Nghiệp vụ Quản trị viên (dashboard, users, catalog)
│
├── visitor-art-overview.html     # Khách: tổng quan mỹ thuật
├── visitor-gallery-preview.html  # Khách: triển lãm tiêu biểu (isFeatured)
├── visitor-gallery-3d.html       # Khách: bảo tàng triển lãm tranh 3D góc nhìn thứ nhất
├── visitor-still-life.html       # Khách: dạy vẽ tĩnh vật khối 3D
├── visitor-art-feedback.html     # Khách: góp ý & cảm nhận
│
├── student-dashboard.html        # HS: góc học tập (bài giảng, flashcard, trắc nghiệm, AI-3)
├── student-canvas.html           # HS: xưởng vẽ Canvas tự do
├── student-coloring.html         # HS: xưởng tô màu theo mẫu (75 tranh)
├── student-practice.html         # HS: luyện vẽ tĩnh vật 3D & bàn xếp hoa quả/bình lọ
├── student-gallery.html          # HS: phòng tranh cá nhân & so sánh Trước/Sau
├── student-submission.html       # HS: nộp bài & quản lý phiên bản
│
├── teacher-dashboard.html        # GV: bảng điều khiển giảng dạy
├── teacher-theory-manage.html    # GV: quản lý bài giảng, flashcard, trắc nghiệm
├── teacher-assignment.html       # GV: ra bài tập & quản lý đề
├── teacher-grading.html          # GV: chấm điểm, nhận xét & gắn tranh vào phòng 3D
├── teacher-class-analysis.html   # GV: phân tích kết quả lớp học
├── teacher-*.html                # GV: các luồng mở rộng (rubric, annotate, calendar, discussion, exhibition, students, parent-report, assignment-bank)
│
├── admin-dashboard.html          # Admin: bảng điều khiển hệ thống
├── admin-user-management.html    # Admin: quản lý người dùng (khóa mềm)
└── admin-catalog-config.html     # Admin: cấu hình genres / colorPalettes / brushPresets
```

---

## 4. Cài đặt & chạy dự án

### Cách 1 — Xem nhanh bản Demo Online (không cần cài đặt)
Truy cập trực tiếp: https://quangduongnguyen843-wq.github.io/cse122-artcanvas-NhomChocomint/

Trang tự động nạp dữ liệu từ `db.json` sang chế độ **Demo tĩnh**, mọi thao tác thêm/sửa/xóa và đăng ký thử được lưu trong `localStorage` của trình duyệt.

### Cách 2 — Chạy đầy đủ cục bộ với JSON Server (Node.js)

**Bước 1 — Khởi chạy JSON Server (cổng `3000`):**

```bash
npx json-server@0.17.4 --watch db.json --port 3000
```

> Kiểm tra nhanh: mở `http://localhost:3000/users` thấy dữ liệu JSON trả về là thành công.

**Bước 2 — Khởi chạy máy chủ web (cổng `5500`):**

```bash
node scripts/start-web-lan.mjs
```

Hoặc dùng tiện ích **Live Server** của VS Code (chuột phải `index.html` → *Open with Live Server*).
Sau đó mở trình duyệt tại `http://127.0.0.1:5500/`.

### Xử lý lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Trang báo *"Không kết nối được JSON Server"* | Chưa chạy Bước 1 hoặc sai cổng `3000`. Bật lại JSON Server rồi bấm **Thử lại**. |
| `npx json-server` báo lỗi tham số `--watch` | Dùng đúng phiên bản ghim `json-server@0.17.4`. |
| Mở bằng `file://` không chạy nhạc liên tục | Mở qua `http://127.0.0.1:5500/` hoặc link GitHub Pages để khung `index.html` duy trì nhạc xuyên suốt. |
| Muốn bật/tắt chế độ Demo tĩnh thủ công | Thêm `?demo=1` (bật) hoặc `?demo=0` (tắt) trên thanh địa chỉ URL. |

---

## 5. Quy ước dữ liệu (`db.json`) & phân quyền

- **Các bảng chính:** `users`, `genres`, `lessons`, `assignments`, `artworks`, `reviews`, `brushPresets`, `feedbacks`, `colorPalettes`, `aiAdvisorLogs`.
- **Không xóa cứng dữ liệu nghiệp vụ:** Áp dụng khóa mềm qua `status: "active" | "archived" | "disabled"`; tác phẩm theo chu trình `draft → submitted → graded → revised`.
- **Phân quyền & xác thực:**
  - Người dùng mới có thể tự đăng ký tài khoản **Học sinh** hoặc **Giáo viên** tại `auth.html`.
  - Các tài khoản mẫu sẵn có trong `db.json`:
    - **Giáo viên:** `ha.nguyen@artcanvas.vn`, `bao.pham@artcanvas.vn`
    - **Học sinh:** `chi.tran@student.artcanvas.vn`, `nam.do@student.artcanvas.vn`
    - **Quản trị viên (chấm bài / vận hành):** `giangvien.admin@artcanvas.vn`, `an.le@artcanvas.vn` *(xác thực bằng mã băm SHA-256)*.
- **Bố trí phòng tranh 3D:** Giáo viên chọn tranh trưng bày tại `teacher-grading.html`; dữ liệu lưu ở `artworks[].exhibit` và đồng bộ `isFeatured = true` cho cả `visitor-gallery-preview.html` và `visitor-gallery-3d.html`.

---

## 6. Quy trình Git & GitHub (Chuẩn Mục 16)

Nhóm tuân thủ quy trình chi tiết tại [docs/git-workflow.md](docs/git-workflow.md) và mẫu Pull Request tại [.github/pull_request_template.md](.github/pull_request_template.md):

- **Nhánh:** `main` (ổn định) ← `dev` (tích hợp & kiểm thử) ← `feature/...`, `fix/...`, `docs/...`.
- **Luồng công việc:** `task → branch → code → commit → push → PR → review (Approve) → merge dev → test → merge main`.
- **Conventional Commits:** Bắt buộc dùng tiền tố `feat:`, `fix:`, `style:`, `refactor:`, `docs:`, `chore:`; không dùng commit chung chung (`update`, `done`, `final`, `fix code`) và không `push --force`.

---

## 7. Kịch bản demo nghiệm thu

1. **Khách tham quan:** Mở `index.html` → trải nghiệm **Tổng quan Mỹ thuật** → bấm **"Xem toàn bộ triển lãm"** để cánh cửa đôi tự động mở bước vào **Bảo tàng 3D 3 khu** (nhạc nền tự động phát, khách có thể bấm ⏸ dừng nếu muốn) → ngắm **Nàng Mona Lisa**, 12 khách tham quan 3D, đổi chế độ sáng/tối, chuyển chất lượng **⚙ Cao / ⚙ Thấp** và bấm tranh phóng to `100%–300%`.
2. **Học sinh:** Đăng nhập hoặc đăng ký tài khoản tại `auth.html` → xem bài giảng, lật **Flashcard 3D**, làm **Trắc nghiệm**, dùng **AI-3 (chu trình 7 bước)**, vẽ tự do trên **Xưởng vẽ Canvas**, thử **Xưởng tô màu 75 mẫu**, xoay vật thể ở **Luyện vẽ tĩnh vật 3D** và hỏi trợ lý nổi **AI Art**.
3. **Giáo viên:** Đăng nhập tài khoản giáo viên → quản lý lý thuyết, tạo bài tập, chấm điểm bài nộp `submitted`, bật **Bố trí Phòng tranh 3D** rồi kiểm tra tranh xuất hiện trong phòng 3D.
4. **Quản trị viên:** Đăng nhập quyền Admin → kiểm tra thống kê hệ thống, quản lý người dùng (thêm/sửa/khóa mềm) và cấu hình thể loại, bảng màu, nét cọ.
5. **Kiểm tra trạng thái lỗi API:** Tắt JSON Server (khi chạy local không dùng `?demo=1`) → giao diện hiển thị trạng thái **Error** kèm hướng dẫn và nút **Thử lại**.
