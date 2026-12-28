/* ============================================================
   ArtCanvas — js/gallery-3d.js (v2 Grand Museum Architecture)
   Bảo tàng Triển lãm 3D góc nhìn thứ nhất (Three.js r147 WebGL)
   - Hành lang vòm đá gạch đỏ, 4 ngọn đuốc lập lòe & Cánh cửa đôi
     đồng-gỗ sồi tự động mở tung tràn ánh sáng vàng bước vào đại sảnh
   - Kiến trúc Đại sảnh 3 Khu trang trọng (36m x 26m x 6.6m):
     * Khu I (Trung tâm): Kiệt tác Hội họa Thế giới — Tâm điểm
       Nàng Mona Lisa đặt giữa phòng trên vách đá hoa cương cùng
       hàng rào cột đồng dây nhung đỏ kiểu Louvre & Guernica mặt sau
     * Khu II (Cánh Tây - Trái): Mỹ thuật Hiện đại Việt Nam
       (Bác Hồ ở chiến khu Việt Bắc, Kết nạp Đảng ở Điện Biên Phủ,
       Gióng, Ra đảo, Thiếu nữ bên hoa huệ, Em Thúy, ...)
     * Khu III (Cánh Đông - Phải): Phòng trưng bày Tác phẩm Học sinh
       nạp trực tiếp từ db.json kèm điểm số & nhận xét giáo viên
   - Ánh sáng kiến trúc sắc nét có chiều sâu: đổ bóng PCFSoftShadowMap,
     trần giật cấp hắt sáng LED, cột đá cẩm thạch có rãnh, vật liệu
     bumpMap/roughnessMap & hạt bụi ánh sáng lơ lửng
   ============================================================ */

"use strict";

