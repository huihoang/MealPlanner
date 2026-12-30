# Smart Meal Planner: bản thiết kế

Ngày: 2026-12-28. Trạng thái: đã duyệt 2026-12-28. Mục 10 ghi các con số chỉnh lại sau khi đối chiếu nguồn.

Ký hiệu: **[YC]** là điều người dùng yêu cầu, **[ĐX]** là đề xuất của người thiết kế, có thể đổi.

## 1. Mục đích

App cá nhân hoá cho **một người** [YC]. Từ tuổi, thể trạng, bệnh và mục tiêu của người đó, app lên thực đơn cả tuần, tính chi phí và ra danh sách đi chợ. App cũng trả lời hai câu hỏi hằng ngày: "có sẵn từng này thì nấu được gì?" và "món này cần gì, nấu thế nào?".

Lý do (cách hiểu của người thiết kế): đỡ phải nghĩ "hôm nay ăn gì", ăn đúng thể trạng, tận dụng đồ đang có và không mua thừa.

## 2. Phạm vi

**Có làm**
- Nhập nguyên liệu, ra món nấu được [YC]
- Danh sách món có sẵn, bấm vào ra nguyên liệu và cách nấu [YC]
- Lên thực đơn 1 tuần [YC]
- Dinh dưỡng theo bệnh, độ tuổi, nhu cầu: tập gym, vegan, giảm cân [YC]
- Quản lý nguyên liệu, tính chi phí, danh sách mua sắm [YC]

**Không làm trong bản này**
- Nhiều người, chia khẩu phần gia đình [YC]
- Tài khoản, đồng bộ nhiều máy, máy chủ [ĐX]
- AI soạn món, quét mã vạch, chụp ảnh tủ lạnh, nhắc nhở, theo dõi hạn dùng, nấu một lần ăn nhiều bữa [ĐX]
- Thực đơn cho bệnh thận, thai kỳ, cho con bú, trẻ dưới 6 tuổi [ĐX]

**Bị coi là thất bại, dù app vẫn chạy**
- Thực đơn tự tạo có món vi phạm giới hạn của bệnh, chế độ vegan hoặc nguyên liệu phải tránh.
- App không đạt mục tiêu dinh dưỡng mà không nói ra.
- App khiến người dùng tưởng đây là chỉ định y tế.

## 3. Cách làm đã cân nhắc

1. **Web app cài được lên màn hình chính, thực đơn tính bằng luật. Đã chọn.** Dùng trên điện thoại và máy tính, chạy offline, không tốn phí, luật kiểm thử được. Đổi lại, chỉ chọn trong kho món có sẵn và món người dùng tự thêm.
2. **App Expo/React Native.** Cảm giác app thật, nhưng cài và phát hành phiền hơn, trong khi chưa có tính năng nào cần đến.
3. **AI soạn thực đơn.** Đa dạng, nhưng cần mạng, máy chủ, phí mỗi lần dùng, và có thể sai định lượng đúng chỗ rủi ro nhất là bệnh.

Người thiết kế chọn cách 1, người dùng xác nhận khi duyệt tài liệu này.

## 4. Màn hình

Giao diện tiếng Việt, thiết kế cho điện thoại trước (rộng 375px), dùng tốt trên máy tính. Thanh dưới có 4 mục: **Thực đơn, Món ăn, Tủ lạnh, Đi chợ**. Nút **Hồ sơ** ở góc trên.

### 4.1 Hồ sơ
Mở app lần đầu sẽ hỏi hồ sơ, có thể bỏ qua. Khi chưa có hồ sơ, mọi tính năng khác vẫn dùng được, trừ "Tạo thực đơn tuần".

