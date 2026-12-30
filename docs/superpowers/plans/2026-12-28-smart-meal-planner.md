# Smart Meal Planner Implementation Plan

> Đã làm xong toàn bộ ngày 2026-12-28. Những chỗ làm khác kế hoạch và lý do: mục 10 của bản thiết kế.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app tiếng Việt cho một người: lên thực đơn 7 ngày theo tuổi, bệnh, mục tiêu; tính chi phí; ra danh sách đi chợ; gợi ý món từ nguyên liệu đang có.

**Architecture:** Toàn bộ tính toán là hàm thuần trong `src/domain`, không phụ thuộc React. Dữ liệu món và nguyên liệu là file TypeScript tĩnh trong `src/data`. Trạng thái nằm trong một store Zustand lưu vào localStorage. Giao diện chỉ đọc store, gọi hàm thuần rồi hiển thị.

**Tech Stack:** Vite 8, React 19, TypeScript, Tailwind 4, Zustand 5, Zod 4, vite-plugin-pwa 2, Vitest 5, Playwright 1.66, pnpm, font Be Vietnam Pro đóng gói sẵn.

**Spec:** `docs/superpowers/specs/2026-12-28-smart-meal-planner-design.md`

## Global Constraints

- Giao diện tiếng Việt. Thiết kế cho màn hình 375px trước, dùng tốt trên máy tính.
- Không máy chủ, không tài khoản, không gọi mạng khi chạy.
- Thực đơn tự tạo không bao giờ vi phạm giới hạn cứng (spec 5.2). Không đạt mục tiêu mềm thì phải nói rõ.
- Mọi con số dinh dưỡng nằm trong `src/domain/rules.ts` hoặc `src/data`, có ghi nguồn. Không tự bịa số.
- Dòng "Thông tin tham khảo, không thay chỉ định của bác sĩ." luôn có ở trang Hồ sơ và Thực đơn.
- Mốc 40% và 150g thịt cá là quy ước của app, không được trình bày như ngưỡng y khoa.
- Bộ tạo thực đơn: cùng đầu vào và `seed` thì cùng kết quả, dưới 1 giây khi CPU bị làm chậm 4 lần.
- Ngày là chuỗi `YYYY-MM-DD` theo giờ địa phương. Không dùng `toISOString()` để lấy ngày.
- Thư mục chưa có git và người dùng chưa yêu cầu commit, nên các bước commit được bỏ. Mỗi task kết thúc khi `pnpm check` (typecheck + test) sạch.

## Review Focus

1. **Món hoặc nguyên liệu bị xoá, sửa trong khi thực đơn đang dùng nó:** thực đơn, đi chợ, tủ lạnh vẫn mở được và tính đúng phần còn lại. (Task 8)
2. **Nhập số kiểu Việt Nam:** "1,5", "1.000", ô trống, 0, số âm, chữ. Phải hiểu đúng hoặc báo lỗi tại chỗ, không bao giờ ra NaN. (Task 1)
3. **Hồ sơ quá ngặt** (vegan + tránh đậu nành + lúa mì + hạt): kết thúc nhanh, bữa trống có lý do, không treo và không báo thành công giả. (Task 6)
4. **Qua nửa đêm và múi giờ:** 23:30 hay 0:30 giờ Việt Nam vẫn ra đúng ngày hôm nay. (Task 1)
5. **File sao lưu hỏng hoặc dữ liệu cũ:** báo lỗi dễ hiểu, dữ liệu đang có không bị ghi đè. (Task 8)

---

## File Structure

