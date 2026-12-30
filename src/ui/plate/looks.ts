import type { Aisle, Catalog, Recipe } from '../../domain/types'

export type Shape =
  | 'leaf' | 'slab' | 'cube' | 'slice' | 'citrus' | 'ring' | 'stick' | 'ball' | 'floret' | 'egg' | 'fish' | 'shrimp' | 'mushroom' | 'bread'
  // Phủ kín lòng đĩa hoặc bát
  | 'noodles' | 'grains' | 'cream'

export interface Look {
  shape: Shape
  fill: string
  /** Nét vẽ trên miếng: gân lá, thớ thịt, hạt. */
  ink: string
}

const BASES: ReadonlySet<Shape> = new Set(['noodles', 'grains', 'cream'])

/** Hình và màu của nguyên liệu, gộp theo dáng: "hình | màu | nét" rồi đến các id. */
const GROUPS: [string, string][] = [
  ['slab #A9614A #7E4230', 'thit-heo-nac suon-heo thit-vit thit-bo'],
  ['slab #C98A72 #F6E3D8', 'thit-ba-chi'],
  ['slab #8A5347 #6A3A31', 'gan-heo'],
  ['slab #E3B06A #B9833E', 'uc-ga dui-ga ga-ta'],
  ['slab #EE8D66 #FBD3BF', 'ca-hoi'],
  ['slab #C9837A #A35F57', 'ca-ngu'],
  ['fish #9DB0C4 #5F7690', 'ca-loc ca-chep ca-trich'],
  ['fish #DE9A84 #A9614A', 'ca-dieu-hong'],
  ['slab #EFE3CF #C4B08C', 'ca-basa ca-thu'],
  ['stick #7C6A55 #5B4B3A', 'luon'],
  ['shrimp #EF8A5B #C35F33', 'tom cua-be tom-kho'],
  ['ring #F1E4E6 #C9A6B0', 'muc'],
  ['ball #7A5B52 #55403A', 'so-huyet'],
  ['egg #FFFFFF #F2A81D', 'trung-ga trung-vit trung-cut'],
  ['cream #FDFBF4 #E6DFC9', 'sua-tuoi sua-tach-beo sua-chua sua-chua-hy-lap sua-dau-nanh'],
  ['cube #F6D36B #D3A93A', 'pho-mai'],
  ['cube #F7E6B8 #D9BE7C', 'dau-hu'],
  ['cube #FFFBEF #E3D9BE', 'dau-hu-non'],
  ['cube #D9B98A #A8834F', 'tempeh'],
  ['cube #B07B52 #7F5433', 'suon-non-chay'],
  ['grains #FFFFFF #C9D2DE', 'gao-te'],
  ['grains #C98F6B #93583A', 'gao-lut'],
  ['grains #FBF3DC #D9C48F', 'gao-nep'],
  ['grains #EBD7AE #B99A62', 'yen-mach'],
  ['noodles #FBF7EE #CFC5AE', 'banh-pho bun banh-trang'],
  ['noodles #E5E3DA #AFA995', 'mien-dong'],
  ['noodles #F6D679 #CB9F34', 'mi-trung'],
  ['bread #E0A65A #A86E2C', 'banh-mi'],
  ['bread #B98350 #7F5229', 'banh-mi-nguyen-cam'],
  ['slab #F0DDB4 #CDB07A', 'bot-mi'],
  ['ball #C9C36A #97903A', 'dau-xanh'],
  ['ball #4A3A45 #2E222B', 'dau-den'],
  ['ball #A24A3F #6F2D25', 'dau-do'],
  ['ball #D9A871 #A8763E', 'dau-phong hat-dieu bo-dau-phong'],
  ['leaf #3F9A55 #1F6B36', 'rau-muong cai-be-xanh cai-thia mong-toi rau-ngot rau-lang'],
  ['leaf #5CAB5E #2F7A3A', 'cai-cuc xa-lach he can-tay'],
  ['leaf #9C4F74 #6B2F4C', 'rau-den'],
  ['leaf #CFE2A6 #93B45E', 'bap-cai'],
  ['floret #4C9A52 #2C6E35', 'bong-cai-xanh'],
  ['floret #F6EFDA #D2C49A', 'bong-cai-trang'],
  ['slice #F08A33 #C4611A', 'ca-rot'],
  ['slice #E4553F #F6A08F', 'ca-chua'],
  ['slice #D7ECB8 #79AE52', 'dua-leo kho-qua muop bau'],
  ['slice #A9D08A #5E9444', 'dau-bap'],
  ['stick #58A44F #357A33', 'dau-que mang-tay'],
  ['ball #7DBB54 #4F8B2F', 'dau-ha-lan dau-nanh-long'],
  ['cube #DDEBC2 #A8C383', 'su-su su-hao bi-dao'],
  ['cube #F0A23A #C97A17', 'bi-do'],
  ['slice #8B5FA3 #E9DDF0', 'ca-tim'],
  ['stick #F6F1DE #D5CBA4', 'gia-do'],
  ['stick #EFD489 #C4A34B', 'mang-tuoi'],
  ['slice #FBFAF4 #D7D3C2', 'cu-cai-trang'],
  ['slice #EFA23F #B96B1C', 'khoai-lang'],
  ['cube #F3D67C #CBA644', 'khoai-tay'],
  ['cube #C9B4CC #94799A', 'khoai-mon'],
  ['ball #F5C93B #CC9A12', 'bap'],
  ['mushroom #D8C3A2 #9A7E55', 'nam-rom nam-bao-ngu nam-kim-cham'],
  ['mushroom #A77B58 #6E4C31', 'nam-huong nam-mo'],
  ['stick #DB4B38 #A62F20', 'ot-chuong'],
  ['ring #EBDDEA #B894B6', 'hanh-tay'],
  ['citrus #F6D24A #CDA21E', 'dua'],
  ['citrus #F39A2C #FCE0B4', 'cam'],
  ['citrus #F2A9A0 #FCE6E1', 'buoi'],
  ['slice #F8E7A6 #C9AE5A', 'chuoi'],
  ['slice #F7EFD0 #C8412F', 'tao'],
  ['slice #E6F0C6 #6FA145', 'oi le'],
  ['slice #F18E4B #C75F22', 'du-du'],
  ['cube #F7B733 #D08F12', 'xoai'],
  ['slice #B9CF72 #5C7F2B', 'bo'],
  ['slice #E5574D #3F8F4D', 'dua-hau'],
  ['ball #7D5AA0 #573A78', 'nho'],
  ['ball #DE4648 #A82A2E', 'dau-tay'],
  ['slice #A8C95A #4F7220', 'kiwi'],
]

