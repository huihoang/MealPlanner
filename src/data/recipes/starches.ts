import { define, LUNCH_DINNER } from './define'

const tinhBot = define('tinh-bot', LUNCH_DINNER)

export const STARCHES = [
  tinhBot('com-trang', 'Cơm trắng', 30,
    { 'gao-te': 55 },
    [
      'Vo gạo nhẹ tay một lần.',
      'Thêm nước gấp khoảng 1,2 lần gạo rồi bấm nồi cơm điện.',
      'Cơm chín, để ủ thêm 10 phút rồi xới tơi.',
    ], { serving: 'bát' }),
  tinhBot('com-gao-lut', 'Cơm gạo lứt', 50,
    { 'gao-lut': 55 },
    [
      'Vo gạo lứt, ngâm nước ít nhất 1 giờ cho mềm.',
      'Thêm nước gấp khoảng 1,8 lần gạo, nấu bằng chế độ gạo lứt hoặc nấu hai lượt.',
      'Để ủ thêm 10–15 phút rồi xới tơi.',
    ], { serving: 'bát' }),
  tinhBot('com-gao-lut-dau-den', 'Cơm gạo lứt đậu đen', 60,
    { 'gao-lut': 40, 'dau-den': 15 },
    [
      'Ngâm đậu đen và gạo lứt qua đêm.',
      'Luộc đậu 20 phút cho gần mềm.',
      'Trộn đậu với gạo, thêm nước gấp khoảng 1,8 lần, nấu bằng nồi cơm điện rồi ủ 15 phút.',
    ], { serving: 'bát' }),
  tinhBot('khoai-lang-luoc', 'Khoai lang luộc', 25,
    { 'khoai-lang': 160 },
    [
      'Khoai lang rửa sạch, để nguyên vỏ.',
      'Cho vào nồi, đổ nước ngập nửa củ, đun sôi rồi hạ nhỏ lửa.',
      'Luộc 20 phút đến khi xiên đũa qua được, chắt nước, đậy nắp để lửa nhỏ 2 phút cho ráo.',
    ], { rare: true }),
  tinhBot('khoai-tay-luoc', 'Khoai tây luộc', 25,
    { 'khoai-tay': 200 },
    [
      'Khoai tây rửa sạch, bỏ mắt mầm và phần vỏ xanh.',
      'Luộc với nước ngập mặt 20 phút đến khi xiên đũa qua được.',
      'Bóc vỏ, cắt miếng, ăn nóng.',
    ], { rare: true }),
  tinhBot('bun-tuoi', 'Bún tươi', 5,
    { bun: 170 },
    [
      'Đun sôi một nồi nước.',
      'Trụng bún 15–20 giây.',
      'Vớt ra để thật ráo.',
    ], { serving: 'bát', rare: true }),
  tinhBot('bap-luoc', 'Bắp luộc', 25,
    { bap: 95 },
    [
      'Bắp bóc bớt vỏ ngoài, giữ lại lớp vỏ trong và râu cho ngọt nước.',
      'Đổ nước ngập bắp, đun sôi rồi hạ nhỏ lửa.',
      'Luộc 20 phút, vớt ra để ráo.',
    ], { rare: true }),
]