| File | Trách nhiệm |
|---|---|
| `src/domain/types.ts` | Mọi kiểu dữ liệu dùng chung |
| `src/domain/format.ts`, `dates.ts`, `rng.ts` | Đọc số, tìm không dấu, tiền, đơn vị; ngày địa phương; số ngẫu nhiên có seed |
| `src/domain/rules.ts` | Hằng số dinh dưỡng kèm nguồn |
| `src/domain/targets.ts` | Hồ sơ thành mục tiêu mỗi ngày, mục tiêu nào bị chặn và vì sao |
| `src/domain/nutrition.ts` | Giảm mặn, giảm đường, dinh dưỡng và giá của một món |
| `src/domain/suitability.ts` | Món có hợp hồ sơ không, vì sao |
| `src/domain/day.ts` | Tổng một ngày: vi phạm cứng, mục tiêu mềm |
| `src/domain/planner.ts` | Tạo thực đơn, gợi ý đổi món |
| `src/domain/fridge.ts`, `suggest.ts`, `shopping.ts` | Cộng trừ tủ lạnh; nguyên liệu ra món; danh sách mua |
| `src/data/ingredients.ts` | Nguyên liệu, dinh dưỡng, giá, nguồn |
| `src/data/recipes/*.ts` | Món theo nhóm: sáng, đủ bữa, mặn, mặn chay, rau canh, tinh bột, bữa phụ |
| `src/store/store.ts`, `backup.ts` | Trạng thái, lưu trữ, xuất nhập |
| `src/ui/*` | Khung app, 4 màn hình, hồ sơ, trang món, hộp thoại |
| `tests/domain`, `tests/data`, `tests/store`, `tests/e2e` | Test |

---

### Task 1: Khung dự án và tiện ích

**Files:** Create `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/domain/{types,format,dates,rng}.ts`. Test `tests/domain/{format,dates}.test.ts`.

**Interfaces — Produces:**
- `parseNumber(input: string): number | null` — hiểu "1,5" "1.5" "1.000" "12.500"; trả `null` với chuỗi rỗng, chữ, số âm.
- `searchKey(s: string): string` — bỏ dấu, thường hoá, `đ` thành `d`.
- `money(vnd: number): string` — "85.000đ". `num(n: number, digits?: number): string` — "1,5".
- `formatQty(ing: Ingredient, edibleGrams: number): string` — "1 quả", "1½ thìa cà phê", "120g".
- `toDateKey(d: Date): string`, `addDays(key: string, n: number): string`, `defaultStart(now: Date): string`, `dayLabel(key: string): string` ("Thứ 2"), `shortDate(key: string): string` ("28/12").
- `makeRng(seed: number): () => number`.
- Kiểu trong `types.ts`: `Nutrients` (kcal, protein, carb, sugar, fat, satFat, fiber, sodium), `Ingredient`, `Recipe {id,name,role,slots,minutes,items:{id,g}[],steps}`, `Role = 'man'|'rau-canh'|'tinh-bot'|'du-bua'|'phu'`, `MealSlot = 'sang'|'trua'|'toi'|'phu'`, `Condition = 'tieu-duong'|'huyet-ap'|'gout'|'mo-mau'`, `Goal = 'giu-can'|'giam-can'|'tang-co'`, `Profile`, `PlanItem {recipeId,portion}`, `Meal`, `DayPlan = Record<MealSlot, Meal>`, `Plan = Record<string, DayPlan>`, `Fridge = Record<string, {grams: number | null}>`, `Catalog {ingredients: Map, recipes: Map}`.

- [x] Viết test
```ts
expect(parseNumber('1,5')).toBe(1.5); expect(parseNumber('1.000')).toBe(1000); expect(parseNumber('12.500')).toBe(12500)
expect(parseNumber('1.5')).toBe(1.5); expect(parseNumber('0')).toBe(0)
for (const bad of ['', '  ', 'abc', '-3', '1,2,3', 'NaN', '1e5']) expect(parseNumber(bad)).toBeNull()
expect(searchKey('Đậu hũ Sốt Cà')).toBe('dau hu sot ca'); expect(money(85000)).toBe('85.000đ')
expect(toDateKey(new Date(2026, 11, 28, 23, 30))).toBe('2026-12-28'); expect(toDateKey(new Date(2026, 11, 28, 0, 30))).toBe('2026-12-28')
expect(addDays('2026-12-28', 6)).toBe('2027-01-03'); expect(dayLabel('2026-12-28')).toBe('Thứ 2'); expect(dayLabel('2027-01-03')).toBe('Chủ nhật')
expect(defaultStart(new Date(2026, 11, 28, 8, 59))).toBe('2026-12-28'); expect(defaultStart(new Date(2026, 11, 28, 9, 0))).toBe('2026-12-29')
```
- [x] Chạy `pnpm vitest run`, thấy FAIL; viết code; chạy lại, PASS (chạy thêm với `TZ=America/Los_Angeles` và `TZ=Asia/Ho_Chi_Minh`)