- Năm sinh, giới tính, chiều cao, cân nặng, mức vận động (ít, nhẹ, vừa, nhiều)
- Bệnh, chọn được nhiều: tiểu đường type 2, cao huyết áp, gout, mỡ máu cao
- Mục tiêu, chọn một: giữ cân, giảm cân, tập gym tăng cơ
- Chế độ ăn: thường hoặc vegan. Tách khỏi mục tiêu để chọn được "vegan + giảm cân"
- Nguyên liệu phải tránh [ĐX]. Chọn theo **nhóm dị ứng** (tôm cua, nghêu sò mực, cá, đậu phộng, hạt cây, trứng, sữa, đậu nành, lúa mì, mè) hoặc từng nguyên liệu. Chọn nhóm "tôm cua" thì loại luôn tôm khô, mắm tôm. Chọn nhóm "cá" thì loại luôn nước mắm.
- Ô "Tôi có bệnh thận, đang mang thai, cho con bú, hoặc đang theo chế độ ăn bác sĩ chỉ định". Khi chọn, app không tự tạo thực đơn và giải thích lý do. Các phần khác vẫn dùng được.

Lưu xong, app hiện mục tiêu mỗi ngày (calo, đạm, tinh bột đường, chất béo, chất xơ, muối) kèm một câu giải thích cho từng con số.

### 4.2 Thực đơn
```
< 28/12 – 3/1 >                   [Tạo lại]
7 ngày: 612.000đ · TB 1.790 kcal/ngày
------------------------------------------
Thứ 2 · 1.780/1.800 kcal · đạm 92g · 85.000đ
 Sáng  Yến mạch trứng luộc            [đổi]
 Trưa  Cá hấp gừng                    [đổi]
       Rau muống luộc                 [đổi]
       Cơm gạo lứt (1 bát)            [đổi]
 Tối   ...
 ✓ Ít đường   ✓ Ít muối      [Đã nấu]
```
- "Tạo thực đơn tuần" làm **7 ngày liên tiếp kể từ ngày bắt đầu**, gồm 21 bữa chính. Chỉ để trống bữa khi không món nào thoả giới hạn cứng (mục 5.3). Mặc định bắt đầu hôm nay nếu còn trước 9 giờ sáng, sau đó thì từ ngày mai, đổi được [ĐX].
- **Bữa phụ** (trái cây, sữa, sữa chua, các loại hạt, khoai) [ĐX]: app tự thêm khi ba bữa chính không đủ calo hoặc đạm với khẩu phần hợp lý, thường gặp ở người tập gym. Bật tắt được trong Hồ sơ.
- Mỗi lúc chỉ có một thực đơn sắp tới. Tạo thực đơn mới thì thay các bữa chưa nấu từ ngày bắt đầu trở đi. Các ngày đã qua vẫn xem lại được. Bữa đã qua mà chưa đánh dấu nấu thì mờ đi, không trừ tủ lạnh, không tính vào đi chợ.
- "Đổi" thay một món, đưa ra tối đa 3 món cùng vai trò và vẫn hợp hồ sơ.
- Thêm món bằng tay được. Món không hợp hồ sơ thì app cảnh báo rõ lý do nhưng vẫn cho thêm.
- "Đã nấu" theo từng bữa, trừ nguyên liệu khỏi tủ lạnh, hoàn tác được.
- "Tạo lại" giữ nguyên những bữa đã nấu và hỏi xác nhận trước khi thay.
- Đổi hồ sơ không tự sửa thực đơn đang có. App đánh dấu món không còn hợp và gợi ý tạo lại.

### 4.3 Món ăn
- Tìm theo tên (gõ không dấu vẫn ra), lọc theo bữa, vegan, "hợp với tôi".
- Trang món có nguyên liệu kèm định lượng, các bước nấu, thời gian, dinh dưỡng, chi phí. Đổi số phần thì định lượng, dinh dưỡng và giá đổi theo.
- Món không hợp hồ sơ vẫn hiện, kèm nhãn lý do, ví dụ "Nhiều purin, không hợp gout". Cách xét từng món ở mục 5.4.
- Nút "Thêm vào thực đơn". Người dùng thêm, sửa, xoá món của mình. Sửa món có sẵn thì khôi phục lại bản gốc được.

