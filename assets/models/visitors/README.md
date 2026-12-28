# Khách tham quan 3D (GLB có khung xương) — Bảo tàng ArtCanvas 3D

Thư mục này chứa 6 model người 3D có khung xương và animation (`.glb`) đã được tối ưu dung lượng (cắt bỏ toàn bộ animation chiến đấu không phù hợp bảo tàng, chỉ giữ `Idle`, `Idle_Neutral`, `Walk`, `Interact`, `Wave`, `Sitting`, `Standing`) để dựng **12 khách tham quan đa dạng** trong `Bảo tàng ArtCanvas 3D`.

## Giấy phép & Nguồn (100% CC0 1.0 Public Domain)

Toàn bộ 6 tệp model `.glb` dưới đây thuộc bộ tài nguyên nhân vật 3D mã nguồn mở của tác giả **Quaternius** (<https://quaternius.com>), phân phối công khai trên **Poly Pizza** (<https://poly.pizza>) theo giấy phép **CC0 1.0 Universal (Public Domain)** — được phép sử dụng, chỉnh sửa màu sắc/trang phục, nén dung lượng và phân phối tự do cho mục đích học tập & thương mại.

| Tệp local | Nguồn Poly Pizza (CC0 1.0) | Khung xương | Animation giữ lại | Vai trò trong bảo tàng |
|---|---|---|---|---|
| `visitor-businessman.glb` | Business Man (`JFrLIKqvCH`) | 62 xương | `Idle_Neutral`, `Idle`, `Walk`, `Interact`, `Wave` | Khách nam vest (trước Mona Lisa, cặp đôi trò chuyện) |
| `visitor-woman-dress.glb` | Animated Woman (`nIItLV9nxS`) | 62 xương | `Idle_Neutral`, `Idle`, `Walk`, `Interact`, `Wave` | Khách nữ váy dạ hội/bảo tàng (trước Mona Lisa, cặp đôi) |
| `visitor-woman-smart.glb` | Animated Woman (`qJ2gsTUBHL`) | 62 xương | `Idle_Neutral`, `Idle`, `Walk`, `Interact`, `Wave` | Cô giáo dẫn đoàn & 2 nữ sinh mặc đồng phục |
| `visitor-casual-man.glb` | Casual Character (`kZ3DmIoGip`) | 62 xương | `Idle_Neutral`, `Idle`, `Walk`, `Interact`, `Wave` | Nam sinh đồng phục & khách trẻ dạo Khu Học sinh |
| `visitor-senior-suit.glb` | Man in Suit (`mQnGoME1ez`) | 31 xương | `Man_Idle`, `Man_Walk`, `Man_Sitting`, `Man_Standing` | Quý ông cao tuổi tóc bạc đứng ngắm Mona Lisa & ngồi ghế Khu Việt Nam |
| `visitor-woman-seated.glb` | Woman in Dress (`zMyPlQXBzq`) | 31 xương | `Female_Idle`, `Female_Walk`, `Female_Sitting`, `Female_Standing` | Khách nữ ngồi nghỉ trên ghế gỗ óc chó sảnh trung tâm |

## Danh sách 12 khách trong `manifest.json`
- **3 khách đứng ngắm Nàng Mona Lisa** phía ngoài hàng rào cọc đồng & dây nhung đỏ (`mona-visitor-1`, `mona-visitor-2`, `mona-visitor-3`).
- **Đoàn tham quan gồm 1 Giáo viên + 3 Học sinh đồng phục áo sơ mi trắng – quần xanh tím than** (`tour-teacher`, `tour-student-1..3`) xuất phát tại Khu II · Mỹ thuật Việt Nam và di chuyển từ tốn qua các khu.
- **1 cặp đôi trò chuyện lịch sự** tại sảnh Kiệt tác Thế giới (`pair-visitor-1`, `pair-visitor-2`).
- **2 khách ngồi nghỉ trên ghế gỗ óc chó** (`bench-sitter-1` tại Khu Việt Nam, `bench-sitter-2` tại Sảnh Trung tâm).
- **1 khách dạo chậm** tại Khu III · Tác phẩm Học sinh (`stroller-1`).
- Ở chế độ chất lượng **⚙ Thấp**, hệ thống tự rút xuống **6 khách đại diện** để ưu tiên tốc độ khung hình (FPS) trên thiết bị yếu và điện thoại.