### Task 2: Nguyên liệu

**Files:** Create `src/data/ingredients.ts`, `docs/data-sources.md`. Test `tests/data/ingredients.test.ts`.

**Interfaces — Produces:** `INGREDIENTS: Ingredient[]`. Mỗi dòng có `id, name, aliases, aisle, edible (0–1), sell {label, grams, price}, unit?, nutrition, animal, allergens, purine, meat?, salty?, addedSugar?, staple?, source`. `grams` ở `sell` và `unit` là lượng mua về (chưa bỏ vỏ), `nutrition` tính trên 100g ăn được.

Quy tắc ghép nguồn:
- kcal, đạm, béo, bột đường, tỉ lệ thải bỏ: Bảng thành phần thực phẩm Việt Nam 2007; thiếu thì USDA SR Legacy.
- Chất xơ: luôn USDA. Đường, natri, béo bão hoà: bảng Việt Nam nếu có, không thì USDA.
- `carb` của dòng USDA = carbohydrate − chất xơ, để cùng nghĩa với "glucid" của bảng Việt Nam.
- `purine: 'cao'` cho nội tạng, cá cơm, cá mòi, tôm cua, nghêu sò, mực, xương hầm; `'vua'` cho thịt, gia cầm, cá khác; còn lại `'thap'`.

- [x] Viết test: id không trùng; có `source`; `0 < edible <= 1`; giá > 0; `|kcal − (4·đạm + 4·bột đường + 9·béo)| ≤ max(25, 20% kcal)` trừ danh sách ngoại lệ có ghi lý do; mọi nguyên liệu `meat` đều `animal`; `nuoc-mam` có nhóm `ca`; `nuoc-tuong` có `dau-nanh` và `lua-mi`; `tom` có `tom-cua` và `purine: 'cao'`
- [x] FAIL, sinh dữ liệu từ hai bảng gốc, PASS
- [x] Viết `docs/data-sources.md`: nguồn, cách ghép, các chỗ dùng thực phẩm gần giống

### Task 3: Mục tiêu dinh dưỡng

**Files:** Create `src/domain/{rules,targets}.ts`. Test `tests/domain/targets.test.ts`.

**Interfaces — Produces:**
- `ageOf(p, today)`, `bmiOf(p)`, `goalBlocks(p, today): Partial<Record<Goal, string>>`, `autoPlanBlock(p, today): string | null`
- `computeTargets(p, today): Targets` với `Targets { kcal, protein, carb: {min,max}, fat: {min,max}, fiber, sodium: {max, aim?, hard}, addedSugar: {max, hard}, satFat: {max} | null, carbCap: {day, meal} | null, meatCap: number | null, notes: TargetNote[] }` và `TargetNote {key, label, value, why, source}`

- [x] Viết test (hôm nay = 2026-12-28)
```ts
// nam 1991, 170cm, 65kg, vận động vừa, giữ cân
expect(t.kcal).toBe(2390); expect(t.protein).toBe(90); expect(t.sodium).toMatchObject({ max: 2000, hard: false })
// nữ 1996, 158cm, 60kg, nhẹ, giảm cân
expect(t.kcal).toBe(1260); expect(t.protein).toBe(84)
// nữ 1966, 155cm, 70kg, nhẹ, giảm cân: tối đa 300 kcal, đạm theo cân nặng ở BMI 25
expect(t.kcal).toBe(1360); expect(t.protein).toBe(84)
// nam 2001, 175cm, 70kg, nhiều, tăng cơ
expect(t.kcal).toBe(3180); expect(t.protein).toBe(126)
// nam 2016, vừa (10 tuổi)
expect(t.kcal).toBe(2150); expect(t.protein).toBe(50); expect(t.sodium.max).toBe(1900)
// nữ 1956, 150cm, 45kg, ít: chặn giảm cân vì mức sàn cao hơn mức giữ cân
expect(goalBlocks(p, today)['giam-can']).toMatch(/1\.200/)
// 1.800 kcal + tiểu đường: trần 225g/ngày, 90g/bữa, đường thêm 22,5g; mỡ máu: 14g; gout: 150g; huyết áp: cứng 2000, cố đạt 1500
```
- [x] Chặn tự tạo thực đơn: `specialCare`, dưới 6 tuổi, dưới 18 có bệnh. BMI < 18,5 chặn giảm cân. Dưới 18 chặn giảm cân và tăng cơ. Mục tiêu bị chặn thì `computeTargets` tính như giữ cân
- [x] FAIL, viết code, PASS