### 4.4 Tủ lạnh
- Nhập nhanh theo tên, có gợi ý khi gõ. Số lượng không bắt buộc. Bỏ trống nghĩa là "có, không rõ bao nhiêu".
- Ngay bên dưới là món nấu được, xếp theo mức đủ nguyên liệu: "Đủ nguyên liệu", rồi "Thiếu 1–2 thứ" kèm tên món thiếu.
- Chỉ gợi ý món hợp hồ sơ, có công tắc để xem tất cả.
- Gia vị cơ bản (muối, đường, nước mắm, dầu ăn, tiêu, hành tỏi khô) coi như luôn có. Người dùng sửa được danh sách này.
- Nguyên liệu không rõ số lượng được tính là đủ khi gợi ý món.

### 4.5 Đi chợ
- Gộp nguyên liệu của các bữa chưa nấu từ hôm nay trở đi, trừ phần có trong tủ, nhóm theo quầy (thịt cá, rau củ, đồ khô, trứng sữa, gia vị).
- Nguyên liệu trong tủ không rõ số lượng vẫn hiện, kèm ghi chú "đã có, kiểm lại".
- Làm tròn lên theo đơn vị bán (quả trứng, 100g thịt, bó rau).
- Đánh dấu đã mua thì cộng vào tủ lạnh, bỏ dấu thì trừ lại. Thêm mục ngoài thực đơn được.
- Thực đơn đổi thì danh sách tính lại, mục đã mua giữ nguyên.
- Nút sao chép danh sách dạng chữ để gửi qua tin nhắn.

## 5. Luật dinh dưỡng

Mỗi luật nằm ở dữ liệu cấu hình, kèm nguồn, không rải trong giao diện. Khi xây phải đối chiếu lại từng con số với nguồn gốc.

### 5.1 Năng lượng và đạm

| Đối tượng | Năng lượng mỗi ngày | Đạm mỗi ngày |
|---|---|---|
| Từ 18 tuổi, giữ cân | Mifflin-St Jeor × hệ số vận động (1,2 / 1,375 / 1,55 / 1,725) | 1,13 g/kg, và ít nhất 15% năng lượng |
| Giảm cân | Giảm 500 kcal, không dưới 1.200 (nữ) hoặc 1.500 (nam) | 1,4 g/kg |
| Tập gym tăng cơ | Tăng 10% | 1,8 g/kg |
| Từ 60 tuổi | Như trên, giảm cân tối đa 300 kcal | Ít nhất 1,2 g/kg |
| 6–17 tuổi | Bảng Nhu cầu dinh dưỡng khuyến nghị cho người Việt Nam (Bộ Y tế, Viện Dinh dưỡng) | Theo cùng bảng |

- BMI từ 25 trở lên thì tính đạm theo cân nặng ở mức BMI 25, để không bị quá cao.
- BMI dưới 18,5 thì không cho chọn giảm cân.
- Nếu mức sàn 1.200/1.500 không thấp hơn mức giữ cân ít nhất 150 kcal thì cũng không cho chọn giảm cân, và nói rõ lý do. Trường hợp này hay gặp ở người lớn tuổi nhỏ người, ít vận động. Nếu không chặn, "giảm cân" lại thành ăn nhiều hơn mức giữ cân.
- Tinh bột đường: 45–65% năng lượng, người tiểu đường 40–50%. Chất béo: 20–35% năng lượng cho mọi người từ 18 tuổi. Dưới 18 tuổi theo bảng khuyến nghị Việt Nam.
- Dưới 18 tuổi: không có mục tiêu giảm cân và tăng cơ. Nếu có bệnh, app không tự tạo thực đơn mà khuyên hỏi bác sĩ. Nếu chọn vegan, app cảnh báo về B12, canxi và sắt.

### 5.2 Giới hạn cứng (thực đơn tự tạo không bao giờ vi phạm)

