import { define } from './define'

const phu = define('phu', ['phu'])
const traiCay = define('phu', ['phu'])

export const SNACKS = [
  // Trái cây
  traiCay('trai-chuoi', 'Chuối', 1, { chuoi: 98 }, ['Bóc vỏ chuối, ăn ngay.'], { serving: 'quả' }),
  traiCay('trai-tao', 'Táo', 3, { tao: 158 }, ['Rửa sạch táo, cắt miếng, bỏ lõi. Ăn cả vỏ để có thêm chất xơ.'], { serving: 'quả' }),
  traiCay('trai-oi', 'Ổi', 3, { oi: 190 }, ['Rửa sạch ổi, cắt miếng.'], { serving: 'quả' }),
  traiCay('trai-cam', 'Cam', 3, { cam: 152 }, ['Bóc cam ăn cả múi, đủ chất xơ hơn vắt nước.'], { serving: 'quả' }),
  traiCay('trai-buoi', 'Bưởi', 5, { buoi: 180 }, ['Gọt vỏ bưởi, tách múi. Đang uống thuốc mỡ máu hoặc huyết áp thì hỏi bác sĩ trước, vì bưởi có thể làm tăng tác dụng của một số thuốc.']),
  traiCay('trai-du-du', 'Đu đủ chín', 5, { 'du-du': 220 }, ['Gọt vỏ đu đủ, bỏ hạt, cắt miếng.']),
  traiCay('trai-dua-hau', 'Dưa hấu', 3, { 'dua-hau': 250 }, ['Gọt vỏ dưa hấu, cắt miếng.']),
  traiCay('trai-xoai', 'Xoài chín', 5, { xoai: 160 }, ['Gọt vỏ xoài, cắt miếng.']),
  traiCay('trai-le', 'Lê', 3, { le: 220 }, ['Rửa sạch lê, cắt miếng, bỏ lõi.'], { serving: 'quả' }),
  traiCay('trai-kiwi', 'Kiwi', 3, { kiwi: 172 }, ['Gọt vỏ kiwi hoặc bổ đôi, xúc ăn bằng thìa.']),
  traiCay('trai-nho', 'Nho', 3, { nho: 150 }, ['Ngâm rửa nho thật sạch, để ráo.']),

  // Sữa, trứng
  phu('ly-sua-tuoi', 'Sữa tươi không đường', 1, { 'sua-tuoi': 185 }, ['Uống sữa lạnh hoặc hâm ấm, không cần thêm đường.'], { serving: 'hộp' }),
  phu('ly-sua-tach-beo', 'Sữa tách béo không đường', 1, { 'sua-tach-beo': 185 }, ['Uống sữa lạnh hoặc hâm ấm, không cần thêm đường.'], { serving: 'hộp' }),
  phu('sua-chua-dau-tay', 'Sữa chua dâu tây', 5, { 'sua-chua': 100, 'dau-tay': 80 }, ['Rửa dâu tây, cắt đôi rồi trộn với sữa chua.']),
  phu('sua-chua-hy-lap-chuoi', 'Sữa chua Hy Lạp và chuối', 3, { 'sua-chua-hy-lap': 150, chuoi: 50 }, ['Cắt lát chuối, trộn với sữa chua.']),
  phu('trung-luoc', 'Trứng luộc', 12, { 'trung-ga': 50 }, ['Cho trứng vào nồi nước lạnh, đun sôi rồi luộc thêm 8 phút. Ngâm nước lạnh, bóc vỏ.'], { serving: 'quả' }),
  phu('bo-dam-sua-chua', 'Bơ dằm sữa chua', 5, { bo: 80, 'sua-chua': 100 }, ['Dằm nhuyễn bơ, trộn với sữa chua, để lạnh.']),
  phu('sinh-to-chuoi-yen-mach', 'Sinh tố chuối yến mạch', 5, { chuoi: 98, 'sua-tach-beo': 185, 'yen-mach': 30 }, ['Cho chuối, sữa và yến mạch vào máy xay, xay mịn, uống ngay.'], { serving: 'ly' }),
  phu('sinh-to-bo', 'Sinh tố bơ sữa tươi', 5, { bo: 100, 'sua-tuoi': 185, 'yen-mach': 20 }, ['Cho bơ, sữa và yến mạch vào máy xay, xay mịn, uống ngay.'], { serving: 'ly' }),
  phu('sua-chua-hat-dieu', 'Sữa chua yến mạch hạt điều', 5, { 'sua-chua': 100, 'yen-mach': 30, 'hat-dieu': 15, chuoi: 50 }, ['Trộn sữa chua với yến mạch, để 10 phút cho mềm.', 'Thêm chuối cắt lát và hạt điều giã dập.'], { serving: 'bát' }),
  phu('khoai-lang-sua', 'Khoai lang và sữa tươi', 25, { 'khoai-lang': 130, 'sua-tuoi': 185 }, ['Hấp khoai lang 20 phút đến khi mềm, ăn cùng sữa.']),
  phu('pho-mai-tao', 'Phô mai và táo', 3, { 'pho-mai': 20, tao: 100 }, ['Cắt phô mai và táo thành lát, ăn kèm nhau.']),

  // Vegan
  phu('ly-sua-dau-nanh', 'Sữa đậu nành không đường', 1, { 'sua-dau-nanh': 205 }, ['Uống sữa đậu nành lạnh hoặc hâm ấm.'], { serving: 'hộp' }),
  phu('dau-nanh-luoc', 'Đậu nành lông luộc', 10, { 'dau-nanh-long': 100, muoi: 0.3 }, ['Luộc đậu nành 5 phút với chút muối, để ráo.']),
  phu('hat-dieu-rang', 'Hạt điều', 1, { 'hat-dieu': 25 }, ['Dùng hạt điều rang không muối, một nắm nhỏ.']),
  phu('dau-phong-rang', 'Đậu phộng rang', 10, { 'dau-phong': 25 }, ['Rang đậu phộng lửa nhỏ 8–10 phút, không thêm muối.']),
  phu('khoai-lang-nuong', 'Khoai lang nướng', 35, { 'khoai-lang': 130 }, ['Rửa sạch khoai lang, nướng ở 200°C trong 30 phút đến khi mềm.']),
  phu('khoai-mon-luoc', 'Khoai môn luộc', 25, { 'khoai-mon': 120 }, ['Rửa sạch khoai môn, luộc 20 phút đến khi mềm, bóc vỏ.']),
  phu('sinh-to-bo-dau-phong', 'Sinh tố chuối bơ đậu phộng', 5, { chuoi: 98, 'sua-dau-nanh': 205, 'bo-dau-phong': 15, 'yen-mach': 20 }, ['Cho chuối, sữa đậu nành, bơ đậu phộng và yến mạch vào máy xay, xay mịn, uống ngay.'], { serving: 'ly' }),
  phu('yen-mach-bo-dau-phong', 'Yến mạch bơ đậu phộng và chuối', 8, { 'yen-mach': 40, 'sua-dau-nanh': 100, 'bo-dau-phong': 18, chuoi: 98 }, ['Đun yến mạch với sữa đậu nành và ít nước 4 phút cho mềm.', 'Trộn bơ đậu phộng vào khi còn nóng, thêm chuối cắt lát.'], { serving: 'bát' }),
  phu('tau-hu-gung', 'Tàu hũ nước đường gừng', 15, { 'dau-hu-non': 200, gung: 4, duong: 10 }, ['Đun đường với ít nước và gừng thái lát 5 phút cho thơm.', 'Hấp nóng đậu hũ non, múc ra bát, chan nước đường gừng.'], { serving: 'bát', rare: true }),
  phu('che-dau-xanh', 'Chè đậu xanh', 45, { 'dau-xanh': 40, 'nuoc-cot-dua': 15, duong: 20 }, ['Ngâm đậu xanh 2 giờ, nấu với nước 25–30 phút đến khi nhừ.', 'Thêm đường, khuấy tan, nấu thêm 5 phút.', 'Múc ra bát, rưới nước cốt dừa.'], { serving: 'bát', rare: true }),
]