### Task 4: Dinh dưỡng món và xét phù hợp

**Files:** Create `src/domain/{nutrition,suitability}.ts`. Test `tests/domain/{nutrition,suitability}.test.ts`.

**Interfaces — Produces:**
- `adjustedItems(recipe, catalog, conditions): {id, g, original, reduced}[]` — cao huyết áp: gia vị mặn × 0,6; tiểu đường: đường thêm × 0,5
- `dishNutrition(recipe, portion, catalog, conditions): Dish` với `Dish = Nutrients & {addedSugar, meat, missing: string[]}`
- `dishCost(recipe, portion, catalog, conditions): number` — tính cả phần thải bỏ
- `checkRecipe(recipe, profile, targets, catalog): {ok: boolean, reasons: string[], missing: string[]}`

- [x] Viết test bằng catalog giả nhỏ: 10g nước mắm (7.720 mg/100g) cho 772 mg, cao huyết áp còn 463,2 mg; giá 100g ăn được của rau thải bỏ 20% bằng giá 125g; vegan loại món có nước mắm và nêu tên; tránh nhóm `ca` loại nước mắm; gout loại gan và món có 61g thịt (quá 40% của 150g) nhưng giữ món 60g; món thiếu dinh dưỡng có `missing`; không có hồ sơ thì mọi món `ok`; cơm trắng 1 phần `ok` với người tiểu đường 1.800 kcal
- [x] FAIL, viết code, PASS

### Task 5: Kho món

**Files:** Create `src/data/recipes/{breakfast,onedish,mains,veganMains,vegetables,starches,snacks}.ts`, `src/data/catalog.ts`. Test `tests/data/recipes.test.ts`.

**Interfaces — Produces:** `RECIPES: Recipe[]`, `buildCatalog(custom?): Catalog`.

Quy tắc viết món: định lượng cho 1 phần, tính theo gram phần ăn được. Món mặn 180–320 kcal, natri 250–550 mg. Rau canh dưới 320 mg natri. Một bữa đủ khoảng 700 mg. Rau canh nêm muối thay nước mắm khi hợp vị, để người ăn vegan dùng được.

- [x] Viết test: ít nhất 60 món; id nguyên liệu tồn tại; ít nhất 3 bước nấu; không trùng tên; vegan có ≥6 món sáng, ≥10 món mặn, ≥8 rau canh; với hồ sơ chuẩn, mỗi bệnh có ≥6 món sáng, ≥8 món mặn, ≥8 rau canh hợp; mọi nguyên liệu cần nấu được nhắc trong các bước
- [x] FAIL, viết món, PASS

### Task 6: Tạo thực đơn

**Files:** Create `src/domain/{day,planner}.ts`. Test `tests/domain/{day,planner}.test.ts`, `tests/domain/planner.safety.test.ts`, `tests/domain/planner.coverage.test.ts`.

**Interfaces — Produces:**
- `evaluateDay(day: DayPlan, ctx: {profile, targets, catalog}): DayReport` với `DayReport {total: Dish, cost, hard: Issue[], soft: Issue[], good: string[]}`, `Issue {key, text}`
- `generatePlan(input: {profile, targets, catalog, dates: string[], keep: Plan, fridge, staples: Set<string>, seed}): {plan: Plan, blanks: {date, slot, reason}[]}`
- `swapOptions(input: {date, slot, index, plan, ...}): {recipeId, portion}[]` — tối đa 3, cùng vai trò, không làm ngày vi phạm giới hạn cứng

Cách tạo: đi từng ngày. Mỗi ngày lấy ngẫu nhiên nhiều bộ món hợp hồ sơ, chỉnh khẩu phần theo bậc 0,25 bằng cách leo dốc từng món, chấm điểm rồi giữ bộ tốt nhất không vi phạm giới hạn cứng. Điểm gồm lệch calo, thiếu đạm, xơ, khoảng bột đường và béo, natri, đường, lặp món, và **tiền phải mua thêm** so với tủ lạnh cộng phần thừa của các ngày trước. Cách tính tiền này tự ưu tiên đồ có sẵn, rồi phần còn thừa, rồi món rẻ. Thiếu calo hoặc đạm mới thêm bữa phụ (1–3 món).