| Trường hợp | Giới hạn |
|---|---|
| Vegan | Không nguyên liệu gốc động vật, gồm cả nước mắm, mắm, mỡ, trứng, sữa, mật ong |
| Nguyên liệu phải tránh | Loại mọi món có chứa |
| Gout | Loại nhóm nhiều purin (nội tạng, cá cơm, cá mòi, động vật có vỏ, nước hầm xương). Tổng thịt, cá, gia cầm không quá 150g/ngày. Purin từ đậu và rau không tính. Nước mắm dùng làm gia vị không bị loại |
| Cao huyết áp | Natri không quá 2.000 mg/ngày, cố gắng đạt 1.500 mg |
| Tiểu đường type 2 | **Mức trần mỗi ngày** là lượng tinh bột đường ứng với 50% calo mục tiêu. Cả ngày không vượt trần, không bữa nào quá 40% của trần. Trần là số cố định theo hồ sơ, không phụ thuộc lượng thực ăn. Đường thêm vào không quá 5% calo mục tiêu |
| Mỡ máu cao | Chất béo bão hoà không quá 7% calo mục tiêu |

Có nhiều bệnh thì áp dụng mọi giới hạn cùng lúc. **Bệnh luôn thắng mục tiêu.**

### 5.3 Mục tiêu mềm (cố đạt, không đạt thì nói rõ)
- Calo mỗi ngày lệch không quá 10%, đạm đạt ít nhất 90%.
- Chất xơ ít nhất 14g cho mỗi 1.000 kcal.
- Tinh bột đường và chất béo trong khoảng ở mục 5.1.
- Người không có bệnh: natri không quá 2.000 mg, đường thêm vào không quá 10% năng lượng.
- Món chính không lặp hai ngày liền, tối đa 2 lần mỗi tuần.
- Ưu tiên theo thứ tự: dùng đồ có trong tủ, dùng nốt phần còn lại của thứ phải mua nguyên bó hay nguyên vỉ cho bữa khác trong tuần, rồi đến tổng tiền đi chợ cả tuần thấp hơn.

Không tìm được thực đơn thoả giới hạn cứng thì để trống bữa đó, nêu lý do và gợi ý cách xử lý. Không âm thầm nới giới hạn.

### 5.4 Xét từng món có hợp hồ sơ không
Giới hạn của bệnh tính theo ngày, nên cần quy tắc riêng để gắn nhãn cho một món. Một món **không hợp** khi:
- chứa nguyên liệu bị cấm theo vegan, gout hoặc danh sách phải tránh, hoặc
- một phần ăn dùng quá **40% giới hạn cả ngày** về natri, tinh bột đường, đường thêm, chất béo bão hoà, hoặc 150g thịt cá, tuỳ bệnh đã chọn. Tính sau khi app đã tự giảm mặn, giảm đường.

Mốc 40% là quy ước của app để một món không chiếm gần hết phần của cả ngày. Đây không phải ngưỡng y khoa và giao diện không được trình bày như vậy. Theo quy tắc này, cơm trắng vẫn dùng được cho người tiểu đường, còn chè thì thường bị gắn nhãn.

### 5.5 Tự giảm mặn, giảm đường
Một thìa canh nước mắm đã chiếm phần lớn lượng natri của ngày. Vì vậy:
- **Công thức gốc viết ở mức nhạt vừa cho mọi người**, để một bữa đầy đủ khoảng 700 mg natri. Người không có bệnh nhờ đó thường đạt mức 2.000 mg mà không cần chỉnh gì.
- Nguyên liệu trong món được đánh dấu "gia vị mặn" hoặc "đường thêm". Người cao huyết áp được giảm thêm gia vị mặn, người tiểu đường được giảm đường.
- Định lượng đã giảm hiện ngay trong công thức, ví dụ "Nước mắm 1 thìa cà phê (đã giảm mặn)".

### 5.6 Lời nhắc an toàn
- Trang Hồ sơ và Thực đơn luôn có dòng: "Thông tin tham khảo, không thay chỉ định của bác sĩ."
- Người tiểu đường thấy thêm: nếu đang dùng insulin hoặc thuốc hạ đường huyết, hãy hỏi bác sĩ trước khi đổi lượng tinh bột.
- Vegan thấy thêm lời nhắc về vitamin B12.

## 6. Dữ liệu

