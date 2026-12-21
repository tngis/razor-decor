import type { PlateCustomization } from "@/types/domain";

/**
 * Ready-made plate logos: line SVGs the cutter can use as they are. The id is
 * what the order stores and staff download, so keep ids stable. `tags` are
 * extra search words (Mongolian and English), on top of the label and id.
 */
export const LOGO_GROUPS = [
  "Сошиал",
  "Холбоо барих",
  "Машин, тээвэр",
  "Амьтан",
  "Байгаль",
  "Тэмдэг",
  "Хобби, спорт",
] as const;
export type LogoGroup = (typeof LOGO_GROUPS)[number];

type Preset = { id: string; label: string; group: LogoGroup; tags: string };

export const LOGO_PRESETS = [
  // Сошиал
  {
    id: "instagram",
    label: "Instagram",
    group: "Сошиал",
    tags: "инстаграм insta ig",
  },
  { id: "facebook", label: "Facebook", group: "Сошиал", tags: "фэйсбүүк fb" },
  { id: "tiktok", label: "TikTok", group: "Сошиал", tags: "тикток" },
  { id: "youtube", label: "YouTube", group: "Сошиал", tags: "ютуб видео" },
  { id: "x", label: "X", group: "Сошиал", tags: "twitter твиттер" },
  { id: "telegram", label: "Telegram", group: "Сошиал", tags: "телеграм send" },
  {
    id: "chat",
    label: "Чат",
    group: "Сошиал",
    tags: "message messenger мессеж whatsapp",
  },
  { id: "hash", label: "Hashtag", group: "Сошиал", tags: "# хэштэг" },
  { id: "at", label: "@", group: "Сошиал", tags: "at username нэр" },
  // Холбоо барих
  {
    id: "phone",
    label: "Утас",
    group: "Холбоо барих",
    tags: "phone call залгах",
  },
  {
    id: "smartphone",
    label: "Гар утас",
    group: "Холбоо барих",
    tags: "mobile ухаалаг",
  },
  { id: "mail", label: "Имэйл", group: "Холбоо барих", tags: "email mail" },
  {
    id: "map-pin",
    label: "Байршил",
    group: "Холбоо барих",
    tags: "location хаяг map",
  },
  {
    id: "globe",
    label: "Вэб",
    group: "Холбоо барих",
    tags: "website интернет web",
  },
  { id: "house", label: "Гэр", group: "Холбоо барих", tags: "home байшин" },
  {
    id: "building",
    label: "Байгууллага",
    group: "Холбоо барих",
    tags: "company компани office",
  },
  {
    id: "briefcase",
    label: "Бизнес",
    group: "Холбоо барих",
    tags: "business ажил",
  },
  {
    id: "shopping-bag",
    label: "Дэлгүүр",
    group: "Холбоо барих",
    tags: "shop store",
  },
  // Машин, тээвэр
  { id: "car", label: "Машин", group: "Машин, тээвэр", tags: "car авто" },
  {
    id: "car-front",
    label: "Машин урдаас",
    group: "Машин, тээвэр",
    tags: "car front авто",
  },
  { id: "taxi", label: "Такси", group: "Машин, тээвэр", tags: "taxi" },
  { id: "truck", label: "Ачааны", group: "Машин, тээвэр", tags: "truck ачаа" },
  { id: "bus", label: "Автобус", group: "Машин, тээвэр", tags: "bus" },
  {
    id: "caravan",
    label: "Чиргүүл",
    group: "Машин, тээвэр",
    tags: "caravan camper",
  },
  { id: "tractor", label: "Трактор", group: "Машин, тээвэр", tags: "tractor" },
  {
    id: "motorbike",
    label: "Мотоцикл",
    group: "Машин, тээвэр",
    tags: "motorbike мото",
  },
  {
    id: "bike",
    label: "Дугуй",
    group: "Машин, тээвэр",
    tags: "bicycle унадаг",
  },
  { id: "plane", label: "Онгоц", group: "Машин, тээвэр", tags: "plane" },
  {
    id: "ship",
    label: "Усан онгоц",
    group: "Машин, тээвэр",
    tags: "ship завь",
  },
  { id: "rocket", label: "Пуужин", group: "Машин, тээвэр", tags: "rocket" },
  {
    id: "fuel",
    label: "Шатахуун",
    group: "Машин, тээвэр",
    tags: "fuel бензин",
  },
  {
    id: "gauge",
    label: "Хурд",
    group: "Машин, тээвэр",
    tags: "speed gauge спидометр",
  },
  { id: "key", label: "Түлхүүр", group: "Машин, тээвэр", tags: "key" },
  {
    id: "wrench",
    label: "Засвар",
    group: "Машин, тээвэр",
    tags: "wrench service",
  },
  { id: "settings", label: "Араа", group: "Машин, тээвэр", tags: "gear cog" },
  {
    id: "parking",
    label: "Зогсоол",
    group: "Машин, тээвэр",
    tags: "parking p",
  },
  {
    id: "compass",
    label: "Луужин",
    group: "Машин, тээвэр",
    tags: "compass аялал",
  },
  {
    id: "navigation",
    label: "Чиглэл",
    group: "Машин, тээвэр",
    tags: "navigation arrow сум",
  },
  // Амьтан
  { id: "paw", label: "Сарвуу", group: "Амьтан", tags: "paw pet тэжээвэр" },
  { id: "dog", label: "Нохой", group: "Амьтан", tags: "dog" },
  { id: "cat", label: "Муур", group: "Амьтан", tags: "cat" },
  { id: "bird", label: "Шувуу", group: "Амьтан", tags: "bird бүргэд" },
  { id: "fish", label: "Загас", group: "Амьтан", tags: "fish" },
  { id: "rabbit", label: "Туулай", group: "Амьтан", tags: "rabbit" },
  { id: "turtle", label: "Яст мэлхий", group: "Амьтан", tags: "turtle" },
  { id: "squirrel", label: "Хэрэм", group: "Амьтан", tags: "squirrel" },
  { id: "bug", label: "Шавж", group: "Амьтан", tags: "bug" },
  { id: "shell", label: "Хясаа", group: "Амьтан", tags: "shell" },
  // Байгаль
  { id: "mountain", label: "Уул", group: "Байгаль", tags: "mountain" },
  { id: "tree", label: "Нарс", group: "Байгаль", tags: "tree pine мод" },
  { id: "leaf", label: "Навч", group: "Байгаль", tags: "leaf eco" },
  { id: "flower", label: "Цэцэг", group: "Байгаль", tags: "flower" },
  {
    id: "clover",
    label: "Хошоонгор",
    group: "Байгаль",
    tags: "clover аз luck",
  },
  { id: "sun", label: "Нар", group: "Байгаль", tags: "sun" },
  { id: "moon", label: "Сар", group: "Байгаль", tags: "moon шөнө" },
  { id: "snowflake", label: "Цас", group: "Байгаль", tags: "snow өвөл ширхэг" },
  { id: "waves", label: "Давалгаа", group: "Байгаль", tags: "waves ус далай" },
  { id: "droplet", label: "Дусал", group: "Байгаль", tags: "drop water ус" },
  { id: "cloud", label: "Үүл", group: "Байгаль", tags: "cloud" },
  { id: "rainbow", label: "Солонго", group: "Байгаль", tags: "rainbow" },
  { id: "tent", label: "Майхан", group: "Байгаль", tags: "tent camping аялал" },
  // Тэмдэг
  { id: "heart", label: "Зүрх", group: "Тэмдэг", tags: "heart love хайр" },
  { id: "crown", label: "Титэм", group: "Тэмдэг", tags: "crown king хаан" },
  { id: "star", label: "Од", group: "Тэмдэг", tags: "star" },
  { id: "flame", label: "Гал", group: "Тэмдэг", tags: "fire flame" },
  {
    id: "zap",
    label: "Аянга",
    group: "Тэмдэг",
    tags: "lightning zap цахилгаан",
  },
  { id: "sparkles", label: "Гялбаа", group: "Тэмдэг", tags: "sparkle" },
  { id: "gem", label: "Алмаз", group: "Тэмдэг", tags: "diamond gem" },
  { id: "infinity", label: "Хязгааргүй", group: "Тэмдэг", tags: "infinity" },
  { id: "shield", label: "Бамбай", group: "Тэмдэг", tags: "shield хамгаалалт" },
  { id: "anchor", label: "Зангуу", group: "Тэмдэг", tags: "anchor" },
  { id: "feather", label: "Өд", group: "Тэмдэг", tags: "feather" },
  { id: "swords", label: "Сэлэм", group: "Тэмдэг", tags: "swords" },
  { id: "target", label: "Бай", group: "Тэмдэг", tags: "target" },
  { id: "skull", label: "Гавал", group: "Тэмдэг", tags: "skull" },
  { id: "ghost", label: "Сүнс", group: "Тэмдэг", tags: "ghost" },
  { id: "smile", label: "Инээмсэглэл", group: "Тэмдэг", tags: "smile emoji" },
  { id: "thumbs-up", label: "Like", group: "Тэмдэг", tags: "like thumbs" },
  { id: "handshake", label: "Гар барих", group: "Тэмдэг", tags: "handshake" },
  { id: "baby", label: "Хүүхэд", group: "Тэмдэг", tags: "baby хүүхэдтэй" },
  { id: "eye", label: "Нүд", group: "Тэмдэг", tags: "eye" },
  { id: "flag", label: "Туг", group: "Тэмдэг", tags: "flag" },
  { id: "mars", label: "Эрэгтэй", group: "Тэмдэг", tags: "male mars" },
  { id: "venus", label: "Эмэгтэй", group: "Тэмдэг", tags: "female venus" },
  // Хобби, спорт
  { id: "music", label: "Хөгжим", group: "Хобби, спорт", tags: "music" },
  {
    id: "headphones",
    label: "Чихэвч",
    group: "Хобби, спорт",
    tags: "headphones dj",
  },
  {
    id: "camera",
    label: "Камер",
    group: "Хобби, спорт",
    tags: "camera photo зураг",
  },
  {
    id: "gamepad",
    label: "Тоглоом",
    group: "Хобби, спорт",
    tags: "game gamer",
  },
  { id: "trophy", label: "Цом", group: "Хобби, спорт", tags: "trophy winner" },
  { id: "medal", label: "Медаль", group: "Хобби, спорт", tags: "medal" },
  {
    id: "dumbbell",
    label: "Фитнес",
    group: "Хобби, спорт",
    tags: "gym dumbbell спорт",
  },
  {
    id: "volleyball",
    label: "Бөмбөг",
    group: "Хобби, спорт",
    tags: "ball volleyball",
  },
  { id: "coffee", label: "Кофе", group: "Хобби, спорт", tags: "coffee" },
  {
    id: "pizza",
    label: "Пицца",
    group: "Хобби, спорт",
    tags: "pizza food хоол",
  },
  {
    id: "cake",
    label: "Бялуу",
    group: "Хобби, спорт",
    tags: "cake birthday төрсөн өдөр",
  },
  { id: "gift", label: "Бэлэг", group: "Хобби, спорт", tags: "gift" },
  {
    id: "code",
    label: "Код",
    group: "Хобби, спорт",
    tags: "code developer программ",
  },
  { id: "bot", label: "Робот", group: "Хобби, спорт", tags: "robot bot" },
] as const satisfies readonly Preset[];