- [x] Viết test
  - `cùng seed cho cùng thực đơn`, `khác seed cho thực đơn khác`
  - `giữ nguyên bữa đã nấu`
  - `món chính không lặp hai ngày liền và tối đa 2 lần` với hồ sơ không bệnh
  - `ưu tiên đồ trong tủ`: có sẵn 600g ức gà và 500g bông cải thì số lần dùng ức gà nhiều hơn khi tủ trống
  - `hồ sơ quá ngặt`: vegan + tránh đậu nành, lúa mì, đậu phộng, hạt cây; dưới 2 giây; mọi bữa trống có lý do
  - `an toàn`: 16 tổ hợp bệnh × 3 mục tiêu × 2 chế độ ăn × nhiều seed và thể trạng; `evaluateDay(...).hard` luôn rỗng, mọi món `checkRecipe(...).ok`
  - `đủ bữa`: các trường hợp ở mục 8.2 của spec × nam/nữ × tuổi 18, 45, 75 × BMI 18,5, 24, 30 × vận động ít, vừa, nhiều, đến 3.500 kcal; đủ 21 bữa, calo lệch ≤ 10%, đạm ≥ 90%
- [x] FAIL, viết code, chỉnh món đến khi PASS

### Task 7: Tủ lạnh, gợi ý món, đi chợ

**Files:** Create `src/domain/{fridge,suggest,shopping}.ts`. Test cùng tên trong `tests/domain`.

**Interfaces — Produces:**
- `mealNeeds(meal, catalog, conditions): Map<string, number>` — gram mua về
- `cookMeal(fridge, needs, staples): {fridge, used: Record<string, number>}`, `uncookMeal(fridge, used): Fridge`
- `suggestRecipes({catalog, fridge, staples, profile, targets, showAll}): {ready: Suggestion[], almost: Suggestion[]}` với `Suggestion {recipe, missing: {id, grams}[], uses: string[]}`
- `buildShopping({plan, today, fridge, catalog, staples, conditions, bought, manual}): {groups: {aisle, lines: ShopLine[]}[], total, checkCount}` với `ShopLine {id, name, units, grams, cost, status: 'can-mua'|'kiem-lai'|'da-mua'}`
- `shoppingText(list): string`

- [x] Viết test: nấu khi tủ thiếu không ra số âm; hoàn tác trả đúng lượng cũ; lượng không rõ giữ nguyên; gợi ý bỏ qua gia vị cơ bản, "thiếu 100g thịt bò" khi có một phần, chỉ gợi ý món dùng ít nhất 1 thứ trong tủ; danh sách mua làm tròn lên theo đơn vị bán, bỏ bữa đã nấu và bữa đã qua, thứ không rõ lượng là `kiem-lai` và không tính tiền; mua xong mục vẫn hiện `da-mua`; thực đơn tăng thêm nhu cầu thì có thêm dòng `can-mua`
- [x] Test tính chất: với 20 thực đơn ngẫu nhiên, đồ trong tủ + danh sách mua ≥ nhu cầu của mọi bữa chưa nấu
- [x] FAIL, viết code, PASS

### Task 8: Lưu trữ

**Files:** Create `src/store/{store,backup}.ts`. Test `tests/store/{store,backup}.test.ts`.

**Interfaces — Produces:** `useApp` (Zustand, khoá localStorage `smart-meal-planner`, `version: 1`) với trạng thái `{profile, plan, fridge, staples, prices, customIngredients, customRecipes, bought, manual, seed}` và hành động `saveProfile, generateWeek(start), swapItem, setPortion, addItem, removeItem, toggleCooked, setFridge, removeFridge, setPrice, toggleBought, addManual, toggleManual, removeManual, clearBought, saveRecipe, deleteRecipe, restoreRecipe, saveIngredient, toggleStaple, replaceAll`. `exportBackup(state): string`, `parseBackup(text): {ok: true, state} | {ok: false, error: string}`.

