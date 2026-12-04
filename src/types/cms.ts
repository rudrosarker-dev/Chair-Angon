declare global {
  const __ENABLE_DEMO_MODE__: boolean;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type RiskLevel = 'Low' | 'Medium' | 'High Risk';

export type CourierPartner = 'Steadfast' | 'Pathao' | 'RedX' | 'Own Delivery';

export interface NavStyle {
  bold?: boolean;
  italic?: boolean;
  color?: string;
}

export interface NavSubItem {
  id: string;
  label: string;
  href: string;
  isVisible: boolean;
}

export interface NavItem {
  id: string;
  location: 'header' | 'footer_company' | 'footer_support';
  label: string;
  href: string;
  isDropdown?: boolean;
  style?: NavStyle;
  subItems?: NavSubItem[];
  sortOrder: number;
  isVisible: boolean;
}

export interface HeroSlide {
  id: string;
  imageUrl: string;
  eyebrow: string;
  titleHtml: string;
  subtitleHtml: string;
  ctaLabel: string;
  ctaHref: string;
  isVisible: boolean;
  sortOrder: number;
}

export interface SplitBanner {
  id: string;
  eyebrow: string;
  titleHtml: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
  imageSide: 'left' | 'right';
  isVisible: boolean;
}

export interface VideoShowcaseItem {
  id: string;
  title: string;
  customerLocation: string;
  productSlug: string;
  thumbnailUrl: string;
  duration: string;
  captionHtml: string;
  isVisible: boolean;
}

export interface FaqItem {
  id: string;
  question: string;
  answerHtml: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  banglaLabel: string;
  subtitle: string;
  heroImage: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface ProductVariant {
  id: string;
  name: string;
  swatchHex: string;
  stockQty: number;
}

export interface ProductSpecs {
  dimensions: string;
  material: string;
  weightCapacity: string;
  baseType: string;
  assembly: string;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  categorySlug: string;
  priceBdt: number;
  compareAtBdt?: number;
  stockQty: number;
  status: 'active' | 'draft';
  isBestSeller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  images: string[];
  variants: ProductVariant[];
  specs: ProductSpecs;
  descriptionHtml: string;
  warrantyText: string;
  rating: number;
  reviewCount: number;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderBdt: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string; // ISO date string
  isActive: boolean;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  variantName?: string;
  quantity: number;
}

export interface OrderItemSnapshot {
  productId: string;
  sku: string;
  name: string;
  variantName?: string;
  unitPriceBdt: number;
  quantity: number;
  lineTotalBdt: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  customerUserId?: string;
  customerEmail?: string;
  customerName: string;
  phone: string;
  division: string;
  district: string;
  upazila: string;
  address: string;
  note: string;
  items: OrderItemSnapshot[];
  subtotalBdt: number;
  discountBdt: number;
  deliveryFeeBdt: number;
  totalBdt: number;
  couponCode?: string;
  paymentMethod: 'COD';
  status: OrderStatus;
  riskLevel: RiskLevel;
  riskReasons: string[];
  deviceToken?: string;
  courierPartner?: CourierPartner;
  courierTrackingId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BlockedPhone {
  id: string;
  phone: string;
  reason: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  phone: string;
  email: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  category: string;
  createdAt: string;
}

export interface CustomPageSection {
  id: string;
  heading: string;
  bodyHtml: string;
  imageUrl?: string;
  imagePosition?: 'left' | 'right' | 'top' | 'none';
  ctaLabel?: string;
  ctaHref?: string;
}

export interface CustomPage {
  id: string;
  slug: string;
  title: string;
  eyebrow?: string;
  subtitle?: string;
  heroImageUrl?: string;
  metaDescription: string;
  bodyHtml: string;
  sections?: CustomPageSection[];
  showInAutoFooter?: boolean;
  isPublished: boolean;
  updatedAt: string;
}

export interface CustomerAccount {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  phone: string;
  division: string;
  district: string;
  upazila: string;
  address: string;
  role?: 'customer' | 'admin';
  isGoogleVerified: boolean;
}

export type AnalyticsEventName =
  | 'PageView'
  | 'ViewContent'
  | 'Search'
  | 'AddToCart'
  | 'InitiateCheckout'
  | 'Purchase';

export interface AnalyticsEvent {
  id: string;
  eventId: string;
  eventName: AnalyticsEventName;
  pagePath: string;
  referrerSource: string;
  dwellSeconds: number;
  scrollDepth: number;
  productSlug?: string;
  valueBdt?: number;
  createdAt: string;
}

export interface ThemeConfig {
  bgColor: string;
  surfaceColor: string;
  inkColor: string;
  stoneColor: string;
  borderColor: string;
  accentColor: string;
  fontPairing: 'Jakarta + Hind Siliguri' | 'Editorial Serif + Hind Siliguri';
  logoUrl: string;
  freeDeliveryBadgeText: string;
  codBadgeText: string;
}

export interface MarketingConfig {
  metaPixelId: string;
  metaTestEventCode: string;
  metaCapiEndpoint: string;
  ga4MeasurementId: string;
  gtmContainerId: string;
  googleSearchConsoleTag: string;
  bingWebmasterTag: string;
}

export interface SiteSettings {
  brandName: string;
  tagline: string;
  address: string;
  phone: string;
  whatsappNumber: string;
  messengerUrl: string;
  email: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  freeDeliveryPolicyShort: string;
  codPolicyShort: string;
  footerTagline: string;
  copyrightText: string;
  footerDomain: string;
  heroAutoSlideMs: number;
  theme: ThemeConfig;
  marketing: MarketingConfig;
}

export interface HomeSectionsConfig {
  showHero: boolean;
  showCategories: boolean;
  categorySectionEyebrow: string;
  categorySectionTitleHtml: string;
  categorySectionBodyHtml: string;
  categorySectionCtaLabel: string;
  categorySectionCtaHref: string;
  showBestSellers: boolean;
  bestSellersTitleHtml: string;
  bestSellersSubtitleHtml: string;
  showSplitBanners: boolean;
  showTrendingGrid: boolean;
  trendingSectionTitleHtml: string;
  showVideoShowcase: boolean;
  videoSectionTitleHtml: string;
  videoSectionSubtitleHtml: string;
  showFaq: boolean;
  faqSectionTitleHtml: string;
  faqSectionSubtitleHtml: string;
}

export interface BuiltInPagesContent {
  aboutTitle: string;
  aboutBannerUrl?: string;
  aboutBodyHtml: string;
  contactTitle: string;
  contactBannerUrl?: string;
  contactHours?: string;
  contactIntroHtml: string;
  privacyTitle: string;
  privacyBannerUrl?: string;
  privacyBodyHtml: string;
  termsTitle: string;
  termsBannerUrl?: string;
  termsBodyHtml: string;
  deliveryReturnTitle: string;
  deliveryReturnBannerUrl?: string;
  deliveryReturnBodyHtml: string;
}

export interface CmsState {
  settings: SiteSettings;
  navigation: NavItem[];
  heroSlides: HeroSlide[];
  splitBanners: SplitBanner[];
  videoShowcase: VideoShowcaseItem[];
  faqs: FaqItem[];
  homeSections: HomeSectionsConfig;
  builtInPages: BuiltInPagesContent;
  customPages: CustomPage[];
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  blockedPhones: BlockedPhone[];
  contactMessages: ContactMessage[];
  mediaLibrary: MediaItem[];
  analyticsEvents: AnalyticsEvent[];
}
