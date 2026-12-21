export type Role = "customer" | "operator" | "super_admin";

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
};

export type OptionType = "color" | "material" | "size" | "other";

export type ProductOption = {
  name: string;
  type: OptionType;
  helpText: string | null;
  values: { value: string; swatch: string | null }[];
};

export type ProductVariant = {
  id: string;
  sku: string;
  options: Record<string, string>;
  price: number;
  compareAtPrice: number | null;
  /** stock - reserved */
  available: number;
  imageUrl: string | null;
};

export type ProductImage = { url: string; alt: string | null; colorValue: string | null };

export type PlateConfig = { mainMax: number; subMax: number; logo: boolean };

export type Product = {
  id: string;
  slug: string;
  name: string;
  kind: "standard" | "plate";
  category: Pick<Category, "slug" | "name"> | null;
  shortDescription: string | null;
  descriptionHtml: string | null;
  specs: { label: string; value: string }[];
  bundleNote: string | null;
  leadTimeDays: number | null;
  isReturnable: boolean;
  isFeatured: boolean;
  minPrice: number;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  createdAt: string;
  customization: PlateConfig | null;
  options: ProductOption[];
  variants: ProductVariant[];
  images: ProductImage[];
};

export type Review = {
  id: string;
  authorName: string;
  rating: number;
  body: string | null;
  images: string[];
  createdAt: string;
};

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export type CncStatus =
  | "received"
  | "quoting"
  | "quoted"
  | "paid"
  | "in_production"
  | "ready"
  | "handed_over"
  | "rejected"
  | "quote_expired";


export type PlateCustomization = {
  mainText: string;
  subText?: string;
  /** How the logo was given: a ready-made icon, an uploaded file, or described in words. */
  logoKind?: "preset" | "upload" | "text";
  logoPreset?: string;
  logoPath?: string;
  /** «text»: what the customer wants, e.g. "instagram logo"; staff prepare it. */
  logoRequest?: string;
  logoLayout?: "left" | "top" | "none";
};
