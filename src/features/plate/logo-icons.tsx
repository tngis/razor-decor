import {
  Anchor,
  AtSign,
  Baby,
  Bike,
  Bird,
  Bot,
  Briefcase,
  Bug,
  Building2,
  Bus,
  Cake,
  Camera,
  Car,
  CarFront,
  CarTaxiFront,
  Caravan,
  Cat,
  CircleParking,
  Cloud,
  Clover,
  Code,
  Coffee,
  Compass,
  Crown,
  Dog,
  Droplet,
  Dumbbell,
  Eye,
  Feather,
  Fish,
  Flag,
  Flame,
  Flower2,
  Fuel,
  Gamepad2,
  Gauge,
  Gem,
  Ghost,
  Gift,
  Globe,
  Handshake,
  Hash,
  Headphones,
  Heart,
  House,
  Infinity,
  Key,
  Leaf,
  Mail,
  MapPin,
  Mars,
  Medal,
  MessageCircle,
  Moon,
  Motorbike,
  Mountain,
  Music,
  Navigation,
  PawPrint,
  Phone,
  Pizza,
  Plane,
  Rabbit,
  Rainbow,
  Rocket,
  Send,
  Settings,
  Shell,
  Shield,
  Ship,
  ShoppingBag,
  Skull,
  Smartphone,
  Smile,
  Snowflake,
  Sparkles,
  Squirrel,
  Star,
  Sun,
  Swords,
  Target,
  Tent,
  ThumbsUp,
  Tractor,
  TreePine,
  Trophy,
  Truck,
  Turtle,
  Venus,
  Volleyball,
  Waves,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { LogoPresetId } from "./logo-presets";

type IconProps = {
  stroke?: string;
  className?: string;
  style?: React.CSSProperties;
};

/** Line icons on a 24-unit grid, drawn like lucide's so the set looks like one family. */
function Line({
  stroke = "currentColor",
  className,
  style,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      {children}
    </svg>
  );
}

const BRAND: Partial<
  Record<LogoPresetId, (p: IconProps) => React.ReactElement>
> = {
  instagram: (p) => (
    <Line {...p}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.3" />
      <circle cx="17.4" cy="6.6" r="0.6" fill={p.stroke ?? "currentColor"} />
    </Line>
  ),
  facebook: (p) => (
    <Line {...p}>
      <path d="M17.5 2.5h-3a5 5 0 0 0-5 5v3h-3v4h3v7h4v-7h3l1-4h-4v-3a1 1 0 0 1 1-1h3z" />
    </Line>
  ),
  tiktok: (p) => (
    <Line {...p}>
      <path d="M15.5 2.5c.4 2.7 2.1 4.4 5 4.7v3.4c-1.9 0-3.6-.6-5-1.6v6.3a6.3 6.3 0 1 1-6.3-6.3v3.5a2.8 2.8 0 1 0 2.8 2.8V2.5z" />
    </Line>
  ),
  x: (p) => (
    <Line {...p}>
      <path d="M4 4l16 16M20 4 4 20" />
    </Line>
  ),
  youtube: (p) => (
    <Line {...p}>
      <rect x="2" y="5" width="20" height="14" rx="4.5" />
      <path d="m10 9 5 3-5 3z" />
    </Line>
  ),
};

const LUCIDE: Partial<Record<LogoPresetId, LucideIcon>> = {
  phone: Phone,
  smartphone: Smartphone,
  mail: Mail,
  "map-pin": MapPin,
  globe: Globe,
  house: House,
  building: Building2,
  briefcase: Briefcase,
  "shopping-bag": ShoppingBag,
  telegram: Send,
  chat: MessageCircle,
  hash: Hash,
  at: AtSign,
  car: Car,
  "car-front": CarFront,
  taxi: CarTaxiFront,
  truck: Truck,
  bus: Bus,
  caravan: Caravan,
  tractor: Tractor,
  motorbike: Motorbike,
  bike: Bike,
  plane: Plane,
  ship: Ship,
  rocket: Rocket,
  fuel: Fuel,
  gauge: Gauge,
  key: Key,
  wrench: Wrench,
  settings: Settings,
  parking: CircleParking,
  compass: Compass,
  navigation: Navigation,
  paw: PawPrint,
  dog: Dog,
  cat: Cat,
  bird: Bird,
  fish: Fish,
  rabbit: Rabbit,
  turtle: Turtle,
  squirrel: Squirrel,
  bug: Bug,
  shell: Shell,
  mountain: Mountain,
  tree: TreePine,
  leaf: Leaf,
  flower: Flower2,
  clover: Clover,
  sun: Sun,
  moon: Moon,
  snowflake: Snowflake,
  waves: Waves,
  droplet: Droplet,
  cloud: Cloud,
  rainbow: Rainbow,
  tent: Tent,
  heart: Heart,
  crown: Crown,
  star: Star,
  flame: Flame,
  zap: Zap,
  sparkles: Sparkles,
  gem: Gem,
  infinity: Infinity,
  shield: Shield,
  anchor: Anchor,
  feather: Feather,
  swords: Swords,
  target: Target,
  skull: Skull,
  ghost: Ghost,
  smile: Smile,
  "thumbs-up": ThumbsUp,
  handshake: Handshake,
  baby: Baby,
  eye: Eye,
  flag: Flag,
  mars: Mars,
  venus: Venus,
  music: Music,
  headphones: Headphones,
  camera: Camera,
  gamepad: Gamepad2,
  trophy: Trophy,
  medal: Medal,
  dumbbell: Dumbbell,
  volleyball: Volleyball,
  coffee: Coffee,
  pizza: Pizza,
  cake: Cake,
  gift: Gift,
  code: Code,
  bot: Bot,
};

export function LogoPresetIcon({ id, ...p }: IconProps & { id: string }) {
  const brand = BRAND[id as LogoPresetId];
  if (brand) return brand(p);
  const Icon = LUCIDE[id as LogoPresetId];
  return Icon ? (
    <Icon
      stroke={p.stroke ?? "currentColor"}
      className={p.className}
      style={p.style}
      aria-hidden
    />
  ) : null;
}