(function () {
  var EYE_Y = 1.88;
  var HALL = { w: 36, d: 26, h: 6.6 };
  var DOOR_Z = 13.12;
  var DOOR_HALF_W = 1.9;
  var DOOR_H = 4.1;
  var DIV_X = 6.8;

  /* 23 vị trí trưng bày chuẩn bảo tàng chia rõ thành 3 Khu */
  var SLOTS = [
    // ===== KHU I: SẢNH TRUNG TÂM · KIỆT TÁC THẾ GIỚI (0..8) =====
    // 0: TÂM ĐIỂM GIỮA PHÒNG — Nàng Mona Lisa (hướng thẳng ra cửa vào +z)
    { zone: "world", isMona: true, label: "Khu I · Tâm điểm Giữa phòng", x: 0, z: -0.90, rotY: 0, nx: 0, nz: 1, viewDist: 3.75, maxW: 1.85, maxH: 2.38, y: 2.42 },
    // 1: Mặt sau vách trung tâm — Guernica toàn cảnh (hướng -z)
    { zone: "world", isWide: true, label: "Khu I · Vách Trung tâm (Mặt sau)", x: 0, z: -1.50, rotY: Math.PI, nx: 0, nz: -1, viewDist: 4.15, maxW: 3.65, maxH: 1.72, y: 2.44 },
    // 2..4: Tường Bắc Sảnh Trung tâm (z = -12.92, hướng +z)
    { zone: "world", label: "Khu I · Tường Bắc Trung tâm", x: -4.25, z: -12.90, rotY: 0, nx: 0, nz: 1, viewDist: 3.3, maxW: 2.15, maxH: 2.15, y: 2.48 },
    { zone: "world", isHero: true, label: "Khu I · Tường Bắc Trung tâm", x: 0, z: -12.90, rotY: 0, nx: 0, nz: 1, viewDist: 3.65, maxW: 3.05, maxH: 2.08, y: 2.50 },
    { zone: "world", label: "Khu I · Tường Bắc Trung tâm", x: 4.25, z: -12.90, rotY: 0, nx: 0, nz: 1, viewDist: 3.3, maxW: 2.35, maxH: 1.98, y: 2.48 },
    // 5..6: Tường Nam hai bên cổng chính (z = +12.90, hướng -z)
    { zone: "world", label: "Khu I · Sảnh đón phía Nam", x: -4.25, z: 12.90, rotY: Math.PI, nx: 0, nz: -1, viewDist: 3.2, maxW: 1.95, maxH: 2.15, y: 2.46 },
    { zone: "world", label: "Khu I · Sảnh đón phía Nam", x: 4.25, z: 12.90, rotY: Math.PI, nx: 0, nz: -1, viewDist: 3.3, maxW: 2.35, maxH: 2.02, y: 2.46 },
    // 7..8: Hai vách trụ hành lang sau hướng vào sảnh trung tâm
    { zone: "world", label: "Khu I · Vách Tây Sảnh chính", x: -6.50, z: -9.0, rotY: Math.PI / 2, nx: 1, nz: 0, viewDist: 3.25, maxW: 2.55, maxH: 1.85, y: 2.46 },
    { zone: "world", label: "Khu I · Vách Đông Sảnh chính", x: 6.50, z: -9.0, rotY: -Math.PI / 2, nx: -1, nz: 0, viewDist: 3.25, maxW: 2.45, maxH: 1.92, y: 2.46 },

    // ===== KHU II: CÁNH TÂY (TRÁI) · MỸ THUẬT HIỆN ĐẠI VIỆT NAM (9..16) =====
    // 9..12: Tường Tây chính (x = -17.90, hướng +x) — 4 kiệt tác sơn mài lịch sử chủ đạo
    { zone: "vn", isHero: true, label: "Khu II · Bảo vật Quốc gia Việt Nam", x: -17.90, z: -8.4, rotY: Math.PI / 2, nx: 1, nz: 0, viewDist: 3.55, maxW: 3.25, maxH: 2.0, y: 2.48 },
    { zone: "vn", isHero: true, label: "Khu II · Bảo vật Quốc gia Việt Nam", x: -17.90, z: -2.8, rotY: Math.PI / 2, nx: 1, nz: 0, viewDist: 3.55, maxW: 3.15, maxH: 2.02, y: 2.48 },
    { zone: "vn", isHero: true, label: "Khu II · Bảo vật Quốc gia Việt Nam", x: -17.90, z: 2.8, rotY: Math.PI / 2, nx: 1, nz: 0, viewDist: 3.45, maxW: 2.85, maxH: 2.12, y: 2.48 },
    { zone: "vn", isHero: true, label: "Khu II · Sơn mài Hiện đại Việt Nam", x: -17.90, z: 8.4, rotY: Math.PI / 2, nx: 1, nz: 0, viewDist: 3.5, maxW: 3.05, maxH: 2.02, y: 2.48 },
    // 13..14: Tường Bắc Cánh Tây (z = -12.90, hướng +z)
    { zone: "vn", label: "Khu II · Mỹ thuật Đông Dương", x: -14.7, z: -12.90, rotY: 0, nx: 0, nz: 1, viewDist: 3.25, maxW: 1.98, maxH: 2.25, y: 2.48 },
    { zone: "vn", label: "Khu II · Mỹ thuật Đông Dương", x: -10.3, z: -12.90, rotY: 0, nx: 0, nz: 1, viewDist: 3.25, maxW: 1.92, maxH: 2.25, y: 2.48 },
    // 15..16: Tường Nam Cánh Tây (z = +12.90, hướng -z)
    { zone: "vn", label: "Khu II · Danh họa Việt Nam", x: -14.7, z: 12.90, rotY: Math.PI, nx: 0, nz: -1, viewDist: 3.25, maxW: 2.1, maxH: 2.15, y: 2.48 },
    { zone: "vn", label: "Khu II · Danh họa Việt Nam", x: -10.3, z: 12.90, rotY: Math.PI, nx: 0, nz: -1, viewDist: 3.25, maxW: 2.4, maxH: 1.95, y: 2.48 },

    // ===== KHU III: CÁNH ĐÔNG (PHẢI) · TÁC PHẨM HỌC SINH ARTCANVAS (17..22) =====
    // 17..20: Tường Đông chính (x = +17.90, hướng -x)
    { zone: "student", isHero: true, label: "Khu III · Tác phẩm Học sinh", x: 17.90, z: -8.2, rotY: -Math.PI / 2, nx: -1, nz: 0, viewDist: 3.3, maxW: 2.65, maxH: 1.98, y: 2.45 },
    { zone: "student", isHero: true, label: "Khu III · Tác phẩm Học sinh", x: 17.90, z: -2.75, rotY: -Math.PI / 2, nx: -1, nz: 0, viewDist: 3.3, maxW: 2.65, maxH: 1.98, y: 2.45 },
    { zone: "student", label: "Khu III · Tác phẩm Học sinh", x: 17.90, z: 2.75, rotY: -Math.PI / 2, nx: -1, nz: 0, viewDist: 3.3, maxW: 2.65, maxH: 1.98, y: 2.45 },
    { zone: "student", label: "Khu III · Tác phẩm Học sinh", x: 17.90, z: 8.2, rotY: -Math.PI / 2, nx: -1, nz: 0, viewDist: 3.3, maxW: 2.65, maxH: 1.98, y: 2.45 },
    // 21..22: Tường Bắc Cánh Đông (z = -12.90, hướng +z)
    { zone: "student", label: "Khu III · Góc Sáng tác Trẻ", x: 10.3, z: -12.90, rotY: 0, nx: 0, nz: 1, viewDist: 3.25, maxW: 2.45, maxH: 1.92, y: 2.45 },
    { zone: "student", label: "Khu III · Góc Sáng tác Trẻ", x: 14.7, z: -12.90, rotY: 0, nx: 0, nz: 1, viewDist: 3.25, maxW: 2.45, maxH: 1.92, y: 2.45 }
  ];

  /* Bộ sưu tập Kiệt tác Hội họa Thế giới (Khu I) */
  var WORLD_CURATED = [
    {
      kind: "master", zone: "world", id: "world-mona-lisa", isMona: true, spotlight: true,
      title: "Nàng Mona Lisa (La Joconde)",
      artist: "Leonardo da Vinci (1503–1519)",
      subtitle: "Phục Hưng Ý · Bảo tàng Louvre, Paris",
      kicker: "KHU I · TÂM ĐIỂM KIỆT TÁC THẾ GIỚI",
      src: "assets/gallery/world-mona-lisa.jpg",
      note: "Kiệt tác đặt tại chính giữa đại sảnh — nổi tiếng toàn cầu với nụ cười bí ẩn và kỹ thuật vờn sáng tối Sfumato bậc thầy.",
      studyNote: "Leonardo da Vinci sử dụng kỹ thuật Sfumato (làm nhòe ranh giới bằng hàng chục lớp sơn dầu mỏng trong mờ) tạo nên ánh nhìn sống động dường như luôn dõi theo người thưởng lãm.",
      compositionNote: "Bố cục kim tự tháp kinh điển đặt đôi tay làm nền vững chắc, dẫn ánh mắt người xem dần lên khuôn mặt sáng ấm nổi bật trên hậu cảnh núi non huyền ảo.",
      paletteNote: "Hòa sắc vàng hổ phách, nâu đất sienna, ô-liu cổ và sắc xanh khói xa xăm tạo chiều sâu không khí (phối cảnh khí quyển).",
      colors: ["#261E16", "#5D472A", "#9E7D44", "#4D5F53", "#D8C18B"]
    },
    {
      kind: "master", zone: "world", id: "world-guernica", spotlight: true,
      title: "Guernica",
      artist: "Pablo Picasso (1937)",
      subtitle: "Lập thể & Siêu thực · Bảo tàng Reina Sofía, Madrid",
      kicker: "KHU I · KIỆT TÁC HIỆN ĐẠI THẾ GIỚI",
      src: "assets/gallery/world-guernica.jpg",
      note: "Bức tranh khổ lớn phản chiến vĩ đại nhất thế kỷ XX, khắc họa nỗi đau và tiếng kêu cứu vì hòa bình nhân loại.",
      studyNote: "Picasso cố tình loại bỏ hoàn toàn màu sắc rực rỡ, chỉ dùng đen, trắng và xám xanh như một trang báo chiến sự để đẩy cảm xúc bi thương lên tột độ.",
      compositionNote: "Cấu trúc tam giác trung tâm nối liền bóng đèn chói lòa trên cao, chú ngựa đau đớn và bàn tay cầm ngọn đèn hy vọng, cân bằng hai cánh trái – phải dày đặc hình tượng.",
      paletteNote: "Đơn sắc kịch tính (monochrome) với độ tương phản sáng – tối sắc lẹm như ánh chớp trong đêm.",
      colors: ["#101218", "#2B323E", "#656D7A", "#B7BDC4", "#EFF1F4"]
    },
    {
      kind: "master", zone: "world", id: "world-the-scream", spotlight: true,
      title: "Tiếng Thét (The Scream)",
      artist: "Edvard Munch (1893)",
      subtitle: "Chủ nghĩa Biểu hiện · Bảo tàng Quốc gia Na Uy",
      kicker: "KHU I · KIỆT TÁC HIỆN ĐẠI THẾ GIỚI",
      src: "assets/gallery/world-the-scream.jpg",
      note: "Biểu tượng bất hủ của nghệ thuật Biểu hiện — biến nỗi âu lo nội tâm thành những dải sóng trời rực lửa.",
      studyNote: "Toàn bộ bầu trời đỏ rực và vịnh nước uốn lượn như rung chuyển hòa vào tiếng thét không thành lời của nhân vật tiền cảnh.",
      compositionNote: "Đường chéo lan can cầu vút thẳng vào sâu tạo cảm giác chông chênh, tương phản mạnh với những nét uốn lượn dữ dội của bầu trời và hình thể nhân vật.",
      paletteNote: "Đối chọi nóng – lạnh cực độ giữa đỏ cam rực cháy ở nửa trên và lam chàm sâu thẳm ở nửa dưới.",
      colors: ["#C84B27", "#DF8A32", "#283952", "#6A5A46", "#D9C398"]
    },
    {
      kind: "master", zone: "world", id: "world-birth-of-venus", spotlight: true,
      title: "Sự ra đời của Thần Vệ Nữ (The Birth of Venus)",
      artist: "Sandro Botticelli (1485)",
      subtitle: "Phục Hưng Ý · Bảo tàng Uffizi, Florence",
      kicker: "KHU I · KIỆT TÁC HỘI HỌA THẾ GIỚI",
      src: "assets/gallery/world-birth-of-venus.jpg",
      note: "Bản giao hưởng của đường nét uyển chuyển và vẻ đẹp lý tưởng thời Phục Hưng trên nền sóng biển ngọc bích.",
      studyNote: "Botticelli đề cao vẻ đẹp thanh tao của đường viền lượn sóng, mái tóc vàng bay trong gió và sắc thái trong trẻo của màu tempera trên vải.",
      compositionNote: "Bố cục đối xứng mềm mại với Thần Vệ Nữ đứng trên vỏ sò làm trục tâm, hai bên là thần gió Zephyr thổi hoa hồng và tiên nữ Hora sẵn sàng choàng áo hoa.",
      paletteNote: "Tông xanh ngọc biển dịu nhẹ, vàng kim lấp lánh, hồng san hô và trắng ngà thanh khiết.",
      colors: ["#4C7B78", "#C89A58", "#C55C48", "#E6D5B8", "#3B4A3C"]
    },
    {
      kind: "master", zone: "world", id: "world-starry-night", themeId: "van-gogh-starry-night", spotlight: true,
      title: "Đêm đầy sao (The Starry Night)",
      artist: "Vincent van Gogh (1889)",
      subtitle: "Hậu Ấn tượng · Bảo tàng MoMA, New York",
      kicker: "KHU I · KIỆT TÁC HIỆN ĐẠI THẾ GIỚI",
      src: "assets/themes/van-gogh-starry-night.jpg",
      shortLabel: "Van Gogh · Đêm đầy sao",
      note: "Bầu trời đêm cuộn xoáy đầy nội lực — nơi nét cọ impasto dày biến ánh sao thành dòng chảy chuyển động.",
      studyNote: "Những vòng xoáy lam cô-ban dào dạt đối chọi trực diện với vầng trăng vàng hổ phách, tạo nhịp điệu chuyển động liên tục quanh ngọn cây bách tiền cảnh.",
      compositionNote: "Cây bách tối sẫm dựng dọc theo đường 1/3 trái làm điểm neo vững chắc, dẫn ánh nhìn lướt qua cụm xoáy thiên hà tới vầng trăng khuyết ở góc 1/3 phải.",
      paletteNote: "Tương phản nóng – lạnh mạnh mẽ giữa lam ultramarine sâu thẳm và vàng crôm ấm sáng.",
      colors: ["#132347", "#2B5B9E", "#D99B26", "#225444", "#F7F2E3"]
    },
    {
      kind: "master", zone: "world", id: "world-pearl-earring", themeId: "vermeer-pearl-earring",
      title: "Thiếu nữ đeo hoa tai ngọc trai",
      artist: "Johannes Vermeer (1665)",
      subtitle: "Baroque Hà Lan · Bảo tàng Mauritshuis",
      kicker: "KHU I · KIỆT TÁC HỘI HỌA THẾ GIỚI",
      src: "assets/themes/vermeer-pearl-earring.jpg",
      shortLabel: "Vermeer · Hoa tai ngọc trai",
      note: "Khoảnh khắc quay đầu bất chợt dưới luồng sáng nghiêng tinh tế — chỉ hai chấm sơn trắng mà hóa thành viên ngọc trai lấp lánh.",
      studyNote: "Vermeer tạo chiều sâu kỳ diệu bằng phông nền đen sâu kết hợp ánh sáng mềm từ bên trái làm nổi bật ánh mắt và viên ngọc trai.",
      compositionNote: "Bố cục bán thân xoáy nhẹ theo bờ vai, dẫn ánh nhìn tập trung tuyệt đối vào đôi mắt và điểm sáng viên ngọc trai.",
      paletteNote: "Lam lưu ly quý giá (ultramarine), vàng thổ ấm áp và ánh sáng trắng ngà mềm mại.",
      colors: ["#141518", "#1F4F82", "#C99A3B", "#7A5533", "#F1E6D2"]
    },
    {
      kind: "master", zone: "world", id: "world-liberty-delacroix",
      title: "Nữ thần Tự do dẫn dắt nhân dân",
      artist: "Eugène Delacroix (1830)",
      subtitle: "Lãng mạn Pháp · Bảo tàng Louvre, Paris",
      kicker: "KHU I · KIỆT TÁC HỘI HỌA THẾ GIỚI",
      src: "assets/gallery/world-liberty-delacroix.jpg",
      note: "Tác phẩm biểu tượng cho tinh thần tự do và khát vọng nhân dân với cấu trúc kim tự tháp tràn đầy kịch tính.",
      studyNote: "Delacroix hòa quyện làn khói súng mờ ảo với ánh sáng chiếu rọi trực tiếp lên lá cờ ba sắc và dáng tiến mạnh mẽ của nhân vật trung tâm.",
      compositionNote: "Hình khối kim tự tháp vững chãi có đỉnh là lá cờ tam tài, đáy là chiến lũy tiền cảnh tạo lực đẩy bùng nổ về phía người xem.",
      paletteNote: "Hòa sắc nâu khói trầm ấm điểm xuyết bộ ba lam – trắng – đỏ son rực rỡ ngay tâm điểm.",
      colors: ["#26395E", "#A62B24", "#D8A657", "#3D3228", "#ECE6D8"]
    },
    {
      kind: "master", zone: "world", id: "world-great-wave", themeId: "hokusai-great-wave",
      title: "Sóng lừng ngoài khơi Kanagawa",
      artist: "Katsushika Hokusai (1831)",
      subtitle: "Khắc gỗ Ukiyo-e · Nhật Bản",
      kicker: "KHU I · KIỆT TÁC NGHỆ THUẬT THẾ GIỚI",
      src: "assets/themes/hokusai-great-wave.jpg",
      shortLabel: "Hokusai · Sóng lừng",
      note: "Kiệt tác khắc gỗ Nhật Bản hòa quyện sức mạnh thiên nhiên cuộn trào với vẻ tĩnh lặng vĩnh cửu của núi Phú Sĩ.",
      studyNote: "Hokusai dùng đường cong xoắn ốc khổng lồ của con sóng ôm lấy đỉnh núi Phú Sĩ nhỏ bé nhưng bất động ở hậu cảnh.",
      compositionNote: "Nhịp điệu đường cong vuốt từ trái sang phải tạo sức nặng động đầy mê hoặc, đối trọng hoàn hảo với khoảng trời rỗng thanh bình.",
      paletteNote: "Lam Phổ (Prussian blue), chàm sâu, trắng bọt sóng và vàng rơm dịu mắt.",
      colors: ["#1B3B5F", "#3A6B94", "#D9CBA8", "#8B7D65", "#F5EFE0"]
    },
    {
      kind: "master", zone: "world", id: "world-water-lilies", themeId: "monet-water-lilies",
      title: "Hoa súng (Water Lilies)",
      artist: "Claude Monet (1906)",
      subtitle: "Trường phái Ấn tượng · Pháp",
      kicker: "KHU I · KIỆT TÁC HIỆN ĐẠI THẾ GIỚI",
      src: "assets/themes/monet-water-lilies.jpg",
      shortLabel: "Monet · Hoa súng",
      note: "Ánh sáng và mây trời tan hòa vào mặt hồ tĩnh lặng — mở ra cánh cửa cho hội họa trừu tượng hiện đại.",
      studyNote: "Monet xóa bỏ đường chân trời truyền thống, để toàn bộ khung tranh trở thành một mặt gương phản chiếu màu sắc và thời gian.",
      compositionNote: "Các cụm hoa súng trải nhịp nhàng theo đường chéo mềm mại trên mặt nước, tạo cảm giác không gian mở rộng vô tận.",
      paletteNote: "Lục lam dịu mát, tím hoa cà, hồng phấn và những vệt ánh sáng bạc rung rinh.",
      colors: ["#2D4D4A", "#567E7B", "#8BA994", "#C78D96", "#E5DFD0"]
    }
  ];

  /* Bộ sưu tập Mỹ thuật Hiện đại Việt Nam (Khu II - Cánh Tây) */
  var VN_CURATED = [
    {
      kind: "master", zone: "vn", id: "vn-bac-ho-viet-bac", spotlight: true,
      title: "Bác Hồ ở chiến khu Việt Bắc",
      artist: "Dương Bích Liên (1980)",
      subtitle: "Sơn mài truyền thống · Bảo vật Quốc gia · Bảo tàng Mỹ thuật VN",
      kicker: "KHU II · BẢO VẬT QUỐC GIA VIỆT NAM",
      src: "assets/gallery/vn-bac-ho-viet-bac.jpg",
      note: "Một trong những tác phẩm hội họa xuất sắc nhất về Chủ tịch Hồ Chí Minh — thấm đẫm vẻ đẹp dung dị và tầm vóc lịch sử giữa núi rừng Việt Bắc.",
      studyNote: "Họa sĩ Dương Bích Liên (trong bộ tứ Nghiêm – Liên – Sáng – Phái) sáng tác từ ký ức gần một tháng sống bên Bác năm 1952. Hình ảnh Bác áo nâu âu yếm vỗ về chú ngựa trước dòng suối hiện lên ung dung, tự tại.",
      compositionNote: "Đặt cụm nhân vật Bác Hồ và chú ngựa gọn gàng ở đường mạnh 1/3 phải, dành toàn bộ khoảng rộng núi rừng xanh thẫm và con suối vàng rực để tôn bật chiều sâu hùng vĩ.",
      paletteNote: "Kiệm màu tinh tế với hai hòa sắc chủ đạo: xanh lục trầm sâu của đại ngàn và sắc vàng son, vàng quỳ ấm sáng rực rỡ của sơn mài truyền thống.",
      colors: ["#1C3325", "#315438", "#C89D46", "#E6C775", "#7C562A"]
    },
    {
      kind: "master", zone: "vn", id: "vn-ket-nap-dang-dbp", spotlight: true,
      title: "Kết nạp Đảng ở Điện Biên Phủ",
      artist: "Nguyễn Sáng (1963)",
      subtitle: "Sơn mài · Bảo vật Quốc gia · Bảo tàng Mỹ thuật VN",
      kicker: "KHU II · BẢO VẬT QUỐC GIA VIỆT NAM",
      src: "assets/gallery/vn-ket-nap-dang-dbp.jpg",
      note: "Khúc tráng ca bằng chất liệu sơn ta khắc họa giây phút thiêng liêng kết nạp Đảng ngay giữa chiến hào Điện Biên Phủ.",
      studyNote: "Danh họa Nguyễn Sáng kết hợp tạo hình khúc chiết hiện đại với độ sâu huyền ảo của sơn mài: người lính đầu quấn băng tay chắc súng cùng đồng đội siết chặt tay thề quyết chiến.",
      compositionNote: "Nhịp điệu các khối nhân vật liên kết chặt chẽ từ trái sang phải tạo thành bức tường người vững chãi trong không gian chiến hào sâu hút.",
      paletteNote: "Sắc nâu đất cánh gián, vàng vỏ trứng, đen then và điểm nhấn cờ đỏ son rực cháy mang sức nặng sử thi.",
      colors: ["#4C2A14", "#8B4E23", "#C7A36B", "#A92B22", "#1C1510"]
    },
    {
      kind: "master", zone: "vn", id: "vn-giong", spotlight: true,
      title: "Gióng",
      artist: "Nguyễn Tư Nghiêm (1990)",
      subtitle: "Sơn mài · Bảo vật Quốc gia · Bảo tàng Mỹ thuật VN",
      kicker: "KHU II · BẢO VẬT QUỐC GIA VIỆT NAM",
      src: "assets/gallery/vn-giong.jpg",
      note: "Sự kết tinh đỉnh cao giữa ngôn ngữ Lập thể hiện đại và mỹ cảm hoa văn trống đồng Đông Sơn ngàn năm.",
      studyNote: "Nguyễn Tư Nghiêm tạo hình Thánh Gióng cưỡi ngựa sắt bay về trời bằng các mảng kỷ hà góc cạnh, vòng tròn đồng tâm và họa tiết cổ giàu nhịp điệu chuyển động.",
      compositionNote: "Hình khối ngựa sắt và người anh hùng vươn chéo mạnh mẽ lấp đầy khung tranh, truyền tải hào khí quật cường của dân tộc Việt.",
      paletteNote: "Hồng đất son ấm, trắng vỏ trứng, đỏ thắm sơn ta, xanh rêu cổ và nét viền vàng kim sang trọng.",
      colors: ["#C47E62", "#9A2220", "#D9D2C4", "#59725E", "#3B312B"]
    },
    {
      kind: "master", zone: "vn", id: "vn-ra-dao", spotlight: true,
      title: "Ra đảo",
      artist: "Nguyễn Văn Tỵ (1970)",
      subtitle: "Sơn mài ghép 3 tấm (120×180 cm) · Bảo tàng Mỹ thuật VN",
      kicker: "KHU II · SƠN MÀI HIỆN ĐẠI VIỆT NAM",
      src: "assets/gallery/vn-ra-dao.jpg",
      note: "Kiệt tác sơn mài biển đêm lộng lẫy với kỹ thuật gắn vỏ trứng, vỏ trai tạo nên những con sóng bạc cuộn trào theo con thuyền chiến sĩ ra khơi.",
      studyNote: "Họa sĩ Nguyễn Văn Tỵ — nguyên Tổng thư ký đầu tiên Hội Mỹ thuật Việt Nam — khai thác tối đa vẻ lung linh của vỏ trai, vỏ trứng và sơn then để diễn tả khí thế vượt sóng bảo vệ biển đảo Tổ quốc.",
      compositionNote: "Bố cục 3 tấm liên hoàn dẫn ánh nhìn từ cánh buồm căng gió bên trái qua mũi thuyền chiến sĩ vươn tới những cột sóng và luồng đèn rọi phía biển khơi.",
      paletteNote: "Sơn then đen sâu thẳm, lam biển đêm, vỏ trứng trắng bạc lấp lánh và ánh lửa vàng son ấm áp.",
      colors: ["#1B2222", "#354B48", "#D9D6CA", "#9C5B35", "#6B7C6F"]
    },
    {
      kind: "master", zone: "vn", id: "vn-hoa-hue", themeId: "vn-to-ngoc-van-hoa-hue",
      title: "Thiếu nữ bên hoa huệ",
      artist: "Tô Ngọc Vân (1943)",
      subtitle: "Sơn dầu · Bảo vật Quốc gia · Mỹ thuật Đông Dương",
      kicker: "KHU II · MỸ THUẬT HIỆN ĐẠI VIỆT NAM",
      src: "assets/themes/vn-to-ngoc-van-hoa-hue.jpg",
      shortLabel: "Tô Ngọc Vân · Hoa huệ",
      note: "Biểu tượng thanh lịch của vẻ đẹp thiếu nữ Hà Nội xưa trong tà áo dài trắng ngà nghiêng bên bình hoa huệ tây.",
      studyNote: "Kiệt tác sơn dầu kinh điển kết hợp kỹ thuật ánh sáng phương Tây với tâm hồn Á Đông dịu dàng, tinh tế.",
      compositionNote: "Đường cong khép kín mềm mại từ mái tóc, bàn tay nghiêng đầu xuống nếp áo dài và bình gốm lam Bát Tràng.",
      paletteNote: "Chuyển độ trắng ngà – xám xanh tinh tế trên áo dài lụa cùng sắc lam men gốm và lục dịu của lá huệ.",
      colors: ["#203133", "#224B7A", "#3B664C", "#C89B6E", "#FAF7EE"]
    },
    {
      kind: "master", zone: "vn", id: "vn-em-thuy",
      title: "Em Thúy",
      artist: "Trần Văn Cẩn (1943)",
      subtitle: "Sơn dầu · Bảo vật Quốc gia · Bảo tàng Mỹ thuật VN",
      kicker: "KHU II · BẢO VẬT QUỐC GIA VIỆT NAM",
      src: "assets/gallery/vn-em-thuy.jpg",
      note: "Bức chân dung trong trẻo, giàu nhân bản bậc nhất của nền hội họa Việt Nam hiện đại.",
      studyNote: "Danh họa Trần Văn Cẩn khắc họa bé Thúy tám tuổi với ánh mắt ngây thơ trong sáng, đôi tay đan nhẹ đầy nét hồn nhiên dung dị.",
      compositionNote: "Đường cong chiếc ghế mây ôm lấy dáng ngồi ngay ngắn ở trục giữa, tôn nổi gương mặt bầu bĩnh và ánh mắt đầy biểu cảm.",
      paletteNote: "Hồng phấn nhạt, trắng sữa, vàng ấm và sắc nâu gụ mượt mà của chiếc ghế mây.",
      colors: ["#E5D6D2", "#C99A7E", "#6B3829", "#A88F56", "#423328"]
    },
    {
      kind: "master", zone: "vn", id: "vn-hai-thieu-nu", themeId: "vn-to-ngoc-van-hai-thieu-nu",
      title: "Hai thiếu nữ và em bé",
      artist: "Tô Ngọc Vân (1944)",
      subtitle: "Sơn dầu · Bảo vật Quốc gia · Bảo tàng Mỹ thuật VN",
      kicker: "KHU II · BẢO VẬT QUỐC GIA VIỆT NAM",
      src: "assets/themes/vn-to-ngoc-van-hai-thieu-nu.jpg",
      shortLabel: "Tô Ngọc Vân · Hai thiếu nữ",
      note: "Khung cảnh hiên nhà Việt yên bình ngập nắng mật ong, rực rỡ sắc áo dài vàng, áo trắng và chấm son đỏ.",
      studyNote: "Sự đối thoại tinh tế giữa ánh nắng xuyên qua nhành phù dung ngoài hiên và nhịp điệu sinh hoạt đầm ấm của ba nhân vật trên phản gỗ.",
      compositionNote: "Tam giác bố cục ba người tạo thế cân bằng động hài hòa, mở chiều sâu thoáng đãng ra không gian sân vườn.",
      paletteNote: "Vàng hổ phách lụa, đỏ son, nâu gỗ mật ong được làm dịu bởi sắc lá lục thẫm.",
      colors: ["#3E2A17", "#C68B2C", "#B2432D", "#2E5B44", "#F6EAD1"]
    },
    {
      kind: "master", zone: "vn", id: "vn-song-hong", themeId: "vn-do-duc-thuan-song-hong",
      title: "Thuyền trên bến Sông Hồng",
      artist: "Đỗ Đức Thuận (1935)",
      subtitle: "Mỹ thuật Đông Dương · Đời sống Bắc Bộ",
      kicker: "KHU II · MỸ THUẬT HIỆN ĐẠI VIỆT NAM",
      src: "assets/themes/vn-do-duc-thuan-song-hong.jpg",
      shortLabel: "Đỗ Đức Thuận · Sông Hồng",
      note: "Nhịp sống bến sông Hồng xưa đầy hoài niệm với rừng cột buồm vươn thẳng và đoàn người gánh hàng bên triền đê.",
      studyNote: "Tác phẩm mang đậm chất thơ của đời sống lao động Bắc Bộ đầu thế kỷ XX qua nét vẽ chắc khỏe và sắc phù sa trầm ấm.",
      compositionNote: "Hệ thống cột buồm thẳng đứng kết hợp đường chéo cầu gỗ và dải người tiền cảnh tạo khung trục cực kỳ vững chãi.",
      paletteNote: "Nâu đất phù sa, vàng rơm, xanh rêu trầm và mực đen sắc sảo.",
      colors: ["#2C2016", "#A34D22", "#C79E59", "#4B632E", "#F5EBD6"]
    }
  ];

  /* Chướng ngại vật cho va chạm trượt mượt: Vách ngăn 3 khu + Vách Mona Lisa + 3 ghế bảo tàng */
  var OBSTACLES = [
    // Vách ngăn giữa Khu Trung tâm và Khu Việt Nam (x = -6.8), chừa cổng vòm rộng z ∈ [-4.6, +5.4]
    { minX: -7.55, maxX: -6.05, minZ: -13.0, maxZ: -4.65 },
    { minX: -7.55, maxX: -6.05, minZ: 5.45,  maxZ: 13.0  },
    // Vách ngăn giữa Khu Trung tâm và Khu Học sinh (x = +6.8), chừa cổng vòm rộng z ∈ [-4.6, +5.4]
    { minX: 6.05,  maxX: 7.55,  minZ: -13.0, maxZ: -4.65 },
    { minX: 6.05,  maxX: 7.55,  minZ: 5.45,  maxZ: 13.0  },
    // Vách đá Mona Lisa trung tâm + hàng rào dây nhung đỏ
    { minX: -2.75, maxX: 2.75,  minZ: -1.95, maxZ: 1.05  },
    // 3 ghế dài ngắm tranh ở 3 khu (sảnh trung tâm đặt 2 ghế dọc hai bên lối đi chính, để thoáng toàn bộ trục dẫn tới Mona Lisa!)
    { minX: -4.85,  maxX: -3.25,  minZ: 3.45,  maxZ: 6.75 },   // Ghế trái Sảnh Trung tâm
    { minX: 3.25,   maxX: 4.85,   minZ: 3.45,  maxZ: 6.75 },   // Ghế phải Sảnh Trung tâm
    { minX: -13.35, maxX: -11.65, minZ: -1.75, maxZ: 1.75 },   // Ghế Khu Việt Nam
    { minX: 11.65,  maxX: 13.35,  minZ: -1.75, maxZ: 1.75 }    // Ghế Khu Học sinh
  ];

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sameId(a, b) {
    return a != null && b != null && String(a) === String(b);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  function wingOfX(x) {
    if (x < -DIV_X) return "vn";
    if (x > DIV_X) return "student";
    return "world";
  }

  /* ---------- Âm thanh mở cửa bảo tàng trang trọng ---------- */
  function playDoorEntranceChime() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      var master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.13, ctx.currentTime + 0.35);
      master.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + 3.4);
      master.connect(ctx.destination);

      var rumble = ctx.createOscillator();
      var rumbleFilter = ctx.createBiquadFilter();
      var rumbleGain = ctx.createGain();
      rumble.type = "sawtooth";
      rumble.frequency.setValueAtTime(58, ctx.currentTime);
      rumble.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 1.3);
      rumbleFilter.type = "lowpass";
      rumbleFilter.frequency.setValueAtTime(155, ctx.currentTime);
      rumbleGain.gain.setValueAtTime(0.001, ctx.currentTime);
      rumbleGain.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 0.2);
      rumbleGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.35);
      rumble.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(master);
      rumble.start();
      rumble.stop(ctx.currentTime + 1.4);

      [261.63, 329.63, 392.0, 523.25].forEach(function (freq, idx) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        var start = ctx.currentTime + 0.4 + idx * 0.14;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.16, start + 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 2.8);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 2.9);
      });

      window.setTimeout(function () {
        try { ctx.close(); } catch (_) {}
      }, 3700);
    } catch (_) {}
  }

  /* ---------- Tạo tranh mẫu nghệ thuật cho hồ sơ học sinh chưa đính ảnh canvas ---------- */
  function makeProceduralStudentArtworkDataUrl(title, studentName, paletteColors, variant) {
    var c = document.createElement("canvas");
    c.width = 768;
    c.height = 540;
    var ctx = c.getContext("2d");
    var cols = (paletteColors && paletteColors.length >= 3)
      ? paletteColors
      : (variant % 3 === 0
        ? ["#1F3A5F", "#C87A3B", "#E6C78A", "#3B5B4A", "#F6EFE0"]
        : (variant % 3 === 1
          ? ["#3A281E", "#B64D2A", "#D9A441", "#486B5A", "#F5EBD6"]
          : ["#243B4A", "#507882", "#C98B4B", "#D8C59E", "#F4EFE4"]));

    var bg = ctx.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, cols[0]);
    bg.addColorStop(0.55, cols[1]);
    bg.addColorStop(1, cols[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);

    // Tạo bố cục phong cảnh / tĩnh vật giàu chất hội họa
    if (variant % 3 === 0) {
      // Hoàng hôn mặt nước mùa thu
      ctx.fillStyle = cols[4] || "#faf3e0";
      ctx.beginPath();
      ctx.arc(540, 175, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,244,210,0.22)";
      ctx.beginPath();
      ctx.arc(540, 175, 118, 0, Math.PI * 2);
      ctx.fill();
      // Dãy đồi xa
      ctx.fillStyle = cols[3] || "#2c463c";
      ctx.beginPath();
      ctx.moveTo(0, 320);
      ctx.bezierCurveTo(180, 235, 360, 290, 560, 260);
      ctx.bezierCurveTo(660, 245, 720, 275, 768, 295);
      ctx.lineTo(768, 540);
      ctx.lineTo(0, 540);
      ctx.closePath();
      ctx.fill();
      // Phản chiếu mặt nước
      for (var y = 338; y < 520; y += 10) {
        ctx.fillStyle = y % 20 === 0 ? "rgba(255,235,180,0.28)" : "rgba(25,38,56,0.22)";
        ctx.fillRect(420 - (y - 320) * 0.4, y, 220 + (y - 320) * 0.5, 4);
      }
    } else if (variant % 3 === 1) {
      // Phố cổ ánh đèn vàng
      ctx.fillStyle = "#2b1d17";
      ctx.fillRect(0, 365, c.width, 175);
      var roofs = [
        { x: 45, w: 185, h: 205, c: cols[2] },
        { x: 225, w: 165, h: 245, c: cols[1] },
        { x: 385, w: 195, h: 215, c: cols[2] },
        { x: 575, w: 155, h: 190, c: cols[3] || "#4a5d4e" }
      ];
      roofs.forEach(function (r, idx) {
        ctx.fillStyle = r.c;
        ctx.fillRect(r.x, 368 - r.h, r.w, r.h);
        ctx.fillStyle = "#5c2718";
        ctx.beginPath();
        ctx.moveTo(r.x - 14, 368 - r.h + 8);
        ctx.lineTo(r.x + r.w / 2, 368 - r.h - 46);
        ctx.lineTo(r.x + r.w + 14, 368 - r.h + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffe6a3";
        ctx.fillRect(r.x + r.w * 0.34, 368 - r.h + 54 + idx * 4, r.w * 0.32, 48);
      });
    } else {
      // Tĩnh vật bình gốm & ánh sáng cửa sổ
      ctx.fillStyle = cols[3] || "#3a4f52";
      ctx.fillRect(0, 355, c.width, 185);
      ctx.fillStyle = "rgba(255,248,230,0.18)";
      ctx.beginPath();
      ctx.moveTo(90, 0);
      ctx.lineTo(360, 0);
      ctx.lineTo(540, 540);
      ctx.lineTo(140, 540);
      ctx.closePath();
      ctx.fill();
      // Bình gốm trung tâm
      ctx.fillStyle = cols[1];
      ctx.beginPath();
      ctx.ellipse(384, 330, 88, 108, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(346, 178, 76, 72);
      ctx.fillStyle = "rgba(255,248,225,0.34)";
      ctx.beginPath();
      ctx.ellipse(348, 305, 22, 64, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hạt vải bố canvas tinh tế
    for (var i = 0; i < 900; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.035)";
      ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 4, 2);
    }
    return c.toDataURL("image/jpeg", 0.9);
  }

  /* ---------- Nạp toàn bộ 3 khu tác phẩm ---------- */
  function safeArtSrc(item) {
    var src = item && (item.canvasData || item.thumbnail) || "";
    if (/^(data:image\/(png|jpeg|webp);base64,|assets\/)/i.test(src)) return src;
    return "";
  }

  async function loadGalleryCollection() {
    var studentWorks = [];
    if (typeof apiGet === "function") {
      try {
        var extra = await Promise.all([
          apiGet("artworks").catch(function () { return []; }),
          apiGet("users").catch(function () { return []; }),
          apiGet("assignments").catch(function () { return []; }),
          apiGet("genres").catch(function () { return []; }),
          apiGet("colorPalettes").catch(function () { return []; }),
          apiGet("reviews").catch(function () { return []; })
        ]);
        var allArtworks = (extra[0] || []).filter(function (a) {
          return a && a.status !== "archived" && a.status !== "disabled";
        });
        var users = extra[1] || [];
        var assignments = extra[2] || [];
        var genres = extra[3] || [];
        var palettes = extra[4] || [];
        var reviews = extra[5] || [];

        // Ưu tiên: 1) isFeatured & có ảnh canvas thật, 2) isFeatured, 3) graded/revised/submitted
        allArtworks.sort(function (a, b) {
          var scoreA = (a.isFeatured ? 100 : 0) + (safeArtSrc(a) ? 50 : 0) + (a.status === "graded" ? 20 : (a.status === "revised" ? 15 : (a.status === "submitted" ? 10 : 0)));
          var scoreB = (b.isFeatured ? 100 : 0) + (safeArtSrc(b) ? 50 : 0) + (b.status === "graded" ? 20 : (b.status === "revised" ? 15 : (b.status === "submitted" ? 10 : 0)));
          if (scoreA !== scoreB) return scoreB - scoreA;
          var oa = a.exhibit && Number.isFinite(Number(a.exhibit.order)) ? Number(a.exhibit.order) : 999;
          var ob = b.exhibit && Number.isFinite(Number(b.exhibit.order)) ? Number(b.exhibit.order) : 999;
          if (oa !== ob) return oa - ob;
          return Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0);
        });

        studentWorks = allArtworks.slice(0, 6).map(function (item, idx) {
          var student = users.find(function (u) { return sameId(u.id, item.studentId); });
          var assignment = assignments.find(function (a) { return sameId(a.id, item.assignmentId); });
          var genre = genres.find(function (g) { return assignment && sameId(g.id, assignment.genreId); });
          var palette = palettes.find(function (p) { return sameId(p.id, item.paletteId); });
          var artReviews = reviews.filter(function (r) {
            return sameId(r.artworkId, item.id) && r.status !== "archived" && r.status !== "disabled";
          });
          var review = artReviews[artReviews.length - 1] || null;
          var teacher = review ? users.find(function (u) { return sameId(u.id, review.teacherId); }) : null;
          var ex = item.exhibit || {};
          var imgSrc = safeArtSrc(item);
          var lowerTitle = String(item.tieuDe || "").toLowerCase();
          if (!imgSrc) {
            if (lowerTitle.indexOf("súng") !== -1 || item.id == 3) {
              imgSrc = "assets/visitor/pond.png";
            } else if (lowerTitle.indexOf("gốm") !== -1 && item.id == 1) {
              imgSrc = "assets/visitor/ceramic.png";
            } else {
              imgSrc = makeProceduralStudentArtworkDataUrl(
                item.tieuDe,
                student && student.hoTen,
                palette && palette.colors,
                idx
              );
            }
          }
          return {
            kind: "student",
            zone: "student",
            id: "art-" + item.id,
            title: item.tieuDe || ("Tác phẩm học sinh #" + (idx + 1)),
            artist: ((student && student.hoTen) || "Học sinh ArtCanvas") + (student && student.lop ? " · Lớp " + student.lop : ""),
            subtitle: (genre ? genre.ten : "Sáng tác Học sinh") + (assignment ? " · " + assignment.tieuDe : ""),
            kicker: "KHU III · TÁC PHẨM HỌC SINH ARTCANVAS",
            src: imgSrc,
            spotlight: ex.spotlight === true || idx < 2,
            note: ex.note || "",
            score: item.diem != null ? item.diem : (review && review.diemTong != null ? review.diemTong : null),
            review: review,
            teacherName: teacher ? teacher.hoTen : "Giáo viên ArtCanvas",
            palette: palette
          };
        });
      } catch (_) {
        studentWorks = [];
      }
    }

    // Dự phòng nếu chưa có dữ liệu API
    if (!studentWorks.length) {
      studentWorks = [
        {
          kind: "student", zone: "student", id: "student-fallback-1", spotlight: true,
          title: "Bình gốm bên cửa sổ", artist: "Trần Mai Chi · Lớp MT12A",
          subtitle: "Tĩnh vật & Ánh sáng", kicker: "KHU III · TÁC PHẨM HỌC SINH ARTCANVAS",
          src: "assets/visitor/ceramic.png", score: 9.2, teacherName: "Nguyễn Thu Hà",
          note: "Nghiên cứu ánh sáng nghiêng qua khung cửa và độ chuyển sắc trên gốm men."
        },
        {
          kind: "student", zone: "student", id: "student-fallback-2", spotlight: true,
          title: "Ao súng buổi sớm", artist: "Đỗ Hoàng Nam · Lớp MT12B",
          subtitle: "Hòa sắc Ấn tượng", kicker: "KHU III · TÁC PHẨM HỌC SINH ARTCANVAS",
          src: "assets/visitor/pond.png", score: 8.8, teacherName: "Phạm Quốc Bảo",
          note: "Thực hành tương phản sắc nóng – lạnh trên mặt nước bình minh."
        }
      ];
    }

    var worldSlots = [];
    var vnSlots = [];
    var studentSlots = [];
    SLOTS.forEach(function (s, idx) {
      if (s.zone === "world") worldSlots.push({ slot: s, slotIndex: idx });
      else if (s.zone === "vn") vnSlots.push({ slot: s, slotIndex: idx });
      else studentSlots.push({ slot: s, slotIndex: idx });
    });

    var result = [];
    WORLD_CURATED.forEach(function (p, i) {
      if (worldSlots[i]) result.push({ slot: worldSlots[i].slot, slotIndex: worldSlots[i].slotIndex, piece: p });
    });
    VN_CURATED.forEach(function (p, i) {
      if (vnSlots[i]) result.push({ slot: vnSlots[i].slot, slotIndex: vnSlots[i].slotIndex, piece: p });
    });
    studentWorks.forEach(function (p, i) {
      if (studentSlots[i]) result.push({ slot: studentSlots[i].slot, slotIndex: studentSlots[i].slotIndex, piece: p });
    });

    return result;
  }

  /* ---------- Bộ sinh vật liệu PBR thủ tục độ phân giải cao ---------- */
  function makeCanvasTex(w, h, drawFn, repeatX, repeatY, isSRGB, aniso) {
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    drawFn(ctx, w, h);
    var tex = new THREE.CanvasTexture(canvas);
    if (repeatX || repeatY) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
    }
    if (isSRGB !== false) {
      tex.encoding = THREE.sRGBEncoding;
    }
    if (aniso) tex.anisotropy = aniso;
    tex.needsUpdate = true;
    return tex;
  }

  function makeMarbleFloorTextures(isBright, aniso) {
    var colorTex = makeCanvasTex(1024, 1024, function (ctx, w, h) {
      var tiles = 4;
      var tileSize = w / tiles;
      if (isBright) {
        ctx.fillStyle = "#d9cfc0";
        ctx.fillRect(0, 0, w, h);
        for (var r = 0; r < tiles; r += 1) {
          for (var c = 0; c < tiles; c += 1) {
            var tx = c * tileSize;
            var ty = r * tileSize;
            var shade = ((r + c) % 2 === 0) ? 219 : 211;
            var g = ctx.createLinearGradient(tx, ty, tx + tileSize, ty + tileSize);
            g.addColorStop(0, "rgb(" + (shade + 7) + "," + (shade + 1) + "," + (shade - 9) + ")");
            g.addColorStop(1, "rgb(" + (shade - 7) + "," + (shade - 15) + "," + (shade - 25) + ")");
            ctx.fillStyle = g;
            ctx.fillRect(tx + 2, ty + 2, tileSize - 4, tileSize - 4);
            ctx.strokeStyle = "rgba(130, 112, 88, 0.16)";
            ctx.lineWidth = 1.5;
            for (var v = 0; v < 6; v += 1) {
              ctx.beginPath();
              ctx.moveTo(tx + 6, ty + 26 + v * 40);
              ctx.bezierCurveTo(
                tx + tileSize * 0.34, ty + 14 + v * 40 + ((r + v) % 2 ? 18 : -14),
                tx + tileSize * 0.68, ty + 42 + v * 40 - ((c + v) % 2 ? 16 : -14),
                tx + tileSize - 6, ty + 22 + v * 40
              );
              ctx.stroke();
            }
          }
        }
        ctx.strokeStyle = "rgba(104, 88, 66, 0.42)";
        ctx.lineWidth = 3;
        for (var i = 0; i <= tiles; i += 1) {
          ctx.beginPath();
          ctx.moveTo(i * tileSize, 0); ctx.lineTo(i * tileSize, h);
          ctx.moveTo(0, i * tileSize); ctx.lineTo(w, i * tileSize);
          ctx.stroke();
        }
      } else {
        // Đá Nero Marquina / Pietra Grey bóng mờ (Honed Satin Dark Marble) có vân khoáng đa tầng chân thực
        ctx.fillStyle = "#161517";
        ctx.fillRect(0, 0, w, h);
        for (var r2 = 0; r2 < tiles; r2 += 1) {
          for (var c2 = 0; c2 < tiles; c2 += 1) {
            var tx2 = c2 * tileSize;
            var ty2 = r2 * tileSize;
            var base = ((r2 + c2) % 2 === 0) ? 35 : 30;
            var g2 = ctx.createLinearGradient(tx2, ty2, tx2 + tileSize, ty2 + tileSize);
            g2.addColorStop(0, "rgb(" + (base + 8) + "," + (base + 6) + "," + (base + 5) + ")");
            g2.addColorStop(0.48, "rgb(" + (base + 2) + "," + (base + 1) + "," + (base + 1) + ")");
            g2.addColorStop(1, "rgb(" + (base - 4) + "," + (base - 5) + "," + (base - 5) + ")");
            ctx.fillStyle = g2;
            ctx.fillRect(tx2 + 3, ty2 + 3, tileSize - 6, tileSize - 6);

            // Đốm khoáng đá tự nhiên mềm mại (mineral clouds)
            for (var m = 0; m < 8; m += 1) {
              var mx = tx2 + 24 + ((r2 * 53 + c2 * 71 + m * 37) % (tileSize - 48));
              var my = ty2 + 24 + ((r2 * 41 + c2 * 29 + m * 61) % (tileSize - 48));
              var mr = 24 + (m % 4) * 16;
              var mg = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
              mg.addColorStop(0, m % 2 === 0 ? "rgba(92,86,80,0.09)" : "rgba(12,11,13,0.12)");
              mg.addColorStop(1, "rgba(0,0,0,0)");
              ctx.fillStyle = mg;
              ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
            }

            // Vân đá cẩm thạch sắc nét: vân chính khói trắng + vân phụ ánh đồng mảnh
            for (var v2 = 0; v2 < 7; v2 += 1) {
              var isGoldVein = (v2 === 2 || v2 === 5);
              ctx.strokeStyle = isGoldVein ? "rgba(216, 178, 114, 0.16)" : "rgba(205, 200, 192, 0.13)";
              ctx.lineWidth = isGoldVein ? 1.15 : (v2 % 2 === 0 ? 1.9 : 0.9);
              ctx.beginPath();
              var sy = ty2 + 16 + v2 * 34;
              ctx.moveTo(tx2 + 4, sy);
              ctx.bezierCurveTo(
                tx2 + tileSize * 0.28, sy + (((r2 + v2) % 2) ? 32 : -26),
                tx2 + tileSize * 0.66, sy + (((c2 + v2) % 2) ? -28 : 30),
                tx2 + tileSize - 4, sy + (((r2 + c2 + v2) % 2) ? 16 : -14)
              );
              ctx.stroke();
            }

            // Cạnh vát chamfer nhẹ mỗi tấm đá bắt sáng góc nghiêng
            ctx.strokeStyle = "rgba(255, 240, 212, 0.06)";
            ctx.lineWidth = 1.5;
            ctx.strokeRect(tx2 + 4, ty2 + 4, tileSize - 8, tileSize - 8);
          }
        }
        // Ron đá âm sâu sắc nét
        ctx.strokeStyle = "rgba(6, 6, 8, 0.88)";
        ctx.lineWidth = 4;
        for (var j = 0; j <= tiles; j += 1) {
          ctx.beginPath();
          ctx.moveTo(j * tileSize, 0); ctx.lineTo(j * tileSize, h);
          ctx.moveTo(0, j * tileSize); ctx.lineTo(w, j * tileSize);
          ctx.stroke();
        }
      }
    }, 9, 7, true, aniso);

    var bumpTex = makeCanvasTex(512, 512, function (ctx, w, h) {
      ctx.fillStyle = "#c8c8c8";
      ctx.fillRect(0, 0, w, h);
      var tiles = 4;
      var ts = w / tiles;
      for (var r = 0; r < tiles; r += 1) {
        for (var c = 0; c < tiles; c += 1) {
          var tx = c * ts;
          var ty = r * ts;
          ctx.strokeStyle = "rgba(240,240,240,0.22)";
          ctx.lineWidth = 1;
          for (var v = 0; v < 4; v += 1) {
            ctx.beginPath();
            ctx.moveTo(tx + 4, ty + 20 + v * 28);
            ctx.bezierCurveTo(tx + ts * 0.35, ty + 10 + v * 28, tx + ts * 0.7, ty + 32 + v * 28, tx + ts - 4, ty + 20 + v * 28);
            ctx.stroke();
          }
        }
      }
      ctx.strokeStyle = "#222222";
      ctx.lineWidth = 4;
      for (var k = 0; k <= tiles; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * ts, 0); ctx.lineTo(k * ts, h);
        ctx.moveTo(0, k * ts); ctx.lineTo(w, k * ts);
        ctx.stroke();
      }
    }, 9, 7, false, aniso);

    var roughTex = makeCanvasTex(512, 512, function (ctx, w, h) {
      // Satin honed stone: bề mặt đá bóng mờ tinh tế (~0.24-0.34), vân đá & ron nhám hơn (~0.75-0.9)
      ctx.fillStyle = isBright ? "#484848" : "#3e3e3e";
      ctx.fillRect(0, 0, w, h);
      var tiles = 4;
      var ts = w / tiles;
      for (var i = 0; i < 200; i += 1) {
        var rx = Math.random() * w;
        var ry = Math.random() * h;
        var rr = 18 + Math.random() * 52;
        var g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rr);
        g.addColorStop(0, i % 2 ? "rgba(118,118,118,0.26)" : "rgba(24,24,24,0.24)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);
      }
      ctx.strokeStyle = "#e0e0e0";
      ctx.lineWidth = 5;
      for (var k = 0; k <= tiles; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * ts, 0); ctx.lineTo(k * ts, h);
        ctx.moveTo(0, k * ts); ctx.lineTo(w, k * ts);
        ctx.stroke();
      }
    }, 9, 7, false, aniso);

    return { map: colorTex, bumpMap: bumpTex, roughnessMap: roughTex };
  }

  function makeMuseumWallTextures(isBright, aniso) {
    var colorTex = makeCanvasTex(1024, 1024, function (ctx, w, h) {
      var grad = ctx.createLinearGradient(0, 0, 0, h);
      if (isBright) {
        grad.addColorStop(0, "#ede5d6");
        grad.addColorStop(0.08, "#e6ddd0");
        grad.addColorStop(0.80, "#ded4c4");
        grad.addColorStop(0.82, "#cfc3af");
        grad.addColorStop(1, "#c4b69f");
      } else {
        // Sơn mịn màu than kiến trúc (Matte Museum Charcoal) — giữ rõ nét chi tiết vùng tối
        grad.addColorStop(0, "#3b3837");
        grad.addColorStop(0.06, "#27272b");
        grad.addColorStop(0.22, "#202126");
        grad.addColorStop(0.79, "#1c1d22");
        grad.addColorStop(0.81, "#17181d");
        grad.addColorStop(1, "#131418");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Chỉ phào ngang cổ điển (chair rail) có vát sáng trên – bóng sâu dưới
      var railY = Math.round(h * 0.81);
      ctx.fillStyle = isBright ? "rgba(255,250,240,0.55)" : "rgba(226,196,138,0.22)";
      ctx.fillRect(0, railY - 6, w, 3);
      ctx.fillStyle = isBright ? "rgba(120,104,82,0.34)" : "rgba(56,54,58,0.65)";
      ctx.fillRect(0, railY - 3, w, 6);
      ctx.fillStyle = "rgba(0,0,0,0.48)";
      ctx.fillRect(0, railY + 3, w, 8);

      // Pano phào chỉ nổi kép dọc phần chân tường (Architectural Wainscoting)
      for (var px = 30; px < w - 40; px += 248) {
        var pw = 196;
        var ph = h - railY - 58;
        var py = railY + 28;
        ctx.strokeStyle = isBright ? "rgba(116,100,80,0.34)" : "rgba(255,244,218,0.12)";
        ctx.lineWidth = 3;
        ctx.strokeRect(px, py, pw, ph);
        ctx.strokeStyle = "rgba(0,0,0,0.42)";
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 3, py + 3, pw - 6, ph - 6);
        ctx.strokeStyle = isBright ? "rgba(130,114,92,0.24)" : "rgba(218,186,124,0.08)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 12, py + 12, pw - 24, ph - 24);
      }

      // Hạt sơn mịn eggshell siêu nhuyễn
      for (var i = 0; i < 4200; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.015)" : "rgba(0,0,0,0.02)";
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    }, 3, 1, true, aniso);

    var bumpTex = makeCanvasTex(512, 512, function (ctx, w, h) {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 3200; i += 1) {
        var v = 118 + Math.floor(Math.random() * 20);
        ctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
      }
      var railY = Math.round(h * 0.81);
      ctx.fillStyle = "#ececec";
      ctx.fillRect(0, railY - 4, w, 6);
      ctx.fillStyle = "#404040";
      ctx.fillRect(0, railY + 2, w, 4);
      ctx.strokeStyle = "#d8d8d8";
      ctx.lineWidth = 3;
      for (var px = 15; px < w - 20; px += 124) {
        ctx.strokeRect(px, railY + 14, 98, h - railY - 29);
      }
    }, 3, 1, false, aniso);

    return { map: colorTex, bumpMap: bumpTex };
  }

  function makeColumnMarbleTextures(isBright, aniso) {
    var colorTex = makeCanvasTex(1024, 512, function (ctx, w, h) {
      // Cẩm thạch cổ điển vân mây chảy dọc + 24 rãnh soi (Fluted Classical Marble Column)
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isBright) {
        bg.addColorStop(0, "#ede6da");
        bg.addColorStop(0.5, "#e2d9ca");
        bg.addColorStop(1, "#d6cbb9");
      } else {
        bg.addColorStop(0, "#4f4a44");
        bg.addColorStop(0.5, "#423e39");
        bg.addColorStop(1, "#34312d");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Vân đá cẩm thạch tự nhiên uốn nhẹ
      for (var v = 0; v < 26; v += 1) {
        ctx.strokeStyle = isBright
          ? (v % 3 === 0 ? "rgba(155,140,122,0.22)" : "rgba(120,108,94,0.14)")
          : (v % 3 === 0 ? "rgba(220,206,184,0.16)" : "rgba(24,22,20,0.22)");
        ctx.lineWidth = v % 3 === 0 ? 2.4 : 1.3;
        ctx.beginPath();
        var sx = (v * 43) % w;
        ctx.moveTo(sx, 0);
        ctx.bezierCurveTo(sx + 28, h * 0.32, sx - 32, h * 0.68, sx + 14, h);
        ctx.stroke();
      }

      // 24 rãnh soi dọc thân cột tạo chiều sâu cổ điển thật rõ
      var flutes = 24;
      var fw = w / flutes;
      for (var f = 0; f < flutes; f += 1) {
        var fx = f * fw;
        var fg = ctx.createLinearGradient(fx, 0, fx + fw, 0);
        fg.addColorStop(0, "rgba(255,248,232,0.14)");
        fg.addColorStop(0.18, "rgba(0,0,0,0.24)");
        fg.addColorStop(0.50, "rgba(0,0,0,0.08)");
        fg.addColorStop(0.84, "rgba(255,248,232,0.16)");
        fg.addColorStop(1, "rgba(0,0,0,0.18)");
        ctx.fillStyle = fg;
        ctx.fillRect(fx, 0, fw, h);
      }
    }, 1, 1, true, aniso);

    var bumpTex = makeCanvasTex(1024, 256, function (ctx, w, h) {
      ctx.fillStyle = "#c0c0c0";
      ctx.fillRect(0, 0, w, h);
      var flutes = 24;
      var fw = w / flutes;
      for (var f = 0; f < flutes; f += 1) {
        var fx = f * fw;
        var fg = ctx.createLinearGradient(fx, 0, fx + fw, 0);
        fg.addColorStop(0, "#ffffff");
        fg.addColorStop(0.15, "#555555");
        fg.addColorStop(0.5, "#323232");
        fg.addColorStop(0.85, "#555555");
        fg.addColorStop(1, "#ffffff");
        ctx.fillStyle = fg;
        ctx.fillRect(fx, 0, fw, h);
      }
    }, 1, 1, false, aniso);

    return { map: colorTex, bumpMap: bumpTex };
  }

  function makeWalnutWoodTextures(aniso) {
    // Gỗ óc chó tự nhiên phủ dầu mờ (American Black Walnut Satin PBR)
    var colorTex = makeCanvasTex(1024, 512, function (ctx, w, h) {
      var bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#4e311d");
      bg.addColorStop(0.5, "#3d2516");
      bg.addColorStop(1, "#553620");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 4 bản gỗ ghép dọc tinh xảo
      var planks = 4;
      var ph = h / planks;
      for (var p = 0; p < planks; p += 1) {
        var py = p * ph;
        var tone = p % 2 === 0 ? 1 : -1;
        ctx.fillStyle = tone > 0 ? "rgba(116,74,42,0.14)" : "rgba(22,12,6,0.16)";
        ctx.fillRect(0, py, w, ph - 2);

        // Thớ gỗ óc chó uốn lượn tự nhiên
        for (var g = 0; g < 26; g += 1) {
          var gy = py + (g / 26) * ph;
          ctx.strokeStyle = g % 3 === 0 ? "rgba(24,13,6,0.38)" : (g % 2 === 0 ? "rgba(148,98,58,0.18)" : "rgba(42,24,12,0.28)");
          ctx.lineWidth = g % 5 === 0 ? 2.4 : 1.1;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(
            w * 0.28, gy + Math.sin(p * 2 + g * 0.45) * 10,
            w * 0.68, gy - Math.cos(p * 1.7 + g * 0.35) * 11,
            w, gy + Math.sin(p + g * 0.5) * 6
          );
          ctx.stroke();
        }
        // Rãnh ghép bản gỗ sắc nét
        ctx.fillStyle = "rgba(16,8,4,0.68)";
        ctx.fillRect(0, py, w, 2.5);
      }
    }, 1, 1, true, aniso);

    var bumpTex = makeCanvasTex(512, 256, function (ctx, w, h) {
      ctx.fillStyle = "#888888";
      ctx.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 3) {
        var shade = 112 + Math.floor(Math.sin(y * 0.35) * 20 + Math.random() * 14);
        ctx.fillStyle = "rgb(" + shade + "," + shade + "," + shade + ")";
        ctx.fillRect(0, y, w, 2);
      }
      ctx.fillStyle = "#222222";
      for (var p = 1; p < 4; p += 1) {
        ctx.fillRect(0, (h / 4) * p, w, 2);
      }
    }, 1, 1, false, aniso);

    return { map: colorTex, bumpMap: bumpTex };
  }

  function makeBrushedMetalTextures(baseHex, streakHex, aniso) {
    // Đồng thau xước mịn & Vàng lá cổ chạm mờ (Brushed Brass / Antique Gold Leaf PBR)
    var colorTex = makeCanvasTex(512, 512, function (ctx, w, h) {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? streakHex : "rgba(0,0,0,0.08)";
        ctx.fillRect(0, y, w, 1.5);
      }
      // Tạo độ chuyển patina cổ điển nhẹ dọc hai mép
      var edge = ctx.createLinearGradient(0, 0, 0, h);
      edge.addColorStop(0, "rgba(0,0,0,0.18)");
      edge.addColorStop(0.15, "rgba(255,242,202,0.12)");
      edge.addColorStop(0.85, "rgba(255,242,202,0.08)");
      edge.addColorStop(1, "rgba(0,0,0,0.22)");
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
    }, 2, 2, true, aniso);

    var bumpTex = makeCanvasTex(256, 256, function (ctx, w, h) {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 2) {
        var v = 108 + Math.floor(Math.random() * 40);
        ctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        ctx.fillRect(0, y, w, 1.5);
      }
    }, 2, 2, false, aniso);

    return { map: colorTex, bumpMap: bumpTex };
  }

  function makeVelvetRopeTextures(aniso) {
    // Dây bện nhung đỏ thẫm hoàng gia có vân sợi xoắn nổi
    var colorTex = makeCanvasTex(256, 256, function (ctx, w, h) {
      ctx.fillStyle = "#6c0b16";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(182, 32, 46, 0.36)";
      ctx.lineWidth = 10;
      for (var x = -h; x < w + h; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + h, h); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(32, 2, 8, 0.56)";
      ctx.lineWidth = 4;
      for (var x2 = -h + 14; x2 < w + h; x2 += 28) {
        ctx.beginPath(); ctx.moveTo(x2, 0); ctx.lineTo(x2 + h, h); ctx.stroke();
      }
    }, 6, 1, true, aniso);

    var bumpTex = makeCanvasTex(256, 256, function (ctx, w, h) {
      ctx.fillStyle = "#606060";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#e6e6e6";
      ctx.lineWidth = 12;
      for (var x = -h; x < w + h; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + h, h); ctx.stroke();
      }
    }, 6, 1, false, aniso);

    return { map: colorTex, bumpMap: bumpTex };
  }

  function makeCorridorBrickTexture(aniso) {
    return makeCanvasTex(512, 512, function (ctx, w, h) {
      ctx.fillStyle = "#19100e";
      ctx.fillRect(0, 0, w, h);
      var bh = 32;
      var bw = 64;
      for (var r = 0; r < h / bh; r += 1) {
        var offset = (r % 2) * (bw / 2);
        for (var c = -1; c <= w / bw; c += 1) {
          var x = c * bw + offset;
          var y = r * bh;
          var red = 74 + Math.floor(Math.random() * 26);
          var grn = 30 + Math.floor(Math.random() * 14);
          var blu = 24 + Math.floor(Math.random() * 10);
          ctx.fillStyle = "rgb(" + red + "," + grn + "," + blu + ")";
          ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          ctx.fillStyle = "rgba(0,0,0,0.28)";
          ctx.fillRect(x + 2, y + bh - 6, bw - 4, 4);
        }
      }
    }, 3, 2, true, aniso);
  }

  function makeDoorLeafTexture(isRight, aniso) {
    return makeCanvasTex(512, 1024, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "#311e12");
      g.addColorStop(0.5, "#452b19");
      g.addColorStop(1, "#2a190e");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      for (var x = 0; x < w; x += 64) {
        ctx.fillStyle = "rgba(16, 8, 4, 0.48)";
        ctx.fillRect(x, 0, 3, h);
        ctx.fillStyle = "rgba(130, 88, 52, 0.14)";
        ctx.fillRect(x + 3, 0, 2, h);
      }

      ctx.strokeStyle = "#1e120a";
      ctx.lineWidth = 30;
      ctx.strokeRect(15, 15, w - 30, h - 30);

      // Pano chạm chỉ mạ vàng trang trọng
      ctx.strokeStyle = "rgba(226, 184, 104, 0.55)";
      ctx.lineWidth = 5;
      ctx.strokeRect(58, 72, w - 116, 360);
      ctx.strokeRect(58, 496, w - 116, 430);
      ctx.strokeStyle = "rgba(226, 184, 104, 0.24)";
      ctx.lineWidth = 2;
      ctx.strokeRect(74, 88, w - 148, 328);
      ctx.strokeRect(74, 512, w - 148, 398);

      // Bản lề đồng-sắt rèn hoàng gia
      [215, 520, 825].forEach(function (hy) {
        ctx.save();
        if (isRight) {
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
        }
        ctx.fillStyle = "#171619";
        ctx.fillRect(10, hy - 14, w * 0.6, 28);
        ctx.strokeStyle = "#9d7a3c";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(10, hy - 14, w * 0.6, 28);
        ctx.fillStyle = "#d9af57";
        [54, 128, 206, 278].forEach(function (rx) {
          ctx.beginPath();
          ctx.arc(rx, hy, 5.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      });

      // Tay nắm vòng đồng cổ ở giữa hai cánh cửa
      var handleX = isRight ? 76 : w - 76;
      var handleY = 555;
      ctx.fillStyle = "#b88732";
      ctx.beginPath();
      ctx.arc(handleX, handleY - 26, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f2ca70";
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(handleX, handleY + 16, 36, 0, Math.PI * 2);
      ctx.stroke();
    }, 1, 1, true, aniso);
  }

  function makeSkylightGridTexture(isBright, aniso) {
    return makeCanvasTex(1024, 1024, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.62);
      if (isBright) {
        g.addColorStop(0, "#fffdf6");
        g.addColorStop(0.6, "#f2eadb");
        g.addColorStop(1, "#d9cebc");
      } else {
        g.addColorStop(0, "#2c2b30");
        g.addColorStop(0.55, "#1d1d22");
        g.addColorStop(1, "#121216");
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Lưới nan khung giếng trời bảo tàng cổ điển (Louvre coffered glass ceiling)
      ctx.strokeStyle = isBright ? "rgba(128, 114, 94, 0.42)" : "rgba(8, 9, 12, 0.85)";
      ctx.lineWidth = 10;
      var cols = 4;
      var rows = 8;
      for (var c = 0; c <= cols; c += 1) {
        var cx = (w / cols) * c;
        ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
      }
      for (var r = 0; r <= rows; r += 1) {
        var ry = (h / rows) * r;
        ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(w, ry); ctx.stroke();
      }
      // Viền mảnh ánh đồng bên trong từng ô kính
      ctx.strokeStyle = isBright ? "rgba(255,255,255,0.55)" : "rgba(218, 180, 104, 0.14)";
      ctx.lineWidth = 2;
      for (var r2 = 0; r2 < rows; r2 += 1) {
        for (var c2 = 0; c2 < cols; c2 += 1) {
          ctx.strokeRect((w / cols) * c2 + 12, (h / rows) * r2 + 12, (w / cols) - 24, (h / rows) - 24);
        }
      }
    }, 1, 1, true, aniso);
  }

  function makeTuftedLeatherTexture(aniso) {
    return makeCanvasTex(512, 256, function (ctx, w, h) {
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#241812");
      bg.addColorStop(0.5, "#1c120d");
      bg.addColorStop(1, "#140c08");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Đường may chần quả trám & nút lõm bọc da bảo tàng
      var stepX = 64;
      var stepY = 64;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
      ctx.lineWidth = 2.5;
      for (var x = -h; x < w + h; x += stepX) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + h, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + h, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (var gx = 32; gx < w; gx += stepX) {
        for (var gy = 32; gy < h; gy += stepY) {
          var rad = ctx.createRadialGradient(gx, gy, 1, gx, gy, 16);
          rad.addColorStop(0, "rgba(0,0,0,0.78)");
          rad.addColorStop(0.45, "rgba(0,0,0,0.22)");
          rad.addColorStop(1, "rgba(90,62,42,0.08)");
          ctx.fillStyle = rad;
          ctx.beginPath(); ctx.arc(gx, gy, 16, 0, Math.PI * 2); ctx.fill();
        }
      }
    }, 2, 1, true, aniso);
  }

  /* ---------- Chờ tải font tiếng Việt trước khi vẽ biển chữ 3D ---------- */
  async function ensureVietnameseFontsReady() {
    if (!document.fonts) return;
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('700 50px "Playfair Display"', "KIỆT TÁC HỘI HỌA THẾ GIỚI"),
          document.fonts.load('700 26px "Be Vietnam Pro"', "KHU I ĐẠI SẢNH TRUNG TÂM VIỆT NAM"),
          document.fonts.ready
        ]),
        new Promise(function (resolve) { window.setTimeout(resolve, 1400); })
      ]);
    } catch (_) {}
  }

  /* ---------- PMREM Environment Map buổi tối ấm nhẹ (giữ rõ chi tiết vùng tối, 0ms/frame) ---------- */
  function buildMuseumEnvMap(renderer, isBright) {
    if (!THREE.PMREMGenerator) return null;
    try {
      var pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      var envScene = new THREE.Scene();
      envScene.background = new THREE.Color(isBright ? 0xd4cab9 : 0x161311);

      // Tường phản xạ dịu giữ rõ chi tiết phào chỉ, gỗ óc chó và đá tối trong vùng shadow
      var wallSideCol = isBright ? 0xe4dbcc : 0x221d19;
      var wallEnvMat = new THREE.MeshBasicMaterial({ color: wallSideCol, side: THREE.DoubleSide });
      [
        { w: 18, h: 8, x: 0, y: 1, z: -8, ry: 0 },
        { w: 18, h: 8, x: 0, y: 1, z:  8, ry: Math.PI },
        { w: 18, h: 8, x: -8, y: 1, z: 0, ry: Math.PI / 2 },
        { w: 18, h: 8, x:  8, y: 1, z: 0, ry: -Math.PI / 2 }
      ].forEach(function (wEnv) {
        var wm = new THREE.Mesh(new THREE.PlaneGeometry(wEnv.w, wEnv.h), wallEnvMat);
        wm.position.set(wEnv.x, wEnv.y, wEnv.z);
        wm.rotation.y = wEnv.ry;
        envScene.add(wm);
      });

      // Tấm phản xạ trần giếng trời + 4 dải khe trần ấm 3000K
      var ceilColor = isBright ? 0xfff5e4 : 0x26201a;
      var ceilPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 18),
        new THREE.MeshBasicMaterial({ color: ceilColor, side: THREE.DoubleSide })
      );
      ceilPanel.rotation.x = Math.PI / 2;
      ceilPanel.position.y = 6;
      envScene.add(ceilPanel);

      var coveCol = isBright ? 0xffe8c2 : 0xffcf8b;
      var coveMatEnv = new THREE.MeshBasicMaterial({ color: coveCol, side: THREE.DoubleSide });
      [
        { w: 14, h: 0.45, x: 0, y: 4.8, z: -7, ry: 0 },
        { w: 14, h: 0.45, x: 0, y: 4.8, z:  7, ry: Math.PI },
        { w: 14, h: 0.45, x: -7, y: 4.8, z: 0, ry: Math.PI / 2 },
        { w: 14, h: 0.45, x:  7, y: 4.8, z: 0, ry: -Math.PI / 2 }
      ].forEach(function (s) {
        var m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), coveMatEnv);
        m.position.set(s.x, s.y, s.z);
        m.rotation.y = s.ry;
        envScene.add(m);
      });

      // Phản xạ sàn đá tối ấm
      var floorPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 18),
        new THREE.MeshBasicMaterial({ color: isBright ? 0x9c8e78 : 0x14110f, side: THREE.DoubleSide })
      );
      floorPanel.rotation.x = -Math.PI / 2;
      floorPanel.position.y = -4;
      envScene.add(floorPanel);

      var rt = pmrem.fromScene(envScene, 0.04);
      pmrem.dispose();
      return rt.texture;
    } catch (_) {
      return null;
    }
  }

  function makeWingSignTexture(kicker, title, accentHex, aniso) {
    var safeKicker = String(kicker || "").normalize("NFC");
    var safeTitle = String(title || "").normalize("NFC");
    return makeCanvasTex(1280, 264, function (ctx, w, h) {
      var bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#121319");
      bg.addColorStop(0.5, "#191b23");
      bg.addColorStop(1, "#111218");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = accentHex || "#dfb154";
      ctx.lineWidth = 8;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.strokeStyle = "rgba(255,244,214,0.22)";
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = accentHex || "#f2c14e";
      ctx.font = '700 26px "Be Vietnam Pro", "Inter", "Segoe UI", sans-serif';
      ctx.fillText(safeKicker, w / 2, 76);

      ctx.fillStyle = "#fff8eb";
      ctx.font = '700 50px "Playfair Display", "Times New Roman", serif';
      ctx.fillText(safeTitle, w / 2, 166);
    }, 1, 1, true, aniso);
  }

  function makeSpotlightWashTexture() {
    return makeCanvasTex(512, 512, function (ctx, w, h) {
      // Vầng rọi đèn 3000K ERCO viền sáng siêu mềm: lõi ấm mượt tan dần không lộ ranh giới
      var g = ctx.createRadialGradient(w * 0.5, h * 0.34, 14, w * 0.5, h * 0.46, w * 0.49);
      g.addColorStop(0, "rgba(255, 224, 174, 0.78)");
      g.addColorStop(0.22, "rgba(255, 214, 156, 0.42)");
      g.addColorStop(0.50, "rgba(255, 200, 134, 0.14)");
      g.addColorStop(0.76, "rgba(255, 190, 120, 0.035)");
      g.addColorStop(1, "rgba(255, 185, 115, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeCoveGlowTexture() {
    return makeCanvasTex(256, 256, function (ctx, w, h) {
      // Quầng sáng hắt khe trần 3000K siêu mềm (chỉ hắt dọc mép trần giật cấp, mờ dần ở 2 đầu)
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(255, 220, 162, 0.42)");
      g.addColorStop(0.28, "rgba(255, 206, 138, 0.18)");
      g.addColorStop(0.68, "rgba(255, 194, 122, 0.04)");
      g.addColorStop(1, "rgba(255, 188, 115, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeSourceBloomTexture() {
    return makeCanvasTex(128, 128, function (ctx, w, h) {
      // Bloom quang học tinh tế chỉ đặt tại lõi nguồn sáng 3000K (không loang vào tranh)
      var g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(255, 248, 232, 0.96)");
      g.addColorStop(0.16, "rgba(255, 228, 178, 0.58)");
      g.addColorStop(0.42, "rgba(255, 204, 136, 0.16)");
      g.addColorStop(0.72, "rgba(255, 190, 115, 0.035)");
      g.addColorStop(1, "rgba(255, 185, 110, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeFloorPoolTexture() {
    return makeCanvasTex(256, 256, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w * 0.5, h * 0.5, 6, w * 0.5, h * 0.5, w * 0.5);
      g.addColorStop(0, "rgba(255, 220, 166, 0.36)");
      g.addColorStop(0.42, "rgba(255, 204, 142, 0.13)");
      g.addColorStop(0.76, "rgba(255, 192, 126, 0.03)");
      g.addColorStop(1, "rgba(255, 188, 120, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeDropShadowTexture() {
    return makeCanvasTex(256, 256, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.16, w * 0.5, h * 0.5, w * 0.5);
      g.addColorStop(0, "rgba(0, 0, 0, 0.84)");
      g.addColorStop(0.55, "rgba(0, 0, 0, 0.42)");
      g.addColorStop(0.82, "rgba(0, 0, 0, 0.12)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeLightConeTexture() {
    return makeCanvasTex(128, 256, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(255, 232, 188, 0.72)");
      g.addColorStop(0.22, "rgba(255, 216, 158, 0.30)");
      g.addColorStop(0.62, "rgba(255, 204, 142, 0.06)");
      g.addColorStop(1, "rgba(255, 196, 132, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeGodRayTexture() {
    return makeCanvasTex(256, 512, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(255, 250, 228, 0.94)");
      g.addColorStop(0.35, "rgba(255, 226, 164, 0.46)");
      g.addColorStop(1, "rgba(255, 204, 118, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      var edge = ctx.createLinearGradient(0, 0, w, 0);
      edge.addColorStop(0, "rgba(0,0,0,1)");
      edge.addColorStop(0.18, "rgba(0,0,0,0)");
      edge.addColorStop(0.82, "rgba(0,0,0,0)");
      edge.addColorStop(1, "rgba(0,0,0,1)");
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeTorchFlameTexture() {
    return makeCanvasTex(128, 128, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w * 0.5, h * 0.62, 4, w * 0.5, h * 0.52, w * 0.48);
      g.addColorStop(0, "rgba(255, 255, 228, 1)");
      g.addColorStop(0.28, "rgba(255, 200, 74, 0.92)");
      g.addColorStop(0.62, "rgba(240, 96, 22, 0.45)");
      g.addColorStop(1, "rgba(220, 40, 0, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeDustSpriteTexture() {
    return makeCanvasTex(64, 64, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(255, 240, 198, 0.95)");
      g.addColorStop(0.45, "rgba(255, 224, 156, 0.35)");
      g.addColorStop(1, "rgba(255, 210, 140, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makePlaqueTexture(title, artist, isBrass, aniso) {
    return makeCanvasTex(512, 184, function (ctx, w, h) {
      if (isBrass) {
        var bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, "#241d12");
        bg.addColorStop(1, "#16120c");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#d9ae55";
        ctx.lineWidth = 7;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = "#fff6de";
      } else {
        ctx.fillStyle = "#f4efe4";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#b89656";
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = "#181a22";
      }
      ctx.textBaseline = "middle";
      ctx.font = '700 28px "Playfair Display", "Times New Roman", serif';
      var t = String(title || "").normalize("NFC");
      if (t.length > 27) t = t.slice(0, 26) + "…";
      ctx.fillText(t, 28, 72);
      ctx.fillStyle = isBrass ? "#e3c074" : "#5b564e";
      ctx.font = '500 20px "Be Vietnam Pro", "Inter", "Segoe UI", sans-serif';
      var a = String(artist || "").normalize("NFC");
      if (a.length > 35) a = a.slice(0, 34) + "…";
      ctx.fillText(a, 28, 126);
    }, 1, 1, true, aniso);
  }

  /* ---------- Gộp hình học kiến trúc tĩnh theo vật liệu để giảm mạnh Draw Calls ---------- */
  function tagBatch(mesh, key) {
    if (mesh) mesh.userData.batchKey = key;
    return mesh;
  }

  function mergeStaticMeshesInScene(scene) {
    scene.updateMatrixWorld(true);
    var buckets = {};
    var toRemove = [];

    scene.traverse(function (obj) {
      if (!obj || !obj.isMesh || !obj.userData || !obj.userData.batchKey) return;
      if (Array.isArray(obj.material) || !obj.geometry) return;
      var k = obj.userData.batchKey + "|" + obj.material.uuid + "|" + (obj.castShadow ? "1" : "0") + "|" + (obj.receiveShadow ? "1" : "0");
      if (!buckets[k]) {
        buckets[k] = {
          mat: obj.material,
          castShadow: Boolean(obj.castShadow),
          receiveShadow: Boolean(obj.receiveShadow),
          meshes: []
        };
      }
      buckets[k].meshes.push(obj);
    });

    var mergedCount = 0;
    Object.keys(buckets).forEach(function (k) {
      var b = buckets[k];
      if (b.meshes.length < 2) return;

      var prepared = [];
      var totalVerts = 0;
      for (var i = 0; i < b.meshes.length; i += 1) {
        var m = b.meshes[i];
        var g = m.geometry.clone();
        g.applyMatrix4(m.matrixWorld);
        if (g.index) {
          var nonIdx = g.toNonIndexed();
          g.dispose();
          g = nonIdx;
        }
        if (!g.attributes.normal) g.computeVertexNormals();
        var posAttr = g.attributes.position;
        if (!posAttr) { g.dispose(); continue; }
        totalVerts += posAttr.count;
        prepared.push(g);
        toRemove.push(m);
      }
      if (!prepared.length || !totalVerts) return;

      var positions = new Float32Array(totalVerts * 3);
      var normals = new Float32Array(totalVerts * 3);
      var uvs = new Float32Array(totalVerts * 2);
      var offset = 0;
      for (var j = 0; j < prepared.length; j += 1) {
        var pg = prepared[j];
        var pArr = pg.attributes.position.array;
        var nArr = pg.attributes.normal ? pg.attributes.normal.array : null;
        var uArr = pg.attributes.uv ? pg.attributes.uv.array : null;
        var vCount = pg.attributes.position.count;
        positions.set(pArr, offset * 3);
        if (nArr) normals.set(nArr, offset * 3);
        if (uArr) uvs.set(uArr, offset * 2);
        offset += vCount;
        pg.dispose();
      }

      var mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      mergedGeo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
      mergedGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
      mergedGeo.computeBoundingSphere();

      var mergedMesh = new THREE.Mesh(mergedGeo, b.mat);
      mergedMesh.castShadow = b.castShadow;
      mergedMesh.receiveShadow = b.receiveShadow;
      mergedMesh.frustumCulled = false;
      scene.add(mergedMesh);
      mergedCount += (b.meshes.length - 1);
    });

    for (var r = 0; r < toRemove.length; r += 1) {
      if (toRemove[r].parent) toRemove[r].parent.remove(toRemove[r]);
    }
    return mergedCount;
  }

  /* ---------- Dựng thế giới Bảo tàng 3 Khu & Vòng lặp tương tác ---------- */
  async function bootGallery3D() {
    var host = document.getElementById("g3d-canvas-host");
    var fallbackEl = document.getElementById("g3d-fallback");
    if (!host || typeof THREE === "undefined") {
      if (fallbackEl) fallbackEl.hidden = false;
      return;
    }

    var urlParams = new URLSearchParams(window.location.search || "");
    var autoEnter = urlParams.get("enter") === "1";
    var introOverlay = document.getElementById("g3d-intro-overlay");
    if (autoEnter && introOverlay) {
      introOverlay.classList.add("is-hidden");
    }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch (e) {
      if (fallbackEl) fallbackEl.hidden = false;
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    host.appendChild(renderer.domElement);

    var maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy
      ? Math.min(16, renderer.capabilities.getMaxAnisotropy())
      : 4;

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0e);
    scene.fog = new THREE.FogExp2(0x0d0e13, 0.0135);

    var camera = new THREE.PerspectiveCamera(
      60,
      (host.clientWidth || window.innerWidth) / Math.max(1, host.clientHeight || window.innerHeight),
      0.08,
      85
    );
    camera.rotation.order = "YXZ";

    var bootData = await Promise.all([
      loadGalleryCollection(),
      ensureVietnameseFontsReady()
    ]);
    var exhibition = bootData[0];

    /* ---- Ánh sáng bảo tàng buổi tối: ACES Filmic + sRGB + PMREM IBL + 3000K ấm ---- */
    var eveningEnvMap = buildMuseumEnvMap(renderer, false);
    var dayEnvMap = buildMuseumEnvMap(renderer, true);
    if (eveningEnvMap) scene.environment = eveningEnvMap;

    // Ánh sáng nền tổng thể yếu và ấm kiểu bảo tàng về đêm
    var hemiLight = new THREE.HemisphereLight(0xffdfb6, 0x17120e, 0.24);
    scene.add(hemiLight);

    // 1/2 đèn đổ bóng thời gian thực: Nguồn sáng giếng trời đêm mềm dịu tạo khối cột & ghế
    var sunKey = new THREE.DirectionalLight(0xffe0b5, 0.34);
    sunKey.position.set(3.5, 14, 6.5);
    sunKey.castShadow = true;
    sunKey.shadow.mapSize.width = 2048;
    sunKey.shadow.mapSize.height = 2048;
    sunKey.shadow.camera.near = 2;
    sunKey.shadow.camera.far = 36;
    sunKey.shadow.camera.left = -21;
    sunKey.shadow.camera.right = 21;
    sunKey.shadow.camera.top = 18;
    sunKey.shadow.camera.bottom = -18;
    sunKey.shadow.bias = -0.0006;
    sunKey.shadow.radius = 3.5;
    scene.add(sunKey);

    // 2/2 đèn đổ bóng thời gian thực: Đèn rọi điểm 3000K dành riêng cho Nàng Mona Lisa (tâm điểm sáng nhất phòng!)
    var monaSpot = new THREE.SpotLight(0xffdca3, 2.05, 14, Math.PI / 6.2, 0.85, 1.8);
    monaSpot.position.set(0, 5.75, 2.25);
    monaSpot.target.position.set(0, 2.38, -0.90);
    monaSpot.castShadow = true;
    monaSpot.shadow.mapSize.width = 1024;
    monaSpot.shadow.mapSize.height = 1024;
    monaSpot.shadow.bias = -0.0005;
    monaSpot.shadow.radius = 4.5;
    scene.add(monaSpot);
    scene.add(monaSpot.target);

    // Đèn fill ấm nhẹ 3000K hắt vào khung vàng & cọc chắn đồng trước Mona Lisa
    var monaAccentFill = new THREE.PointLight(0xffd494, 0.65, 7.2, 2.0);
    monaAccentFill.position.set(0, 3.1, 1.25);
    scene.add(monaAccentFill);

    // Đèn không gian ấm 3000K cường độ vừa phải giữ rõ chi tiết vùng tối ở 3 khu (không castShadow để giữ 60 FPS)
    var centerNorthLight = new THREE.PointLight(0xffd9a2, 0.78, 22, 1.75);
    centerNorthLight.position.set(0, 5.5, -7.8);
    scene.add(centerNorthLight);

    var centerSouthLight = new THREE.PointLight(0xffd69b, 0.68, 20, 1.8);
    centerSouthLight.position.set(0, 5.5, 6.8);
    scene.add(centerSouthLight);

    var westWingLight = new THREE.PointLight(0xffd89e, 0.86, 25, 1.65);
    westWingLight.position.set(-12.5, 5.5, 0);
    scene.add(westWingLight);

    var eastWingLight = new THREE.PointLight(0xffdcab, 0.86, 25, 1.65);
    eastWingLight.position.set(12.5, 5.5, 0);
    scene.add(eastWingLight);

    var doorLight = new THREE.PointLight(0xffdda0, 0.35, 22, 1.5);
    doorLight.position.set(0, 2.6, DOOR_Z - 0.7);
    scene.add(doorLight);

    /* ---- Vật liệu kiến trúc PBR (Sàn đá bóng mờ, Tường than mịn phào chỉ, Cột cẩm thạch, Gỗ óc chó, Đồng & Nhung đỏ) ---- */
    var darkFloorSet = makeMarbleFloorTextures(false, maxAniso);
    var brightFloorSet = makeMarbleFloorTextures(true, maxAniso);
    var darkWallSet = makeMuseumWallTextures(false, maxAniso);
    var brightWallSet = makeMuseumWallTextures(true, maxAniso);
    var darkColSet = makeColumnMarbleTextures(false, maxAniso);
    var brightColSet = makeColumnMarbleTextures(true, maxAniso);
    var walnutSet = makeWalnutWoodTextures(maxAniso);
    var brassSet = makeBrushedMetalTextures("#cfa24a", "rgba(255,240,192,0.18)", maxAniso);
    var goldLeafSet = makeBrushedMetalTextures("#c79638", "rgba(255,232,168,0.22)", maxAniso);
    var monaGoldSet = makeBrushedMetalTextures("#ab7c29", "rgba(255,224,148,0.20)", maxAniso);
    var velvetSet = makeVelvetRopeTextures(maxAniso);
    var darkSkyTex = makeSkylightGridTexture(false, maxAniso);
    var brightSkyTex = makeSkylightGridTexture(true, maxAniso);

    var washTex = makeSpotlightWashTexture();
    var coveGlowTex = makeCoveGlowTexture();
    var bloomTex = makeSourceBloomTexture();
    var floorPoolTex = makeFloorPoolTexture();
    var shadowTex = makeDropShadowTexture();
    var lightConeTex = makeLightConeTexture();

    // Tường sơn mịn màu than có phào chỉ & giữ rõ chi tiết vùng tối
    var wallMat = new THREE.MeshStandardMaterial({
      map: darkWallSet.map,
      bumpMap: darkWallSet.bumpMap,
      bumpScale: 0.022,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.48
    });

    // Sàn đá tối bóng mờ (Honed Satin Marble) có vân khoáng & phản chiếu nhẹ
    var floorMat = new THREE.MeshStandardMaterial({
      map: darkFloorSet.map,
      bumpMap: darkFloorSet.bumpMap,
      bumpScale: 0.011,
      roughnessMap: darkFloorSet.roughnessMap,
      roughness: 0.25,
      metalness: 0.16,
      envMapIntensity: 0.92
    });

    var ceilingMat = new THREE.MeshStandardMaterial({ color: 0x111218, roughness: 0.9, metalness: 0.04, envMapIntensity: 0.35 });
    var skylightMat = new THREE.MeshBasicMaterial({ map: darkSkyTex });
    var columnMat = new THREE.MeshStandardMaterial({
      map: darkColSet.map,
      bumpMap: darkColSet.bumpMap,
      bumpScale: 0.032,
      roughness: 0.26,
      metalness: 0.06,
      envMapIntensity: 0.92
    });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0x16171d, roughness: 0.50, metalness: 0.18, envMapIntensity: 0.55 });
    var moldingMat = new THREE.MeshStandardMaterial({ color: 0x22232a, roughness: 0.62, metalness: 0.10, envMapIntensity: 0.55 });
    var brassMat = new THREE.MeshStandardMaterial({
      map: brassSet.map,
      bumpMap: brassSet.bumpMap,
      bumpScale: 0.008,
      roughness: 0.23,
      metalness: 0.92,
      envMapIntensity: 1.38
    });
    var goldFrameMat = new THREE.MeshStandardMaterial({
      map: goldLeafSet.map,
      bumpMap: goldLeafSet.bumpMap,
      bumpScale: 0.016,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.28
    });
    var monaGoldFrameMat = new THREE.MeshStandardMaterial({
      map: monaGoldSet.map,
      bumpMap: monaGoldSet.bumpMap,
      bumpScale: 0.022,
      roughness: 0.30,
      metalness: 0.86,
      envMapIntensity: 1.32
    });
    var monaVelvetMat = new THREE.MeshStandardMaterial({ color: 0x261013, roughness: 0.95, metalness: 0.02, envMapIntensity: 0.35 });
    var frameDarkMat = new THREE.MeshStandardMaterial({ color: 0x1b1918, roughness: 0.40, metalness: 0.24, envMapIntensity: 0.72 });
    var matBoardMat = new THREE.MeshStandardMaterial({ color: 0xf4efe3, roughness: 0.92, metalness: 0.01, envMapIntensity: 0.25 });
    var velvetRedMat = new THREE.MeshStandardMaterial({
      map: velvetSet.map,
      bumpMap: velvetSet.bumpMap,
      bumpScale: 0.024,
      roughness: 0.93,
      metalness: 0.02,
      envMapIntensity: 0.52
    });
    var walnutMat = new THREE.MeshStandardMaterial({
      map: walnutSet.map,
      bumpMap: walnutSet.bumpMap,
      bumpScale: 0.018,
      roughness: 0.36,
      metalness: 0.04,
      envMapIntensity: 0.74
    });
    var trackRailMat = new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.38, metalness: 0.7 });
    var spotCanMat = new THREE.MeshStandardMaterial({ color: 0x2e2b28, roughness: 0.32, metalness: 0.65 });
    var coveLightMat = new THREE.MeshBasicMaterial({ color: 0xffdea6, toneMapped: false });
    var spotLensMat = new THREE.MeshBasicMaterial({ color: 0xffe8be, toneMapped: false });
    var coveGlowMat = new THREE.MeshBasicMaterial({
      map: coveGlowTex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false
    });

    var spotlightWashMats = [];
    var coneMats = [];
    var floorPoolMats = [];
    var bloomMats = [];
    var artMats = [];

    /* ---- 1. Đại sảnh Bảo tàng 3 Khu (36m x 26m x 6.6m) ---- */
    var floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL.w, HALL.d), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, 0);
    floorMesh.receiveShadow = true;
    floorMesh.userData.isFloor = true;
    scene.add(floorMesh);

    // Đường viền đồng khảm dưới sàn đá cẩm thạch định ranh giới trang trọng cho cả 3 khu
    [
      { x: 0, z: 0, w: 11.4, d: 23.2 },
      { x: -12.5, z: 0, w: 9.2, d: 23.2 },
      { x: 12.5, z: 0, w: 9.2, d: 23.2 }
    ].forEach(function (b) {
      var borderG = new THREE.Group();
      borderG.position.set(b.x, 0.005, b.z);
      [
        { w: b.w, d: 0.06, x: 0, z: -b.d / 2 },
        { w: b.w, d: 0.06, x: 0, z: b.d / 2 },
        { w: 0.06, d: b.d, x: -b.w / 2, z: 0 },
        { w: 0.06, d: b.d, x: b.w / 2, z: 0 }
      ].forEach(function (line) {
        var strip = tagBatch(new THREE.Mesh(new THREE.PlaneGeometry(line.w, line.d), brassMat), "floor-brass");
        strip.rotation.x = -Math.PI / 2;
        strip.position.set(line.x, 0, line.z);
        borderG.add(strip);
      });
      scene.add(borderG);
    });

    // Tường bao 4 phía
    var northWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL.w, HALL.h), wallMat);
    northWall.position.set(0, HALL.h / 2, -HALL.d / 2);
    northWall.receiveShadow = true;
    scene.add(northWall);

    var westWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL.d, HALL.h), wallMat);
    westWall.rotation.y = Math.PI / 2;
    westWall.position.set(-HALL.w / 2, HALL.h / 2, 0);
    westWall.receiveShadow = true;
    scene.add(westWall);

    var eastWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL.d, HALL.h), wallMat);
    eastWall.rotation.y = -Math.PI / 2;
    eastWall.position.set(HALL.w / 2, HALL.h / 2, 0);
    eastWall.receiveShadow = true;
    scene.add(eastWall);

    // Tường Nam chừa cổng chính ở giữa
    var sideW = HALL.w / 2 - DOOR_HALF_W;
    var southLeft = new THREE.Mesh(new THREE.PlaneGeometry(sideW, HALL.h), wallMat);
    southLeft.rotation.y = Math.PI;
    southLeft.position.set(-DOOR_HALF_W - sideW / 2, HALL.h / 2, HALL.d / 2);
    southLeft.receiveShadow = true;
    scene.add(southLeft);

    var southRight = new THREE.Mesh(new THREE.PlaneGeometry(sideW, HALL.h), wallMat);
    southRight.rotation.y = Math.PI;
    southRight.position.set(DOOR_HALF_W + sideW / 2, HALL.h / 2, HALL.d / 2);
    southRight.receiveShadow = true;
    scene.add(southRight);

    var lintelH = HALL.h - DOOR_H;
    var southLintel = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_HALF_W * 2, lintelH), wallMat);
    southLintel.rotation.y = Math.PI;
    southLintel.position.set(0, DOOR_H + lintelH / 2, HALL.d / 2);
    scene.add(southLintel);

    // Trần giật cấp 3 khoang giếng trời (Coffered Skylight Ceiling) tạo độ sâu kiến trúc thật!
    var ceilMain = new THREE.Mesh(new THREE.PlaneGeometry(HALL.w, HALL.d), ceilingMat);
    ceilMain.rotation.x = Math.PI / 2;
    ceilMain.position.set(0, HALL.h, 0);
    scene.add(ceilMain);

    var cofferZones = [
      { cx: 0,     cw: 10.6, cd: 19.6 },
      { cx: -12.5, cw: 8.4,  cd: 19.6 },
      { cx: 12.5,  cw: 8.4,  cd: 19.6 }
    ];
    cofferZones.forEach(function (cz) {
      // Kính giếng trời mờ phát sáng dịu trong lòng trần giật cấp
      var skyPane = new THREE.Mesh(new THREE.PlaneGeometry(cz.cw - 0.6, cz.cd - 0.6), skylightMat);
      skyPane.rotation.x = Math.PI / 2;
      skyPane.position.set(cz.cx, HALL.h - 0.02, 0);
      scene.add(skyPane);

      // 4 dầm giật cấp + 4 thanh LED khe trần hắt ánh vàng sang trọng quanh mỗi khoang
      var bH = 0.36;
      var bY = HALL.h - bH / 2;
      [
        { w: cz.cw, d: 0.28, x: cz.cx, z: -cz.cd / 2 },
        { w: cz.cw, d: 0.28, x: cz.cx, z: cz.cd / 2 },
        { w: 0.28, d: cz.cd, x: cz.cx - cz.cw / 2, z: 0 },
        { w: 0.28, d: cz.cd, x: cz.cx + cz.cw / 2, z: 0 }
      ].forEach(function (bm) {
        var beam = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(bm.w, bH, bm.d), ceilingMat), "coffer-beam");
        beam.position.set(bm.x, bY, bm.z);
        scene.add(beam);
      });

      var coveY = HALL.h - bH + 0.04;
      var glowBand = 1.05;
      var glowCeilY = HALL.h - 0.045;
      // 4 thanh LED khe trần + 4 dải ánh sáng hắt nằm sát trần giật cấp (lan mềm vào trong ô kính, không cắt xuống phòng!)
      [
        { w: cz.cw - 0.35, d: 0.08, x: cz.cx, z: -cz.cd / 2 + 0.16 },
        { w: cz.cw - 0.35, d: 0.08, x: cz.cx, z: cz.cd / 2 - 0.16 },
        { w: 0.08, d: cz.cd - 0.35, x: cz.cx - cz.cw / 2 + 0.16, z: 0 },
        { w: 0.08, d: cz.cd - 0.35, x: cz.cx + cz.cw / 2 - 0.16, z: 0 }
      ].forEach(function (c) {
        var strip = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(c.w, 0.045, c.d), coveLightMat), "cove-led");
        strip.position.set(c.x, coveY, c.z);
        scene.add(strip);
      });

      // 4 dải hắt sáng nằm phẳng sát mép trong trần ô giếng trời (mép sáng ôm sát gờ LED, mờ dần vào giữa ô kính)
      var cgNorth = tagBatch(new THREE.Mesh(new THREE.PlaneGeometry(cz.cw - 0.4, glowBand), coveGlowMat), "cove-glow");
      cgNorth.rotation.set(Math.PI / 2, 0, Math.PI);
      cgNorth.position.set(cz.cx, glowCeilY, -cz.cd / 2 + 0.14 + glowBand / 2);
      scene.add(cgNorth);

      var cgSouth = tagBatch(new THREE.Mesh(new THREE.PlaneGeometry(cz.cw - 0.4, glowBand), coveGlowMat), "cove-glow");
      cgSouth.rotation.set(Math.PI / 2, 0, 0);
      cgSouth.position.set(cz.cx, glowCeilY, cz.cd / 2 - 0.14 - glowBand / 2);
      scene.add(cgSouth);

      var cgWest = tagBatch(new THREE.Mesh(new THREE.PlaneGeometry(cz.cd - 0.4, glowBand), coveGlowMat), "cove-glow");
      cgWest.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      cgWest.position.set(cz.cx - cz.cw / 2 + 0.14 + glowBand / 2, glowCeilY, 0);
      scene.add(cgWest);

      var cgEast = tagBatch(new THREE.Mesh(new THREE.PlaneGeometry(cz.cd - 0.4, glowBand), coveGlowMat), "cove-glow");
      cgEast.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
      cgEast.position.set(cz.cx + cz.cw / 2 - 0.14 - glowBand / 2, glowCeilY, 0);
      scene.add(cgEast);
    });

    // Phào chỉ 3D thật (chân tường + chỉ lưng chair-rail + phào đỉnh trần) chạy dọc chu vi sảnh
    [
      { w: HALL.w, d: 0.12, x: 0, z: -HALL.d / 2 + 0.06 },
      { w: 0.12, d: HALL.d, x: -HALL.w / 2 + 0.06, z: 0 },
      { w: 0.12, d: HALL.d, x: HALL.w / 2 - 0.06, z: 0 },
      { w: sideW, d: 0.12, x: -DOOR_HALF_W - sideW / 2, z: HALL.d / 2 - 0.06 },
      { w: sideW, d: 0.12, x: DOOR_HALF_W + sideW / 2, z: HALL.d / 2 - 0.06 }
    ].forEach(function (b) {
      var base = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.22, b.d), trimMat), "trim-perim");
      base.position.set(b.x, 0.11, b.z);
      scene.add(base);
      // Phào ngang lưng tường 3D nổi bắt sáng nghiêng 3000K
      var chairRail = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.075, b.d * 0.72), moldingMat), "molding-perim");
      chairRail.position.set(b.x, 1.24, b.z);
      scene.add(chairRail);
      var crown = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.26, b.d + 0.08), trimMat), "trim-perim");
      crown.position.set(b.x, HALL.h - 0.13, b.z);
      scene.add(crown);
    });

    /* ---- 2. Hệ thống Cột Cẩm thạch & Cổng Vòm Chia 3 Khu Trưng Bày ---- */
    function buildClassicalColumn(x, z, colH) {
      var cg = new THREE.Group();
      cg.position.set(x, 0, z);

      // Bệ vuông 2 tầng
      var plinth1 = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.84), trimMat), "col-plinth");
      plinth1.position.y = 0.13;
      plinth1.castShadow = true;
      plinth1.receiveShadow = true;
      cg.add(plinth1);

      var plinth2 = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.18, 0.70), columnMat), "col-marble");
      plinth2.position.y = 0.35;
      cg.add(plinth2);

      // Vòng đồng chân cột
      var baseRing = tagBatch(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.09, 20), brassMat), "brass-arch");
      baseRing.position.y = 0.48;
      cg.add(baseRing);

      // Thân cột tròn cổ điển
      var shaftH = colH - 0.98;
      var shaft = tagBatch(new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.295, shaftH, 24), columnMat), "col-shaft");
      shaft.position.y = 0.52 + shaftH / 2;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      cg.add(shaft);

      // Vòng cổ đồng + đầu cột vuông
      var neckRing = tagBatch(new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.28, 0.09, 20), brassMat), "brass-arch");
      neckRing.position.y = colH - 0.42;
      cg.add(neckRing);

      var cap = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.34, 0.80), columnMat), "col-marble");
      cap.position.y = colH - 0.17;
      cg.add(cap);

      // Bóng tiếp xúc chân cột
      var cShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.45, 1.45),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.62, depthWrite: false })
      );
      cShadow.rotation.x = -Math.PI / 2;
      cShadow.position.y = 0.008;
      cg.add(cShadow);

      scene.add(cg);
    }

    // Dựng 2 vách ngăn có cổng vòm rộng 10.8m phân chia 3 khu (x = -6.8 và x = +6.8)
    [-DIV_X, DIV_X].forEach(function (px) {
      // Khối tường phía sau (z ∈ [-13.0, -5.0])
      var rearPier = new THREE.Mesh(new THREE.BoxGeometry(0.58, HALL.h, 8.0), wallMat);
      rearPier.position.set(px, HALL.h / 2, -9.0);
      rearPier.castShadow = true;
      rearPier.receiveShadow = true;
      scene.add(rearPier);

      // Khối tường phía trước (z ∈ [+5.8, +13.0])
      var frontPier = new THREE.Mesh(new THREE.BoxGeometry(0.58, HALL.h, 7.2), wallMat);
      frontPier.position.set(px, HALL.h / 2, 9.4);
      frontPier.castShadow = true;
      frontPier.receiveShadow = true;
      scene.add(frontPier);

      // Dầm ngang trang trọng trên đỉnh cổng nối 2 khu (y ∈ [4.75, 6.6], z ∈ [-5.0, +5.8])
      var topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.68, HALL.h - 4.75, 10.8), wallMat);
      topBeam.position.set(px, 4.75 + (HALL.h - 4.75) / 2, 0.4);
      topBeam.castShadow = true;
      scene.add(topBeam);

      // Chỉ đồng viền dưới dầm cổng
      var brassTrim = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 10.8), brassMat);
      brassTrim.position.set(px, 4.75, 0.4);
      scene.add(brassTrim);

      // 2 cột đá cẩm thạch lớn đỡ cổng vòm
      buildClassicalColumn(px, -4.95, 4.75);
      buildClassicalColumn(px, 5.75, 4.75);
    });

    // 2 cột đá lớn chào đón hai bên cửa chính trong sảnh
    buildClassicalColumn(-2.65, 12.25, HALL.h);
    buildClassicalColumn(2.65, 12.25, HALL.h);

    // 3 Biển tên khu trưng bày mạ vàng trang trọng gắn nổi bật 2 mặt trên dầm cổng!
    function mountWallSign(x, y, z, rotY, w, h, tex) {
      var sg = new THREE.Group();
      sg.position.set(x, y, z);
      sg.rotation.y = rotY;
      var backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.08), brassMat);
      sg.add(backing);
      var face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
      face.position.z = 0.044;
      sg.add(face);
      scene.add(sg);
    }

    var worldSignTex = makeWingSignTexture("KHU I · ĐẠI SẢNH TRUNG TÂM", "KIỆT TÁC HỘI HỌA THẾ GIỚI", "#f2c14e", maxAniso);
    mountWallSign(0, 5.45, -12.90, 0, 5.2, 1.06, worldSignTex);

    var vnSignTex = makeWingSignTexture("KHU II · CÁNH TÂY", "MỸ THUẬT HIỆN ĐẠI VIỆT NAM", "#f06a5e", maxAniso);
    mountWallSign(-DIV_X + 0.38, 5.56, 0.4, Math.PI / 2, 4.9, 1.0, vnSignTex);
    mountWallSign(-DIV_X - 0.38, 5.56, 0.4, -Math.PI / 2, 4.9, 1.0, vnSignTex);

    var stSignTex = makeWingSignTexture("KHU III · CÁNH ĐÔNG", "TÁC PHẨM HỌC SINH ARTCANVAS", "#5ec9f8", maxAniso);
    mountWallSign(DIV_X - 0.38, 5.56, 0.4, -Math.PI / 2, 4.9, 1.0, stSignTex);
    mountWallSign(DIV_X + 0.38, 5.56, 0.4, Math.PI / 2, 4.9, 1.0, stSignTex);

    /* ---- 3. VÁCH TÂM ĐIỂM GIỮA PHÒNG (NÀNG MONA LISA + HÀNG RÀO DÂY NHUNG ĐỎ LOUVRE) ---- */
    var monolithGroup = new THREE.Group();
    monolithGroup.position.set(0, 0, -1.20);

    var monolithMat = new THREE.MeshStandardMaterial({
      color: 0x15161c,
      roughness: 0.76,
      metalness: 0.08
    });
    var monolithWall = new THREE.Mesh(new THREE.BoxGeometry(4.76, 4.72, 0.56), monolithMat);
    monolithWall.position.y = 2.36;
    monolithWall.castShadow = true;
    monolithWall.receiveShadow = true;
    monolithGroup.add(monolithWall);

    // Đế đá + phào đỉnh mạ đồng sang trọng cho vách Mona Lisa
    var monoPlinth = new THREE.Mesh(new THREE.BoxGeometry(4.96, 0.24, 0.74), trimMat);
    monoPlinth.position.y = 0.12;
    monolithGroup.add(monoPlinth);

    var monoBaseBrass = new THREE.Mesh(new THREE.BoxGeometry(4.98, 0.05, 0.76), brassMat);
    monoBaseBrass.position.y = 0.25;
    monolithGroup.add(monoBaseBrass);

    var monoCrown = new THREE.Mesh(new THREE.BoxGeometry(5.04, 0.24, 0.78), trimMat);
    monoCrown.position.y = 4.78;
    monolithGroup.add(monoCrown);

    var monoCrownBrass = new THREE.Mesh(new THREE.BoxGeometry(5.06, 0.06, 0.80), brassMat);
    monoCrownBrass.position.y = 4.65;
    monolithGroup.add(monoCrownBrass);

    // Thanh đèn hắt rọi chuyên dụng gắn nhô ra từ đỉnh vách Mona Lisa
    var monaBarArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 8), brassMat);
    monaBarArmL.rotation.x = Math.PI / 2;
    monaBarArmL.position.set(-0.95, 4.58, 0.65);
    monolithGroup.add(monaBarArmL);
    var monaBarArmR = monaBarArmL.clone();
    monaBarArmR.position.x = 0.95;
    monolithGroup.add(monaBarArmR);
    var monaLightCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 0.14), brassMat);
    monaLightCanopy.position.set(0, 4.56, 1.06);
    monolithGroup.add(monaLightCanopy);
    var monaLightStrip = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.09), spotLensMat);
    monaLightStrip.rotation.x = Math.PI / 2;
    monaLightStrip.position.set(0, 4.515, 1.06);
    monolithGroup.add(monaLightStrip);

    // Bloom quang học tinh tế chỉ tại thanh đèn rọi Nàng Mona Lisa
    var monaBarBloomMat = new THREE.SpriteMaterial({
      map: bloomTex, color: 0xffd796, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    bloomMats.push({ mat: monaBarBloomMat, darkOp: 0.44, brightOp: 0.14 });
    [-0.68, 0, 0.68].forEach(function (bx) {
      var sp = new THREE.Sprite(monaBarBloomMat);
      sp.position.set(bx, 4.50, 1.06);
      sp.scale.set(0.85, 0.42, 1);
      monolithGroup.add(sp);
    });

    // Bóng tiếp xúc (Contact AO) ôm sát chân bệ vách trung tâm Mona Lisa
    var monoContactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 2.05),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.78, depthWrite: false })
    );
    monoContactShadow.rotation.x = -Math.PI / 2;
    monoContactShadow.position.set(0, 0.007, 0);
    monolithGroup.add(monoContactShadow);

    // Hàng rào 4 cọc đồng tiện bậc & 3 dây bện nhung đỏ có đầu móc đồng (kèm bóng tiếp xúc!)
    var stanchionXs = [-1.95, -0.68, 0.68, 1.95];
    var stanchionZ = 1.88; // world z = -1.20 + 1.88 = +0.68
    var stanchionContactMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.78, depthWrite: false });
    stanchionXs.forEach(function (sx) {
      var stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.055, 20), brassMat);
      stBase.position.set(sx, 0.028, stanchionZ);
      stBase.castShadow = true;
      monolithGroup.add(stBase);

      var stBaseTier = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.135, 0.04, 18), brassMat);
      stBaseTier.position.set(sx, 0.072, stanchionZ);
      monolithGroup.add(stBaseTier);

      // Bóng tiếp xúc tròn đậm ôm sát chân mỗi cọc đồng
      var stContact = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), stanchionContactMat);
      stContact.rotation.x = -Math.PI / 2;
      stContact.position.set(sx, 0.009, stanchionZ);
      monolithGroup.add(stContact);

      var stPost = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.033, 0.90, 16), brassMat);
      stPost.position.set(sx, 0.50, stanchionZ);
      stPost.castShadow = true;
      monolithGroup.add(stPost);

      var stCollar = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 10, 18), brassMat);
      stCollar.rotation.x = Math.PI / 2;
      stCollar.position.set(sx, 0.88, stanchionZ);
      monolithGroup.add(stCollar);

      var stKnob = new THREE.Mesh(new THREE.SphereGeometry(0.054, 16, 16), brassMat);
      stKnob.position.set(sx, 0.97, stanchionZ);
      monolithGroup.add(stKnob);
    });

    // Bóng mềm nhẹ của hàng dây nhung đỏ dưới sàn
    var ropeShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.25, 0.42),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.36, depthWrite: false })
    );
    ropeShadow.rotation.x = -Math.PI / 2;
    ropeShadow.position.set(0, 0.008, stanchionZ - 0.06);
    monolithGroup.add(ropeShadow);

    for (var ri = 0; ri < stanchionXs.length - 1; ri += 1) {
      var x1 = stanchionXs[ri];
      var x2 = stanchionXs[ri + 1];
      var curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x1 + 0.04, 0.87, stanchionZ),
        new THREE.Vector3(lerp(x1, x2, 0.28), 0.72, stanchionZ),
        new THREE.Vector3(lerp(x1, x2, 0.50), 0.66, stanchionZ),
        new THREE.Vector3(lerp(x1, x2, 0.72), 0.72, stanchionZ),
        new THREE.Vector3(x2 - 0.04, 0.87, stanchionZ)
      ]);
      var ropeMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.025, 12, false), velvetRedMat);
      ropeMesh.castShadow = true;
      monolithGroup.add(ropeMesh);

      // Móc chuông đồng gắn 2 đầu mỗi dây nhung đỏ
      [x1 + 0.055, x2 - 0.055].forEach(function (capX) {
        var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.075, 12), brassMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(capX, 0.86, stanchionZ);
        monolithGroup.add(cap);
      });
    }

    // Vệt ánh sáng vàng ấm đổ trước chân vách Mona Lisa
    var monaFloorPool = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 4.4),
      new THREE.MeshBasicMaterial({
        map: floorPoolTex, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending
      })
    );
    monaFloorPool.rotation.x = -Math.PI / 2;
    monaFloorPool.position.set(0, 0.012, 1.95);
    monolithGroup.add(monaFloorPool);
    floorPoolMats.push(monaFloorPool.material);

    scene.add(monolithGroup);

    /* ---- 4. Hệ thống thanh ray đèn rọi toàn bộ 3 khu ---- */
    var trackY = HALL.h - 0.56;
    var trackInset = 1.75;
    [
      // Thanh ray tường Bắc & Nam
      { w: HALL.w - 3.0, d: 0.065, x: 0, z: -HALL.d / 2 + trackInset },
      { w: HALL.w - 3.0, d: 0.065, x: 0, z: HALL.d / 2 - trackInset },
      // Thanh ray tường Tây & Đông
      { w: 0.065, d: HALL.d - 3.0, x: -HALL.w / 2 + trackInset, z: 0 },
      { w: 0.065, d: HALL.d - 3.0, x: HALL.w / 2 - trackInset, z: 0 },
      // Thanh ray quanh vách trung tâm Mona Lisa / Guernica & 2 vách trụ sau Sảnh chính
      { w: 6.2, d: 0.065, x: 0, z: -0.90 + trackInset },
      { w: 6.2, d: 0.065, x: 0, z: -1.50 - trackInset },
      { w: 0.065, d: 5.2, x: -6.50 + trackInset, z: -9.0 },
      { w: 0.065, d: 5.2, x: 6.50 - trackInset, z: -9.0 }
    ].forEach(function (r) {
      var rail = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.055, r.d), trackRailMat), "track-rail");
      rail.position.set(r.x, trackY, r.z);
      scene.add(rail);
    });

    /* ---- 5. Nội thất Bảo tàng: 4 Ghế gỗ óc chó nguyên tấm + Bệ điêu khắc ---- */
    function buildMuseumBench(x, z, rotY) {
      var bg = new THREE.Group();
      bg.position.set(x, 0, z);
      bg.rotation.y = rotY || 0;

      // Mặt ghế gỗ óc chó nguyên tấm bo cạnh dày (American Black Walnut)
      var seatTop = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.11, 0.90), walnutMat);
      seatTop.position.y = 0.475;
      seatTop.castShadow = true;
      seatTop.receiveShadow = true;
      bg.add(seatTop);

      // Gờ vát yếm gỗ óc chó + chỉ đồng thau mảnh chạy dưới mặt ghế
      var apron = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.075, 0.74), walnutMat);
      apron.position.y = 0.39;
      bg.add(apron);

      var brassInlay = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.022, 0.92), brassMat);
      brassInlay.position.y = 0.42;
      bg.add(brassInlay);

      [-1.12, 1.12].forEach(function (lx) {
        // Chân bản gỗ óc chó vững chãi
        var leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.76), walnutMat);
        leg.position.set(lx, 0.22, 0);
        leg.castShadow = true;
        leg.receiveShadow = true;
        bg.add(leg);
        // Chụp đế đồng thau ôm chân ghế sát mặt sàn đá
        var foot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.065, 0.79), brassMat);
        foot.position.set(lx, 0.033, 0);
        bg.add(foot);
        // Bóng tiếp xúc chân ghế đậm sát mặt đá
        var legAO = new THREE.Mesh(
          new THREE.PlaneGeometry(0.50, 1.12),
          new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.76, depthWrite: false })
        );
        legAO.rotation.x = -Math.PI / 2;
        legAO.position.set(lx, 0.009, 0);
        bg.add(legAO);
      });

      var bShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.5, 1.55),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.76, depthWrite: false })
      );
      bShadow.rotation.x = -Math.PI / 2;
      bShadow.position.y = 0.007;
      bg.add(bShadow);

      scene.add(bg);
    }

    buildMuseumBench(-4.05, 5.1, Math.PI / 2);    // Ghế trái dọc hành lang trung tâm
    buildMuseumBench(4.05, 5.1, Math.PI / 2);     // Ghế phải dọc hành lang trung tâm (giữ lối giữa thoáng dẫn thẳng tới Mona Lisa!)
    buildMuseumBench(-12.5, 0, Math.PI / 2);      // Ghế Khu Việt Nam ngắm 4 Bảo vật Quốc gia
    buildMuseumBench(12.5, 0, Math.PI / 2);       // Ghế Khu Học sinh

    // 2 Bệ tượng điêu khắc đương đại màu đồng đen tại hai góc Nam khu Đông & khu Trung tâm
    var statueMeshes = [];
    function buildSculpture(x, z) {
      var sg = new THREE.Group();
      sg.position.set(x, 0, z);
      var plinth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.92, 1.1), trimMat);
      plinth.position.y = 0.46;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      sg.add(plinth);
      var rim = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.04, 1.14), brassMat);
      rim.position.y = 0.93;
      sg.add(rim);

      var bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3a2e22, roughness: 0.24, metalness: 0.84 });
      var pts = [
        new THREE.Vector2(0.02, 0.0),
        new THREE.Vector2(0.24, 0.06),
        new THREE.Vector2(0.14, 0.46),
        new THREE.Vector2(0.26, 0.92),
        new THREE.Vector2(0.11, 1.40),
        new THREE.Vector2(0.21, 1.84),
        new THREE.Vector2(0.12, 2.22),
        new THREE.Vector2(0.03, 2.44)
      ];
      var sm = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bronzeMat);
      sm.position.y = 0.95;
      sm.scale.set(1.0, 1.0, 0.64);
      sm.castShadow = true;
      sg.add(sm);
      statueMeshes.push(sm);

      var pool = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 3.2),
        new THREE.MeshBasicMaterial({ map: floorPoolTex, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.01;
      sg.add(pool);
      floorPoolMats.push(pool.material);
      scene.add(sg);
    }
    buildSculpture(12.5, 10.6);

    /* ---- 6. Hành lang Lối vào + 4 Ngọn Đuốc + Cánh Cửa Vòm Mở Đôi ---- */
    var corrW = 5.8;
    var corrD = 8.4;
    var corrH = 4.9;
    var corrZCenter = HALL.d / 2 + corrD / 2;
    var brickMat = new THREE.MeshStandardMaterial({
      map: makeCorridorBrickTexture(maxAniso),
      roughness: 0.9,
      metalness: 0.06
    });
    var corrFloorMat = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.62, metalness: 0.18 });

    var corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(corrW, corrD), corrFloorMat);
    corrFloor.rotation.x = -Math.PI / 2;
    corrFloor.position.set(0, 0.002, corrZCenter);
    scene.add(corrFloor);

    var corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(corrW, corrD), new THREE.MeshStandardMaterial({ color: 0x110d0c, roughness: 0.95 }));
    corrCeil.rotation.x = Math.PI / 2;
    corrCeil.position.set(0, corrH, corrZCenter);
    scene.add(corrCeil);

    var corrLeft = new THREE.Mesh(new THREE.PlaneGeometry(corrD, corrH), brickMat);
    corrLeft.rotation.y = Math.PI / 2;
    corrLeft.position.set(-corrW / 2, corrH / 2, corrZCenter);
    scene.add(corrLeft);

    var corrRight = new THREE.Mesh(new THREE.PlaneGeometry(corrD, corrH), brickMat);
    corrRight.rotation.y = -Math.PI / 2;
    corrRight.position.set(corrW / 2, corrH / 2, corrZCenter);
    scene.add(corrRight);

    var corrBack = new THREE.Mesh(new THREE.PlaneGeometry(corrW, corrH), brickMat);
    corrBack.rotation.y = Math.PI;
    corrBack.position.set(0, corrH / 2, HALL.d / 2 + corrD);
    scene.add(corrBack);

    // Tường chắn hành lang bọc kín quanh khung cửa (chặn lọt sáng khi cửa đóng)
    var corrSideW = (corrW / 2) - DOOR_HALF_W;
    [-1, 1].forEach(function (side) {
      var bh = new THREE.Mesh(new THREE.PlaneGeometry(corrSideW + 0.12, corrH), brickMat);
      bh.position.set(side * (DOOR_HALF_W + corrSideW / 2), corrH / 2, DOOR_Z + 0.08);
      scene.add(bh);
    });
    var corrUpperH = corrH - DOOR_H;
    var corrHeader = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_HALF_W * 2 + 0.24, corrUpperH + 0.12), brickMat);
    corrHeader.position.set(0, DOOR_H + corrUpperH / 2, DOOR_Z + 0.08);
    scene.add(corrHeader);

    // Khung vòm đá quanh cổng chính + dầm hành lang
    var stoneArchMat = new THREE.MeshStandardMaterial({ color: 0x382a22, roughness: 0.82, metalness: 0.08 });
    [-DOOR_HALF_W - 0.2, DOOR_HALF_W + 0.2].forEach(function (px) {
      var pillar = new THREE.Mesh(new THREE.BoxGeometry(0.4, DOOR_H + 0.28, 0.58), stoneArchMat);
      pillar.position.set(px, (DOOR_H + 0.28) / 2, DOOR_Z);
      scene.add(pillar);
    });
    var archBeam = new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF_W * 2 + 0.8, 0.48, 0.62), stoneArchMat);
    archBeam.position.set(0, DOOR_H + 0.24, DOOR_Z);
    scene.add(archBeam);

    [15.6, 18.0, 20.2].forEach(function (rz) {
      var beamTop = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(corrW, 0.34, 0.34), stoneArchMat), "corr-stone");
      beamTop.position.set(0, corrH - 0.17, rz);
      scene.add(beamTop);
      [-corrW / 2 + 0.14, corrW / 2 - 0.14].forEach(function (rx) {
        var col = tagBatch(new THREE.Mesh(new THREE.BoxGeometry(0.28, corrH, 0.32), stoneArchMat), "corr-stone");
        col.position.set(rx, corrH / 2, rz);
        scene.add(col);
      });
    });

    // 4 ngọn đuốc tường hành lang lập lòe
    var flameTex = makeTorchFlameTexture();
    var torchFlames = [];
    var torchLights = [];
    var oakMat = new THREE.MeshStandardMaterial({ color: 0x614228, roughness: 0.58, metalness: 0.08 });
    var ironMat = new THREE.MeshStandardMaterial({ color: 0x1a191c, roughness: 0.42, metalness: 0.78 });
    [
      { x: -2.72, z: 15.6 },
      { x:  2.72, z: 15.6 },
      { x: -2.72, z: 18.2 },
      { x:  2.72, z: 18.2 }
    ].forEach(function (tc, idx) {
      var tg = new THREE.Group();
      tg.position.set(tc.x, 2.25, tc.z);
      var stick = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.58, 10), oakMat);
      stick.rotation.z = tc.x < 0 ? -0.3 : 0.3;
      tg.add(stick);
      var cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.12, 10), ironMat);
      cup.position.set(tc.x < 0 ? 0.09 : -0.09, 0.27, 0);
      tg.add(cup);
      var flame = new THREE.Sprite(new THREE.SpriteMaterial({
        map: flameTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      flame.position.set(tc.x < 0 ? 0.11 : -0.11, 0.46, 0);
      flame.scale.set(0.56, 0.76, 1);
      tg.add(flame);
      torchFlames.push({ sprite: flame, phase: idx * 1.7 });
      scene.add(tg);
      if (idx < 2) {
        var pl = new THREE.PointLight(0xff8c30, 1.5, 9.0, 1.7);
        pl.position.set(tc.x * 0.72, 2.65, 16.9);
        scene.add(pl);
        torchLights.push({ light: pl, phase: idx * 2.3 });
      }
    });

    // Hai cánh cửa gỗ sồi nẹp đồng mở đôi
    var leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-DOOR_HALF_W, 0, DOOR_Z);
    var leftLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(DOOR_HALF_W - 0.015, DOOR_H, 0.15),
      new THREE.MeshStandardMaterial({ map: makeDoorLeafTexture(false, maxAniso), roughness: 0.62, metalness: 0.2 })
    );
    leftLeaf.position.set((DOOR_HALF_W - 0.015) / 2, DOOR_H / 2, 0);
    leftLeaf.userData.isDoor = true;
    leftDoorPivot.add(leftLeaf);
    scene.add(leftDoorPivot);

    var rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(DOOR_HALF_W, 0, DOOR_Z);
    var rightLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(DOOR_HALF_W - 0.015, DOOR_H, 0.15),
      new THREE.MeshStandardMaterial({ map: makeDoorLeafTexture(true, maxAniso), roughness: 0.62, metalness: 0.2 })
    );
    rightLeaf.position.set(-(DOOR_HALF_W - 0.015) / 2, DOOR_H / 2, 0);
    rightLeaf.userData.isDoor = true;
    rightDoorPivot.add(rightLeaf);
    scene.add(rightDoorPivot);

    // Chùm sáng vàng ấm tràn qua khe cửa khi mở tung
    var godRayMat = new THREE.MeshBasicMaterial({
      map: makeGodRayTexture(),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var godRayGroup = new THREE.Group();
    godRayGroup.position.set(0, 1.9, DOOR_Z + 0.06);
    var rayFloor = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 6.8), godRayMat);
    rayFloor.rotation.x = -Math.PI / 2 + 0.08;
    rayFloor.position.set(0, -1.72, 3.2);
    godRayGroup.add(rayFloor);
    [-0.45, 0, 0.45].forEach(function (angle) {
      var beam = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 6.2), godRayMat);
      beam.rotation.x = -Math.PI / 2 + 0.2;
      beam.rotation.z = angle * 0.32;
      beam.position.set(angle * 0.75, 0.08, 2.9);
      godRayGroup.add(beam);
    });
    var crackLightMat = new THREE.MeshBasicMaterial({
      color: 0xfff5d6, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    var crackPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.6, DOOR_H - 0.08), crackLightMat);
    crackPlane.position.set(0, DOOR_H / 2, DOOR_Z - 0.04);
    scene.add(crackPlane);
    scene.add(godRayGroup);

    /* ---- 7. Hạt bụi vàng thật nhẹ lơ lửng trong chùm đèn buổi tối ---- */
    var dustCount = 135;
    var dustPositions = new Float32Array(dustCount * 3);
    var dustSpeeds = new Float32Array(dustCount);
    for (var di = 0; di < dustCount; di += 1) {
      // Tập trung 45% hạt bụi quanh khu trung tâm & vách Mona Lisa cho chiều sâu tự nhiên
      var nearCenter = di < dustCount * 0.45;
      dustPositions[di * 3] = nearCenter ? (Math.random() - 0.5) * 12 : (Math.random() - 0.5) * (HALL.w - 3);
      dustPositions[di * 3 + 1] = 0.9 + Math.random() * (HALL.h - 1.8);
      dustPositions[di * 3 + 2] = nearCenter ? (Math.random() - 0.5) * 14 : (Math.random() - 0.5) * (HALL.d - 3);
      dustSpeeds[di] = 0.025 + Math.random() * 0.055;
    }
    var dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    var dustMat = new THREE.PointsMaterial({
      map: makeDustSpriteTexture(),
      size: 0.068,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    var dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    /* ---- 8. Treo 23 Khung Tranh 3D Sắc Nét + Đèn Rọi Kiến Trúc & Biển Đồng ---- */
    var interactiveTargets = [leftLeaf, rightLeaf, floorMesh];
    var artworkEntries = [];
    var texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin("anonymous");

    function buildArtworkUnit(entry, index) {
      var slot = entry.slot;
      var piece = entry.piece;
      var isMona = Boolean(slot.isMona || piece.isMona);
      var isHero = Boolean(slot.isHero || piece.spotlight || isMona);

      var group = new THREE.Group();
      group.position.set(slot.x, slot.y || 2.46, slot.z);
      group.rotation.y = slot.rotY;

      var artW = slot.isWide ? 3.2 : (isMona ? 1.48 : 2.1);
      var artH = slot.isWide ? 1.5 : (isMona ? 2.18 : 1.56);
      var matPad = isMona ? 0.12 : 0.13;
      var frameBorder = isMona ? 0.24 : (isHero ? 0.16 : 0.12);
      var frameW = artW + matPad * 2 + frameBorder;
      var frameH = artH + matPad * 2 + frameBorder;

      // 1) Vầng rọi đèn 3000K viền sáng mềm trên tường phía sau khung tranh (Mona Lisa nổi bật nhất phòng!)
      var baseWashOp = isMona ? 0.64 : (isHero ? 0.52 : 0.42);
      var washMat = new THREE.MeshBasicMaterial({
        map: washTex,
        transparent: true,
        opacity: baseWashOp,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      spotlightWashMats.push({ mat: washMat, darkOp: baseWashOp, brightOp: isMona ? 0.24 : 0.18 });
      var washPlane = new THREE.Mesh(new THREE.PlaneGeometry(frameW * 2.05, frameH * 2.25), washMat);
      washPlane.position.set(0, 0.34, 0.012);
      group.add(washPlane);

      // 2) Bóng đổ chiều sâu ngay sau khung tranh
      var dropPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(frameW * 1.22, frameH * 1.22),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.84, depthWrite: false })
      );
      dropPlane.position.set(0, -0.10, 0.018);
      group.add(dropPlane);

      // 3) Khung bảo tàng mạ vàng đa bậc có chiều sâu 3D thật (outer lip + recessed cove + inner fillet + mat)
      var outerFrameMat = isMona ? monaGoldFrameMat : (piece.zone === "vn" || isHero ? goldFrameMat : frameDarkMat);
      var outerDepth = isMona ? 0.135 : (isHero ? 0.105 : 0.088);
      var outerFrame = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, outerDepth), outerFrameMat);
      outerFrame.position.set(0, 0, outerDepth / 2 + 0.012);
      outerFrame.castShadow = true;
      outerFrame.receiveShadow = true;
      group.add(outerFrame);

      // Gờ bậc 2 tạo chiều sâu đúc nổi cho khung tranh mạ vàng
      var midStepW = artW + matPad * 2 + (isMona ? 0.12 : 0.08);
      var midStepH = artH + matPad * 2 + (isMona ? 0.12 : 0.08);
      var midStep = new THREE.Mesh(
        new THREE.BoxGeometry(midStepW, midStepH, 0.042),
        isMona ? goldFrameMat : trimMat
      );
      midStep.position.set(0, 0, outerDepth + 0.002);
      group.add(midStep);

      var innerLip = new THREE.Mesh(
        new THREE.BoxGeometry(artW + matPad * 2 + 0.04, artH + matPad * 2 + 0.04, 0.022),
        isMona ? monaGoldFrameMat : (isHero ? goldFrameMat : trimMat)
      );
      innerLip.position.set(0, 0, outerDepth + 0.018);
      group.add(innerLip);

      var matBoard = new THREE.Mesh(
        new THREE.BoxGeometry(artW + matPad * 2, artH + matPad * 2, 0.016),
        isMona ? monaVelvetMat : matBoardMat
      );
      matBoard.position.set(0, 0, outerDepth + 0.024);
      group.add(matBoard);

      // 4) Bề mặt tranh chuẩn màu CRI-98 dưới đèn 3000K: dùng chính texture làm emissiveMap để KHÔNG cháy sáng hay đổi màu tranh!
      var artEmissiveDark = isMona ? 0.44 : (isHero ? 0.30 : 0.25);
      var artMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: isMona ? 0.68 : 0.64,
        metalness: 0.01,
        envMapIntensity: 0.12,
        emissive: new THREE.Color(0xfff4e4),
        emissiveIntensity: artEmissiveDark
      });
      artMats.push({ mat: artMat, darkEm: artEmissiveDark, brightEm: isMona ? 0.24 : 0.14 });
      var artMesh = new THREE.Mesh(new THREE.PlaneGeometry(artW, artH), artMat);
      artMesh.position.set(0, 0, outerDepth + 0.036);
      artMesh.userData.artIndex = index;
      group.add(artMesh);
      interactiveTargets.push(artMesh);

      var glassMesh = null;

      // 5) Thanh đèn tranh đồng cổ (Brass Picture Light) + bloom tinh tế tại bóng đèn
      var picLightBar = null;
      if (isHero && !isMona) {
        picLightBar = new THREE.Group();
        var barW = Math.min(1.15, frameW * 0.44);
        var hood = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, barW, 12), brassMat);
        hood.rotation.z = Math.PI / 2;
        hood.position.set(0, frameH / 2 + 0.16, 0.24);
        picLightBar.add(hood);
        var arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.24), brassMat);
        arm.position.set(0, frameH / 2 + 0.16, 0.12);
        picLightBar.add(arm);
        var glow = new THREE.Mesh(new THREE.PlaneGeometry(barW * 0.9, 0.04), spotLensMat);
        glow.rotation.x = Math.PI / 2;
        glow.position.set(0, frameH / 2 + 0.132, 0.24);
        picLightBar.add(glow);

        var picBloomMat = new THREE.SpriteMaterial({
          map: bloomTex, color: 0xffd796, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        });
        bloomMats.push({ mat: picBloomMat, darkOp: 0.28, brightOp: 0.09 });
        var picBloom = new THREE.Sprite(picBloomMat);
        picBloom.position.set(0, frameH / 2 + 0.12, 0.24);
        picBloom.scale.set(barW * 0.85, 0.28, 1);
        picLightBar.add(picBloom);
        group.add(picLightBar);
      }

      // 6) Biển tên bảo tàng (Mona Lisa có biển đồng lớn ở dưới giữa; các bức khác ở cạnh phải)
      var plaqueMesh = new THREE.Mesh(
        new THREE.BoxGeometry(isMona ? 0.72 : 0.48, isMona ? 0.22 : 0.17, 0.018),
        new THREE.MeshStandardMaterial({
          map: makePlaqueTexture(piece.title, piece.artist, isMona || piece.zone === "vn", maxAniso),
          roughness: 0.42,
          metalness: isMona ? 0.35 : 0.08
        })
      );
      plaqueMesh.position.set(
        isMona ? 0 : (frameW / 2 + 0.34),
        isMona ? (-frameH / 2 - 0.26) : (-frameH / 2 + 0.24),
        0.032
      );
      plaqueMesh.userData.artIndex = index;
      group.add(plaqueMesh);
      interactiveTargets.push(plaqueMesh);

      // 7) Đèn rọi ray trần thực tế (gộp batch tĩnh để tối ưu Draw Calls) + chùm sáng thể tích mềm
      var fixtureGroup = new THREE.Group();
      fixtureGroup.position.set(0, trackY - (slot.y || 2.46), trackInset);
      var stem = tagBatch(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), trackRailMat), "track-rail");
      stem.position.y = -0.11;
      fixtureGroup.add(stem);

      var headPivot = new THREE.Group();
      headPivot.position.y = -0.22;
      headPivot.rotation.x = Math.atan2(trackInset, trackY - (slot.y || 2.46) - 0.22) - Math.PI / 2;
      var can = tagBatch(new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.28, 14), spotCanMat), "spot-can");
      can.rotation.x = Math.PI / 2;
      headPivot.add(can);
      var lens = tagBatch(new THREE.Mesh(new THREE.CircleGeometry(0.062, 12), spotLensMat), "spot-lens");
      lens.position.z = -0.142;
      lens.rotation.y = Math.PI;
      headPivot.add(lens);

      // Bloom tinh tế chỉ đặt tại thấu kính đèn rọi 3000K
      var lensBloomOp = isMona ? 0.56 : 0.36;
      var lensBloomMat = new THREE.SpriteMaterial({
        map: bloomTex, color: 0xffd796, transparent: true, opacity: lensBloomOp, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      });
      bloomMats.push({ mat: lensBloomMat, darkOp: lensBloomOp, brightOp: 0.12 });
      var lensBloom = new THREE.Sprite(lensBloomMat);
      lensBloom.position.z = -0.155;
      lensBloom.scale.set(isMona ? 0.52 : 0.38, isMona ? 0.52 : 0.38, 1);
      headPivot.add(lensBloom);

      var coneLen = 2.95;
      var baseConeOp = isMona ? 0.088 : (isHero ? 0.052 : 0.036);
      var coneMat = new THREE.MeshBasicMaterial({
        map: lightConeTex,
        color: 0xffd9a0,
        transparent: true,
        opacity: baseConeOp,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      coneMats.push({ mat: coneMat, darkOp: baseConeOp, brightOp: baseConeOp * 0.28 });
      var cone = new THREE.Mesh(new THREE.ConeGeometry(1.02, coneLen, 18, 1, true), coneMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.z = -coneLen / 2 - 0.14;
      headPivot.add(cone);

      fixtureGroup.add(headPivot);
      group.add(fixtureGroup);

      // 8) Vệt phản chiếu ánh đèn trên nền đá cẩm thạch phía trước tranh
      if (!isMona) {
        var floorPoolMat = new THREE.MeshBasicMaterial({
          map: floorPoolTex,
          transparent: true,
          opacity: isHero ? 0.66 : 0.46,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        floorPoolMats.push(floorPoolMat);
        var floorPool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.1), floorPoolMat);
        floorPool.rotation.x = -Math.PI / 2;
        floorPool.position.set(0, -(slot.y || 2.46) + 0.01, 1.65);
        group.add(floorPool);
      }

      scene.add(group);

      // Nạp ảnh thật độ phân giải cao & căn khung chuẩn tỷ lệ gốc không méo ảnh
      if (piece.src) {
        texLoader.load(
          piece.src,
          function (tex) {
            tex.encoding = THREE.sRGBEncoding;
            tex.anisotropy = maxAniso;
            tex.generateMipmaps = true;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            artMat.map = tex;
            artMat.emissiveMap = tex;
            artMat.needsUpdate = true;

            if (tex.image && tex.image.width && tex.image.height) {
              var ratio = tex.image.width / tex.image.height;
              var maxW = slot.maxW || 2.45;
              var maxH = slot.maxH || 2.02;
              var nextW = maxW;
              var nextH = nextW / ratio;
              if (nextH > maxH) {
                nextH = maxH;
                nextW = nextH * ratio;
              }
              artMesh.scale.set(nextW / artW, nextH / artH, 1);
              if (glassMesh) glassMesh.scale.set((nextW + 0.06) / (artW + 0.06), (nextH + 0.06) / (artH + 0.06), 1);

              var nFW = nextW + matPad * 2 + frameBorder;
              var nFH = nextH + matPad * 2 + frameBorder;
              outerFrame.scale.set(nFW / frameW, nFH / frameH, 1);
              midStep.scale.set((nextW + matPad * 2 + (isMona ? 0.12 : 0.08)) / midStepW, (nextH + matPad * 2 + (isMona ? 0.12 : 0.08)) / midStepH, 1);
              innerLip.scale.set((nextW + matPad * 2 + 0.04) / (artW + matPad * 2 + 0.04), (nextH + matPad * 2 + 0.04) / (artH + matPad * 2 + 0.04), 1);
              matBoard.scale.set((nextW + matPad * 2) / (artW + matPad * 2), (nextH + matPad * 2) / (artH + matPad * 2), 1);
              dropPlane.scale.set(nFW / frameW, nFH / frameH, 1);
              washPlane.scale.set(nFW / frameW, nFH / frameH, 1);

              if (picLightBar) {
                picLightBar.position.y = (nFH - frameH) / 2;
              }
              plaqueMesh.position.set(
                isMona ? 0 : (nFW / 2 + 0.34),
                isMona ? (-nFH / 2 - 0.26) : (-nFH / 2 + 0.24),
                0.032
              );
            }
          },
          undefined,
          function () {
            artMat.color.setHex(0x2a2d36);
          }
        );
      }

      var dist = slot.viewDist || 3.3;
      var viewX = slot.x + slot.nx * dist;
      var viewZ = slot.z + slot.nz * dist;
      var viewYaw = Math.atan2(slot.nx, slot.nz);

      artworkEntries.push({
        index: index,
        slot: slot,
        piece: piece,
        group: group,
        artMesh: artMesh,
        viewPos: { x: viewX, z: viewZ, yaw: viewYaw }
      });
    }

    exhibition.forEach(buildArtworkUnit);

    // Gộp các khối kiến trúc tĩnh cùng vật liệu để giảm ~160 Draw Calls (tối ưu 60 FPS Laptop / 30+ FPS Mobile)
    var savedDrawCalls = mergeStaticMeshesInScene(scene);

    /* ---- 9. Chế độ ánh sáng & Tùy chọn Chất lượng đồ họa (Cao / Thấp) ---- */
    var lightingMode = "dark";
    var isTouchSmall = (window.matchMedia && window.matchMedia("(max-width: 860px)").matches) && ((navigator.maxTouchPoints || 0) > 0);
    var savedQuality = null;
    try { savedQuality = window.localStorage.getItem("artcanvas_g3d_quality"); } catch (_) {}
    var qualityMode = (savedQuality === "low" || savedQuality === "high") ? savedQuality : (isTouchSmall ? "low" : "high");
    var btnLighting = document.getElementById("g3d-btn-lighting");
    var btnQuality = document.getElementById("g3d-btn-quality");
    var visitorSystem = null;

    function applyQualityMode(q, persist) {
      qualityMode = q === "low" ? "low" : "high";
      var isLow = qualityMode === "low";
      if (persist) {
        try { window.localStorage.setItem("artcanvas_g3d_quality", qualityMode); } catch (_) {}
      }

      // Chất lượng Thấp: DPR=1, tắt shadowMap thời gian thực (ưu tiên bóng tiếp xúc AO nướng sẵn), ẩn chùm thể tích
      var dpr = isLow ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(dpr);
      renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);

      var shadowChanged = renderer.shadowMap.enabled !== !isLow;
      renderer.shadowMap.enabled = !isLow;
      sunKey.castShadow = !isLow;
      monaSpot.castShadow = !isLow;
      if (!isLow) renderer.shadowMap.needsUpdate = true;
      if (shadowChanged) {
        [wallMat, floorMat, columnMat, walnutMat, brassMat, goldFrameMat, monaGoldFrameMat, monolithMat, velvetRedMat].forEach(function (m) {
          if (m) m.needsUpdate = true;
        });
      }

      dustPoints.visible = !isLow;
      coneMats.forEach(function (entry) {
        entry.mat.visible = !isLow;
      });
      if (visitorSystem && typeof visitorSystem.setQuality === "function") {
        visitorSystem.setQuality(qualityMode);
      }

      host.setAttribute("data-quality", qualityMode);
      if (btnQuality) {
        btnQuality.textContent = isLow ? "⚙ Thấp" : "⚙ Cao";
        btnQuality.classList.toggle("is-active", !isLow);
        btnQuality.title = isLow
          ? "Đang ở chất lượng Thấp (tối ưu FPS, bóng nướng sẵn) — bấm để chuyển Cao"
          : "Đang ở chất lượng Cao (đổ bóng mềm, chùm sáng thể tích) — bấm để chuyển Thấp";
      }
    }

    function applyLightingMode(mode) {
      lightingMode = mode === "bright" ? "bright" : "dark";
      var isBright = lightingMode === "bright";

      wallMat.map = isBright ? brightWallSet.map : darkWallSet.map;
      wallMat.bumpMap = isBright ? brightWallSet.bumpMap : darkWallSet.bumpMap;
      wallMat.needsUpdate = true;

      floorMat.map = isBright ? brightFloorSet.map : darkFloorSet.map;
      floorMat.bumpMap = isBright ? brightFloorSet.bumpMap : darkFloorSet.bumpMap;
      floorMat.roughnessMap = isBright ? brightFloorSet.roughnessMap : darkFloorSet.roughnessMap;
      floorMat.roughness = isBright ? 0.24 : 0.25;
      floorMat.metalness = isBright ? 0.12 : 0.16;
      floorMat.needsUpdate = true;

      ceilingMat.color.setHex(isBright ? 0xebe4d6 : 0x111218);
      skylightMat.map = isBright ? brightSkyTex : darkSkyTex;
      skylightMat.needsUpdate = true;
      columnMat.map = isBright ? brightColSet.map : darkColSet.map;
      columnMat.bumpMap = isBright ? brightColSet.bumpMap : darkColSet.bumpMap;
      columnMat.color.setHex(0xffffff);
      columnMat.needsUpdate = true;
      moldingMat.color.setHex(isBright ? 0xd2c8b6 : 0x22232a);
      monolithMat.color.setHex(isBright ? 0x2a2725 : 0x17181f);

      if (eveningEnvMap || dayEnvMap) {
        scene.environment = isBright ? dayEnvMap : eveningEnvMap;
      }

      scene.background.setHex(isBright ? 0xd8cfc2 : 0x07080b);
      scene.fog.color.setHex(isBright ? 0xe4dcd0 : 0x0b0b0f);
      scene.fog.density = isBright ? 0.0055 : 0.0125;

      hemiLight.intensity = isBright ? 0.88 : 0.24;
      sunKey.intensity = isBright ? 0.82 : 0.34;
      monaSpot.intensity = isBright ? 1.15 : 2.05;
      monaAccentFill.intensity = isBright ? 0.28 : 0.65;
      centerNorthLight.intensity = isBright ? 0.78 : 0.78;
      centerSouthLight.intensity = isBright ? 0.72 : 0.68;
      westWingLight.intensity = isBright ? 0.85 : 0.86;
      eastWingLight.intensity = isBright ? 0.85 : 0.86;
      renderer.toneMappingExposure = isBright ? 1.02 : 1.06;
      dustMat.opacity = isBright ? 0.10 : 0.22;
      coveGlowMat.opacity = isBright ? 0.14 : 0.42;

      spotlightWashMats.forEach(function (entry) {
        entry.mat.opacity = isBright ? entry.brightOp : entry.darkOp;
      });
      coneMats.forEach(function (entry) {
        entry.mat.opacity = isBright ? entry.brightOp : entry.darkOp;
      });
      bloomMats.forEach(function (entry) {
        entry.mat.opacity = isBright ? entry.brightOp : entry.darkOp;
      });
      artMats.forEach(function (entry) {
        entry.mat.emissiveIntensity = isBright ? entry.brightEm : entry.darkEm;
      });
      floorPoolMats.forEach(function (m) { m.opacity = isBright ? 0.18 : 0.48; });
      renderer.shadowMap.needsUpdate = true;

      if (btnLighting) {
        btnLighting.textContent = isBright ? "☀️ Đại sảnh ban ngày" : "🌙 Đèn rọi trang trọng";
        btnLighting.classList.toggle("is-active", isBright);
      }
    }
    applyLightingMode("dark");
    applyQualityMode(qualityMode, false);

    /* ---- 10. Trạng thái Camera, Tự động mở cửa & Điều hướng thông minh qua 3 Khu ---- */
    var state = {
      phase: "intro",
      enterStart: 0,
      enterDuration: 3600,
      doorAngle: 0,
      x: 0,
      y: EYE_Y,
      z: 19.6,
      yaw: 0,
      pitch: 0.025,
      bobPhase: 0,
      bobAmount: 0,
      walkQueue: [],
      pointerLocked: false,
      activeIndex: -1,
      hoveredIndex: -1,
      lightboxOpen: false
    };

    var keys = { w: false, a: false, s: false, d: false, shift: false };
    var doorFlashEl = document.getElementById("g3d-door-flash");
    var hudBottom = document.getElementById("g3d-hud-bottom");
    var wingBar = document.getElementById("g3d-wing-bar");
    var catalogDrawer = document.getElementById("g3d-catalog-drawer");
    var catalogPanel = document.getElementById("g3d-catalog-panel");
    var zoneLabel = document.getElementById("g3d-zone-label");
    var reticleEl = document.getElementById("g3d-reticle");
    var hoverBadge = document.getElementById("g3d-hover-badge");
    var hoverTitle = document.getElementById("g3d-hover-title");
    var hoverSub = document.getElementById("g3d-hover-sub");
    var btnFps = document.getElementById("g3d-btn-fps");

    function updateCameraTransform() {
      camera.position.set(state.x, state.y + state.bobAmount, state.z);
      camera.rotation.y = state.yaw;
      camera.rotation.x = state.pitch;
      camera.rotation.z = 0;
    }

    function updateZoneLabel() {
      var curWing = wingOfX(state.x);
      if (wingBar) {
        wingBar.querySelectorAll("[data-g3d-wing]").forEach(function (btn) {
          var w = btn.getAttribute("data-g3d-wing");
          btn.classList.toggle("is-active", w === curWing);
        });
      }
      if (!zoneLabel) return;
      if (state.phase === "intro") {
        zoneLabel.textContent = "Hành lang vòm đá · Bấm mở cửa";
        return;
      }
      if (state.phase === "entering") {
        zoneLabel.textContent = "Đang mở cửa bước vào Bảo tàng…";
        return;
      }
      if (state.z > 12.6) {
        zoneLabel.textContent = "Hành lang vòm đá lối vào";
      } else if (curWing === "vn") {
        zoneLabel.textContent = "Khu II · Mỹ thuật Hiện đại Việt Nam";
      } else if (curWing === "student") {
        zoneLabel.textContent = "Khu III · Tác phẩm Học sinh";
      } else if (Math.abs(state.x) < 3.6 && state.z > 0.6 && state.z < 5.0) {
        zoneLabel.textContent = "Khu I · Tâm điểm Nàng Mona Lisa";
      } else {
        zoneLabel.textContent = "Khu I · Kiệt tác Hội họa Thế giới";
      }
    }

    function requestGalleryMusicAutoStart(fromEntryClick) {
      try {
        var m = (window.parent && window.parent !== window && window.parent.ArtMusic)
          ? window.parent.ArtMusic
          : window.ArtMusic;
        if (m && typeof m.autoStartForGallery === "function") {
          m.autoStartForGallery({ fromEntryClick: Boolean(fromEntryClick) });
          return;
        }
        if (window.top) window.top.__ARTCANVAS_PENDING_GALLERY_MUSIC = true;
      } catch (_) {}
      window.__ARTCANVAS_PENDING_GALLERY_MUSIC = true;
    }

    function startEntranceSequence(opts) {
      if (state.phase === "entering") return;
      state.phase = "entering";
      state.enterStart = performance.now();
      state.walkQueue = [];
      state.x = 0;
      state.y = EYE_Y;
      state.z = 19.6;
      state.yaw = 0;
      state.pitch = 0.025;
      state.doorAngle = 0;
      leftDoorPivot.rotation.y = 0;
      rightDoorPivot.rotation.y = 0;
      if (introOverlay) introOverlay.classList.add("is-hidden");
      if (hudBottom) hudBottom.hidden = true;
      if (wingBar) wingBar.hidden = true;
      if (catalogDrawer) catalogDrawer.hidden = true;
      playDoorEntranceChime();
      if (!(opts && opts.isReplay)) {
        requestGalleryMusicAutoStart(Boolean(opts && opts.fromGesture));
      }
      updateZoneLabel();
      host.focus({ preventScroll: true });
    }

    function resetToDoorIntro() {
      if (state.lightboxOpen) closeLightbox();
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch (_) {}
      }
      state.phase = "intro";
      state.doorAngle = 0;
      state.x = 0;
      state.y = EYE_Y;
      state.z = 19.6;
      state.yaw = 0;
      state.pitch = 0.025;
      state.bobAmount = 0;
      state.walkQueue = [];
      leftDoorPivot.rotation.y = 0;
      rightDoorPivot.rotation.y = 0;
      godRayMat.opacity = 0;
      crackLightMat.opacity = 0;
      doorLight.intensity = 0.35;
      if (doorFlashEl) doorFlashEl.style.opacity = "0";
      if (introOverlay) introOverlay.classList.remove("is-hidden");
      if (hudBottom) hudBottom.hidden = true;
      if (wingBar) wingBar.hidden = true;
      if (catalogDrawer) catalogDrawer.hidden = true;
      updateZoneLabel();
    }

    /* ---- Va chạm biên tường, vách 3 khu, vách Mona Lisa & ghế bảo tàng ---- */
    function resolveCollision(nx, nz) {
      var pad = 0.88;
      var inDoorway = Math.abs(nx) < (DOOR_HALF_W - 0.44) && state.doorAngle > 0.7;

      if (nz > HALL.d / 2 - pad) {
        if (inDoorway) {
          nx = clamp(nx, -(DOOR_HALF_W - 0.48), DOOR_HALF_W - 0.48);
          nz = clamp(nz, HALL.d / 2 - pad, 19.8);
        } else {
          nz = HALL.d / 2 - pad;
        }
      }
      if (nz <= HALL.d / 2 - pad) {
        nx = clamp(nx, -HALL.w / 2 + pad, HALL.w / 2 - pad);
        nz = clamp(nz, -HALL.d / 2 + pad, HALL.d / 2 - pad);
      }

      for (var i = 0; i < OBSTACLES.length; i += 1) {
        var o = OBSTACLES[i];
        if (nx > o.minX && nx < o.maxX && nz > o.minZ && nz < o.maxZ) {
          var dl = Math.abs(nx - o.minX);
          var dr = Math.abs(o.maxX - nx);
          var dt = Math.abs(nz - o.minZ);
          var db = Math.abs(o.maxZ - nz);
          var m = Math.min(dl, dr, dt, db);
          if (m === dl) nx = o.minX;
          else if (m === dr) nx = o.maxX;
          else if (m === dt) nz = o.minZ;
          else nz = o.maxZ;
        }
      }
      return { x: nx, z: nz };
    }

    // Định tuyến thông minh qua cổng vòm khi di chuyển giữa 3 khu hoặc vòng qua vách Mona Lisa
    function walkToTarget(tx, tz, targetYaw, focusArtIdx) {
      if (state.phase !== "exploring") return;
      setHoverState(-1);
      var dest = resolveCollision(tx, tz);
      var queue = [];
      var startWing = wingOfX(state.x);
      var endWing = wingOfX(dest.x);

      if (startWing !== endWing) {
        var gateZ = 2.6;
        // Bước ra giữa cổng vòm của khu hiện tại trước rồi băng sang khu đích
        if (Math.abs(state.z - gateZ) > 3.2) {
          var curCenterX = startWing === "vn" ? -10.2 : (startWing === "student" ? 10.2 : (state.x < 0 ? -4.2 : 4.2));
          queue.push({ x: curCenterX, z: gateZ, yaw: null });
        }
        if (startWing === "vn" && endWing === "student") {
          queue.push({ x: -4.2, z: gateZ, yaw: null });
          queue.push({ x: 4.2, z: gateZ, yaw: null });
        } else if (startWing === "student" && endWing === "vn") {
          queue.push({ x: 4.2, z: gateZ, yaw: null });
          queue.push({ x: -4.2, z: gateZ, yaw: null });
        } else {
          var midX = (startWing === "vn" || endWing === "vn") ? -5.0 : 5.0;
          queue.push({ x: midX, z: gateZ, yaw: null });
        }
      } else if (startWing === "world" && ((state.z > 1.0 && dest.z < -2.0) || (state.z < -2.0 && dest.z > 1.0)) && Math.abs(state.x) < 2.8 && Math.abs(dest.x) < 2.8) {
        // Vòng gọn quanh vách Mona Lisa nếu đi thẳng từ trước ra sau vách
        queue.push({ x: state.x >= 0 ? 3.9 : -3.9, z: -0.4, yaw: null });
      }

      queue.push({
        x: dest.x,
        z: dest.z,
        yaw: typeof targetYaw === "number" ? targetYaw : null
      });
      state.walkQueue = queue;

      if (typeof focusArtIdx === "number") {
        setActiveCatalogThumb(focusArtIdx);
      }
    }

    function jumpToWing(wingName) {
      if (state.phase === "intro") {
        startEntranceSequence({ fromGesture: true });
        return;
      }
      if (wingName === "mona") {
        var mona = artworkEntries[0];
        if (mona) walkToTarget(mona.viewPos.x, mona.viewPos.z, mona.viewPos.yaw, 0);
      } else if (wingName === "world") {
        walkToTarget(0, 7.6, 0, -1);
      } else if (wingName === "vn") {
        walkToTarget(-10.2, 0.2, Math.PI / 2, -1);
      } else if (wingName === "student") {
        walkToTarget(10.2, 0.2, -Math.PI / 2, -1);
      }
    }

    if (wingBar) {
      wingBar.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-g3d-wing]");
        if (!btn) return;
        jumpToWing(btn.getAttribute("data-g3d-wing"));
      });
    }

    /* ---- 11. Danh mục 3 Khu & Bản đồ mini 2D ---- */
    var workCountEl = document.getElementById("g3d-work-count");
    if (workCountEl) workCountEl.textContent = String(artworkEntries.length);

    if (catalogPanel) {
      catalogPanel.innerHTML = artworkEntries.map(function (entry) {
        var zClass = entry.slot.zone === "vn" ? "is-vn" : (entry.slot.zone === "student" ? "is-student" : "is-world");
        var zText = entry.slot.isMona ? "👑 Tâm điểm" : (entry.slot.zone === "vn" ? "Việt Nam" : (entry.slot.zone === "student" ? "Học sinh" : "Thế giới"));
        return '<button type="button" class="g3d-thumb-btn" data-g3d-jump="' + entry.index + '">' +
          '<img src="' + esc(entry.piece.src) + '" alt="" loading="lazy">' +
          '<em class="g3d-thumb-zone ' + zClass + '" style="font-style:normal">' + zText + '</em>' +
          '<span>' + esc(entry.piece.title) + '</span>' +
          '</button>';
      }).join("");
      catalogPanel.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-g3d-jump]");
        if (!btn) return;
        var idx = Number(btn.getAttribute("data-g3d-jump"));
        var entry = artworkEntries[idx];
        if (entry) {
          walkToTarget(entry.viewPos.x, entry.viewPos.z, entry.viewPos.yaw, idx);
        }
      });
    }

    function setActiveCatalogThumb(idx) {
      state.activeIndex = idx;
      if (!catalogPanel) return;
      catalogPanel.querySelectorAll("[data-g3d-jump]").forEach(function (el) {
        el.classList.toggle("is-active", Number(el.getAttribute("data-g3d-jump")) === idx);
      });
    }

    var minimapCanvas = document.getElementById("g3d-minimap");
    var minimapCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;

    function drawMinimap() {
      if (!minimapCtx || !minimapCanvas) return;
      var mw = minimapCanvas.width;
      var mh = minimapCanvas.height;
      minimapCtx.clearRect(0, 0, mw, mh);

      minimapCtx.fillStyle = "#101219";
      minimapCtx.fillRect(0, 0, mw, mh);

      var pad = 8;
      var scaleX = (mw - pad * 2) / HALL.w;
      var scaleZ = (mh - pad * 2) / 34.8;
      var toMX = function (wx) { return pad + (wx + HALL.w / 2) * scaleX; };
      var toMZ = function (wz) { return pad + (wz + HALL.d / 2) * scaleZ; };

      // 3 vùng màu phân khu rõ ràng
      minimapCtx.fillStyle = "rgba(229, 83, 75, 0.14)";
      minimapCtx.fillRect(toMX(-18), toMZ(-13), 11.2 * scaleX, HALL.d * scaleZ);

      minimapCtx.fillStyle = "rgba(242, 193, 78, 0.12)";
      minimapCtx.fillRect(toMX(-6.8), toMZ(-13), 13.6 * scaleX, HALL.d * scaleZ);

      minimapCtx.fillStyle = "rgba(56, 189, 248, 0.12)";
      minimapCtx.fillRect(toMX(6.8), toMZ(-13), 11.2 * scaleX, HALL.d * scaleZ);

      // Khung viền đại sảnh & hành lang lối vào
      minimapCtx.strokeStyle = "rgba(242, 193, 78, 0.52)";
      minimapCtx.lineWidth = 1.2;
      minimapCtx.strokeRect(toMX(-18), toMZ(-13), HALL.w * scaleX, HALL.d * scaleZ);
      minimapCtx.fillStyle = "rgba(184, 90, 20, 0.22)";
      minimapCtx.fillRect(toMX(-2.9), toMZ(13), 5.8 * scaleX, 8.2 * scaleZ);
      minimapCtx.strokeRect(toMX(-2.9), toMZ(13), 5.8 * scaleX, 8.2 * scaleZ);

      // 4 vách ngăn cổng 3 khu
      minimapCtx.fillStyle = "rgba(255, 245, 224, 0.45)";
      [-DIV_X, DIV_X].forEach(function (dx) {
        minimapCtx.fillRect(toMX(dx - 0.35), toMZ(-13), 0.7 * scaleX, 8 * scaleZ);
        minimapCtx.fillRect(toMX(dx - 0.35), toMZ(5.8), 0.7 * scaleX, 7.2 * scaleZ);
      });

      // Vách Mona Lisa chính giữa phòng
      minimapCtx.fillStyle = "#f2c14e";
      minimapCtx.fillRect(toMX(-2.4), toMZ(-1.55), 4.8 * scaleX, 0.85 * scaleZ);

      // Chấm 23 bức tranh theo đúng màu khu
      artworkEntries.forEach(function (entry) {
        var col = entry.slot.zone === "vn" ? "#e5534b" : (entry.slot.zone === "student" ? "#38bdf8" : "#f2c14e");
        if (entry.index === state.activeIndex) col = "#ffffff";
        minimapCtx.fillStyle = col;
        minimapCtx.beginPath();
        minimapCtx.arc(toMX(entry.slot.x), toMZ(entry.slot.z), entry.slot.isMona ? 3.2 : (entry.index === state.activeIndex ? 2.8 : 2.0), 0, Math.PI * 2);
        minimapCtx.fill();
      });

      // Vị trí & hướng nhìn góc nhìn thứ nhất
      var px = toMX(state.x);
      var pz = toMZ(state.z);
      var dirX = -Math.sin(state.yaw);
      var dirZ = -Math.cos(state.yaw);
      var baseAngle = Math.atan2(dirZ, dirX);

      minimapCtx.fillStyle = "rgba(242, 193, 78, 0.28)";
      minimapCtx.beginPath();
      minimapCtx.moveTo(px, pz);
      minimapCtx.arc(px, pz, 15, baseAngle - 0.52, baseAngle + 0.52);
      minimapCtx.closePath();
      minimapCtx.fill();

      minimapCtx.fillStyle = "#fffdf7";
      minimapCtx.beginPath();
      minimapCtx.arc(px, pz, 3.2, 0, Math.PI * 2);
      minimapCtx.fill();
    }

    /* ---- 12. Modal Ngắm Tranh Cận Cảnh (Zoom 100-300% + Pan + Thông tin phân tích) ---- */
    var lb = document.getElementById("g3d-lightbox");
    var lbStage = document.getElementById("g3d-lb-stage");
    var lbFrame = document.getElementById("g3d-lb-frame");
    var lbImg = document.getElementById("g3d-lb-img");
    var lbKicker = document.getElementById("g3d-lb-kicker");
    var lbTitle = document.getElementById("g3d-lb-title");
    var lbAuthor = document.getElementById("g3d-lb-author");
    var lbBody = document.getElementById("g3d-lb-body");
    var lbFoot = document.getElementById("g3d-lb-foot");
    var zoomValEl = document.getElementById("g3d-zoom-val");

    var lbIndex = 0;
    var lbZoom = 1;
    var lbPanX = 0;
    var lbPanY = 0;
    var lbPanDrag = null;

    function applyLightboxTransform() {
      if (!lbFrame) return;
      if (lbZoom <= 1.01) {
        lbZoom = 1;
        lbPanX = 0;
        lbPanY = 0;
      }
      lbFrame.style.transform = "translate3d(" + lbPanX.toFixed(1) + "px, " + lbPanY.toFixed(1) + "px, 0) scale(" + lbZoom.toFixed(2) + ")";
      if (lbStage) lbStage.classList.toggle("is-zoomed", lbZoom > 1.01);
      if (zoomValEl) zoomValEl.textContent = Math.round(lbZoom * 100) + "%";
    }

    function openLightbox(index) {
      var entry = artworkEntries[index];
      if (!entry || !lb) return;
      setHoverState(-1);
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch (_) {}
      }
      lbIndex = index;
      lbZoom = 1;
      lbPanX = 0;
      lbPanY = 0;
      state.lightboxOpen = true;
      setActiveCatalogThumb(index);

      var p = entry.piece;
      lbImg.src = p.src;
      lbImg.alt = p.title;
      lbKicker.textContent = p.kicker + " · " + entry.slot.label;
      lbTitle.textContent = p.title;
      lbAuthor.textContent = p.artist + (p.subtitle ? " — " + p.subtitle : "");

      var blocks = [];
      if (p.note) {
        blocks.push('<div class="g3d-lb-box"><h4>Điểm nhấn giám tuyển</h4><blockquote>' + esc(p.note) + '</blockquote></div>');
      }

      if (p.kind === "student") {
        var reviewText = p.review && p.review.nhanXet ? p.review.nhanXet : "Tác phẩm học sinh được tuyển chọn trưng bày tại Khu III — Bảo tàng 3D ArtCanvas.";
        var chips = [];
        if (p.score != null) chips.push('<span class="g3d-lb-chip">Tổng điểm: ' + esc(p.score) + '/10</span>');
        if (p.review && p.review.tieuChi) {
          if (Number.isFinite(Number(p.review.tieuChi.boCuc))) chips.push('<span class="g3d-lb-chip">Bố cục: ' + esc(p.review.tieuChi.boCuc) + '/10</span>');
          if (Number.isFinite(Number(p.review.tieuChi.mauSac))) chips.push('<span class="g3d-lb-chip">Màu sắc: ' + esc(p.review.tieuChi.mauSac) + '/10</span>');
          if (Number.isFinite(Number(p.review.tieuChi.phoiCanh))) chips.push('<span class="g3d-lb-chip">Phối cảnh: ' + esc(p.review.tieuChi.phoiCanh) + '/10</span>');
        }
        blocks.push(
          '<div class="g3d-lb-box"><h4>Nhận xét của giáo viên (' + esc(p.teacherName) + ')</h4>' +
          '<blockquote>' + esc(reviewText) + '</blockquote>' +
          (chips.length ? '<div class="g3d-lb-chips">' + chips.join("") + '</div>' : '') +
          '</div>'
        );
        if (p.palette && Array.isArray(p.palette.colors) && p.palette.colors.length) {
          blocks.push(
            '<div class="g3d-lb-box"><h4>Bảng màu sử dụng · ' + esc(p.palette.ten) + '</h4>' +
            '<div class="g3d-lb-swatches">' +
            p.palette.colors.map(function (c) {
              return '<span class="g3d-lb-swatch" style="background:' + esc(c) + '" title="' + esc(c) + '"></span>';
            }).join("") +
            '</div></div>'
          );
        }
      } else {
        if (p.studyNote) {
          blocks.push('<div class="g3d-lb-box"><h4>Giá trị nghệ thuật &amp; Lịch sử</h4><p>' + esc(p.studyNote) + '</p></div>');
        }
        if (p.compositionNote) {
          blocks.push('<div class="g3d-lb-box"><h4>Phân tích bố cục</h4><p>' + esc(p.compositionNote) + '</p></div>');
        }
        if (p.paletteNote || (p.colors && p.colors.length)) {
          blocks.push(
            '<div class="g3d-lb-box"><h4>Hòa sắc &amp; Bảng màu kinh điển</h4>' +
            (p.paletteNote ? '<p>' + esc(p.paletteNote) + '</p>' : '') +
            (p.colors && p.colors.length
              ? '<div class="g3d-lb-swatches">' + p.colors.map(function (c) {
                  return '<span class="g3d-lb-swatch" style="background:' + esc(c) + '" title="' + esc(c) + '"></span>';
                }).join("") + '</div>'
              : '') +
            '</div>'
          );
        }
      }
      lbBody.innerHTML = blocks.join("");

      var footHtml = '<button type="button" class="g3d-btn" id="g3d-lb-walk-here">🚶 Đứng ngay trước tranh này</button>';
      if (p.kind === "master" && p.themeId && window.ArtThemes) {
        footHtml += '<button type="button" class="g3d-btn g3d-btn-gold" id="g3d-lb-apply-theme">🎨 Áp dụng chủ đề ' + esc(p.shortLabel || p.title) + '</button>';
      }
      lbFoot.innerHTML = footHtml;

      var walkBtn = document.getElementById("g3d-lb-walk-here");
      if (walkBtn) {
        walkBtn.addEventListener("click", function () {
          closeLightbox();
          walkToTarget(entry.viewPos.x, entry.viewPos.z, entry.viewPos.yaw, index);
        });
      }
      var themeBtn = document.getElementById("g3d-lb-apply-theme");
      if (themeBtn) {
        themeBtn.addEventListener("click", function () {
          window.ArtThemes.applyTheme(p.themeId, true);
          themeBtn.textContent = "✓ Đã áp dụng chủ đề cho web";
        });
      }

      applyLightboxTransform();
      lb.classList.add("is-open");
    }

    function closeLightbox() {
      if (!lb) return;
      state.lightboxOpen = false;
      lb.classList.remove("is-open");
      host.focus({ preventScroll: true });
    }

    if (lbStage) {
      lbStage.addEventListener("wheel", function (e) {
        if (!state.lightboxOpen) return;
        e.preventDefault();
        lbZoom = clamp(lbZoom + (e.deltaY < 0 ? 0.25 : -0.25), 1, 3);
        applyLightboxTransform();
      }, { passive: false });

      lbStage.addEventListener("pointerdown", function (e) {
        if (e.target.closest("button")) return;
        if (lbZoom <= 1.01) {
          lbZoom = 1.85;
          applyLightboxTransform();
          return;
        }
        lbPanDrag = { x: e.clientX, y: e.clientY, px: lbPanX, py: lbPanY };
        lbStage.classList.add("is-panning");
        lbStage.setPointerCapture(e.pointerId);
      });
      lbStage.addEventListener("pointermove", function (e) {
        if (!lbPanDrag) return;
        lbPanX = clamp(lbPanDrag.px + (e.clientX - lbPanDrag.x), -440, 440);
        lbPanY = clamp(lbPanDrag.py + (e.clientY - lbPanDrag.y), -340, 340);
        applyLightboxTransform();
      });
      var stopPan = function () {
        lbPanDrag = null;
        lbStage.classList.remove("is-panning");
      };
      lbStage.addEventListener("pointerup", stopPan);
      lbStage.addEventListener("pointercancel", stopPan);
    }

    document.getElementById("g3d-zoom-in").addEventListener("click", function () {
      lbZoom = clamp(lbZoom + 0.35, 1, 3);
      applyLightboxTransform();
    });
    document.getElementById("g3d-zoom-out").addEventListener("click", function () {
      lbZoom = clamp(lbZoom - 0.35, 1, 3);
      applyLightboxTransform();
    });
    document.getElementById("g3d-zoom-reset").addEventListener("click", function () {
      lbZoom = 1;
      applyLightboxTransform();
    });
    document.getElementById("g3d-lb-close").addEventListener("click", closeLightbox);
    document.getElementById("g3d-lb-prev").addEventListener("click", function () {
      if (!artworkEntries.length) return;
      openLightbox((lbIndex - 1 + artworkEntries.length) % artworkEntries.length);
    });
    document.getElementById("g3d-lb-next").addEventListener("click", function () {
      if (!artworkEntries.length) return;
      openLightbox((lbIndex + 1) % artworkEntries.length);
    });
    lb.addEventListener("click", function (e) {
      if (e.target === lb) closeLightbox();
    });

    /* ---- 13. Raycasting & Điều khiển Chuột / FPS / Phím ---- */
    var raycaster = new THREE.Raycaster();
    var pointerNdc = new THREE.Vector2(0, 0);

    function setHoverState(artIndex) {
      if (state.hoveredIndex === artIndex) return;
      state.hoveredIndex = artIndex;
      host.classList.toggle("is-hovering-art", artIndex >= 0);
      if (reticleEl) reticleEl.classList.toggle("is-target", artIndex >= 0);
      if (hoverBadge) {
        if (artIndex >= 0 && artworkEntries[artIndex]) {
          var p = artworkEntries[artIndex].piece;
          hoverTitle.textContent = p.title;
          hoverSub.textContent = p.artist + " · Bấm vào tranh để ngắm cận cảnh";
          hoverBadge.classList.add("is-visible");
        } else {
          hoverBadge.classList.remove("is-visible");
        }
      }
    }

    function pickAt(clientX, clientY) {
      var rect = host.getBoundingClientRect();
      if (state.pointerLocked) {
        pointerNdc.set(0, 0);
      } else {
        pointerNdc.set(
          ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
        );
      }
      raycaster.setFromCamera(pointerNdc, camera);
      var hits = raycaster.intersectObjects(interactiveTargets, false);
      return hits.length ? hits[0] : null;
    }

    var drag = null;

    host.addEventListener("pointerdown", function (e) {
      if (state.lightboxOpen) return;
      if (state.phase === "intro") {
        startEntranceSequence({ fromGesture: true });
        return;
      }
      if (state.phase !== "exploring") return;
      if (state.pointerLocked) {
        var hit = pickAt(0, 0);
        if (hit && typeof hit.object.userData.artIndex === "number") {
          openLightbox(hit.object.userData.artIndex);
        }
        return;
      }
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch, dist: 0 };
      state.walkQueue = [];
      host.classList.add("is-dragging");
      host.setPointerCapture(e.pointerId);
    });

    host.addEventListener("pointermove", function (e) {
      if (state.lightboxOpen || state.phase !== "exploring") return;
      if (state.pointerLocked) {
        state.yaw -= (e.movementX || 0) * 0.0022;
        state.pitch = clamp(state.pitch - (e.movementY || 0) * 0.002, -0.58, 0.58);
        return;
      }
      if (drag) {
        var dx = e.clientX - drag.x;
        var dy = e.clientY - drag.y;
        drag.dist = Math.max(drag.dist, Math.abs(dx) + Math.abs(dy));
        state.yaw = drag.yaw + dx * 0.0042;
        state.pitch = clamp(drag.pitch + dy * 0.0032, -0.58, 0.58);
        return;
      }
      var hit = pickAt(e.clientX, e.clientY);
      if (hit && typeof hit.object.userData.artIndex === "number" && hit.distance < 18.5) {
        setHoverState(hit.object.userData.artIndex);
      } else {
        setHoverState(-1);
      }
    });

    function finishDrag(e) {
      if (!drag) return;
      var moved = drag.dist;
      drag = null;
      host.classList.remove("is-dragging");
      if (moved < 8 && e && state.phase === "exploring" && !state.pointerLocked) {
        var hit = pickAt(e.clientX, e.clientY);
        if (!hit) return;
        if (typeof hit.object.userData.artIndex === "number") {
          openLightbox(hit.object.userData.artIndex);
        } else if (hit.object.userData.isFloor && hit.distance < 24) {
          walkToTarget(hit.point.x, hit.point.z, null);
        }
      }
    }
    host.addEventListener("pointerup", finishDrag);
    host.addEventListener("pointercancel", function () {
      drag = null;
      host.classList.remove("is-dragging");
    });
    host.addEventListener("pointerleave", function () {
      setHoverState(-1);
    });

    host.addEventListener("wheel", function (e) {
      if (state.lightboxOpen || state.phase !== "exploring") return;
      e.preventDefault();
      state.walkQueue = [];
      var step = e.deltaY < 0 ? 1.25 : -1.25;
      var next = resolveCollision(
        state.x - Math.sin(state.yaw) * step,
        state.z - Math.cos(state.yaw) * step
      );
      state.x = next.x;
      state.z = next.z;
    }, { passive: false });

    document.addEventListener("pointerlockchange", function () {
      state.pointerLocked = document.pointerLockElement === host;
      if (reticleEl) reticleEl.classList.toggle("is-visible", state.pointerLocked);
      if (btnFps) {
        btnFps.classList.toggle("is-active", state.pointerLocked);
        btnFps.textContent = state.pointerLocked ? "🎯 FPS (Esc)" : "🎯 FPS";
      }
    });

    window.addEventListener("keydown", function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (state.lightboxOpen) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") openLightbox((lbIndex - 1 + artworkEntries.length) % artworkEntries.length);
        else if (e.key === "ArrowRight") openLightbox((lbIndex + 1) % artworkEntries.length);
        return;
      }

      if (state.phase === "intro" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        startEntranceSequence({ fromGesture: true });
        return;
      }

      var k = e.key.toLowerCase();
      if (k === "w" || e.key === "ArrowUp") { keys.w = true; state.walkQueue = []; }
      else if (k === "s" || e.key === "ArrowDown") { keys.s = true; state.walkQueue = []; }
      else if (k === "a" || e.key === "ArrowLeft") { keys.a = true; state.walkQueue = []; }
      else if (k === "d" || e.key === "ArrowRight") { keys.d = true; state.walkQueue = []; }
      else if (e.key === "Shift") { keys.shift = true; }
      else if (k === "f") { toggleFullscreen(); }
    });

    window.addEventListener("keyup", function (e) {
      var k = e.key.toLowerCase();
      if (k === "w" || e.key === "ArrowUp") keys.w = false;
      else if (k === "s" || e.key === "ArrowDown") keys.s = false;
      else if (k === "a" || e.key === "ArrowLeft") keys.a = false;
      else if (k === "d" || e.key === "ArrowRight") keys.d = false;
      else if (e.key === "Shift") keys.shift = false;
    });

    /* ---- 14. Nút HUD ---- */
    document.getElementById("g3d-btn-enter").addEventListener("click", function () {
      startEntranceSequence({ fromGesture: true });
    });
    document.getElementById("g3d-btn-replay").addEventListener("click", function () {
      resetToDoorIntro();
      window.setTimeout(function () { startEntranceSequence({ isReplay: true }); }, 180);
    });
    if (btnLighting) {
      btnLighting.addEventListener("click", function () {
        applyLightingMode(lightingMode === "dark" ? "bright" : "dark");
      });
    }
    if (btnQuality) {
      btnQuality.addEventListener("click", function () {
        applyQualityMode(qualityMode === "high" ? "low" : "high", true);
      });
    }
    if (btnFps) {
      btnFps.addEventListener("click", function () {
        if (state.phase === "intro") {
          startEntranceSequence({ fromGesture: true });
          return;
        }
        if (document.pointerLockElement) {
          try { document.exitPointerLock(); } catch (_) {}
        } else if (host.requestPointerLock) {
          try {
            var lockRes = host.requestPointerLock();
            if (lockRes && typeof lockRes.catch === "function") lockRes.catch(function () {});
          } catch (_) {}
        }
      });
    }

    function toggleFullscreen() {
      var root = document.getElementById("g3d-root");
      if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
      } else if (root && root.requestFullscreen) {
        root.requestFullscreen().catch(function () {});
      }
    }
    document.getElementById("g3d-btn-fs").addEventListener("click", toggleFullscreen);

    document.getElementById("g3d-btn-catalog").addEventListener("click", function () {
      if (!catalogPanel) return;
      catalogPanel.hidden = !catalogPanel.hidden;
    });
    document.getElementById("g3d-btn-prev-work").addEventListener("click", function () {
      if (!artworkEntries.length) return;
      var next = state.activeIndex <= 0 ? artworkEntries.length - 1 : state.activeIndex - 1;
      var entry = artworkEntries[next];
      walkToTarget(entry.viewPos.x, entry.viewPos.z, entry.viewPos.yaw, next);
    });
    document.getElementById("g3d-btn-next-work").addEventListener("click", function () {
      if (!artworkEntries.length) return;
      var next = (state.activeIndex + 1) % artworkEntries.length;
      var entry = artworkEntries[next];
      walkToTarget(entry.viewPos.x, entry.viewPos.z, entry.viewPos.yaw, next);
    });

    /* ---- 14b. Khởi tạo hệ thống Khách tham quan GLB có khung xương (nếu có model bản quyền) ---- */
    if (window.ArtMuseumVisitors && typeof window.ArtMuseumVisitors.create === "function") {
      visitorSystem = window.ArtMuseumVisitors.create({
        scene: scene,
        resolveCollision: resolveCollision,
        shadowTex: shadowTex,
        quality: qualityMode,
        getCameraState: function () {
          return { x: state.x, z: state.z, yaw: state.yaw, phase: state.phase, lightboxOpen: state.lightboxOpen };
        },
        getArtworks: function () { return artworkEntries; },
        onStatusChange: function (st) {
          if (!st) return;
          host.setAttribute("data-visitors-ready", st.ready ? "1" : "0");
          host.setAttribute("data-visitors-loaded", String(st.loadedCount || 0));
          host.setAttribute("data-visitors-visible", String(st.visibleCount != null ? st.visibleCount : (st.loadedCount || 0)));
        }
      });
      visitorSystem.load();
    }

    /* ---- 15. Vòng lặp Render 60 FPS + Bộ đo FPS thực tế + Tiết kiệm vẽ Minimap ---- */
    var lastTime = performance.now();
    var lastMapDraw = 0;
    var lastMapSig = "";
    var fpsAccum = 0;
    var fpsFrames = 0;
    var fpsMeasured = 0;
    var frameMsMeasured = 0;
    var fpsSamples = [];

    function onResize() {
      var w = host.clientWidth || window.innerWidth;
      var h = Math.max(1, host.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener("resize", onResize);

    function animate(now) {
      requestAnimationFrame(animate);
      var rawDt = (now - lastTime) / 1000;
      var dt = Math.min(0.05, Math.max(0.0001, rawDt));
      lastTime = now;
      var sec = now * 0.001;

      // Tính FPS thực tế theo cửa sổ trượt 0.5s
      if (rawDt > 0 && rawDt < 1) {
        fpsAccum += rawDt;
        fpsFrames += 1;
        if (fpsAccum >= 0.5) {
          fpsMeasured = Math.round(fpsFrames / fpsAccum);
          frameMsMeasured = Number(((fpsAccum / fpsFrames) * 1000).toFixed(1));
          fpsSamples.push(fpsMeasured);
          if (fpsSamples.length > 20) fpsSamples.shift();
          host.setAttribute("data-fps", String(fpsMeasured));
          host.setAttribute("data-framems", String(frameMsMeasured));
          host.setAttribute("data-draws", String(renderer.info.render.calls));
          host.setAttribute("data-tris", String(renderer.info.render.triangles));
          fpsAccum = 0;
          fpsFrames = 0;
        }
      }

      // Ngọn đuốc hành lang lập lòe tự nhiên
      for (var ti = 0; ti < torchFlames.length; ti += 1) {
        var tf = torchFlames[ti];
        var flick = 0.88 + Math.sin(sec * 11 + tf.phase) * 0.09 + Math.sin(sec * 19 + tf.phase * 2) * 0.05;
        tf.sprite.scale.set(0.54 * flick, 0.76 * flick, 1);
      }
      for (var tl = 0; tl < torchLights.length; tl += 1) {
        var tli = torchLights[tl];
        tli.light.intensity = 1.35 + Math.sin(sec * 9.5 + tli.phase) * 0.25 + Math.cos(sec * 17 + tli.phase) * 0.12;
      }

      // Hạt bụi vàng trôi êm trong ánh sáng
      var posArr = dustGeo.attributes.position.array;
      for (var dIdx = 0; dIdx < dustCount; dIdx += 1) {
        posArr[dIdx * 3 + 1] += dustSpeeds[dIdx] * dt;
        if (posArr[dIdx * 3 + 1] > HALL.h - 0.6) posArr[dIdx * 3 + 1] = 0.6;
      }
      dustGeo.attributes.position.needsUpdate = true;

      for (var si = 0; si < statueMeshes.length; si += 1) {
        statueMeshes[si].rotation.y = Math.sin(sec * 0.18 + si) * 0.22;
      }

      if (state.phase === "intro") {
        state.bobAmount = Math.sin(sec * 1.4) * 0.015;
        state.yaw = Math.sin(sec * 0.35) * 0.022;
      } else if (state.phase === "entering") {
        var p = clamp((now - state.enterStart) / state.enterDuration, 0, 1);

        // 0% -> 46%: Hai cánh cửa gỗ sồi nẹp đồng mở tung vào trong (0° -> 110°)
        var doorT = easeInOutCubic(clamp(p / 0.46, 0, 1));
        state.doorAngle = doorT * 1.92;
        leftDoorPivot.rotation.y = state.doorAngle;
        rightDoorPivot.rotation.y = -state.doorAngle;

        var flare = Math.sin(clamp((p - 0.04) / 0.72, 0, 1) * Math.PI);
        godRayMat.opacity = flare * 0.66;
        crackLightMat.opacity = Math.sin(clamp(p / 0.52, 0, 1) * Math.PI) * 0.68;
        doorLight.intensity = 0.4 + flare * 4.0;

        if (doorFlashEl) {
          var flash = Math.sin(clamp((p - 0.24) / 0.42, 0, 1) * Math.PI);
          doorFlashEl.style.opacity = (flash * 0.38).toFixed(3);
        }

        // 20% -> 100%: Nhân vật góc nhìn thứ nhất bước thẳng vào đại sảnh hướng thẳng về Nàng Mona Lisa!
        var walkT = easeOutQuart(clamp((p - 0.20) / 0.80, 0, 1));
        state.z = lerp(19.6, 8.2, walkT);
        state.x = 0;
        state.yaw = 0;
        state.pitch = lerp(0.025, 0.04, walkT);
        var strideEnv = Math.sin(clamp((p - 0.20) / 0.80, 0, 1) * Math.PI);
        state.bobAmount = Math.sin(walkT * Math.PI * 10) * 0.042 * strideEnv;

        if (p >= 1) {
          state.phase = "exploring";
          state.bobAmount = 0;
          godRayMat.opacity = 0.05;
          crackLightMat.opacity = 0;
          doorLight.intensity = 0.85;
          if (doorFlashEl) doorFlashEl.style.opacity = "0";
          if (hudBottom) hudBottom.hidden = false;
          if (wingBar) wingBar.hidden = false;
          if (catalogDrawer) catalogDrawer.hidden = false;
          updateZoneLabel();
        }
      } else if (state.phase === "exploring" && !state.lightboxOpen) {
        var speed = (keys.shift ? 6.8 : 4.2) * dt;
        var moveFwd = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
        var moveStrafe = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
        var movedNow = false;

        if (moveFwd !== 0 || moveStrafe !== 0) {
          var len = Math.hypot(moveFwd, moveStrafe) || 1;
          var fx = -Math.sin(state.yaw);
          var fz = -Math.cos(state.yaw);
          var rx = Math.cos(state.yaw);
          var rz = -Math.sin(state.yaw);
          var dx = (fx * (moveFwd / len) + rx * (moveStrafe / len)) * speed;
          var dz = (fz * (moveFwd / len) + rz * (moveStrafe / len)) * speed;
          var nextPos = resolveCollision(state.x + dx, state.z + dz);
          state.x = nextPos.x;
          state.z = nextPos.z;
          movedNow = true;
        } else if (state.walkQueue.length) {
          var wp = state.walkQueue[0];
          var tx = wp.x - state.x;
          var tz = wp.z - state.z;
          var dist = Math.hypot(tx, tz);
          if (dist > 0.16) {
            var stepLen = Math.min(dist, 6.4 * dt);
            var stepPos = resolveCollision(state.x + (tx / dist) * stepLen, state.z + (tz / dist) * stepLen);
            state.x = stepPos.x;
            state.z = stepPos.z;
            movedNow = true;
            // Khi đang đi qua điểm trung gian, quay đầu nhẹ về hướng bước đi cho tự nhiên
            if (state.walkQueue.length > 1) {
              var moveYaw = Math.atan2(-tx, -tz);
              var dMove = Math.atan2(Math.sin(moveYaw - state.yaw), Math.cos(moveYaw - state.yaw));
              state.yaw += dMove * Math.min(1, 4.5 * dt);
            }
          }
          if (state.walkQueue.length === 1 && wp.yaw != null) {
            var diffYaw = Math.atan2(Math.sin(wp.yaw - state.yaw), Math.cos(wp.yaw - state.yaw));
            state.yaw += diffYaw * Math.min(1, 6.5 * dt);
            state.pitch += (0.04 - state.pitch) * Math.min(1, 6 * dt);
            if (dist <= 0.16 && Math.abs(diffYaw) < 0.025) {
              state.walkQueue.shift();
            }
          } else if (dist <= 0.22) {
            state.walkQueue.shift();
          }
        }

        if (movedNow) {
          state.bobPhase += dt * (keys.shift ? 11.5 : 8.5);
          state.bobAmount = Math.sin(state.bobPhase) * 0.03;
        } else {
          state.bobAmount *= Math.pow(0.05, dt);
        }

        if (state.pointerLocked) {
          var centerHit = pickAt(0, 0);
          if (centerHit && typeof centerHit.object.userData.artIndex === "number" && centerHit.distance < 18.5) {
            setHoverState(centerHit.object.userData.artIndex);
          } else {
            setHoverState(-1);
          }
        }

        updateZoneLabel();
      }

      // Cập nhật hệ thống khách tham quan GLB (nếu đã nạp model có khung xương)
      if (visitorSystem) {
        visitorSystem.update(dt);
      }

      updateCameraTransform();
      renderer.render(scene, camera);
      if (state.phase === "exploring" && (now - lastMapDraw) > 85) {
        var mapSig = state.x.toFixed(2) + "," + state.z.toFixed(2) + "," + state.yaw.toFixed(2) + "," + state.activeIndex;
        if (mapSig !== lastMapSig) {
          drawMinimap();
          lastMapSig = mapSig;
          lastMapDraw = now;
        }
      }
    }

    updateZoneLabel();
    updateCameraTransform();
    requestAnimationFrame(animate);

    // Tự động mở cửa và bước thẳng vào phòng nếu người dùng bấm "Xem toàn bộ triển lãm" (?enter=1)
    var wanted = urlParams.get("piece");
    if (wanted != null && artworkEntries[Number(wanted)]) {
      window.setTimeout(function () {
        startEntranceSequence();
        window.setTimeout(function () {
          var e = artworkEntries[Number(wanted)];
          if (e) walkToTarget(e.viewPos.x, e.viewPos.z, e.viewPos.yaw, e.index);
        }, state.enterDuration + 180);
      }, 320);
    } else if (autoEnter) {
      window.setTimeout(startEntranceSequence, 380);
    }

    window.ArtGallery3D = {
      enter: startEntranceSequence,
      replay: resetToDoorIntro,
      setLighting: applyLightingMode,
      setQuality: function (q) { applyQualityMode(q, true); },
      getQuality: function () { return qualityMode; },
      jumpToWing: jumpToWing,
      openArtwork: openLightbox,
      closeArtwork: closeLightbox,
      walkToArtwork: function (idx) {
        var e = artworkEntries[idx];
        if (e) walkToTarget(e.viewPos.x, e.viewPos.z, e.viewPos.yaw, idx);
      },
      getArtworkCount: function () { return artworkEntries.length; },
      getVisitorsStatus: function () {
        return visitorSystem ? visitorSystem.getStatus() : { ready: false, loadedCount: 0 };
      },
      getVisitorAgents: function () {
        return visitorSystem && visitorSystem.getAgents ? visitorSystem.getAgents() : [];
      },
      getMetrics: function () {
        var avg = fpsSamples.length
          ? Math.round(fpsSamples.reduce(function (a, b) { return a + b; }, 0) / fpsSamples.length)
          : fpsMeasured;
        return {
          fps: fpsMeasured,
          fpsAvg: avg,
          frameMs: frameMsMeasured,
          drawCalls: renderer.info.render.calls,
          savedDrawCalls: savedDrawCalls,
          triangles: renderer.info.render.triangles,
          lightingMode: lightingMode,
          qualityMode: qualityMode
        };
      },
      getState: function () {
        return {
          phase: state.phase,
          lightingMode: lightingMode,
          qualityMode: qualityMode,
          wing: wingOfX(state.x),
          x: state.x,
          z: state.z,
          yaw: state.yaw,
          lightboxOpen: state.lightboxOpen,
          artworkCount: artworkEntries.length
        };
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootGallery3D);
  } else {
    bootGallery3D();
  }
})();