**Nguyên liệu** (khoảng 120): tên, tên gọi khác, quầy, đơn vị bán, quy đổi ra gram, tỉ lệ ăn được, giá, có phải gia vị cơ bản, có gốc động vật, nhóm dị ứng, mức purin. Dinh dưỡng trên 100g phần ăn được: kcal, đạm, tinh bột đường, đường, béo, béo bão hoà, xơ, natri.
- Nguồn: Bảng thành phần thực phẩm Việt Nam (Viện Dinh dưỡng), thiếu thì dùng USDA FoodData Central. Mỗi dòng ghi nguồn. Không tự bịa số.
- Giá là ước lượng, ghi rõ như vậy trên giao diện, người dùng sửa được.

**Món ăn** (ít nhất 60, thêm đến khi đạt mục 8): tên, bữa phù hợp, vai trò (món mặn, rau hoặc canh, tinh bột, món đủ bữa như phở hay bún, bữa phụ), nguyên liệu cho 1 phần, các bước nấu, thời gian. Dinh dưỡng, giá và nhãn phù hợp **được tính từ nguyên liệu**, không nhập tay.

**Một bữa** là một món đủ bữa, hoặc món mặn + rau hoặc canh + tinh bột. App chỉnh khẩu phần theo bậc 0,25 để đạt calo: tinh bột 0,5–2,5 phần, món mặn 0,5–2 phần, món đủ bữa 0,75–1,5 phần. Vẫn thiếu thì thêm bữa phụ.

**Chi phí có hai con số:** giá món tính theo lượng dùng, tiền đi chợ tính theo lượng phải mua sau khi làm tròn. Giao diện ghi rõ để không nhầm.

**Nguyên liệu người dùng tự thêm** chỉ bắt buộc có tên và đơn vị. Thiếu dinh dưỡng, nhóm dị ứng hoặc nguồn gốc động vật thì món chứa nó có nhãn "thiếu dữ liệu" và không được tự chọn vào thực đơn.

**Lưu trữ:** ngay trên trình duyệt, có đánh số phiên bản để nâng cấp về sau. Có xuất và nhập file sao lưu, vì xoá dữ liệu trình duyệt sẽ mất hết.

## 7. Kỹ thuật

- Vite, React, TypeScript, Tailwind, Zustand, Vitest, Playwright, pnpm. Đây là bộ công cụ người dùng đã dùng ở các dự án khác.
- Tách phần tính toán (dinh dưỡng, luật, tạo thực đơn, gợi ý món, danh sách mua) khỏi giao diện, viết thành hàm thuần để kiểm thử.
- Bộ tạo thực đơn nhận một số ngẫu nhiên làm đầu vào, cùng đầu vào thì ra cùng kết quả. Chạy dưới 1 giây trên điện thoại tầm trung.
- Kết quả là trang tĩnh, chạy trên máy bằng một lệnh. Đưa lên mạng để dùng trên điện thoại là bước riêng, làm khi người dùng yêu cầu.

## 8. Khi nào coi là xong

1. **An toàn:** với mọi cách kết hợp 4 bệnh (có hoặc không), 3 mục tiêu và thường/vegan, thực đơn không vi phạm giới hạn cứng nào. Kiểm bằng test tự động với nhiều số ngẫu nhiên.
2. **Đủ bữa:** đủ 21 bữa chính, đạt mục tiêu mềm về calo và đạm trong các trường hợp thường gặp:
   - từng bệnh, từng mục tiêu, vegan khi đứng riêng
   - vegan kết hợp từng mục tiêu
   - từng bệnh kết hợp giảm cân
   - tiểu đường + cao huyết áp + mỡ máu cao, và gout + cao huyết áp
3. Các test trên chạy với nam và nữ, 18–75 tuổi, BMI 18,5–30, đủ các mức vận động, nhu cầu đến 3.500 kcal. Hồ sơ mà mục 5.1 không cho chọn giảm cân thì bỏ qua phần giảm cân.
4. Ngoài các trường hợp ở mục 2, app được phép để trống bữa hoặc không đạt mục tiêu mềm, nhưng phải nói rõ thiếu gì và vì sao. Danh sách mua cộng đồ trong tủ luôn đủ để nấu các bữa chưa nấu, trừ thứ không rõ số lượng đã ghi "kiểm lại".
5. Test trình duyệt chạy trọn luồng: nhập hồ sơ → tạo thực đơn → đổi món → đi chợ → tủ lạnh → gợi ý món.
6. Tắt mạng, app đã cài vẫn mở và dùng được.

