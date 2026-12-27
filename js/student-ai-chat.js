/* ============================================================
   ArtCanvas — js/student-ai-chat.js
   Cô Lucy - Giáo viên AI thông minh:
   • Hiểu tiếng Việt có dấu & không dấu, kết hợp nhiều ý trong 1 câu hỏi
   • Kết nối trực tiếp db.json (bài học, đề vẽ, tác phẩm, điểm, nhận xét, bộ cọ)
   • Ghi nhớ ngữ cảnh hội thoại (nói rõ hơn / ví dụ / lỗi thường gặp / quiz)
   • Hỗ trợ công thức pha màu theo cặp màu thực tế học sinh hỏi
   • Gợi ý câu hỏi tiếp theo động & tùy chọn kết nối Gemini API Key cá nhân
   ============================================================ */
"use strict";

(function () {
  var LUCY_CHAT_KEY = "artcanvas.lucyChat.v2";
  var LUCY_STATE_KEY = "artcanvas.lucyState.v2";
  var LUCY_CONFIG_KEY = "artcanvas.lucyConfig.v1";

  var lucyChatHistory = [];
  var lucyState = { lastTopic: null, activeQuiz: null };
  var lucyConfig = { apiKey: "", mode: "smart-local" };

  var ctx = {
    assignments: [],
    artworks: [],
    myArtworks: [],
    lessons: [],
    genres: [],
    brushPresets: [],
    reviews: [],
    loaded: false,
    apiOnline: false
  };

  var user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  var studentId = user && user.role === "student" && user.id != null ? user.id : 4;
  var studentName = user && user.hoTen ? getShortName(user.hoTen) : "em";
  var sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };

  function getShortName(fullName) {
    var parts = String(fullName || "").trim().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return "em";
    return parts.slice(-2).join(" ");
  }

  /* ---------- Chuẩn hóa tiếng Việt (có dấu & không dấu) ---------- */
  function norm(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/đ/g, "d")
      .replace(/Đ/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s\/\-\+]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokenize(str) {
    var stop = {
      la: 1, gi: 1, co: 1, em: 1, oi: 1, cho: 1, voi: 1, cua: 1, va: 1,
      thi: 1, ma: 1, nhu: 1, the: 1, nao: 1, duoc: 1, khong: 1, trong: 1,
      nay: 1, do: 1, minh: 1, toi: 1, ban: 1, hay: 1, mot: 1, cac: 1,
      nhung: 1, de: 1, lam: 1, sao: 1, biet: 1, muon: 1, can: 1, xem: 1,
      chi: 1, giup: 1, hoi: 1, ve: 1, cach: 1, bai: 1, cai: 1
    };
    return norm(str)
      .split(/\s+/)
      .filter(function (t) { return t.length >= 2 && !stop[t]; });
  }

  /* ---------- Kho tri thức Mỹ thuật & Sư phạm (hỗ trợ Follow-up) ---------- */
  var KNOWLEDGE = [
    {
      id: "rule-of-thirds",
      title: "Quy tắc một phần ba (3×3)",
      keywords: ["1/3", "mot phan ba", "rule of thirds", "luoi 3x3", "diem manh", "power point", "giao diem", "chia ba"],
      answer:
        "**Quy tắc một phần ba (3×3)** giúp bố cục tự nhiên và hút mắt hơn đặt ở chính giữa:\n" +
        "• Chia khung tranh thành 9 ô bằng nhau bằng 2 đường dọc & 2 đường ngang.\n" +
        "• Đặt chủ thể chính tại **1 trong 4 giao điểm** (điểm mạnh).\n" +
        "• Đặt **đường chân trời** ở vạch ngang 1/3 trên (nếu muốn nhấn mặt đất/mặt bàn) hoặc 1/3 dưới (nếu muốn nhấn bầu trời).",
      detail:
        "Điểm nâng cao của bố cục 1/3 là **khoảng thở (Lead Room)**: khi vẽ vật thể có hướng nhìn/chuyển động (bình hoa nghiêng, con thuyền, chân dung quay mặt), hãy đặt chủ thể ở một điểm mạnh và chừa vùng trống rộng hơn phía trước hướng nhìn đó. Nhờ vậy bức tranh có nhịp điệu và không bị bí.",
      example:
        "Ví dụ thực hành ngay trong **Xưởng vẽ Canvas**: bật nút **Lưới 1/3**, vẽ mặt trời hoặc bình gốm nằm đúng giao điểm phải-trên, đường chân trời ở vạch 1/3 dưới, rồi thêm 1 chi tiết phụ nhỏ (như chiếc lá, hòn đá hoặc đám mây) ở góc trái-dưới để cân bằng khối lượng thị giác.",
      mistakes:
        "Lỗi thường gặp:\n• Đặt chủ thể chính giữa 50/50 khiến tranh tĩnh và bị chia đôi.\n• Đẩy vật thể sát mép khung làm mất khoảng thở.\n• Đường chân trời nghiêng hoặc cắt đúng giữa mặt chủ thể.",
      followUps: [
        "Cho ví dụ quy tắc 1/3",
        "Lỗi thường gặp bố cục 1/3",
        "Tỉ lệ vàng là gì?",
        "Đố em 1 câu về bố cục"
      ]
    },
    {
      id: "golden-ratio",
      title: "Tỉ lệ vàng & Bố cục xoắn ốc",
      keywords: ["ti le vang", "ty le vang", "golden ratio", "fibonacci", "xoan oc"],
      answer:
        "**Tỉ lệ vàng (≈ 1 : 1.618)** là cách chia khung tạo cảm giác hài hòa cổ điển:\n" +
        "• Chia khung tranh thành tỷ lệ khoảng 38% – 62% theo cả chiều ngang và dọc.\n" +
        "• Điểm xoắn ốc (gần tương tự điểm mạnh 1/3 nhưng lùi nhẹ vào trong) là nơi đặt tiêu điểm chính.\n" +
        "• Đường xoắn ốc Fibonacci giúp dẫn mắt người xem vòng quanh tranh rồi tụ lại ở chủ thể.",
      detail:
        "Trong tranh tĩnh vật và phong cảnh, em có thể áp dụng tỉ lệ vàng cho **độ lớn mảng**: 1 cụm vật thể chính chiếm khoảng 62% năng lượng thị giác, cụm phụ chiếm 38%. Đừng làm 2 vật thể to bằng hệt nhau vì mắt sẽ bị phân vân.",
      example:
        "Thử vẽ một con đường cong hoặc dải sóng biển ôm theo hình chữ C/S dẫn từ góc dưới phải vòng lên ngọn hải đăng đặt gần tâm xoắn ốc.",
      mistakes:
        "Lỗi thường gặp là cố gò khung xoắn ốc cứng nhắc trong khi chủ thể không có đường cong tự nhiên.",
      followUps: [
        "So sánh tỉ lệ vàng và 1/3",
        "Đường dẫn mắt là gì?",
        "Đố em 1 câu về bố cục"
      ]
    },
    {
      id: "leading-lines",
      title: "Đường dẫn mắt & Cân bằng bố cục",
      keywords: ["duong dan mat", "leading line", "can bang", "doi xung", "bat doi xung", "khoang tho", "negative space", "bo cuc"],
      answer:
        "**3 công cụ bố cục quan trọng nhất** ngoài quy tắc 1/3:\n" +
        "• **Đường dẫn mắt:** con đường, hàng cây, dòng sông, ánh sáng xiên dẫn ánh nhìn thẳng về chủ thể.\n" +
        "• **Cân bằng bất đối xứng:** 1 vật nhỏ đậm màu có thể cân bằng với 1 mảng lớn nhạt màu ở phía đối diện.\n" +
        "• **Khoảng thở (Negative Space):** chừa vùng nền thoáng quanh chủ thể để tranh có điểm nghỉ cho mắt.",
      detail:
        "**Bố cục đối xứng** hợp khi muốn nhấn sự trang nghiêm, kiến trúc cổ hoặc phản chiếu mặt nước. Còn **bất đối xứng** mang lại cảm giác sinh động, tự nhiên — rất hợp với phong cảnh, tĩnh vật hiện đại.",
      example:
        "Nếu em vẽ tĩnh vật bình gốm cao ở bên phải, hãy thêm 2 quả táo nhỏ nằm ngang ở phía trái thấp hơn để tạo thành **bố cục tam giác** vững chắc.",
      mistakes:
        "Tránh để các đường dẫn mắt chạy tuột ra khỏi góc khung tranh mà không dừng lại ở chủ thể chính.",
      followUps: [
        "Quy tắc 1/3 là gì?",
        "Cho ví dụ đường dẫn mắt",
        "Tỉ lệ vàng là gì?"
      ]
    },
    {
      id: "perspective-1pt",
      title: "Phối cảnh 1 điểm tụ",
      keywords: ["phoi canh 1 diem tu", "1 diem tu", "mot diem tu", "one point", "phoi canh", "chieu sau", "duong chan troi", "horizon", "diem tu", "3d"],
      answer:
        "**Phối cảnh 1 điểm tụ** tạo chiều sâu khi em nhìn thẳng vào hành lang, con đường hoặc căn phòng:\n" +
        "1. Kẻ **đường chân trời** ngang tầm mắt (tránh cắt giữa 50/50).\n" +
        "2. Chấm **1 điểm tụ (VP)** trên đường đó.\n" +
        "3. Mọi cạnh chạy sâu vào trong (mép đường, mái nhà, gạch lát, hàng cây) đều kéo **hội tụ về VP**.\n" +
        "4. Mặt chính diện giữ thẳng đứng và nằm ngang hoàn toàn.",
      detail:
        "Nguyên tắc vàng khi tạo chiều sâu: vật càng xa điểm tụ thì **càng nhỏ, càng sát nhau, càng nhạt màu và ít chi tiết hơn**. Nếu giữ nguyên độ đậm của hàng cây phía xa như phía gần, tranh sẽ bị phẳng ngay.",
      example:
        "Trong **Xưởng vẽ Canvas**, em bật **lưới phối cảnh** (nếu có) hoặc tự kẻ 1 đường ngang 1/3 dưới, chấm 1 điểm ở giữa, kéo 2 tia chéo tạo con đường chữ V ngược và vẽ 2 hàng cây nhỏ dần khi đi sâu về tâm.",
      mistakes:
        "Lỗi phổ biến:\n• Đặt nhiều hơn 1 điểm tụ cho cùng 1 vật nhìn chính diện.\n• Vẽ cột điện/tường nhà bị nghiêng thay vì thẳng đứng 90°.\n• Quên giảm độ tương phản ở hậu cảnh.",
      followUps: [
        "Phối cảnh 2 điểm tụ khác gì?",
        "Phối cảnh không khí là gì?",
        "Lỗi thường gặp phối cảnh",
        "Đố em 1 câu về phối cảnh"
      ]
    },
    {
      id: "perspective-2pt",
      title: "Phối cảnh 2 điểm tụ",
      keywords: ["phoi canh 2 diem tu", "2 diem tu", "hai diem tu", "two point", "goc nha", "3 diem tu", "ba diem tu"],
      answer:
        "**Phối cảnh 2 điểm tụ** dùng khi nhìn vào **góc cạnh** của tòa nhà, hộp quà hoặc đồ vật đặt chéo:\n" +
        "1. Kẻ **đường chân trời** ngang tầm mắt.\n" +
        "2. Đặt **2 điểm tụ (VP1 trái, VP2 phải)** thật xa nhau trên đường chân trời (có thể nằm ngoài mép giấy).\n" +
        "3. Vẽ cạnh đứng gần mắt nhất trước; các cạnh ngang mặt trái kéo về VP1, mặt phải kéo về VP2.\n" +
        "• Còn **3 điểm tụ** thêm 1 điểm tụ trên cao (nhìn ngước) hoặc dưới thấp (nhìn từ đỉnh xuống).",
      detail:
        "Mẹo để khối hộp không bị méo kiểu ống kính mắt cá: luôn đặt **2 điểm tụ cách xa nhau** và giữ vật thể nằm gọn trong vùng tam giác giữa 2 điểm tụ đó.",
      example:
        "Thử vẽ một khối lập phương nằm dưới đường chân trời: em sẽ thấy cả mặt trên lẫn 2 mặt bên trái–phải. Mặt đón sáng để nhạt, mặt khuất sáng tô đậm hơn để nổi khối ngay lập tức.",
      mistakes:
        "Lỗi thường gặp là đặt VP1 và VP2 quá gần nhau khiến cạnh nhà bị dốc đứng, trông như đang bị kéo dãn.",
      followUps: [
        "Phối cảnh 1 điểm tụ là gì?",
        "Cách đánh bóng tạo khối",
        "Phối cảnh không khí là gì?"
      ]
    },
    {
      id: "atmospheric-perspective",
      title: "Phối cảnh không khí (Xa mờ gần rõ)",
      keywords: ["phoi canh khong khi", "aerial", "atmospheric", "xa mo gan ro", "lop nui", "hau canh", "tien canh", "trung canh"],
      answer:
        "**Phối cảnh không khí** giúp tranh phong cảnh có chiều sâu cực nhanh mà không cần kẻ nhiều đường:\n" +
        "• **Tiền cảnh (gần):** nét sắc, tương phản mạnh, màu đậm và ấm hơn.\n" +
        "• **Trung cảnh:** chi tiết vừa phải, độ bão hòa giảm nhẹ.\n" +
        "• **Hậu cảnh (xa):** mờ dần, tương phản thấp, ngả nhẹ sang màu bầu trời (thường là xanh lam/tím nhạt).",
      detail:
        "Không khí thực tế luôn có hơi nước và bụi mịn làm tán xạ ánh sáng, nên dãy núi thứ 3 lúc nào cũng sáng và xanh hơn dãy núi thứ 1. Áp dụng 3 lớp giá trị đậm–vừa–nhạt là bức phong cảnh sâu hẳn lên.",
      example:
        "Em thử vẽ 3 dãy núi chồng lên nhau: dãy xa nhất pha 60% màu nền trời, dãy giữa pha 30%, dãy gần nhất giữ nguyên xanh rêu đậm và vẽ thêm bụi cây sắc nét.",
      mistakes:
        "Đừng dùng màu đen nguyên chất để tô bóng cây hay đá ở tận hậu cảnh — nó sẽ kéo ngọn núi xa nhảy ra ngay trước mắt.",
      followUps: [
        "Cách vẽ bầu trời & hoàng hôn",
        "Cách vẽ phong cảnh đẹp",
        "Phối cảnh 1 điểm tụ"
      ]
    },
    {
      id: "color-603010",
      title: "Quy tắc phối màu 60–30–10",
      keywords: ["60-30-10", "60 30 10", "ty le mau", "ti le mau", "phoi mau hai hoa", "phoi mau", "bang mau"],
      answer:
        "**Quy tắc phối màu 60–30–10** là công thức an toàn nhất để tranh luôn hài hòa:\n" +
        "• **60% màu chủ đạo:** nền trời, mặt nước, tường hoặc phông nền dịu mắt.\n" +
        "• **30% màu phụ trợ:** mảng thân cây, đồ vật chính hoặc sắc độ tương đồng với màu chủ đạo.\n" +
        "• **10% màu nhấn:** đối diện trên vòng thuần sắc (tương phản) để hút mắt thẳng vào điểm nhấn.",
      detail:
        "Nếu 3 màu đều tươi và chiếm diện tích bằng nhau (33–33–33), bức tranh sẽ bị rối và 'ồn ào'. Hãy **giảm độ tươi (saturation)** ở mảng 60% để phần 10% màu nhấn thực sự tỏa sáng.",
      example:
        "Ví dụ phong cảnh biển: 60% xanh lam dịu (bầu trời/nước) + 30% cát be/xanh rêu nhạt + 10% cam đất ở cánh buồm hoặc ánh hoàng hôn.",
      mistakes:
        "Dùng quá 4–5 màu tươi ngang nhau trên cùng một tranh là lý do số 1 khiến tranh bị lộn xộn.",
      followUps: [
        "Màu tương phản bổ túc là gì?",
        "Màu nóng lạnh phối sao?",
        "Cách pha màu cơ bản",
        "Đố em 1 câu về màu sắc"
      ]
    },
    {
      id: "color-harmony",
      title: "Vòng thuần sắc & Hòa sắc tương phản / tương đồng",
      keywords: ["vong thuan sac", "vong tron mau", "color wheel", "tuong phan", "bo tuc", "tuong dong", "tam giac", "complementary", "analogous", "mau nong", "mau lanh", "nong lanh"],
      answer:
        "**Các kiểu hòa sắc kinh điển trên vòng tròn màu:**\n" +
        "• **Bổ túc (tương phản mạnh):** cặp màu đối diện nhau (Đỏ–Lục, Cam–Lam, Vàng–Tím) → rất nổi bật, dùng cho điểm nhấn.\n" +
        "• **Tương đồng (êm dịu):** 2–3 màu nằm sát nhau (Vàng–Cam–Đỏ hoặc Lam–Xanh ngọc–Lục) → dễ hòa quyện, giàu cảm xúc.\n" +
        "• **Nóng – Lạnh:** màu nóng (đỏ, cam, vàng) tiến lại gần; màu lạnh (lam, lục, tím) lùi ra xa tạo chiều sâu.",
      detail:
        "Bí quyết của họa sĩ chuyên nghiệp: **vùng sáng ấm → vùng bóng ngả lạnh** (và ngược lại). Ví dụ dưới nắng vàng ấm, bóng đổ của quả táo nên pha chút tím xanh thay vì chỉ tô xám đen!",
      example:
        "Với bức tranh có 60% nền xanh lam lạnh, chỉ cần 1 điểm hoa màu cam hoặc ánh đèn vàng ấm là bức tranh lập tức có hồn và nổi bật.",
      mistakes:
        "Đặt 2 màu bổ túc nguyên chất (100% tươi) sát cạnh nhau ở mảng lớn sẽ gây chói và mỏi mắt — hãy hạ bớt độ tươi của 1 bên.",
      followUps: [
        "Quy tắc phối màu 60-30-10",
        "Cách pha màu để giảm chói",
        "Đố em 1 câu về màu sắc"
      ]
    },
    {
      id: "color-mixing-general",
      title: "Nguyên lý pha màu cơ bản",
      keywords: ["pha mau", "mix mau", "tron mau", "cong thuc pha", "blend", "tint", "shade", "tone", "lam nhat", "lam toi", "giam choi"],
      answer:
        "**Công thức pha màu cơ bản từ 3 màu gốc (Đỏ, Vàng, Lam):**\n" +
        "• Đỏ + Vàng = **Cam**\n" +
        "• Lam + Vàng = **Xanh lục (lá)**\n" +
        "• Đỏ + Lam = **Tím**\n" +
        "• Thêm **Trắng** để màu sáng dịu (Tint), thêm **Đen** để đậm sâu (Shade), hoặc pha chút **màu bổ túc đối diện** để màu trầm tự nhiên không bị xỉn.",
      detail:
        "Khi pha màu thực tế (hoặc chọn màu trên bảng số), muốn tạo **bóng tối sống động**, đừng cộng thẳng màu đen. Ví dụ muốn làm tối màu vàng, hãy thêm chút cam + tím nâu; muốn làm tối xanh lá, thêm chút lam + đỏ trầm.",
      example:
        "Em có thể hỏi cô trực tiếp từng cặp màu cụ thể như: *\"pha đỏ với vàng ra màu gì\"*, *\"cách pha màu nâu\"*, hoặc *\"cách pha màu da người\"* nhé!",
      mistakes:
        "Pha quá nhiều màu cùng lúc (trên 3 màu gốc ngang tỉ lệ) sẽ nhanh chóng ra màu nâu bùn xỉn.",
      followUps: [
        "Cách pha màu da người?",
        "Cách pha màu nâu và xám?",
        "Cách phối màu 60-30-10"
      ]
    },
    {
      id: "shading-values",
      title: "Sắc độ, Ánh sáng & Đánh bóng tạo khối",
      keywords: ["danh bong", "sac do", "tao khoi", "anh sang", "bong do", "shading", "value", "tuong phan sang toi", "sang toi", "phan quang", "chiaroscuro"],
      answer:
        "**5 vùng sắc độ bắt buộc để vật thể nổi khối 3D:**\n" +
        "1. **Điểm sáng nhất (Highlight):** nơi ánh sáng chiếu trực tiếp.\n" +
        "2. **Sáng trung gian (Midtone):** màu gốc thật của vật thể.\n" +
        "3. **Ranh giới tối (Core Shadow):** dải tối đậm nhất nằm ngay mặt cong quay đi khỏi nguồn sáng.\n" +
        "4. **Ánh sáng phản quang (Reflected Light):** dải hơi sáng hắt ngược từ mặt bàn lên vùng tối.\n" +
        "5. **Bóng đổ (Cast Shadow):** đậm nhất ở ngay sát chân vật, mờ dần khi ra xa.",
      detail:
        "Mẹo kiểm tra sắc độ cực chuẩn: hãy **nheo mắt lại** khi nhìn tranh. Nếu toàn bộ vật thể và nền hòa lẫn thành 1 mảng xám đều nhau, nghĩa là em thiếu tương phản sáng – tối (Value Contrast).",
      example:
        "Với quả cầu trong Xưởng vẽ Canvas: dùng **Than chì 6B** hoặc **Cọ phun mịn** nhấn dải Core Shadow chạy cong theo thân cầu, chừa lại 1 chấm Highlight tròn và 1 viền phản quang nhỏ phía dưới.",
      mistakes:
        "Lỗi hay gặp nhất là tô mặt tối đậm hơn cả bóng đổ sát chân, hoặc quên ánh sáng phản quang khiến khối tròn bị phẳng lì.",
      followUps: [
        "Cách vẽ tĩnh vật đẹp",
        "Nên chọn bút nào để đánh bóng?",
        "Cách vẽ chân dung đúng tỉ lệ"
      ]
    },
    {
      id: "still-life",
      title: "Kỹ thuật vẽ tranh tĩnh vật",
      keywords: ["tinh vat", "binh hoa", "lo hoa", "hoa qua", "tao", "cam", "still life", "dung hinh khoi"],
      answer:
        "**Quy trình 4 bước vẽ tĩnh vật chuẩn:**\n" +
        "1. **Xác định bố cục & tỉ lệ:** nhóm vật chính (lớn) và vật phụ (vừa–nhỏ) thành hình tam giác, đặt lệch nhẹ về điểm mạnh 1/3.\n" +
        "2. **Dựng hình bằng khối cơ bản:** bình gốm = hình trụ + cầu; trái cây = hình cầu.\n" +
        "3. **Lên sắc độ tổng thể:** xác định rõ 1 nguồn sáng chính, tách mảng sáng – tối – bóng đổ.\n" +
        "4. **Hoàn thiện chất liệu:** gốm sứ bóng có Highlight sắc; vải thô/trái cây chuyển sắc mềm.",
      detail:
        "Khi sắp xếp tĩnh vật, hãy cho các vật **chồng lấn (overlap)** nhẹ lên nhau (một phần vật này che khuất vật kia) — chỉ cần thao tác nhỏ đó là không gian có chiều sâu ngay lập tức.",
      example:
        "Bình gốm xanh lam + chanh vàng + nền vải kem ấm là bộ 3 phối màu tương phản rất đẹp để luyện tĩnh vật.",
      mistakes:
        "Tránh xếp các đồ vật thẳng hàng ngang cách đều nhau như lính gác, vì bố cục sẽ cực kỳ đơn điệu.",
      followUps: [
        "Cách đánh bóng tạo khối",
        "Quy tắc phối màu 60-30-10",
        "Chọn bút vẽ tĩnh vật"
      ]
    },
    {
      id: "landscape",
      title: "Kỹ thuật vẽ phong cảnh, bầu trời & hoàng hôn",
      keywords: ["phong canh", "bau troi", "hoang hon", "binh minh", "dam may", "may", "cay", "nui", "bien", "mat nuoc", "landscape", "sky", "sunset"],
      answer:
        "**Bí quyết vẽ phong cảnh giàu cảm xúc:**\n" +
        "• **Chia 3 lớp rõ rệt:** Tiền cảnh đậm nét → Trung cảnh vừa → Hậu cảnh nhạt mờ.\n" +
        "• **Bầu trời:** màu chuyển mượt từ đậm hơn ở trên đỉnh xuống sáng nhạt dần sát đường chân trời.\n" +
        "• **Hoàng hôn:** chuyển từ Vàng sáng → Cam đào → Hồng tím nhạt → Lam sẫm (tránh pha trực tiếp Vàng + Lam qua đường thẳng vì sẽ bị xanh rêu bẩn!).\n" +
        "• **Mặt nước:** luôn tối/lặng hơn một chút so với bầu trời nó phản chiếu, thêm vài vệt gợn ngang mảnh.",
      detail:
        "Với **tán cây**, đừng vẽ từng chiếc lá! Hãy gom lá thành 3–4 khối lớn (mảng tối bên dưới/trong, mảng trung gian giữa, và vài chấm sáng ở đỉnh hứng nắng).",
      example:
        "Bật **Lưới 1/3** trên Canvas, đặt đường chân trời ở vạch dưới để tôn bầu trời hoàng hôn, dùng **Màu nước loang mềm** hoặc **Cọ phun mịn** chuyển sắc nền trước rồi mới chấm chi tiết.",
      mistakes:
        "Dùng nét viền đen cứng quanh mây và núi xa làm mất cảm giác mềm mại tự nhiên của phong cảnh.",
      followUps: [
        "Phối cảnh không khí là gì?",
        "Nên chọn bút nào vẽ bầu trời?",
        "Quy tắc 1/3 là gì?"
      ]
    },
    {
      id: "portrait",
      title: "Kỹ thuật vẽ chân dung & Tỉ lệ khuôn mặt",
      keywords: ["chan dung", "khuon mat", "mat", "mui", "mieng", "tai", "toc", "portrait", "ti le mat", "guong mat", "ve nguoi"],
      answer:
        "**Tỉ lệ chuẩn khuôn mặt nhìn chính diện (Loomis cơ bản):**\n" +
        "• **Mắt** nằm đúng đường **chính giữa** chiều cao toàn đầu (tính cả tóc/đỉnh sọ).\n" +
        "• Khoảng cách giữa **2 mắt** ≈ chiều rộng **1 con mắt**.\n" +
        "• **Đáy mũi** nằm giữa đường mắt và cằm.\n" +
        "• **Đường miệng** cách đáy mũi khoảng 1/3 đoạn từ mũi đến cằm.\n" +
        "• **Tai** kéo dài từ ngang lông mày xuống ngang đáy mũi.",
      detail:
        "Đừng vẽ đường viền mũi quá đậm! Hãy dựng mũi bằng **bóng đổ dưới chóp mũi và 2 bên sống mũi**. Phần **tóc** cũng vẽ theo từng lọn/mảng sáng–tối lớn, không ngồi vẽ từng sợi lẻ.",
      example:
        "Mẹo vẽ mắt có hồn: lòng trắng **không phải màu trắng tinh** (hơi ngả xám xanh nhẹ), luôn có bóng đổ nhẹ từ mi trên hắt xuống và 1–2 đốm sáng (catchlight) sắc nét trong tròng đen.",
      mistakes:
        "Lỗi phổ biến nhất là đặt mắt quá cao trên trán (quên mất phần hộp sọ phía trên cũng chiếm gần nửa đầu).",
      followUps: [
        "Cách pha màu da người?",
        "Cách đánh bóng tạo khối",
        "Nên chọn bút nào phác thảo?"
      ]
    },
    {
      id: "brushes-tools",
      title: "Chọn bút & công cụ trong Xưởng vẽ Canvas",
      keywords: ["but", "co", "mau nuoc", "chi", "son dau", "phan tien", "than chi", "net", "cong cu", "brush", "pen", "eraser", "tay", "undo"],
      answer:
        "**Gợi ý chọn bút chuẩn theo từng bước trong Xưởng vẽ Canvas:**\n" +
        "• **Phác thảo / dựng hình:** Chì 2B ký họa hoặc Bút mực kim (độ dày 2–4px).\n" +
        "• **Chuyển nền trời, mây, mặt nước:** Màu nước loang mềm, Phấn tiên mềm hoặc Cọ phun mịn.\n" +
        "• **Đánh bóng & tạo khối đậm:** Than chì 6B.\n" +
        "• **Tô mảng chắc / nhấn ánh sáng:** Cọ sơn dầu bản phẳng hoặc Bút lông thư pháp.\n" +
        "• **Sửa sai:** dùng Tẩy (Eraser) hoặc Hoàn tác (Undo) để chỉnh lại từng nét.",
      detail:
        "Hãy vẽ từ **mảng lớn, nhạt trước → chi tiết nhỏ, đậm sau**. Nếu bật lớp **Lưới 1/3** để căn bố cục, em yên tâm là khi **Xuất PNG** lưới hướng dẫn sẽ không dính vào ảnh tác phẩm.",
      example:
        "Với 1 bức phong cảnh đơn giản: Phác nét mảnh (Chì 2B) → Loang trời & núi (Màu nước / Cọ phun) → Nhấn tiền cảnh & lá cây (Cọ sơn dầu / Bút lông).",
      mistakes:
        "Dùng cọ mảnh li ti để tô cả phông nền lớn sẽ mất rất nhiều thời gian và dễ bị loang lổ không đều.",
      followUps: [
        "Quy tắc 1/3 là gì?",
        "Cách xuất PNG và nộp bài",
        "Cách tăng điểm bài vẽ"
      ]
    },
    {
      id: "submission-guide",
      title: "Cách lưu, xuất PNG & nộp bài trên ArtCanvas",
      keywords: ["xuat png", "luu anh", "nop bai", "tai xuong", "gui bai", "submission", "export"],
      answer:
        "**Quy trình nộp bài trên ArtCanvas chỉ 3 bước:**\n" +
        "1. Vẽ xong ở **Xưởng vẽ Canvas**, nhấn **Lưu vào Gallery** (có thể tải thêm bản **Xuất PNG**).\n" +
        "2. Đặt **tên tác phẩm** rõ nghĩa, chọn đúng **thể loại** (Bố cục / Màu sắc / Phối cảnh…).\n" +
        "3. Sang trang **Nộp bài & Chấm điểm**, chọn tác phẩm vừa lưu + đúng **đề vẽ đang mở**, rồi bấm **Nộp bài / Chấm điểm cùng Cô Lucy**.",
      detail:
        "Trước khi nộp, em nên kiểm tra nhanh 3 điều: (1) có điểm nhấn rõ ràng chưa, (2) tương phản sáng–tối đủ nổi chưa, và (3) tên tác phẩm không bị bỏ trống.",
      example:
        "Sau khi nộp xong, em có thể quay lại **Hỏi bài Cô Lucy** gõ *\"xem điểm và nhận xét bài của em\"* để cô phân tích ngay dữ liệu mới nhất nhé!",
      mistakes:
        "Đừng quên lưu vào Gallery trước khi rời trang Xưởng vẽ để không mất nét vẽ mới.",
      followUps: [
        "Đề vẽ đang mở",
        "Cách tăng điểm bài vẽ",
        "Chọn bút vẽ"
      ]
    },
    {
      id: "stress-encouragement",
      title: "Động viên & Gợi ý ý tưởng vẽ",
      keywords: ["bi y tuong", "khong biet ve gi", "ve gi bay gio", "kho qua", "chan nan", "met", "lo lang", "khong dep", "xau", "tu tin"],
      answer:
        "Đừng lo lắng quá nha " + studentName + "! Ai học vẽ cũng từng có lúc nhìn vào trang giấy trắng rồi bí ý tưởng. Cô gợi ý em **3 đề cực dễ lấy cảm hứng trong 15 phút**:\n" +
        "1. **Tĩnh vật tối giản:** 1 ly cà phê + 1 chiếc lá đặt cạnh vệt nắng chéo.\n" +
        "2. **Bầu trời 3 màu:** loang nền hoàng hôn Vàng → Cam → Tím rồi thêm bóng cây đen tiền cảnh.\n" +
        "3. **Hộp phối cảnh mini:** vẽ 1 khối hộp 2 điểm tụ rồi đánh bóng 5 sắc độ.",
      detail:
        "Bí quyết quan trọng: bức nháp đầu tiên chỉ để **làm nóng tay**, không cần hoàn hảo ngay. Cứ đặt 1 nét trước, rồi chỉnh dần!",
      example:
        "Nếu muốn khởi động nhẹ nhàng, em mở **Student Dashboard** lật thử 2 thẻ **Flashcard** hoặc làm 1 câu **Quiz nhanh** cùng cô ở đây nhé.",
      mistakes:
        "Đừng so sánh bản phác thảo của mình với bức tranh hoàn thiện của họa sĩ đã luyện nhiều năm.",
      followUps: [
        "Cách vẽ bầu trời & hoàng hôn",
        "Cách vẽ tĩnh vật đẹp",
        "Đố em 1 câu về mỹ thuật"
      ]
    },
    {
      id: "who-are-you",
      title: "Giới thiệu Cô Lucy",
      keywords: ["la ai", "gioi thieu", "ten gi", "lam duoc gi", "co giup gi", "lucy"],
      answer:
        "Cô là **Lucy — Giáo viên AI môn Mỹ thuật** trên ArtCanvas!\n" +
        "Cô có thể giúp em:\n" +
        "• Giải thích **bố cục (1/3, tỉ lệ vàng)**, **phối cảnh (1/2 điểm tụ, không khí)** và **màu sắc (60–30–10, hòa sắc)**.\n" +
        "• Tính nhanh **công thức pha màu** (vd: *\"pha đỏ với vàng ra màu gì\"*, *\"pha màu da\"*).\n" +
        "• Đọc dữ liệu thật từ hệ thống: **đề vẽ đang mở, điểm số, nhận xét bài làm & nội dung bài giảng**.\n" +
        "• **Đố vui Quiz** trực tiếp có chấm đúng/sai và gợi ý bài vẽ khi bí ý tưởng!",
      detail:
        "Ngoài chế độ AI cục bộ thông minh sẵn có, em còn có thể bấm nút **Cài đặt AI** góc trên để nhập Gemini API Key cá nhân nếu muốn trò chuyện mở rộng không giới hạn chủ đề.",
      example:
        "Thử gõ: *\"Đố em 1 câu\"*, *\"Pha màu da người\"*, *\"Xem bài chấm gần nhất\"* hoặc *\"Giải thích bài học quy tắc 1/3\"*!",
      mistakes: "",
      followUps: [
        "Đố em 1 câu về mỹ thuật",
        "Đề vẽ đang mở",
        "Cách pha màu da người?",
        "Cách tăng điểm bài vẽ"
      ]
    }
  ];

  /* ---------- Bảng công thức pha màu theo cặp (phân tích tự nhiên) ---------- */
  var MIX_RULES = [
    { a: ["do", "red"], b: ["vang", "yellow"], result: "**Cam (Orange)**", tip: "Nhiều vàng → cam vàng ấm; nhiều đỏ → cam đỏ rực. Thêm trắng sẽ ra màu đào pastel." },
    { a: ["lam", "xanh duong", "xanh lam", "blue"], b: ["vang", "yellow"], result: "**Xanh lục / Xanh lá (Green)**", tip: "Nhiều vàng → xanh non tươi; nhiều lam → xanh rêu sâu. Muốn màu lá tự nhiên, chấm thêm 1 tí đỏ hoặc cam." },
    { a: ["do", "red"], b: ["lam", "xanh duong", "xanh lam", "blue"], result: "**Tím (Purple / Violet)**", tip: "Nhiều đỏ → tím mận ấm; nhiều lam → tím chàm lạnh. Pha thêm trắng ra màu tím lavender dịu." },
    { a: ["do", "red"], b: ["trang", "white"], result: "**Hồng (Pink / Hồng phấn)**", tip: "Thêm chút vàng để ra hồng đào ấm, hoặc chấm tí lam để ra hồng tím lạnh." },
    { a: ["den", "black"], b: ["trang", "white"], result: "**Xám trung tính (Grey)**", tip: "Mẹo hay: pha xám từ **Lam + Cam** hoặc **Đỏ + Xanh lá** sẽ cho sắc xám nghệ thuật sống động hơn đen + trắng!" },
    { a: ["cam", "orange"], b: ["xanh duong", "lam", "xanh lam", "blue"], result: "**Nâu trầm / Nâu đất (Brown)**", tip: "Vì Cam và Lam là cặp bổ túc nên trộn lại sẽ hạ độ chói rất đẹp, hợp vẽ gỗ, đất, bóng đổ." },
    { a: ["do", "red"], b: ["xanh la", "xanh luc", "luc", "green"], result: "**Nâu ô-liu / Nâu gỗ**", tip: "Điều chỉnh thêm vàng hoặc trắng để tạo các sắc độ đất và gỗ khác nhau." },
    { a: ["vang", "yellow"], b: ["tim", "purple"], result: "**Vàng nâu / Nâu đất nhạt (Ochre/Neutral)**", tip: "Dùng rất tốt để làm dịu màu vàng chói khi vẽ nắng chiều hoặc lúa chín." },
    { a: ["cam", "orange"], b: ["den", "black"], result: "**Nâu socola / Nâu cà phê**", tip: "Thêm thật ít đen thôi kẻo màu bị xỉn." }
  ];

  var SPECIAL_COLORS = [
    { keys: ["mau da", "da nguoi", "skin"], title: "Màu da người", text: "Công thức pha **màu da người** tự nhiên:\n• Nền: **Trắng + Vàng + Đỏ** (tỷ lệ nhiều trắng, ít vàng, rất ít đỏ).\n• Chỉnh sắc độ ấm/lạnh: thêm **vàng đất (ochre)** để da ấm, thêm **tí lam hoặc xanh lá cực ít** cho vùng bóng đổ dưới cằm, hốc mắt để da không bị 'bột'." },
    { keys: ["mau nau", "pha nau"], title: "Màu nâu", text: "Cách pha **màu nâu** có chiều sâu:\n• **Đỏ + Vàng + tí Lam** (3 màu gốc).\n• Hoặc **Cam + Xanh lam** (nâu lạnh), **Đỏ + Xanh lá** (nâu đất/gỗ).\n• Thêm trắng để ra màu be/kem." },
    { keys: ["mau xam", "pha xam"], title: "Màu xám", text: "Cách pha **màu xám**:\n• Cơ bản: **Trắng + tí Đen**.\n• Xám nghệ thuật đẹp hơn (có hơi ấm/lạnh): **Lam + Cam + Trắng** (xám bầu trời/mặt nước) hoặc **Tím + Vàng + Trắng**." },
    { keys: ["pastel", "mau nhat", "mau diu", "hong phan"], title: "Màu pastel", text: "Để pha **màu pastel (dịu nhẹ)**: lấy một lượng lớn **Trắng** làm nền, rồi chấm **rất ít màu gốc** (Đỏ/Vàng/Lam/Tím) vào từ từ cho đến khi đạt sắc độ mềm mong muốn." }
  ];

  /* ---------- Khởi tạo ---------- */
  var lucyBooted = false;
  function bootLucy() {
    if (lucyBooted) return;
    if (!document.getElementById("lucy-chat-form")) return;
    lucyBooted = true;
    loadConfig();
    loadState();
    loadContextData();
    initLucyChat();
    initSettingsPanel();
  }

  window.ArtCanvasAIBoot = bootLucy;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootLucy);
  } else {
    bootLucy();
  }

  function loadConfig() {
    try {
      var raw = localStorage.getItem(LUCY_CONFIG_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          lucyConfig.apiKey = String(parsed.apiKey || "").trim();
          lucyConfig.mode = parsed.mode === "gemini" && lucyConfig.apiKey ? "gemini" : "smart-local";
        }
      }
    } catch (e) {}
  }

  function saveConfig() {
    try { localStorage.setItem(LUCY_CONFIG_KEY, JSON.stringify(lucyConfig)); } catch (e) {}
    updateStatusBadge();
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(LUCY_STATE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          lucyState.lastTopic = parsed.lastTopic || null;
          lucyState.activeQuiz = parsed.activeQuiz || null;
        }
      }
    } catch (e) {}
  }

  function saveState() {
    try { localStorage.setItem(LUCY_STATE_KEY, JSON.stringify(lucyState)); } catch (e) {}
  }

  function loadContextData() {
    if (typeof apiGet !== "function") {
      updateStatusBadge();
      return;
    }
    Promise.all([
      apiGet("assignments", { status: "active" }).catch(function () { return null; }),
      apiGet("artworks").catch(function () { return null; }),
      apiGet("lessons", { status: "active" }).catch(function () { return null; }),
      apiGet("genres", { status: "active" }).catch(function () { return null; }),
      apiGet("brushPresets").catch(function () { return null; }),
      apiGet("reviews").catch(function () { return null; })
    ]).then(function (r) {
      ctx.apiOnline = r.some(function (x) { return Array.isArray(x); });
      ctx.assignments = Array.isArray(r[0]) ? r[0] : [];
      ctx.artworks = Array.isArray(r[1]) ? r[1] : [];
      ctx.myArtworks = ctx.artworks.filter(function (a) { return sameId(a.studentId, studentId); });
      ctx.lessons = Array.isArray(r[2]) ? r[2] : [];
      ctx.genres = Array.isArray(r[3]) ? r[3] : [];
      ctx.brushPresets = Array.isArray(r[4]) ? r[4] : [];
      ctx.reviews = Array.isArray(r[5]) ? r[5] : [];
      ctx.loaded = true;
      updateStatusBadge();
    });
  }

  function updateStatusBadge() {
    var sub = document.getElementById("lucy-status-sub");
    if (!sub) return;
    if (lucyConfig.mode === "gemini" && lucyConfig.apiKey) {
      sub.textContent = "Chế độ Gemini AI trực tuyến" + (ctx.apiOnline ? " · Đã nối db.json" : " · Ngoại tuyến db.json");
    } else if (ctx.apiOnline) {
      sub.textContent = "Trí tuệ nâng cao · Đã kết nối dữ liệu học tập (" + ctx.lessons.length + " bài, " + ctx.assignments.length + " đề)";
    } else {
      sub.textContent = "Trí tuệ nâng cao (Offline) · Sẵn sàng giải đáp phối màu, bố cục, phối cảnh & quiz";
    }
  }

  function initLucyChat() {
    var form = document.getElementById("lucy-chat-form");
    var input = document.getElementById("lucy-chat-input");
    var clearBtn = document.getElementById("lucy-chat-clear");
    if (!form || !input) return;

    try {
      var saved = localStorage.getItem(LUCY_CHAT_KEY);
      if (saved) {
        var parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          lucyChatHistory = parsed;
        }
      }
    } catch (ignored) {}

    if (lucyChatHistory.length === 0) {
      lucyChatHistory.push({
        role: "lucy",
        text:
          "Chào **" + studentName + "**! Cô là **Lucy** — giáo viên AI môn Mỹ thuật.\n" +
          "Em có thể hỏi tự nhiên (có dấu hay **không dấu** đều được), ví dụ:\n" +
          "• Cách pha màu cụ thể (vd: *pha đỏ với xanh dương*, *pha màu da người*)\n" +
          "• Bố cục 1/3, tỉ lệ vàng, phối cảnh 1–2 điểm tụ, đánh bóng tạo khối\n" +
          "• **Bài giảng, đề vẽ đang mở, điểm & nhận xét bài của em**\n" +
          "• Hoặc gõ **\"đố em 1 câu\"** để ôn tập nhanh cùng cô nhé!"
      });
    }

    renderLucyMessages();
    bindSuggestionChips();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      sendLucyQuestion(text);
    });

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        lucyState = { lastTopic: null, activeQuiz: null };
        saveState();
        lucyChatHistory = [{
          role: "lucy",
          text: "Cô đã làm mới cuộc trò chuyện rồi. **" + studentName + "** cần cô giải đáp kỹ thuật vẽ, xem đề bài hay đố vui ôn tập nào?"
        }];
        saveLucyChat();
        renderLucyMessages();
        renderSuggestionChips([
          "Cách tăng điểm bài vẽ",
          "Cách phối màu 60-30-10",
          "Cách pha màu da người?",
          "Quy tắc 1/3 là gì?",
          "Đố em 1 câu về mỹ thuật",
          "Đề vẽ đang mở"
        ]);
      });
    }
  }

  function bindSuggestionChips() {
    document.querySelectorAll("[data-lucy-q]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        sendLucyQuestion(chip.getAttribute("data-lucy-q") || chip.textContent);
      });
    });
  }

  function renderSuggestionChips(list) {
    var wrap = document.querySelector(".sv-chat-suggestions") || document.querySelector(".ac-ai-suggestions");
    if (!wrap || !Array.isArray(list) || list.length === 0) return;
    var isFloatingWidget = Boolean(wrap.closest(".ac-ai-panel"));
    wrap.innerHTML = "";
    list.slice(0, 6).forEach(function (q) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = isFloatingWidget ? "ac-ai-chip" : "sv-chat-chip";
      btn.setAttribute("data-lucy-q", q);
      btn.textContent = q;
      btn.addEventListener("click", function () { sendLucyQuestion(q); });
      wrap.appendChild(btn);
    });
  }

  function initSettingsPanel() {
    var toggleBtn = document.getElementById("lucy-settings-toggle");
    var panel = document.getElementById("lucy-settings-panel");
    var keyInput = document.getElementById("lucy-api-key");
    var saveBtn = document.getElementById("lucy-settings-save");
    var resetBtn = document.getElementById("lucy-settings-reset");
    var msg = document.getElementById("lucy-settings-msg");
    if (!toggleBtn || !panel) return;

    if (keyInput) keyInput.value = lucyConfig.apiKey || "";

    toggleBtn.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
    });

    if (saveBtn && keyInput) {
      saveBtn.addEventListener("click", function () {
        var key = keyInput.value.trim();
        if (!key) {
          lucyConfig.apiKey = "";
          lucyConfig.mode = "smart-local";
          saveConfig();
          if (msg) msg.textContent = "Đã chuyển về chế độ Trí tuệ cục bộ nâng cao (miễn phí, không cần key).";
          return;
        }
        lucyConfig.apiKey = key;
        lucyConfig.mode = "gemini";
        saveConfig();
        if (msg) msg.textContent = "Đã bật chế độ Gemini AI trực tuyến (chỉ lưu trong trình duyệt của bạn).";
      });
    }

    if (resetBtn && keyInput) {
      resetBtn.addEventListener("click", function () {
        keyInput.value = "";
        lucyConfig.apiKey = "";
        lucyConfig.mode = "smart-local";
        saveConfig();
        if (msg) msg.textContent = "Đã xóa API Key và quay về chế độ cục bộ nâng cao.";
      });
    }
  }

  /* ---------- Gửi câu hỏi & Phản hồi ---------- */
  function sendLucyQuestion(text) {
    lucyChatHistory.push({ role: "student", text: text });
    renderLucyMessages();
    saveLucyChat();

    var box = document.getElementById("lucy-chat-messages");
    var typing = document.createElement("div");
    typing.className = "sv-chat-msg is-lucy is-typing";
    typing.innerHTML =
      '<img class="sv-chat-msg-avatar" src="assets/student/teacher-lucy.png" alt="Cô Lucy">' +
      '<div class="sv-chat-bubble">Cô Lucy đang suy nghĩ…</div>';
    if (box) {
      box.appendChild(typing);
      box.scrollTop = box.scrollHeight;
    }

    var handleReply = function (result) {
      var replyText = typeof result === "string" ? result : result.text;
      var followUps = result && Array.isArray(result.followUps) ? result.followUps : null;
      lucyChatHistory.push({ role: "lucy", text: replyText });
      if (lucyChatHistory.length > 60) lucyChatHistory = lucyChatHistory.slice(-60);
      saveLucyChat();
      saveState();
      renderLucyMessages();
      if (followUps && followUps.length > 0) {
        renderSuggestionChips(followUps);
      }
    };

    if (lucyConfig.mode === "gemini" && lucyConfig.apiKey) {
      callGeminiLucy(text).then(function (aiReply) {
        handleReply({ text: aiReply, followUps: null });
      }).catch(function () {
        var fallback = generateSmartReply(text);
        fallback.text = "*(Không gọi được Gemini API lúc này — cô trả lời bằng trí tuệ cục bộ nhé)*\n\n" + fallback.text;
        handleReply(fallback);
      });
      return;
    }

    window.setTimeout(function () {
      handleReply(generateSmartReply(text));
    }, 220);
  }

  /* ---------- Optional Gemini API call ---------- */
  async function callGeminiLucy(question) {
    var summary = buildContextSummary();
    var recent = lucyChatHistory.slice(-8).map(function (m) {
      return (m.role === "student" ? "Học sinh" : "Cô Lucy") + ": " + m.text;
    }).join("\n");

    var systemText =
      "Bạn là Cô Lucy — giáo viên AI môn Mỹ thuật thân thiện, thông minh, sư phạm trên hệ thống ArtCanvas (CSE122). " +
      "Luôn trả lời bằng tiếng Việt tự nhiên, xưng 'cô' gọi học sinh là 'em' (hoặc tên " + studentName + "), ngắn gọn rõ ý có gạch đầu dòng và lời khuyên thực hành cụ thể trên Xưởng vẽ Canvas.\n" +
      "Dữ liệu học tập thực tế hiện tại:\n" + summary;

    var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + encodeURIComponent(lucyConfig.apiKey);
    var res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemText }] },
        contents: [{ role: "user", parts: [{ text: "Lịch sử gần đây:\n" + recent + "\n\nCâu hỏi mới: " + question }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 520 }
      })
    });
    if (!res.ok) throw new Error("Gemini error " + res.status);
    var data = await res.json();
    var out = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
    if (!out) throw new Error("Empty Gemini response");
    return out.trim();
  }

  function buildContextSummary() {
    var parts = [];
    if (ctx.assignments.length) {
      parts.push("Đề vẽ đang mở: " + ctx.assignments.map(function (a) {
        return a.tieuDe + " (hạn " + formatDate(a.hanNop) + ")";
      }).join("; "));
    }
    if (ctx.lessons.length) {
      parts.push("Bài giảng hiện có: " + ctx.lessons.map(function (l) { return l.tieuDe; }).join("; "));
    }
    if (ctx.myArtworks.length) {
      var graded = ctx.myArtworks.filter(function (a) { return a.diem != null; });
      parts.push("Tác phẩm của em: " + ctx.myArtworks.length + " bài (" + graded.length + " đã chấm).");
      if (graded.length) {
        var latest = graded.slice().sort(function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); })[0];
        parts.push("Bài chấm gần nhất: " + latest.tieuDe + " (" + latest.diem + "/10).");
      }
    }
    return parts.join("\n") || "Chưa kết nối dữ liệu db.json.";
  }

  /* ---------- Engine Trí tuệ cục bộ nâng cao ---------- */
  function generateSmartReply(rawQuestion) {
    var q = norm(rawQuestion);
    var tokens = tokenize(rawQuestion);

    // 1. Nếu đang có Quiz chờ trả lời
    if (lucyState.activeQuiz) {
      var ansMatch = q.match(/^(?:dap an|chon|cau)?\s*([abcd1234])[\.\)\s]*$/);
      if (ansMatch) {
        var map = { a: 0, b: 1, c: 2, d: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
        var chosen = map[ansMatch[1]];
        var quiz = lucyState.activeQuiz;
        var keys = ["A", "B", "C", "D"];
        var isRight = chosen === quiz.dapAnDung;
        lucyState.activeQuiz = null;
        return {
          text:
            (isRight
              ? "🎉 **Chính xác rồi!** Đáp án đúng là **" + keys[quiz.dapAnDung] + ". " + quiz.luaChon[quiz.dapAnDung] + "**.\n"
              : "Gần đúng rồi em! Đáp án chuẩn phải là **" + keys[quiz.dapAnDung] + ". " + quiz.luaChon[quiz.dapAnDung] + "**.\n") +
            (quiz.giaiThich ? "\n**Giải thích:** " + quiz.giaiThich : ""),
          followUps: ["Đố em 1 câu nữa", "Ôn bài học tiếp theo", "Cách tăng điểm bài vẽ"]
        };
      }
    }

    // 2. Yêu cầu đố vui / quiz nhanh
    if (/(do em|do vui|quiz|trac nghiem|kiem tra kien thuc|cau hoi on tap)/.test(q)) {
      return createQuizReply();
    }

    // 3. Câu hỏi nối tiếp dựa trên ngữ cảnh trước (Follow-up)
    if (lucyState.lastTopic) {
      var topicObj = KNOWLEDGE.find(function (k) { return k.id === lucyState.lastTopic; });
      if (topicObj) {
        if (/(noi ro hon|chi tiet hon|cu the hon|giai thich them|sau hon|tiep di|nua di|tai sao)/.test(q) && q.length < 48) {
          return {
            text: "**Giải thích sâu hơn về " + topicObj.title + ":**\n" + topicObj.detail,
            followUps: ["Cho ví dụ " + topicObj.title, "Lỗi thường gặp", "Đố em 1 câu"]
          };
        }
        if (/(vi du|minh hoa|thuc hanh|ap dung)/.test(q) && q.length < 48) {
          return {
            text: "**Ví dụ thực hành (" + topicObj.title + "):**\n" + topicObj.example,
            followUps: ["Lỗi thường gặp", "Giải thích sâu hơn", "Đố em 1 câu"]
          };
        }
        if (/(loi thuong gap|hay sai|tranh gi|luu y|sai lam)/.test(q) && q.length < 48 && topicObj.mistakes) {
          return {
            text: "**Lưu ý để không mất điểm (" + topicObj.title + "):**\n" + topicObj.mistakes,
            followUps: ["Cho ví dụ áp dụng", "Cách tăng điểm bài vẽ", "Đố em 1 câu"]
          };
        }
      }
    }

    // 4. Chào hỏi / cảm ơn / tạm biệt
    if (/^(xin chao|chao co|chao lucy|chao\b|hello|hi\b|hey\b|alo\b)/.test(q) && tokens.length <= 4) {
      var greetExtra = ctx.assignments.length
        ? " Hiện có **" + ctx.assignments.length + " đề vẽ** đang mở đấy — em muốn xem đề, hỏi kỹ thuật vẽ hay làm 1 câu quiz khởi động?"
        : " Hôm nay em đang vẽ bài nào? Cứ hỏi cô tự nhiên về phối màu, bố cục, phối cảnh hay nhận xét bài nhé!";
      return {
        text: "Chào **" + studentName + "**!" + greetExtra,
        followUps: ["Đề vẽ đang mở", "Cách pha màu da người?", "Quy tắc 1/3 là gì?", "Đố em 1 câu về mỹ thuật"]
      };
    }

    if (/(cam on|thank|biet on|tuyet voi|hay qua)/.test(q) && tokens.length <= 6) {
      return {
        text: "Không có gì đâu **" + studentName + "**! Chúc em vẽ thật bay bổng và tự tin. Xong bản mới nhớ gửi Cô Lucy xem cùng nhé!",
        followUps: ["Gợi ý ý tưởng vẽ 15 phút", "Cách xuất PNG và nộp bài", "Đố em 1 câu"]
      };
    }

    // 5. Hỏi về điểm số, tiến độ cá nhân, nhận xét của giáo viên
    if (/(diem|cham diem|tang diem|cai thien|nhan xet|tien do|bai cua em|bai nop|thong ke|ket qua)/.test(q)) {
      return createProgressReply();
    }

    // 6. Hỏi về đề vẽ / hạn nộp / deadline
    if (/(de ve|bai tap|han nop|deadline|khi nao|nop truoc)/.test(q)) {
      return createAssignmentsReply();
    }

    // 7. Hỏi trực tiếp về màu đặc biệt (da người, nâu, xám, pastel)
    for (var sc = 0; sc < SPECIAL_COLORS.length; sc++) {
      var item = SPECIAL_COLORS[sc];
      if (item.keys.some(function (k) { return q.indexOf(k) !== -1; })) {
        lucyState.lastTopic = "color-mixing-general";
        return {
          text: item.text,
          followUps: ["Cách phối màu 60-30-10", "Pha đỏ với xanh dương ra gì?", "Màu nóng lạnh phối sao?"]
        };
      }
    }

    // 8. Hỏi pha 2 màu cụ thể (vd: "pha đỏ với vàng")
    if (/(pha|tron|mix|cong|\+)/.test(q)) {
      for (var mr = 0; mr < MIX_RULES.length; mr++) {
        var rule = MIX_RULES[mr];
        var hasA = rule.a.some(function (k) { return containsWord(q, k); });
        var hasB = rule.b.some(function (k) { return containsWord(q, k); });
        if (hasA && hasB) {
          lucyState.lastTopic = "color-mixing-general";
          return {
            text: "🎨 Kết quả pha: " + rule.result + "\n**Mẹo từ Cô Lucy:** " + rule.tip,
            followUps: ["Cách pha màu da người?", "Cách pha màu để giảm chói", "Quy tắc phối màu 60-30-10"]
          };
        }
      }
    }

    // 9. Tìm bài giảng thực tế trong db.json theo độ trùng khớp
    var matchedLesson = findBestLesson(q, tokens);
    if (matchedLesson && /(bai hoc|bai giang|on tap|ly thuyet|flashcard|noi dung bai)/.test(q)) {
      return createLessonReply(matchedLesson);
    }

    // 10. Chấm điểm toàn bộ kho tri thức (hỗ trợ ghép 2 ý trong 1 câu hỏi!)
    var scored = KNOWLEDGE.map(function (entry) {
      var score = 0;
      entry.keywords.forEach(function (kw) {
        if (q.indexOf(kw) !== -1) {
          score += kw.indexOf(" ") !== -1 ? 6 : 3;
        } else {
          var kwTokens = kw.split(/\s+/);
          var hit = kwTokens.filter(function (t) { return t.length >= 2 && tokens.indexOf(t) !== -1; }).length;
          if (hit > 0) score += hit * 0.8;
        }
      });
      return { entry: entry, score: score };
    }).filter(function (x) { return x.score >= 2.2; }).sort(function (a, b) { return b.score - a.score; });

    if (scored.length > 0) {
      var top = scored[0].entry;
      lucyState.lastTopic = top.id;
      var reply = top.answer;

      // Nếu học sinh hỏi 2 chủ đề cùng lúc (điểm chủ đề thứ 2 đủ cao)
      if (scored.length > 1 && scored[1].score >= 3 && scored[1].entry.id !== top.id) {
        reply += "\n\n**Thêm về " + scored[1].entry.title + ":**\n" + scored[1].entry.answer;
      }

      // Gắn thêm bài học thực tế từ db.json nếu liên quan
      if (matchedLesson) {
        reply += "\n\n📚 *Bài giảng liên quan trên Dashboard:* **" + matchedLesson.tieuDe + "** (" + (matchedLesson.thoiLuong || "Lý thuyết") + ").";
      }

      return { text: reply, followUps: top.followUps };
    }

    // 11. Nếu vẫn không khớp Knowledge nhưng khớp bài giảng trong db.json
    if (matchedLesson) {
      return createLessonReply(matchedLesson);
    }

    // 12. Fallback thông minh: nhắc lại từ khóa học sinh hỏi & gợi ý linh hoạt
    var topicHint = tokens.length > 0 ? "\"" + tokens.slice(0, 3).join(" ") + "\"" : "chủ đề này";
    return {
      text:
        "Cô đã đọc câu hỏi về **" + topicHint + "** nhưng chưa chắc ý chính em muốn đào sâu nhất.\n" +
        "Em có thể chọn 1 trong các hướng dưới đây hoặc hỏi rõ hơn nhé (vd: *\"cách vẽ ...\"*, *\"pha ... với ...\"*, *\"đố em 1 câu\"*):",
      followUps: [
        "Cách vẽ phong cảnh đẹp",
        "Cách vẽ chân dung đúng tỉ lệ",
        "Cách đánh bóng tạo khối",
        "Đố em 1 câu về mỹ thuật",
        "Đề vẽ đang mở"
      ]
    };
  }

  function containsWord(text, phrase) {
    var escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("(^|\\s|\\+)" + escaped + "(\\s|\\+|\\?|$)").test(text);
  }

  function findBestLesson(q, tokens) {
    if (!ctx.lessons.length) return null;
    var best = null;
    var bestScore = 0;
    ctx.lessons.forEach(function (lesson) {
      var hay = norm((lesson.tieuDe || "") + " " + (lesson.tomTat || ""));
      var sc = 0;
      tokens.forEach(function (t) {
        if (hay.indexOf(t) !== -1) sc += 2;
      });
      if (q.indexOf(norm(lesson.tieuDe || "")) !== -1) sc += 6;
      if (sc > bestScore) {
        bestScore = sc;
        best = lesson;
      }
    });
    return bestScore >= 4 ? best : null;
  }

  function createLessonReply(lesson) {
    var lines = ["📚 **Bài giảng: " + lesson.tieuDe + "**", lesson.tomTat || ""];
    if (Array.isArray(lesson.mucTieu) && lesson.mucTieu.length) {
      lines.push("\n**Mục tiêu chính:**\n• " + lesson.mucTieu.slice(0, 3).join("\n• "));
    }
    if (Array.isArray(lesson.cacBuocThucHanh) && lesson.cacBuocThucHanh.length) {
      lines.push("\n**Thực hành nhanh trên Canvas:**\n• " + lesson.cacBuocThucHanh.slice(0, 3).join("\n• "));
    }
    return {
      text: lines.join("\n"),
      followUps: ["Đố em 1 câu về mỹ thuật", "Lỗi thường gặp", "Gợi ý chọn bút vẽ"]
    };
  }

  function createProgressReply() {
    if (!ctx.apiOnline) {
      return {
        text:
          "Hiện tại chưa kết nối được **JSON Server** nên cô chưa đọc được điểm cá nhân của em.\n" +
          "Tuy vậy, **3 mẹo tăng điểm nhanh nhất** cho mọi bài vẽ là:\n" +
          "• **Bố cục:** đặt chủ thể tại giao điểm lưới **1/3**, tránh chia đôi 50/50.\n" +
          "• **Sắc độ:** tăng tương phản sáng – tối và thêm bóng đổ sát chân vật.\n" +
          "• **Màu sắc:** áp dụng tỷ lệ **60–30–10** (giảm độ tươi nền, nhấn 10% chủ thể).",
        followUps: ["Quy tắc 1/3 là gì?", "Cách đánh bóng tạo khối", "Quy tắc phối màu 60-30-10"]
      };
    }

    if (ctx.myArtworks.length === 0) {
      return {
        text: "Em chưa có tác phẩm nào lưu trong Gallery. Em hãy vẽ thử 1 bài ở **Xưởng vẽ Canvas**, lưu lại rồi vào **Nộp bài & Chấm điểm** để cô chấm chi tiết từng tiêu chí nhé!",
        followUps: ["Gợi ý ý tưởng vẽ 15 phút", "Đề vẽ đang mở", "Chọn bút vẽ"]
      };
    }

    var graded = ctx.myArtworks.filter(function (a) { return a.diem != null; })
      .sort(function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); });
    var drafts = ctx.myArtworks.filter(function (a) { return a.status === "draft"; }).length;

    if (graded.length === 0) {
      return {
        text: "Em đang có **" + ctx.myArtworks.length + " tác phẩm** (" + drafts + " bản nháp) nhưng chưa có bài nào được chấm điểm. Sang mục **Nộp bài & Chấm điểm** gửi bài để cô nhận xét ngay nhé!",
        followUps: ["Cách xuất PNG và nộp bài", "Đề vẽ đang mở", "Mẹo tăng điểm nhanh"]
      };
    }

    var avg = (graded.reduce(function (s, a) { return s + Number(a.diem); }, 0) / graded.length).toFixed(1);
    var latest = graded[0];
    var review = ctx.reviews.find(function (rv) { return sameId(rv.artworkId, latest.id); });

    var text =
      "📊 **Tình hình học tập của " + studentName + ":**\n" +
      "• Tổng tác phẩm: **" + ctx.myArtworks.length + "** (" + graded.length + " đã chấm, " + drafts + " nháp)\n" +
      "• Điểm trung bình: **" + avg + "/10**\n" +
      "• Bài chấm gần nhất: **\"" + latest.tieuDe + "\"** — **" + latest.diem + "/10**\n";

    if (review && review.nhanXet) {
      text += "• Nhận xét từ giáo viên: *\"" + review.nhanXet + "\"*\n";
    }
    text += "\n**Hướng cải thiện điểm tiếp theo:** tăng tương phản vùng sáng–tối ở chủ thể chính, căn lại giao điểm **1/3** và thêm 1 điểm màu nhấn nhỏ ở tiền cảnh.";

    return {
      text: text,
      followUps: ["Cách đánh bóng tạo khối", "Quy tắc phối màu 60-30-10", "Đề vẽ đang mở"]
    };
  }

  function createAssignmentsReply() {
    if (ctx.assignments.length === 0) {
      return {
        text: "Hiện tại chưa có đề vẽ nào đang mở (hoặc JSON Server chưa bật). Em có thể luyện tập tự do bằng 1 trong 3 đề gợi ý nhanh của cô nhé!",
        followUps: ["Gợi ý ý tưởng vẽ 15 phút", "Cách vẽ phong cảnh đẹp", "Đố em 1 câu"]
      };
    }
    var sorted = ctx.assignments.slice().sort(function (a, b) {
      return new Date(a.hanNop) - new Date(b.hanNop);
    });
    var lines = sorted.map(function (a) {
      return "• **" + a.tieuDe + "** — hạn: " + formatDate(a.hanNop) + (a.thangDiem ? " (thang " + a.thangDiem + "đ)" : "");
    });
    return {
      text: "📝 **Các đề vẽ đang mở hiện nay:**\n" + lines.join("\n") + "\n\nLưu xong bản hoàn thiện ở Xưởng vẽ thì em sang **Nộp bài & Chấm điểm** chọn đúng đề nha!",
      followUps: ["Cách xuất PNG và nộp bài", "Cách tăng điểm bài vẽ", "Gợi ý chọn bút vẽ"]
    };
  }

  function createQuizReply() {
    var pool = [];
    ctx.lessons.forEach(function (l) {
      if (Array.isArray(l.quiz)) {
        l.quiz.forEach(function (q) { pool.push(q); });
      }
    });

    // Fallback câu hỏi tích hợp sẵn nếu JSON Server tắt
    if (pool.length === 0) {
      pool = [
        {
          cauHoi: "Theo quy tắc một phần ba (3×3), chủ thể chính nên đặt ở đâu để bố cục tự nhiên nhất?",
          luaChon: ["Chính giữa khung tranh", "Tại 1 trong 4 giao điểm của lưới 3×3", "Sát mép trên khung tranh", "Góc dưới cùng sát viền"],
          dapAnDung: 1,
          giaiThich: "Đặt chủ thể ở 1 trong 4 điểm mạnh giúp mắt di chuyển tự nhiên và tạo khoảng thở cho tranh."
        },
        {
          cauHoi: "Cặp màu nào dưới đây là cặp màu bổ túc (tương phản đối diện trên vòng tròn màu)?",
          luaChon: ["Đỏ và Cam", "Vàng và Xanh lá", "Cam và Xanh lam", "Xanh lam và Tím"],
          dapAnDung: 2,
          giaiThich: "Cam (nóng) và Xanh lam (lạnh) nằm đối diện nhau trên vòng thuần sắc nên làm nổi bật lẫn nhau mạnh nhất."
        },
        {
          cauHoi: "Trong phối cảnh không khí, càng về xa hậu cảnh thì vật thể sẽ thay đổi như thế nào?",
          luaChon: ["Đậm và sắc nét hơn", "Mờ hơn, nhạt màu và ít chi tiết hơn", "Phóng to gấp đôi", "Không thay đổi"],
          dapAnDung: 1,
          giaiThich: "Lớp không khí làm tán xạ ánh sáng nên hậu cảnh luôn dịu màu, ít tương phản và ngả nhẹ màu bầu trời."
        }
      ];
    }

    var pick = pool[Math.floor(Math.random() * pool.length)];
    lucyState.activeQuiz = pick;
    var keys = ["A", "B", "C", "D"];
    var opts = pick.luaChon.map(function (c, i) { return keys[i] + ". " + c; }).join("\n");
    return {
      text: "🧠 **Câu đố nhanh cùng Cô Lucy:**\n" + pick.cauHoi + "\n\n" + opts + "\n\n*Gõ **A, B, C** hoặc **D** để cô chấm nhé!*",
      followUps: ["A", "B", "C", "D"]
    };
  }

  /* ---------- Lưu & Render giao diện chat ---------- */
  function saveLucyChat() {
    try {
      localStorage.setItem(LUCY_CHAT_KEY, JSON.stringify(lucyChatHistory));
    } catch (ignored) {}
  }

  function renderLucyMessages() {
    var box = document.getElementById("lucy-chat-messages");
    if (!box) return;
    var isFloatingWidget = Boolean(box.closest(".ac-ai-panel"));
    box.innerHTML = "";
    lucyChatHistory.forEach(function (msg) {
      var row = document.createElement("div");
      if (isFloatingWidget) {
        row.className = "ac-ai-msg " + (msg.role === "student" ? "is-user" : "is-bot");
        var speaker = msg.role === "student" ? "BẠN" : "TRỢ LÝ AI";
        var bodyHtml = msg.role === "lucy" ? formatRichText(msg.text) : escapeHtml(msg.text).replace(/\n/g, "<br>");
        row.innerHTML =
          '<span class="ac-ai-speaker">' + speaker + "</span>" +
          '<div class="ac-ai-msg-body">' + bodyHtml + "</div>";
      } else {
        row.className = "sv-chat-msg " + (msg.role === "student" ? "is-student" : "is-lucy");
        var avatarHtml = msg.role === "lucy"
          ? '<img class="sv-chat-msg-avatar" src="assets/student/teacher-lucy.png" alt="Cô Lucy">'
          : "";
        var html = msg.role === "lucy" ? formatRichText(msg.text) : escapeHtml(msg.text).replace(/\n/g, "<br>");
        row.innerHTML = avatarHtml + '<div class="sv-chat-bubble">' + html + "</div>";
      }
      box.appendChild(row);
    });
    box.scrollTop = box.scrollHeight;
  }

  function formatRichText(raw) {
    var safe = escapeHtml(raw);
    safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return safe.replace(/\n/g, "<br>");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (e) {
      return "—";
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
})();