const LOOKS = new Map<string, Look>(
  GROUPS.flatMap(([look, ids]) => {
    const [shape, fill, ink] = look.split(' ') as [Shape, string, string]
    return ids.split(' ').map((id): [string, Look] => [id, { shape, fill, ink }])
  }),
)

/** Nguyên liệu người dùng tự thêm chưa có hình riêng thì lấy theo quầy. */
const BY_AISLE: Partial<Record<Aisle, Look>> = {
  'thit-ca': { shape: 'slab', fill: '#A9614A', ink: '#7E4230' },
  'rau-cu': { shape: 'leaf', fill: '#3F9A55', ink: '#1F6B36' },
  'trung-sua': { shape: 'cube', fill: '#F7E6B8', ink: '#D9BE7C' },
  'do-kho': { shape: 'ball', fill: '#D9A871', ink: '#A8763E' },
}
/** Rau thơm, quả vắt lấy nước: có trong món nhưng không vẽ. */
const NOT_DRAWN = new Set(['hanh-la', 'thi-la', 'ngo-ri', 'rau-thom', 'gung', 'sa', 'ot', 'chanh', 'me', 'hat-chia', 'nuoc-cot-dua'])

export interface PlateLook {
  vessel: 'plate' | 'bowl'
  /** Lớp phủ kín: cơm, bún, sữa. */
  base: Look | null
  /** Nước dùng hoặc nước canh. */
  broth: string | null
  toppings: Look[]
}

const DEEP = new Set(['bát', 'tô', 'ly', 'hộp'])
const MAX_TOPPINGS = 3

export function plateLook(recipe: Recipe, catalog: Catalog): PlateLook {
  const looks = [...recipe.items]
    .sort((a, b) => b.g - a.g)
    .flatMap(({ id }) => {
      const aisle = catalog.ingredients.get(id)?.aisle
      const look = NOT_DRAWN.has(id) ? undefined : (LOOKS.get(id) ?? (aisle && BY_AISLE[aisle]))
      return look ? [look] : []
    })
  const base = looks.find((look) => BASES.has(look.shape)) ?? null
  const toppings = looks
    .filter((look, i) => !BASES.has(look.shape) && looks.findIndex((l) => l.shape === look.shape && l.fill === look.fill) === i)
    .slice(0, MAX_TOPPINGS)

  const soup = /^(canh|súp|lẩu)/i.test(recipe.name)
  const bowl = soup || DEEP.has(recipe.serving ?? '') || base?.shape === 'cream'
  const wet = soup || (recipe.serving === 'tô' && base !== null)
  const red = toppings.some((look) => look.fill === '#E4553F')
  return { vessel: bowl ? 'bowl' : 'plate', base, broth: wet ? (red ? '#F3C9A2' : '#EADFAE') : null, toppings }
}