## 9. Để người xây tự quyết

Thuật toán tạo thực đơn, cấu trúc thư mục, chi tiết giao diện và màu sắc, danh sách món cụ thể (miễn đạt mục 8), mức giảm mặn và giảm đường chính xác, cách làm tròn từng đơn vị bán.

## 10. Điều chỉnh sau khi đối chiếu nguồn (2026-12-28)

Mục 5 yêu cầu kiểm lại từng con số với nguồn gốc. Kết quả:

| Mục | Trước | Sau | Lý do |
|---|---|---|---|
| Đạm người lớn giữ cân | 1,0 g/kg | 1,13 g/kg | Nhu cầu dinh dưỡng khuyến nghị cho người Việt Nam 2016 |
| Natri dưới 18 tuổi | 2.000 mg | 1.300 mg (6–7 tuổi), 1.600 (8–9), 1.900 (10–11), 2.000 (từ 12) | Bảng 46, cùng sách |
| Tinh bột đường và béo dưới 18 tuổi | "theo bảng" | 55–65% và 20–30% năng lượng | Mục 3 và 4, cùng sách |
| Chất xơ của thực phẩm | Bảng thực phẩm Việt Nam | USDA | Bảng Việt Nam chỉ đo xơ thô, thấp hơn chất xơ thật |
| Natri của sữa tươi | 380 mg/100g theo bảng Việt Nam | 43 mg/100g theo USDA | Số trong bảng Việt Nam cao bất thường, có vẻ lỗi in |

**Hai mốc là quy ước của app, không tìm được nguồn ghi đúng con số đó:** trần 150g thịt cá mỗi ngày cho người gout, và trần 50% tinh bột đường cho người tiểu đường (Hiệp hội tiểu đường châu Âu khuyên 45–60%). Cả hai đều nằm ở phía chặt. App ghi rõ đây là quy ước.

**Làm tròn khi đi chợ (bổ sung cho mục 4.5 và 8.4):** định lượng trong công thức là số gram đã làm tròn, nên một quả chuối chia lại ra 1,005 quả. Thiếu dưới 3% lượng cần thì app coi như đủ, để không bắt mua thêm cả quả, cả bó vì vài gram.

### Điều chỉnh sau lượt kiểm tra độc lập (2026-12-28)

| Mục | Trước | Sau | Lý do |
|---|---|---|---|
| 4.2 Đổi hồ sơ khi đang có thực đơn | Đánh dấu món không còn hợp | Thực đơn, Đi chợ và Hồ sơ đều báo số món không hợp và số ngày vượt mức của bệnh. Hồ sơ cần bác sĩ thì mời bỏ các bữa chưa nấu | Từng món vẫn hợp nhưng cả ngày có thể vượt mức |
| 4.2 Bữa đã nấu | Tính theo hồ sơ hiện tại | Tính theo bệnh đã khai lúc nấu | Khai bệnh sau khi ăn không làm bữa đó nhạt đi |
| 4.3 "Hợp với tôi" | Mọi món không phạm điều gì | Bỏ cả món chưa xét được vì thiếu dữ liệu. Muốn thêm thì phải xác nhận | Chưa biết khác với an toàn |
| 4.5 Mục đã mua | Giữ nguyên khi thực đơn đổi | Tạo thực đơn mới thì dọn dấu của hôm trước, giữ dấu của hôm nay | Danh sách tuần mới lẫn đồ tuần cũ |
| 4.5 Bỏ dấu đã mua | Trừ lại tủ | Đã nấu một phần thì không bỏ dấu được, app nói rõ vì sao | Trừ lúc đó làm sai lượng trong tủ |
| 6 Xoá nguyên liệu tự thêm | Chưa nói | Hỏi lại, hoàn tác được. Nguyên liệu chỉ ẩn khỏi danh sách | Món và hồ sơ đang dùng nó vẫn phải đúng |
| 6 Dữ liệu hoặc file sao lưu hỏng một phần | Bỏ hết | Giữ phần đọc được, nói rõ phần đã bỏ | Hỏng một món không nên mất cả tủ lạnh và thực đơn |
| 6 Mắm tôm, tôm khô | Không có trong kho | Có, để trống dinh dưỡng, có nhóm dị ứng và purin | Người dị ứng tôm cua cần app nhận ra hai thứ này |
| 4.1 Nhóm dị ứng | Chỉ có tên nhóm | Ghi thêm "hạt cây không gồm dừa, lúa mì không gồm yến mạch" ngay dưới các nhóm | Người tránh gluten chọn "lúa mì" sẽ tưởng đã tránh cả yến mạch |

