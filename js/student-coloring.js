/* ============================================================
   ArtCanvas — js/student-coloring.js
   Mục "Tô màu theo mẫu" dành cho Học sinh:
   • 9 mẫu tranh phân cấp Dễ / Bình thường / Khó (lưu cục bộ assets/coloring/)
   • Kiến trúc 2 lớp Canvas: lớp màu bên dưới + lớp nét đen multiply bên trên
   • Đổ màu thông minh (scanline flood-fill chặn theo đường viền đen)
   • Cọ tô, Bút dạ, Tẩy màu (không mất nét đen), Hút màu, Hoàn tác / Làm lại
   • Zoom, Toàn màn hình, Bộ màu Xưởng vẽ Canvas & Tải ảnh PNG gộp sắc nét
   ============================================================ */
"use strict";

(function () {
  const TEMPLATES = [
    // ===== 25 MẪU DỄ =====
    { id: "easy-starfish", title: "Ngôi sao biển & bong bóng", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-starfish-sea.svg", desc: "Nét đậm, mảng lớn dễ tô — thích hợp làm quen công cụ Đổ màu." },
    { id: "easy-sunflower", title: "Chậu hoa hướng dương", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-sunflower-pot.svg", desc: "Bố cục đơn giản, tươi vui với cánh hoa đều và chậu gốm." },
    { id: "easy-whale", title: "Cá voi nhỏ vui vẻ", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-cute-whale.svg", desc: "Chú cá voi thân thiện phun nước giữa mây và sóng nhẹ." },
    { id: "easy-mushroom", title: "Ngôi nhà nấm cổ tích", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-mushroom-house.svg", desc: "Mái nấm chấm tròn, cửa vòm và đồi cỏ xanh dịu mắt." },
    { id: "easy-cat", title: "Chú mèo đáng yêu", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-cat.svg", desc: "Chú mèo tròn trĩnh đang cuộn đuôi bên hàng râu tinh nghịch." },
    { id: "easy-rainbow", title: "Cầu vồng & mây trắng", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-rainbow.svg", desc: "Luyện phối 7 sắc cầu vồng rực rỡ giữa nắng sớm." },
    { id: "easy-balloon", title: "Khinh khí cầu bay cao", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-balloon.svg", desc: "Các dải màu lớn đối xứng trên bầu trời mây bồng bềnh." },
    { id: "easy-owl", title: "Cú mèo mắt tròn", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-owl.svg", desc: "Chú cú nhỏ đậu trên cành cây, dễ thương và dễ phối màu ấm." },
    { id: "easy-pine-tree", title: "Cây thông trang trí", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-pine-tree.svg", desc: "Cây thông nhiều tầng cùng quả châu tròn và ngôi sao đỉnh." },
    { id: "easy-sailboat", title: "Thuyền buồm ra khơi", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-sailboat.svg", desc: "Chiếc thuyền buồm trắng vượt sóng nhẹ dưới ánh mặt trời." },
    { id: "easy-pineapple", title: "Quả dứa nhiệt đới", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-pineapple.svg", desc: "Từng ô chéo vui mắt giúp luyện đổ màu nhanh." },
    { id: "easy-butterfly", title: "Bướm xinh đối xứng", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-butterfly.svg", desc: "Đôi cánh tròn lớn lý tưởng để thử phối màu tương phản." },
    { id: "easy-retro-car", title: "Ô tô cổ điển", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-retro-car.svg", desc: "Chiếc xe bo tròn cổ điển với hai bánh xe nổi bật." },
    { id: "easy-icecream", title: "Kem ốc quế ba tầng", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-icecream.svg", desc: "Ba viên kem mềm mịn cùng quả anh đào ngọt ngào." },
    { id: "easy-rocket", title: "Tên lửa khám phá vũ trụ", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-rocket.svg", desc: "Tên lửa bay qua các hành tinh tròn giữa dải ngân hà." },
    { id: "easy-cupcake", title: "Bánh cupcake dâu tây", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-cupcake.svg", desc: "Chiếc bánh kem nhỏ xinh điểm quả anh đào trên đỉnh." },
    { id: "easy-teddy", title: "Gấu bông ôm bụng", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-teddy.svg", desc: "Chú gấu tròn mềm mại dễ phối tông nâu, kem và hồng pastel." },
    { id: "easy-apple", title: "Quả táo giòn ngọt", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-apple.svg", desc: "Mảng tô lớn gọn gàng để luyện chuyển màu đỏ – vàng." },
    { id: "easy-crown", title: "Vương miện hoàng gia", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-crown.svg", desc: "Vương miện đính ngọc tròn lớn rực rỡ sắc vàng kim." },
    { id: "easy-shell", title: "Vỏ sò đại dương", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-shell.svg", desc: "Chiếc vỏ sò xòe nan đều đặn, tô màu rất thư giãn." },
    { id: "easy-crab", title: "Chú cua vui vẻ", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-crab.svg", desc: "Chú cua hai càng tròn đáng yêu trên bãi cát." },
    { id: "easy-donut", title: "Bánh donut phủ cốm", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-donut.svg", desc: "Lớp kem chảy và hạt cốm sắc màu vui nhộn." },
    { id: "easy-duck", title: "Vịt con bơi trên ao", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-duck.svg", desc: "Chú vịt vàng lướt nhẹ giữa gợn sóng xanh êm." },
    { id: "easy-house", title: "Ngôi nhà mái ngói đỏ", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-house.svg", desc: "Ngôi nhà nhỏ có ống khói, cửa sổ vuông và ánh nắng sớm." },
    { id: "easy-gift", title: "Hộp quà thắt nơ", level: "easy", levelLabel: "Dễ", src: "assets/coloring/easy-gift.svg", desc: "Hộp quà sinh nhật xinh xắn với dải ruy-băng nổi bật." },

    // ===== 36 MẪU BÌNH THƯỜNG (cảnh nhiều lớp + 12 mẫu Mandala tròn) =====
    { id: "medium-whales", title: "Đôi cá voi giữa biển mây", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-whales-clouds.jpg", desc: "Không gian mơ màng để luyện chuyển sắc xanh lam, tím nhạt và vàng." },
    { id: "medium-seahorse-duo", title: "Đôi cá ngựa & san hô", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-seahorse-duo.svg", desc: "Hai chú cá ngựa bơi giữa rong biển, đàn cá nhỏ và bọt nước." },
    { id: "medium-turtle-reef", title: "Rùa biển dạo rạn san hô", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-turtle-reef.svg", desc: "Chú rùa mai lục giác bơi qua rạn san hô hai bên đầy cá." },
    { id: "medium-ocean-turtle-school", title: "Rùa biển & đàn cá nhỏ", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-ocean-turtle-school.svg", desc: "Bức cảnh đại dương rộng với nhiều lớp cá, rong biển và bọt khí." },
    { id: "medium-lighthouse", title: "Hải đăng & thuyền buồm", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-lighthouse.svg", desc: "Ngọn hải đăng sọc trắng đỏ soi đường giữa biển sóng nhiều tầng." },
    { id: "medium-japanese-bridge", title: "Cầu gỗ & hồ cá chép", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-japanese-bridge.svg", desc: "Cây cầu vòm uốn cong trên mặt hồ cùng lá sen và cá bơi." },
    { id: "medium-window-plants", title: "Khung cửa sổ & chậu cây", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-window-plants.svg", desc: "Góc phòng ngập nắng với hai chậu cây cảnh và ánh mặt trời." },
    { id: "medium-hotair-valley", title: "Thung lũng khinh khí cầu", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-hotair-valley.svg", desc: "Hai khinh khí cầu bay qua dãy núi nhiều lớp trùng điệp." },
    { id: "medium-butterfly-garden", title: "Khu vườn hoa & bướm", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-butterfly-garden-ai.jpg", desc: "Ba chú bướm hoa văn lượn giữa vườn hướng dương, tulip và lối đá." },
    { id: "medium-aquarium-bowl", title: "Bể cá tròn thủy tinh", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-aquarium-bowl.svg", desc: "Bể cá nhỏ để bàn với rong xanh, cá vằn và bong bóng nước." },
    { id: "medium-sailboat-clouds", title: "Thuyền buồm vượt sóng", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-sailboat-clouds.svg", desc: "Cảnh biển nhiều lớp sóng, cá bơi dưới đáy và mây nắng trên cao." },
    { id: "medium-sakura-branch", title: "Cành hoa anh đào nở rộ", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-sakura-branch.svg", desc: "Nhánh đào uốn ngang với nhiều bông hoa đang nở và cánh rơi." },
    { id: "medium-lotus-koi", title: "Hoa sen & đôi cá chép", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-lotus-koi.svg", desc: "Đóa sen nở rộ bao quanh hai chú cá chép uyển chuyển." },
    { id: "medium-garden-arch", title: "Cổng hoa khu vườn", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-garden-arch.svg", desc: "Cổng vòm cổ điển điểm xuyết hoa lá cân đối." },
    { id: "medium-forest-tent", title: "Lều trại giữa rừng thông", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-forest-tent.svg", desc: "Cảnh cắm trại núi rừng với nhiều lớp không gian xa gần." },
    { id: "medium-castle", title: "Lâu đài trên đồi xanh", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-castle-ai.jpg", desc: "Lâu đài đá cổ tích với tháp nhọn, lối đá cuội, rừng thông và mây trắng." },
    { id: "medium-lanterns", title: "Đèn lồng phố cổ Hội An", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-lanterns-ai.jpg", desc: "Dãy đèn lồng giấy treo qua mái ngói cong, cửa sổ gỗ và ánh trăng khuyết." },
    { id: "medium-jellyfish", title: "Sứa biển phát sáng", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-jellyfish.svg", desc: "Xúc tu uốn lượn mềm mại giữa làn nước và bọt biển." },
    { id: "medium-tea-set", title: "Bộ ấm trà chiều", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-tea-set.svg", desc: "Ấm trà gốm cổ điển đặt cạnh tách trà và đĩa sứ." },
    { id: "medium-sunset-sea", title: "Hoàng hôn bãi biển", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-sunset-sea.svg", desc: "Mặt trời lặn dần sau đường chân trời cùng hàng dừa nghiêng." },
    { id: "medium-vase-peony", title: "Bình gốm hoa mẫu đơn", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-vase-peony.svg", desc: "Bình hoa tĩnh vật cân đối với đóa mẫu đơn nở đầy." },
    { id: "medium-cactus", title: "Chậu xương rồng sa mạc", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-cactus.svg", desc: "Cây xương rồng có hoa nở trên đỉnh đặt trong chậu đất nung." },
    { id: "medium-moon-festival", title: "Trăng rằm & đèn kéo quân", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-moon-festival.svg", desc: "Bầu trời trung thu rạng rỡ ánh trăng tròn và mây lượn." },
    { id: "medium-coral-reef", title: "Rạn san hô cá nhiệt đới", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/medium-coral-reef.svg", desc: "Đàn cá bơi giữa hai khóm san hô đối xứng." },
    { id: "mandala-lotus", title: "Mandala Hoa Sen 24 cánh", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-lotus.svg", desc: "Bố cục hoa sen nhiều lớp đồng tâm chuẩn nét vector sắc sảo." },
    { id: "mandala-sun", title: "Mandala Mặt Trời rực rỡ", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-sun.svg", desc: "36 tia nắng sắc nét kết hợp vòng kim cương trung tâm." },
    { id: "mandala-snowflake", title: "Mandala Bông Tuyết Hoàng Gia", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-snowflake.svg", desc: "Đối xứng 12 cánh pha lê tinh tế cho tông xanh lạnh." },
    { id: "mandala-royal", title: "Mandala Vương Miện Cổ Điển", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-royal.svg", desc: "32 cánh viền ngoài cùng họa tiết hoàng gia tinh xảo." },
    { id: "mandala-star", title: "Mandala Ngôi Sao 20 cánh", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-star.svg", desc: "Đa giác lồng ghép tạo chiều sâu quang học ấn tượng." },
    { id: "mandala-cosmos", title: "Mandala Ngân Hà", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-cosmos.svg", desc: "36 chấm sao bao quanh các tầng cánh thiên hà." },
    { id: "mandala-rose", title: "Mandala Hoa Hồng 28 cánh", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-rose.svg", desc: "Nhiều lớp cánh xếp xen kẽ mềm mại và dày đặc." },
    { id: "mandala-mosaic", title: "Mandala Khảm Kính Mosaic", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-mosaic.svg", desc: "Mạng lưới 24 nan đồng tâm kiểu cửa kính màu châu Âu." },
    { id: "mandala-ocean", title: "Mandala Sóng Đại Dương", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-ocean.svg", desc: "Họa tiết vảy cá và hình thoi đối xứng nhiều lớp." },
    { id: "mandala-persian", title: "Mandala Thảm Ba Tư", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-persian.svg", desc: "Hoa văn hình học phương Đông tinh tế." },
    { id: "mandala-phoenix", title: "Mandala Lông Phượng", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-phoenix.svg", desc: "Đường tia và cánh nhọn vươn tỏa đầy nội lực." },
    { id: "mandala-gothic", title: "Mandala Cửa Kính Gothic", level: "medium", levelLabel: "Bình thường", src: "assets/coloring/hard-mandala-gothic.svg", desc: "Cấu trúc hoa hồng Gothic cổ điển cực nét khi zoom 400%." },

    // ===== 25 MẪU KHÓ (ưu tiên cảnh đại dương, động vật & kính màu phức tạp) =====
    { id: "hard-ocean-friends", title: "Đại dương kỳ diệu", level: "hard", levelLabel: "Khó", src: "assets/coloring/medium-ocean-friends.jpg", desc: "Cá voi, bạch tuộc, rùa biển và rạn san hô đầy hoa văn tinh xảo." },
    { id: "hard-peacock", title: "Chim công xòe đuôi trên cành hoa", level: "hard", levelLabel: "Khó", src: "assets/coloring/medium-peacock-ai.jpg", desc: "Chú chim công đội mào với bộ lông đuôi mắt công rực rỡ đậu giữa hoa lá." },
    { id: "hard-ocean-turtle-ai", title: "Rùa biển & rạn san hô sâu", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-turtle-ai.jpg", desc: "Bức toàn cảnh đại dương tuyệt đẹp với san hô não, tảo biển và đàn cá." },
    { id: "hard-ocean-jelly-seahorse", title: "Sứa & cá ngựa dưới đáy biển", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-jelly-seahorse.jpg", desc: "Ba chú sứa lộng lẫy cùng đôi cá ngựa và vỏ ốc xoắn tinh xảo." },
    { id: "hard-ocean-ship-ai", title: "Tàu đắm kho báu & bạch tuộc", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-ship-ai.jpg", desc: "Con tàu gỗ cổ chìm sâu bên rương kho báu ngọc trai và bạch tuộc lớn." },
    { id: "hard-ocean-whale-ai", title: "Cá voi & hải đăng giữa sóng lớn", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-whale-ai.jpg", desc: "Cá voi lưng gù và đàn cá heo tung mình qua con sóng cuộn trắng." },
    { id: "hard-ocean-wave-reef", title: "Cá voi vượt sóng kiểu Hokusai", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-wave-whale-ai.jpg", desc: "Đại dương cuộn sóng lớn, cá voi hoa văn và đàn cá chép rạn san hô cực khó." },
    { id: "hard-ocean-octopus-cave", title: "Bạch tuộc khổng lồ trong hang san hô", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-octopus-cave-ai.jpg", desc: "Xúc tu uốn lượn chi tiết giữa rừng tảo sâu, sao biển và rạn san hô dày." },
    { id: "hard-ocean-dolphins", title: "Đôi cá heo nhảy qua sóng biển", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-dolphins-ai.jpg", desc: "Hai chú cá heo hoa văn tung mình dưới ánh mặt trời rực rỡ và sóng cuộn." },
    { id: "hard-ocean-jelly-swarm", title: "Thánh địa sứa biển sâu", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-jelly-swarm-ai.jpg", desc: "Năm chú sứa ren tinh xảo với xúc tu dải lụa đan xen tảo và ốc xoắn." },
    { id: "hard-ocean-manta", title: "Cá đuối Manta Zentangle", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-ocean-manta-ai.jpg", desc: "Sải cánh cá đuối phủ họa tiết hình học & hoa văn lướt trên vườn san hô." },
    { id: "hard-dog-garden", title: "Chú chó đội mũ rơm bên xe hoa", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-dog-garden.jpg", desc: "Tranh phong cảnh sân vườn nhiều lớp lá, hoa và thớ gỗ tỉ mỉ." },
    { id: "hard-dog-mandala", title: "Chú chó Mandala Zentangle", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-dog-mandala.jpg", desc: "Hoa văn đối xứng nhỏ mịn — tuyệt vời để rèn phối màu tương phản." },
    { id: "hard-whale-mandala", title: "Cá voi Mandala & sóng lượn", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-whale-mandala.jpg", desc: "Bức Mandala đại dương công phu với hàng trăm mảng hoa văn tinh xảo." },
    { id: "hard-scene-stained-lighthouse", title: "Hải đăng kính màu & sóng bão", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-stained-lighthouse.svg", desc: "Bầu trời kính màu đa giác, tia sáng hải đăng và sóng biển nhiều tầng." },
    { id: "hard-scene-coral-castle", title: "Lâu đài san hô dưới đáy biển", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-coral-castle.svg", desc: "Cung điện dưới biển với tháp nhọn, vảy cát và rừng tảo hai bên." },
    { id: "hard-scene-koi-mosaic", title: "Đàn cá chép vượt thác nước", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-koi-mosaic.svg", desc: "Đôi cá chép bơi ngược thác cuộn trên nền vảy nước khảm dày đặc." },
    { id: "hard-scene-owl-forest", title: "Cú mèo đêm trăng rừng cổ thụ", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-owl-forest.svg", desc: "Bức tranh đa giác ánh trăng cùng chú cú mèo lông vảy tỉ mỉ." },
    { id: "hard-scene-butterfly-mosaic", title: "Bướm chúa kính màu", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-butterfly-mosaic.svg", desc: "Đôi cánh bướm lớn đặt trên nền kính màu hàng trăm mảnh tam giác." },
    { id: "hard-scene-dragonfly-pond", title: "Chuồn chuồn & hồ súng đêm", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-dragonfly-pond.svg", desc: "Đôi cánh chuồn chuồn chia nan sắc nét trên nền mặt hồ gợn vảy." },
    { id: "hard-scene-sailboat-storm", title: "Thuyền buồm cổ giữa biển đêm", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-sailboat-storm.svg", desc: "Con tàu ba cột buồm vượt chín tầng sóng dưới ánh trăng tỏa tia." },
    { id: "hard-scene-fox-pine", title: "Cáo rừng đa giác Low-Poly", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-fox-pine.svg", desc: "Gương mặt cáo hình học sắc nét nổi bật trên nền rừng kính màu." },
    { id: "hard-scene-phoenix-flames", title: "Phượng hoàng tung cánh tỏa tia", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-phoenix-flames.svg", desc: "Sải cánh phượng hoàng rộng mở trên nền tia nắng 28 cánh." },
    { id: "hard-scene-cat-window", title: "Mèo bên cửa sổ kính màu", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-cat-window.svg", desc: "Chú mèo cuộn tròn bên bậu cửa sổ ô lưới và ánh trăng đêm." },
    { id: "hard-scene-geometric-whale", title: "Cá voi đa giác ánh sáng", level: "hard", levelLabel: "Khó", src: "assets/coloring/hard-scene-geometric-whale.svg", desc: "Cá voi chia mảng tam giác Low-Poly trên nền đại dương kính màu." }
  ];

  const PALETTES = [
    { name: "Cổ điển", colors: ["#1C1917", "#FFFFFF", "#B91C1C", "#EA580C", "#EAB308", "#16A34A", "#0284C7", "#4F46E5", "#9333EA", "#EC4899"] },
    { name: "Biển xanh", colors: ["#0C4A6E", "#0369A1", "#0EA5E9", "#38BDF8", "#7DD3FC", "#0D9488", "#2DD4BF", "#99F6E4", "#F59E0B", "#FB7185"] },
    { name: "Hoàng hôn", colors: ["#7F1D1D", "#DC2626", "#F97316", "#FB923C", "#FACC15", "#FEF08A", "#9D174D", "#E879F9", "#4338CA", "#1E1B4B"] },
    { name: "Pastel", colors: ["#FBCFE8", "#FECDD3", "#FED7AA", "#FEF08A", "#BBF7D0", "#A5F3FC", "#BFDBFE", "#DDD6FE", "#E7E5E4", "#78716C"] }
  ];

  let activeLevel = "all";
  let currentTemplate = null;
  let activeTool = "fill";
  let currentColor = "#2B6CB0";
  let brushSize = 18;
  let brushOpacity = 1;
  let recentColors = ["#2B6CB0", "#EA580C", "#EAB308", "#16A34A", "#EC4899", "#7C3AED"];
  let drawing = false;
  let lastPt = null;
  let undoStack = [];
  let redoStack = [];
  let lineBarrier = null; // Uint8Array: 1 = nét đen (chặn đổ màu)
  let activePaletteIdx = 0;

  const galleryView = document.getElementById("cl-gallery-view");
  const studioView = document.getElementById("cl-studio-view");
  const grid = document.getElementById("cl-template-grid");
  const colorCanvas = document.getElementById("cl-color-canvas");
  const lineCanvas = document.getElementById("cl-line-canvas");
  const colorCtx = colorCanvas.getContext("2d", { willReadFrequently: true });
  const lineCtx = lineCanvas.getContext("2d", { willReadFrequently: true });
  const stackEl = document.getElementById("cl-canvas-stack");
  const colorPicker = document.getElementById("cl-color-picker");
  const colorHex = document.getElementById("cl-color-hex");
  const sizeSlider = document.getElementById("cl-brush-size");
  const sizeVal = document.getElementById("cl-brush-size-val");
  const opacitySlider = document.getElementById("cl-brush-opacity");
  const opacityVal = document.getElementById("cl-brush-opacity-val");
  const zoomSelect = document.getElementById("cl-zoom-select");

  function renderTemplates() {
    if (!grid) return;
    const list = activeLevel === "all" ? TEMPLATES : TEMPLATES.filter((t) => t.level === activeLevel);
    grid.innerHTML = list.map((t) => `
      <article class="cl-card card">
        <div class="cl-card-thumb">
          <img src="${t.src}" alt="${t.title}" loading="lazy">
          <span class="cl-level-badge is-${t.level}">${t.levelLabel}</span>
        </div>
        <div class="cl-card-body">
          <h3>${t.title}</h3>
          <p>${t.desc}</p>
          <button class="btn btn-primary btn-sm cl-open-btn" type="button" data-open-template="${t.id}">Tô ngay →</button>
        </div>
      </article>
    `).join("");

    grid.querySelectorAll("[data-open-template]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = TEMPLATES.find((x) => x.id === btn.getAttribute("data-open-template"));
        if (found) openTemplate(found);
      });
    });
  }

  function renderPaletteBar() {
    const bar = document.getElementById("cl-palette-bar");
    if (!bar) return;
    const tabsHtml = PALETTES.map((p, i) => `
      <button class="cl-pal-tab${i === activePaletteIdx ? " is-active" : ""}" type="button" data-pal-idx="${i}">${p.name}</button>
    `).join("");
    const swatchesHtml = PALETTES[activePaletteIdx].colors.map((hex) => `
      <button class="cl-swatch${hex.toLowerCase() === currentColor.toLowerCase() ? " is-active" : ""}" type="button" data-swatch="${hex}" style="background:${hex}" title="${hex}" aria-label="Chọn màu ${hex}"></button>
    `).join("");
    bar.innerHTML = `<div class="cl-pal-tabs">${tabsHtml}</div><div class="cl-swatch-row">${swatchesHtml}</div>`;

    bar.querySelectorAll("[data-pal-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activePaletteIdx = Number(btn.getAttribute("data-pal-idx")) || 0;
        renderPaletteBar();
      });
    });
    bar.querySelectorAll("[data-swatch]").forEach((btn) => {
      btn.addEventListener("click", () => setColor(btn.getAttribute("data-swatch")));
    });
  }

  function renderRecentColors() {
    const wrap = document.getElementById("cl-recent-colors");
    if (!wrap) return;
    wrap.innerHTML = recentColors.map((hex) => `
      <button class="sv-swatch-mini" type="button" data-recent="${hex}" style="background:${hex}" title="${hex}" aria-label="Màu gần đây ${hex}"></button>
    `).join("");
    wrap.querySelectorAll("[data-recent]").forEach((btn) => {
      btn.addEventListener("click", () => setColor(btn.getAttribute("data-recent")));
    });
  }

  function setColor(hex) {
    if (!hex) return;
    currentColor = hex.toUpperCase();
    if (colorPicker) colorPicker.value = currentColor;
    if (colorHex) colorHex.textContent = currentColor;
    recentColors = [currentColor, ...recentColors.filter((c) => c !== currentColor)].slice(0, 7);
    renderRecentColors();
    renderPaletteBar();
    updateCursorStyle();
  }

  // Con trỏ chuột hình tròn nhỏ khi di chuyển trên khung tô màu
  const cursorEl = document.createElement("div");
  cursorEl.className = "cl-cursor";
  cursorEl.setAttribute("aria-hidden", "true");
  document.body.appendChild(cursorEl);

  function updateCursorStyle() {
    const isBrushLike = activeTool === "brush" || activeTool === "marker" || activeTool === "eraser";
    if (isBrushLike) {
      const rect = colorCanvas.getBoundingClientRect();
      const scale = rect.width ? (rect.width / (colorCanvas.width || 1)) : 1;
      const d = Math.max(6, Math.min(72, Math.round(brushSize * scale)));
      cursorEl.style.width = d + "px";
      cursorEl.style.height = d + "px";
    } else {
      cursorEl.style.width = "10px";
      cursorEl.style.height = "10px";
    }
    cursorEl.classList.toggle("is-eraser", activeTool === "eraser");
    if (activeTool === "eraser") {
      cursorEl.style.background = "rgba(255, 255, 255, 0.7)";
    } else {
      cursorEl.style.background = currentColor + "33";
    }
  }

  function setTool(tool) {
    activeTool = tool;
    document.querySelectorAll("[data-cl-tool]").forEach((btn) => {
      const on = btn.getAttribute("data-cl-tool") === tool;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    colorCanvas.style.cursor = "none";
    updateCursorStyle();
  }

  colorCanvas.addEventListener("pointerenter", (e) => {
    updateCursorStyle();
    cursorEl.style.left = e.clientX + "px";
    cursorEl.style.top = e.clientY + "px";
    cursorEl.classList.add("is-visible");
  });
  colorCanvas.addEventListener("pointermove", (e) => {
    cursorEl.style.left = e.clientX + "px";
    cursorEl.style.top = e.clientY + "px";
    cursorEl.classList.add("is-visible");
  });
  colorCanvas.addEventListener("pointerleave", () => {
    cursorEl.classList.remove("is-visible");
  });

  function saveSnapshot() {
    try {
      undoStack.push(colorCtx.getImageData(0, 0, colorCanvas.width, colorCanvas.height));
      if (undoStack.length > 22) undoStack.shift();
      redoStack = [];
    } catch (e) {}
  }

  function doUndo() {
    if (undoStack.length <= 1) return;
    redoStack.push(undoStack.pop());
    colorCtx.putImageData(undoStack[undoStack.length - 1], 0, 0);
  }

  function doRedo() {
    if (redoStack.length === 0) return;
    const snap = redoStack.pop();
    undoStack.push(snap);
    colorCtx.putImageData(snap, 0, 0);
  }

  function applyCrispLineArt() {
    const w = lineCanvas.width;
    const h = lineCanvas.height;
    const imgData = lineCtx.getImageData(0, 0, w, h);
    const d = imgData.data;
    // Khử mờ JPEG: vùng xám nhạt -> trắng tinh #FFFFFF, nét xám đậm -> đen sắc nét #111111
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      let v;
      if (lum >= 216) v = 255;
      else if (lum <= 145) v = 17;
      else v = Math.round(17 + ((lum - 145) / (216 - 145)) * (255 - 17));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    lineCtx.putImageData(imgData, 0, 0);
  }

  function buildLineBarrier() {
    const w = lineCanvas.width;
    const h = lineCanvas.height;
    const img = lineCtx.getImageData(0, 0, w, h).data;
    lineBarrier = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const r = img[i * 4];
      const g = img[i * 4 + 1];
      const b = img[i * 4 + 2];
      const a = img[i * 4 + 3];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lineBarrier[i] = (a > 80 && lum < 175) ? 1 : 0;
    }
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const n = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function floodFill(startX, startY) {
    const w = colorCanvas.width;
    const h = colorCanvas.height;
    const sx = Math.floor(startX);
    const sy = Math.floor(startY);
    if (sx < 0 || sx >= w || sy < 0 || sy >= h) return;
    if (lineBarrier && lineBarrier[sy * w + sx] === 1) return;

    const imgData = colorCtx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const startIdx = (sy * w + sx) * 4;
    const tr = data[startIdx];
    const tg = data[startIdx + 1];
    const tb = data[startIdx + 2];
    const [fr, fg, fb] = hexToRgb(currentColor);
    const fa = Math.round(brushOpacity * 255);

    // Nếu vùng đã có cùng màu thì bỏ qua
    if (Math.abs(tr - fr) < 4 && Math.abs(tg - fg) < 4 && Math.abs(tb - fb) < 4 && data[startIdx + 3] === fa) return;

    const visited = new Uint8Array(w * h);
    const stack = [sx + sy * w];
    visited[sx + sy * w] = 1;
    const tol = 34;

    while (stack.length > 0) {
      const pos = stack.pop();
      const x = pos % w;
      const y = (pos - x) / w;
      const p4 = pos * 4;
      data[p4] = fr;
      data[p4 + 1] = fg;
      data[p4 + 2] = fb;
      data[p4 + 3] = fa;

      const neighbors = [];
      if (x > 0) neighbors.push(pos - 1);
      if (x < w - 1) neighbors.push(pos + 1);
      if (y > 0) neighbors.push(pos - w);
      if (y < h - 1) neighbors.push(pos + w);

      for (let i = 0; i < neighbors.length; i++) {
        const npos = neighbors[i];
        if (visited[npos]) continue;
        if (lineBarrier && lineBarrier[npos] === 1) continue;
        const np4 = npos * 4;
        if (
          Math.abs(data[np4] - tr) <= tol &&
          Math.abs(data[np4 + 1] - tg) <= tol &&
          Math.abs(data[np4 + 2] - tb) <= tol
        ) {
          visited[npos] = 1;
          stack.push(npos);
        }
      }
    }

    // Mở rộng nhẹ 1px vào viền để triệt tiêu khe trắng li ti (giữ sắc nét nhờ lớp nét multiply phía trên)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (lineBarrier && lineBarrier[idx] === 1 && !visited[idx]) {
          if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
            const p4 = idx * 4;
            data[p4] = fr;
            data[p4 + 1] = fg;
            data[p4 + 2] = fb;
            data[p4 + 3] = fa;
          }
        }
      }
    }

    colorCtx.putImageData(imgData, 0, 0);
    saveSnapshot();
  }

  function openTemplate(tpl) {
    currentTemplate = tpl;
    document.getElementById("cl-current-title").textContent = tpl.title;
    const badge = document.getElementById("cl-current-level");
    badge.textContent = tpl.levelLabel;
    badge.className = "cl-level-badge is-" + tpl.level;

    galleryView.hidden = true;
    studioView.hidden = false;

    const img = new Image();
    img.onload = () => {
      const maxW = 900;
      const maxH = 740;
      const ratio = Math.min(maxW / img.width, maxH / img.height);
      const cw = Math.round(img.width * ratio);
      const ch = Math.round(img.height * ratio);
      colorCanvas.width = cw;
      colorCanvas.height = ch;
      lineCanvas.width = cw;
      lineCanvas.height = ch;

      colorCtx.fillStyle = "#FFFFFF";
      colorCtx.fillRect(0, 0, cw, ch);
      lineCtx.fillStyle = "#FFFFFF";
      lineCtx.fillRect(0, 0, cw, ch);
      lineCtx.drawImage(img, 0, 0, cw, ch);

      if (!/\.svg(\?|$)/i.test(tpl.src)) {
        applyCrispLineArt();
      }
      buildLineBarrier();
      undoStack = [];
      redoStack = [];
      saveSnapshot();
      applyZoom();
    };
    img.onerror = () => {
      if (typeof showToast === "function") showToast("Không tải được ảnh mẫu tranh.", "error");
    };
    img.src = tpl.src;
  }

  function getCanvasPos(e) {
    const rect = colorCanvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (colorCanvas.width / rect.width),
      y: (e.clientY - rect.top) * (colorCanvas.height / rect.height)
    };
  }

  function drawStroke(from, to) {
    colorCtx.save();
    colorCtx.lineCap = "round";
    colorCtx.lineJoin = "round";
    colorCtx.lineWidth = brushSize;
    if (activeTool === "eraser") {
      colorCtx.strokeStyle = "#FFFFFF";
      colorCtx.globalAlpha = 1;
    } else if (activeTool === "marker") {
      colorCtx.strokeStyle = currentColor;
      colorCtx.globalAlpha = Math.min(0.45, brushOpacity);
    } else {
      colorCtx.strokeStyle = currentColor;
      colorCtx.globalAlpha = brushOpacity;
    }
    colorCtx.beginPath();
    colorCtx.moveTo(from.x, from.y);
    colorCtx.lineTo(to.x, to.y);
    colorCtx.stroke();
    colorCtx.restore();
  }

  function pickColor(x, y) {
    const px = colorCtx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    const hex = "#" + [px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, "0")).join("");
    setColor(hex);
    setTool("fill");
    if (typeof showToast === "function") showToast("Đã hút màu " + hex.toUpperCase(), "info");
  }

  let zoomLevel = 1;

  function applyZoom(value) {
    if (typeof value === "number" && !Number.isNaN(value)) {
      zoomLevel = Math.max(0.5, Math.min(4, Math.round(value * 100) / 100));
    } else {
      zoomLevel = Number(zoomSelect ? zoomSelect.value : 1) || 1;
    }
    if (stackEl) {
      stackEl.style.width = zoomLevel === 1 ? "min(100%, 820px)" : `${Math.round(820 * zoomLevel)}px`;
    }
    if (zoomSelect) {
      const targetStr = String(zoomLevel);
      const exactOpt = Array.from(zoomSelect.options).find((o) => Number(o.value) === zoomLevel);
      if (exactOpt) {
        zoomSelect.value = exactOpt.value;
      } else {
        // chọn mức gần nhất
        let best = zoomSelect.options[0];
        let bestDiff = Infinity;
        for (const o of zoomSelect.options) {
          const d = Math.abs(Number(o.value) - zoomLevel);
          if (d < bestDiff) { bestDiff = d; best = o; }
        }
        if (best) zoomSelect.value = best.value;
      }
    }
    updateCursorStyle();
  }

  // Lăn chuột để phóng to / thu nhỏ (mượt cả ở chế độ Toàn màn hình)
  const stageWrap = document.getElementById("cl-stage-wrap");
  if (stageWrap) {
    stageWrap.addEventListener("wheel", (e) => {
      if (studioView.hidden) return;
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.15 : -0.15;
      applyZoom(zoomLevel + step);
    }, { passive: false });
  }

  function downloadMergedPng() {
    if (!currentTemplate) return;
    const out = document.createElement("canvas");
    out.width = colorCanvas.width;
    out.height = colorCanvas.height;
    const octx = out.getContext("2d");
    octx.fillStyle = "#FFFFFF";
    octx.fillRect(0, 0, out.width, out.height);
    octx.drawImage(colorCanvas, 0, 0);
    octx.globalCompositeOperation = "multiply";
    octx.drawImage(lineCanvas, 0, 0);
    const link = document.createElement("a");
    link.download = `ArtCanvas-${currentTemplate.id}.png`;
    link.href = out.toDataURL("image/png");
    link.click();
    if (typeof showToast === "function") showToast("Đã tải tranh tô màu PNG!", "success");
  }

  // Gắn sự kiện cho bộ lọc và bàn tô màu
  colorCanvas.addEventListener("pointerdown", (e) => {
    const pos = getCanvasPos(e);
    if (activeTool === "fill") {
      floodFill(pos.x, pos.y);
      return;
    }
    if (activeTool === "eyedropper") {
      pickColor(pos.x, pos.y);
      return;
    }
    drawing = true;
    lastPt = pos;
    colorCanvas.setPointerCapture(e.pointerId);
    drawStroke(pos, pos);
  });

  colorCanvas.addEventListener("pointermove", (e) => {
    if (!drawing || !lastPt) return;
    const pos = getCanvasPos(e);
    drawStroke(lastPt, pos);
    lastPt = pos;
  });

  colorCanvas.addEventListener("pointerup", () => {
    if (!drawing) return;
    drawing = false;
    lastPt = null;
    saveSnapshot();
  });

  document.querySelectorAll("[data-cl-tool]").forEach((btn) => {
    btn.addEventListener("click", () => setTool(btn.getAttribute("data-cl-tool")));
  });

  document.querySelectorAll("[data-level]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeLevel = btn.getAttribute("data-level") || "all";
      document.querySelectorAll("[data-level]").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", String(on));
      });
      renderTemplates();
    });
  });

  if (colorPicker) colorPicker.addEventListener("input", () => setColor(colorPicker.value));
  if (sizeSlider) sizeSlider.addEventListener("input", () => { brushSize = Number(sizeSlider.value); sizeVal.textContent = brushSize + "px"; updateCursorStyle(); });
  if (opacitySlider) opacitySlider.addEventListener("input", () => { brushOpacity = Number(opacitySlider.value) / 100; opacityVal.textContent = opacitySlider.value + "%"; });
  if (zoomSelect) zoomSelect.addEventListener("change", () => applyZoom());

  document.getElementById("cl-undo-btn").addEventListener("click", doUndo);
  document.getElementById("cl-redo-btn").addEventListener("click", doRedo);
  document.getElementById("cl-clear-btn").addEventListener("click", () => {
    colorCtx.fillStyle = "#FFFFFF";
    colorCtx.fillRect(0, 0, colorCanvas.width, colorCanvas.height);
    saveSnapshot();
  });
  document.getElementById("cl-back-btn").addEventListener("click", () => {
    studioView.hidden = true;
    galleryView.hidden = false;
  });
  document.getElementById("cl-download-btn").addEventListener("click", downloadMergedPng);
  document.getElementById("cl-fullscreen-btn").addEventListener("click", () => {
    const ws = document.getElementById("cl-workspace");
    if (!document.fullscreenElement) ws.requestFullscreen?.();
    else document.exitFullscreen?.();
  });

  document.addEventListener("keydown", (e) => {
    if (studioView.hidden) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); doUndo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); doRedo(); }
    const k = e.key.toLowerCase();
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (k === "g") setTool("fill");
    if (k === "b") setTool("brush");
    if (k === "m") setTool("marker");
    if (k === "e") setTool("eraser");
    if (k === "i") setTool("eyedropper");
  });

  renderTemplates();
  renderPaletteBar();
  renderRecentColors();
  setTool("fill");
})();