export type LogoPresetId = (typeof LOGO_PRESETS)[number]["id"];
export const LOGO_PRESET_IDS = LOGO_PRESETS.map((p) => p.id) as [
  LogoPresetId,
  ...LogoPresetId[],
];

export const LOGO_REQUEST_MAX = 120;

export function presetLabel(id: string | undefined) {
  return LOGO_PRESETS.find((p) => p.id === id)?.label ?? id ?? "";
}

/**
 * Case-insensitive, matched at the start of words (so «луу» finds Луужин, not
 * Бялуу); every word of the query must match some word of the label, id, tags
 * or group.
 */
export function searchPresets(query: string) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return LOGO_PRESETS;
  return LOGO_PRESETS.filter((p) => {
    const hay = `${p.label} ${p.id} ${p.tags} ${p.group}`
      .toLowerCase()
      .split(/[\s,\-]+/);
    return words.every((w) => hay.some((h) => h.startsWith(w)));
  });
}

/**
 * One line about the plate's logo for the cart, order pages and admin. Orders
 * placed before logo kinds existed only carry `logoPath`, read as an upload.
 */
export function logoSummary(c: PlateCustomization): string | null {
  const kind = c.logoKind ?? (c.logoPath ? "upload" : undefined);
  if (!kind || c.logoLayout === "none") return null;
  const where = c.logoLayout === "left" ? "зүүн талд" : "дээд мөрөнд";
  if (kind === "preset" && c.logoPreset)
    return `${presetLabel(c.logoPreset)} лого (${where})`;
  if (kind === "upload" && c.logoPath) return `Зургаар өгсөн лого (${where})`;
  if (kind === "text" && c.logoRequest)
    return `Лого: “${c.logoRequest}” (${where})`;
  return null;
}