### Những điều thiết kế không nói, người xây tự quyết

| Quyết định | Nếu sai thì |
|---|---|
| Món thiếu bất kỳ dữ liệu nào (dinh dưỡng, nguồn gốc, dị ứng, purin) đều không được tự chọn | Món tự thêm phải khai đủ mới vào thực đơn tự động |
| Đạm ít nhất 15% năng lượng áp dụng cho mọi mục tiêu của người lớn, không chỉ giữ cân | Lượng đạm hơi cao hơn mức cần |
| Người không chay được ưu tiên món có thịt, cá, trứng. Tinh bột ưu tiên cơm. Một bữa không có hai món cùng nguyên liệu chính | Tiền cao hơn một chút so với thực đơn rẻ nhất |
| Món dùng được đồ trong tủ được cộng điểm | Bớt khoảng 2 món khác nhau mỗi tuần |
| Đồ trong tủ "không rõ bao nhiêu" tạm tính 300g khi xếp thực đơn. Đi chợ vẫn ghi "kiểm lại" | Thiếu đồ nếu trong tủ còn ít hơn |
| Có từ 85% lượng cần thì coi là đủ khi gợi ý món | Món hơi thiếu nguyên liệu |
| Hành lá, ngò, rau thơm, ớt, chanh từ 15g trở xuống không tính là thiếu, trừ khi có trong tên món | Món kém thơm |
| Hồ sơ mà app không tự lên thực đơn thì cũng không hiện mục tiêu mỗi ngày | Họ không thấy con số nào, phải hỏi bác sĩ |
| Khẩu phần sửa tay từ 0,25 đến 5 phần, rộng hơn khoảng app tự chọn | Người dùng chọn được phần quá lớn, app vẫn cảnh báo |
| Giá món và giá ngày làm tròn 1.000đ. Đi chợ hiện số đúng | Cộng tay lệch vài trăm đồng |
| "15,000" đọc là 15 nghìn, "1,5" vẫn là 1,5 | Sai với số lẻ ba chữ số như 1,125 |
| Bản đang viết dở (món, hồ sơ) chỉ giữ khi app còn mở | Đóng app là mất |
| Mật ong đổi thành đường ở 2 món. Ba món đổi sang rửa bằng muối | Vị hơi khác công thức quen |
| Ngày chưa đủ ba bữa thì ghi "chưa đủ bữa", không báo thiếu calo | Phải tự để ý bữa còn trống |
| Ô nhập có giới hạn độ dài, lượng, giá và dinh dưỡng, báo lỗi tại chỗ | Chặn nhầm một giá trị thật nhưng quá lớn |
| Tuổi tính theo năm sinh, không hỏi ngày sinh | Lệch tối đa một tuổi quanh ngày sinh nhật |
| Lời dặn bưởi với thuốc mỡ máu, huyết áp nằm trong công thức, không thành luật chặn | Người không đọc các bước nấu sẽ bỏ lỡ |
| File sao lưu bị sửa tay cố ý có thể đổi nhãn của nguyên liệu có sẵn | Chỉ xảy ra khi tự nhập file lạ |

Thuần kỹ thuật, không đổi cách dùng: bộ lên thực đơn tách thành 5 file. Bữa phụ được phép có một bước nấu. Mỗi lần đánh dấu đã mua thì tính lại cả danh sách, để bấm nhanh hai lần không cộng hai lần. App tự tạo mã cho món mới, vì hàm có sẵn của trình duyệt không chạy khi mở qua http trong mạng nhà.
