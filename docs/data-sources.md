# Nguồn số liệu

## Thành phần dinh dưỡng của thực phẩm

| Viết tắt | Nguồn |
|---|---|
| TPVN | Bảng thành phần thực phẩm Việt Nam 2007, Viện Dinh dưỡng, NXB Y học. 526 thực phẩm. Số sau chữ TPVN là mã trong bảng |
| USDA | [USDA FoodData Central](https://fdc.nal.usda.gov/), bộ SR Legacy (4/2018). Số sau chữ USDA là FDC ID |

Mỗi dòng trong [ingredients.ts](../src/data/ingredients.ts) có trường `source` ghi đúng mã đã dùng.

**Cách ghép hai nguồn**

- Năng lượng, đạm, béo, bột đường, tỉ lệ thải bỏ, purin: lấy TPVN, thiếu thì lấy USDA.
- Đường, natri, béo bão hoà: lấy TPVN nếu có, không thì USDA.
- Chất xơ: lấy USDA, vì TPVN chỉ đo xơ thô, thấp hơn chất xơ thật. Riêng mồng tơi, rau ngót, rau thơm thì USDA không có, và xơ thô của TPVN đã cao hơn loại gần giống, nên lấy TPVN.
- "Bột đường" là phần tiêu hoá được, đã trừ chất xơ.
- Đường không bao giờ ghi cao hơn tổng bột đường.

**Chỗ không lấy TPVN dù bảng có số**

| Thực phẩm | Lý do |
|---|---|
| Sữa tươi | TPVN ghi natri 380 mg/100g, USDA ghi 43 mg. Số của TPVN có vẻ lỗi in |
| Nấm hương khô | TPVN ghi đạm 36 g/100g, USDA ghi 9,6 g. Dùng số thấp để không tưởng món chay đủ đạm |
| Đậu que | TPVN ghi 73 kcal và 96 mg natri, USDA ghi 31 kcal và 6 mg. Số của TPVN giống đậu già có hạt |

**Chỗ dùng thực phẩm gần giống** vì không nguồn nào có đúng loại đó:

| Nguyên liệu | Ghi chú |
|---|---|
| Cá basa phi lê | USDA 175165; USDA ghi cá da trơn nuôi, loài gần nhất với cá basa |
| Cá lóc | TPVN 8022; USDA 175176 (chất xơ, natri, béo bão hoà); natri, béo bão hoà lấy theo cá rô phi |
| Tempeh | USDA 174272; USDA không ghi chất xơ nên app tính là 0 |
| Sườn non chay | TPVN 3021; USDA 174275 (chất xơ, đường); số liệu của bột đậu nành tách béo, nguyên liệu làm sườn non chay |
| Nấm hương khô | USDA 168436; tỉ lệ ăn được theo TPVN 4122; đạm trong TPVN cao bất thường nên dùng USDA |
| Rau muống | TPVN 4083; USDA 168462 (chất xơ; gần giống: rau bina) |
| Đậu que | USDA 169961; tỉ lệ ăn được theo TPVN 4029 |
| Đậu bắp | USDA 169260; tỉ lệ ăn được lấy theo đậu que |
| Rau mồng tơi | TPVN 4080; USDA 168462 (béo, đường, béo bão hoà; gần giống: rau bina) |
| Rau ngót | TPVN 4086; USDA 168462 (béo, đường, béo bão hoà; gần giống: rau bina) |
| Rau dền | TPVN 4073; USDA 168462 (chất xơ, đường, béo bão hoà; gần giống: rau bina) |
| Nấm rơm | TPVN 4125; USDA 168580 (chất xơ, đường, natri, béo bão hoà; gần giống: nấm bào ngư) |
| Nấm bào ngư | USDA 168580; tỉ lệ ăn được theo nấm rơm, TPVN 4125 |
| Nấm kim châm | USDA 169382; tỉ lệ ăn được theo nấm rơm, TPVN 4125 |
| Rau thơm | TPVN 4094; USDA 172232 (béo, đường, béo bão hoà; gần giống: húng quế) |
| Sả | USDA 168573; USDA không ghi chất xơ nên app tính là 0 |

**Chưa có số liệu:** mắm tôm và tôm khô. Không tìm được nguồn nào ghi đủ dinh dưỡng, nhất là natri, nên app để trống thay vì ước chừng. App vẫn ghi nhóm dị ứng (tôm cua) và purin cao để cảnh báo đúng người. Món có hai thứ này không được tự chọn vào thực đơn, và trang món ghi rõ tổng dinh dưỡng chưa gồm chúng.

Dinh dưỡng tính trên nguyên liệu sống, chưa trừ hao hụt khi nấu. Người dùng không uống hết nước dùng thì lượng muối thực tế thấp hơn con số trong app.

## Giá

Giá trong app là **ước lượng của người viết**, mức tháng 12/2026, không lấy từ bảng giá nào. Sửa được trong app.

## Mức dinh dưỡng khuyến nghị

| Luật trong app | Nguồn |
|---|---|
| Năng lượng người lớn: Mifflin-St Jeor | Mifflin và cộng sự, Am J Clin Nutr 1990;51:241-7 |
| Năng lượng, đạm, béo, bột đường, natri cho 6–17 tuổi; đạm người lớn 1,13 g/kg | Nhu cầu dinh dưỡng khuyến nghị cho người Việt Nam, Bộ Y tế, Viện Dinh dưỡng, 2016 (bảng 6, 8, 11, 46; phụ lục 1–4) |
| Giảm 500 kcal, sàn 1.200 kcal (nữ) và 1.500 kcal (nam) | Hướng dẫn AHA/ACC/TOS 2013 về thừa cân, béo phì |
| Đạm khi giảm cân 1,2–1,6 g/kg | Leidy và cộng sự, Am J Clin Nutr 2015;101:1320S |
| Đạm khi tập luyện 1,4–2,0 g/kg | Hiệp hội Dinh dưỡng Thể thao Quốc tế (ISSN), 2017 |
| Đạm từ 60 tuổi, ít nhất 1,2 g/kg | Nhóm PROT-AGE 2013: 1,0–1,2 g/kg, người còn vận động từ 1,2 g/kg |
| Bột đường 45–65%, béo 20–35% năng lượng | Khoảng phân bố của Viện Y học Hoa Kỳ (AMDR). Viện Dinh dưỡng Việt Nam khuyên béo không quá 25% |
| Chất xơ 14 g cho mỗi 1.000 kcal | IOM và FAO, dẫn trong sách 2016 của Viện Dinh dưỡng |
| Đường thêm vào dưới 10% năng lượng, tốt hơn là dưới 5% | Tổ chức Y tế Thế giới 2015 |
| Natri dưới 2.000 mg | Tổ chức Y tế Thế giới 2012 |
| Cao huyết áp: cố đạt 1.500 mg natri | Hướng dẫn AHA/ACC 2025: dưới 2.300 mg, hướng tới 1.500 mg |
| Mỡ máu cao: béo bão hoà dưới 7% năng lượng | Chế độ TLC, Viện Tim, Phổi, Máu Hoa Kỳ (NHLBI) |
| Gout: tránh nội tạng, hạn chế thịt đỏ, cá mòi, động vật có vỏ | Hội Thấp khớp học Hoa Kỳ (ACR) 2012 và 2020 |

**Quy ước của app, không phải ngưỡng y khoa:**

- Gout: tổng thịt cá không quá 150 g mỗi ngày.
- Tiểu đường: bột đường không quá 50% năng lượng, mỗi bữa không quá 40% mức đó. Hiệp hội tiểu đường châu Âu khuyên 45–60%, Hiệp hội tiểu đường Nhật Bản khuyên 50–60%.
- Một món bị gắn nhãn "không hợp" khi một phần dùng quá 40% giới hạn của cả ngày.
- Mức giảm mặn 40% và giảm đường 50% trong công thức.
- Một ngày được coi là đạt khi năng lượng lệch không quá 10% và đạm từ 90% mục tiêu trở lên.
- Đi chợ: thiếu dưới 3% lượng cần thì coi như đủ, để một quả chuối không thành hai.
- Gợi ý món từ tủ lạnh: có từ 85% lượng cần thì coi là đủ. Hành lá, ngò rí, rau thơm, ớt, chanh dưới 15 g mà tên món không nhắc tới thì không tính là thiếu.
- Đồ trong tủ không ghi lượng: khi lên thực đơn tạm tính là 300 g.