- [x] Viết test: tạo thực đơn mới thay bữa chưa nấu từ ngày bắt đầu trở đi, giữ ngày trước đó và bữa đã nấu; đánh dấu mua cộng tủ lạnh, bỏ dấu trừ lại; bấm hai lần không cộng hai lần; xoá món tự thêm đang có trong thực đơn thì các hàm tính vẫn chạy; sửa món có sẵn rồi khôi phục ra bản gốc; xuất rồi nhập ra đúng trạng thái; file không phải JSON, JSON của app khác đều trả `ok: false` với câu tiếng Việt và trạng thái không đổi (thiếu trường, số âm: sau lượt kiểm tra độc lập đổi thành bỏ riêng phần hỏng và nói rõ); localStorage hỏng thì app khởi động với dữ liệu trống và giữ bản hỏng ở khoá phụ
- [x] FAIL, viết code, PASS

### Task 9: Giao diện: khung, Hồ sơ, Món ăn, trang món

**Files:** Create `src/ui/{App,nav,router,Sheet,DishPlate,common}.tsx`, `src/ui/profile/*`, `src/ui/recipes/*`, `src/styles.css`.

Hướng hình ảnh: gốm men lam Bát Tràng. Nền trắng sứ, mực xanh cô-ban cho chữ và nút chính, xanh lá cho "đạt", vàng nghệ cho "lưu ý", đỏ ớt cho "vượt". Mỗi món có hình đĩa hoặc bát vẽ bằng SVG, viền men lam, màu ruột theo nguyên liệu chính. Chữ Be Vietnam Pro.

- [x] Định tuyến bằng hash để nút quay lại hoạt động: `#/thuc-don`, `#/mon-an`, `#/mon-an/:id`, `#/tu-lanh`, `#/di-cho`, `#/ho-so`
- [x] Hồ sơ: đủ trường ở spec 4.1; lỗi nhập hiện ngay dưới ô; mục tiêu bị chặn hiện lý do; lưu xong hiện mục tiêu mỗi ngày kèm giải thích và nguồn; xuất, nhập sao lưu
- [x] Món ăn: tìm không dấu, lọc, nhãn lý do; trang món đổi số phần thì định lượng, dinh dưỡng, giá đổi theo; thêm, sửa, xoá, khôi phục; thêm nguyên liệu mới ngay trong form món
- [x] Mở app thật ở 375px và 1280px, chụp màn hình để kiểm tra

### Task 10: Giao diện: Thực đơn, Tủ lạnh, Đi chợ

**Files:** Create `src/ui/plan/*`, `src/ui/fridge/*`, `src/ui/shopping/*`.

- [x] Thực đơn: đủ hành vi ở spec 4.2, gồm chuyển tuần, tạo và tạo lại có xác nhận, đổi món, khẩu phần, thêm món có cảnh báo, đã nấu và hoàn tác, bữa trống có lý do, món không còn hợp sau khi đổi hồ sơ
- [x] Tủ lạnh: nhập nhanh có gợi ý, số lượng tuỳ chọn, gợi ý món ngay bên dưới, sửa danh sách gia vị luôn có
- [x] Đi chợ: nhóm theo quầy, đánh dấu, thêm mục, sửa giá, sao chép, ghi rõ hai loại chi phí
- [x] Mở app thật ở 375px và 1280px, chụp màn hình để kiểm tra

### Task 11: PWA, test trình duyệt, tài liệu

**Files:** Modify `vite.config.ts`. Create `public/*` (icon), `playwright.config.ts`, `tests/e2e/{flow,offline,edge}.spec.ts`, `README.md`.

- [x] `flow.spec.ts`: nhập hồ sơ → tạo thực đơn → đổi món → đi chợ → tủ lạnh → gợi ý món → xem cách nấu → đánh dấu đã nấu
- [x] `offline.spec.ts`: mở app, chờ service worker, tắt mạng, tải lại, vẫn dùng được
- [x] `edge.spec.ts`: hồ sơ gout + vegan; hồ sơ có bệnh thận không tự tạo; không tràn ngang ở 375px; tạo thực đơn dưới 1 giây khi CPU chậm 4 lần
- [x] `README.md`: cách chạy, cách sửa món và giá, giới hạn
- [x] `pnpm check` và `pnpm e2e` sạch
