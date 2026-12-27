# Quy trình Git & GitHub — Nhóm Chocomint (ArtCanvas · BTL-34)

Tài liệu chuẩn hóa theo **Mục 16 — Kho mã nguồn GitHub** của đề bài BTL-34.

## 1. Cấu trúc nhánh
- `main`: nhánh phát hành ổn định (chỉ nhận merge từ `dev` qua Pull Request sau khi đã test).
- `dev`: nhánh tích hợp kiểm thử (nhận merge từ các nhánh `feature/...` qua Pull Request có review).
- `feature/...`: nhánh phát triển theo từng tính năng / vai trò:
  - `feature/student-canvas` — Học sinh & giao diện dùng chung (`css/common.css`, `js/layout.js`).
  - `feature/admin-visitor` — Khách tham quan & Quản trị viên.
  - `feature/teacher-flows` — Giáo viên.
  - `feature/3d-rooms` — Không gian triển lãm 3D.

## 2. Quy trình chuẩn
`task → branch → code → commit → push → PR → review → merge dev → test → merge main`

1. Tạo nhánh mới từ `dev`: `git checkout dev && git pull origin dev && git checkout -b feature/<ten-task>`
2. Commit theo chuẩn **Conventional Commits**:
   - `feat:` thêm tính năng mới
   - `fix:` sửa lỗi
   - `style:` chỉnh giao diện / CSS
   - `refactor:` tái cấu trúc code
   - `docs:` tài liệu
   - `chore:` bảo trì / cấu hình
3. Mở **Pull Request** trên GitHub vào `dev`, gắn mẫu `.github/pull_request_template.md`.
4. Thành viên khác (`SV1`/`SV2`/`SV3`) **review & approve** rồi mới merge vào `dev`.
5. Kiểm thử toàn bộ trên `dev` xong mới mở PR **`dev` → `main`**.

## 3. Ghi chú rà soát lịch sử trước đó
- 64/66 commit hiện tại tuân thủ đúng Conventional Commits (2 ngoại lệ cũ không sửa lại lịch sử chung: `4cdf5e5 Initial commit`, `f61e964 data(lesson): ...`).
- Không dùng `git push --force` lên `dev` hoặc `main`.
- Nhánh `origin/feature/student-pages` còn 3 commit cũ (`e230d31`, `4ba1979`, `0150f3a`) chứa 9 file phụ (`login.html`, `register.html`, `forgot-password.html`, `profile.html`, `settings.html`, `notifications.html`, `403.html`, `404.html`, `js/student-fallback.js`) — nhóm cân nhắc tích hợp qua PR riêng hoặc đóng nhánh nếu không dùng.