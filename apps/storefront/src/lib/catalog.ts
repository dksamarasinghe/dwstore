import productsData from '@/data/products.json';
import categoriesData from '@/data/categories.json';
import brandsData from '@/data/brands.json';

export interface ProductVariation {
  id: string;
  sku: string;
  name: string;
  regularPriceMinor: number;
  salePriceMinor?: number | null;
  saleDiscountType?: 'fixed' | 'scheduled';
  saleStartDate?: string | null;
  saleEndDate?: string | null;
  imageUrls: string[];
  displayImage?: string | null;
  inStock: boolean;
  stockQty?: number | null;
}

export interface Product {
  id: string;
  type: string;
  name: string;
  slug: string;
  sku: string;
  status: string;
  regularPriceMinor: number;
  salePriceMinor?: number | null;
  saleDiscountType?: 'fixed' | 'scheduled';
  saleStartDate?: string | null;
  saleEndDate?: string | null;
  shortDescription?: string;
  description?: string;
  categorySlugs: string[];
  brand?: string | null;
  brandSlug?: string | null;
  imageUrls: string[];
  localImages: string[];
  displayImage: string;
  inStock: boolean;
  stockQty?: number | null;
  allowedPaymentMethods?: string[];
  seoTitle?: string;
  seoDescription?: string;
  variations: ProductVariation[];
  groupedProductIds?: string[];
  groupedProducts?: Array<{
    id: string;
    name: string;
    slug?: string;
    image?: string;
    displayImage?: string;
    regularPriceMinor?: number;
    salePriceMinor?: number;
    regularPrice?: number;
    salePrice?: number;
    quantity?: number;
    productType?: string;
    brand?: string;
  }>;
  comboDeal?: {
    enabled: boolean;
    productIds: string[];
    discountAmount?: number;
    discountPrice?: number;
    companionProducts?: Array<{
      id: string;
      name: string;
      image?: string;
      price?: number;
      regularPrice?: number;
      salePrice?: number;
      sku?: string;
      slug?: string;
    }>;
  };
  sourceSystem: string;
  sourceId: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentSlug?: string | null;
  level: number;
  productCount: number;
  imageUrl?: string | null;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  productCount: number;
}

export function getAllProducts(): Product[] {
  return productsData as unknown as Product[];
}

export function getAllCategories(): Category[] {
  return categoriesData as unknown as Category[];
}

export function getAllBrands(): Brand[] {
  return brandsData as unknown as Brand[];
}

export function getProductBySlug(slug: string): Product | undefined {
  const products = getAllProducts();
  const direct = products.find((p) => p.slug === slug || p.id === slug);
  if (direct) {
    if (direct.slug) direct.slug = direct.slug.replace(/-\d+$/, '');
    return direct;
  }
  const clean = slug.replace(/-\d+$/, '');
  const found = products.find((p) => p.slug === clean || p.slug.replace(/-\d+$/, '') === clean);
  if (found && found.slug) {
    found.slug = found.slug.replace(/-\d+$/, '');
  }
  return found;
}

export function getProductsByCategory(categorySlug: string): Product[] {
  const products = getAllProducts();
  return products.filter((p) => p.categorySlugs.includes(categorySlug));
}

export function getBestSellingProducts(limit = 10): Product[] {
  const products = getAllProducts();
  // Filter products that have images and are in stock
  return products
    .filter((p) => p.imageUrls.length > 0 && p.regularPriceMinor > 0)
    .slice(0, limit);
}

export function getFeaturedProducts(limit = 10): Product[] {
  const products = getAllProducts();
  return products
    .filter((p) => p.imageUrls.length > 0 && p.regularPriceMinor > 0)
    .slice(10, 10 + limit);
}

export function formatPriceLKR(minorCents: number): string {
  if (!minorCents || isNaN(minorCents)) return '0.00';
  const val = minorCents / 100;
  return val.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Checks whether a product has active stock.
 * Handles case variations ("Out of stock", "Out of Stock", "out_of_stock", "Draft")
 * and verifies that variable products have at least one in-stock variation.
 */
export function isProductInStock(product: any): boolean {
  if (!product) return false;

  const isOutStr = (val: any) => {
    const s = String(val || '').trim().toLowerCase();
    return (
      s === 'out of stock' ||
      s === 'out_of_stock' ||
      s === 'outofstock' ||
      s === 'draft' ||
      s === 'unavailable'
    );
  };

  if (isOutStr(product.status) || isOutStr(product.catalogStatus) || isOutStr(product.stockStatus)) {
    return false;
  }
  if (product.inStock === false) return false;

  if (Array.isArray(product.variations) && product.variations.length > 0) {
    return product.variations.some((v: any) => {
      if (!v) return false;
      if (isOutStr(v.status) || isOutStr(v.stockStatus)) return false;
      if (v.inStock === false) return false;
      return true;
    });
  }

  const normStatus = String(product.status || '').trim().toLowerCase();
  if (normStatus === 'active' || normStatus === 'low stock' || normStatus === 'in stock' || normStatus === 'instock') {
    return true;
  }

  return product.inStock !== false;
}

export interface EffectivePriceResult {
  sellingPriceMinor: number;
  regularPriceMinor: number | null;
  isDiscountActive: boolean;
  isScheduledActive: boolean;
  saleStartDate: string | null;
  saleEndDate: string | null;
  discountPercent: number | null;
}

function toMinor(minorVal: any, majorVal: any): number {
  if (typeof minorVal === 'number' && !isNaN(minorVal) && minorVal > 0) return Math.round(minorVal);
  if (typeof majorVal === 'number' && !isNaN(majorVal) && majorVal > 0) return Math.round(majorVal * 100);
  return 0;
}

/**
 * Evaluates a single product or variation's effective selling price,
 * respecting Fixed vs Scheduled (calendar start/end) discounts.
 * If a scheduled discount has expired or has not started yet, automatically reverts to Regular Price.
 */
export function evaluateItemSalePricing(
  target: any,
  fallbackParent?: any,
  nowMs: number = Date.now()
): EffectivePriceResult {
  if (!target) {
    return {
      sellingPriceMinor: 0,
      regularPriceMinor: null,
      isDiscountActive: false,
      isScheduledActive: false,
      saleStartDate: null,
      saleEndDate: null,
      discountPercent: null,
    };
  }

  const regMinor = toMinor(target.regularPriceMinor, target.regularPrice);
  const rawSaleMinor = toMinor(target.salePriceMinor, target.salePrice);

  const discountType: 'fixed' | 'scheduled' =
    target.saleDiscountType === 'scheduled'
      ? 'scheduled'
      : target.saleDiscountType === 'fixed'
      ? 'fixed'
      : fallbackParent?.saleDiscountType === 'scheduled'
      ? 'scheduled'
      : 'fixed';

  const startStr: string | null =
    target.saleDiscountType === 'scheduled'
      ? target.saleStartDate || null
      : fallbackParent?.saleDiscountType === 'scheduled'
      ? fallbackParent.saleStartDate || null
      : null;

  const endStr: string | null =
    target.saleDiscountType === 'scheduled'
      ? target.saleEndDate || null
      : fallbackParent?.saleDiscountType === 'scheduled'
      ? fallbackParent.saleEndDate || null
      : null;

  const hasLowerSalePrice = rawSaleMinor > 0 && regMinor > 0 && rawSaleMinor < regMinor;

  if (discountType === 'scheduled' && hasLowerSalePrice) {
    const startMs = startStr ? Date.parse(startStr) : null;
    const endMs = endStr ? Date.parse(endStr) : null;
    const validStart = startMs !== null && !isNaN(startMs) ? startMs : null;
    const validEnd = endMs !== null && !isNaN(endMs) ? endMs : null;

    const hasStarted = validStart === null || nowMs >= validStart;
    const notEnded = validEnd === null || nowMs < validEnd;

    if (hasStarted && notEnded && validEnd !== null) {
      const pct = Math.round(((regMinor - rawSaleMinor) / regMinor) * 100);
      return {
        sellingPriceMinor: rawSaleMinor,
        regularPriceMinor: regMinor,
        isDiscountActive: true,
        isScheduledActive: true,
        saleStartDate: startStr,
        saleEndDate: endStr,
        discountPercent: pct > 0 ? pct : null,
      };
    }

    // Scheduled discount either hasn't started yet or has already expired -> revert to Regular Price
    return {
      sellingPriceMinor: regMinor,
      regularPriceMinor: null,
      isDiscountActive: false,
      isScheduledActive: false,
      saleStartDate: startStr,
      saleEndDate: endStr,
      discountPercent: null,
    };
  }

  // Fixed discount (or no schedule)
  if (hasLowerSalePrice) {
    const pct = Math.round(((regMinor - rawSaleMinor) / regMinor) * 100);
    return {
      sellingPriceMinor: rawSaleMinor,
      regularPriceMinor: regMinor,
      isDiscountActive: true,
      isScheduledActive: false,
      saleStartDate: null,
      saleEndDate: null,
      discountPercent: pct > 0 ? pct : null,
    };
  }

  const basePrice = rawSaleMinor > 0 ? rawSaleMinor : (regMinor > 0 ? regMinor : toMinor(target.minPriceMinor, 0));
  return {
    sellingPriceMinor: basePrice,
    regularPriceMinor: null,
    isDiscountActive: false,
    isScheduledActive: false,
    saleStartDate: null,
    saleEndDate: null,
    discountPercent: null,
  };
}

/**
 * Computes effective selling price & active countdown info for a product (or specific variation).
 * For variable products without a selected variation, inspects variations to find the best active price & countdown.
 */
export function getEffectiveProductPricing(
  product: any,
  matchedVariation?: any | null,
  nowMs: number = Date.now()
): EffectivePriceResult {
  if (!product) {
    return evaluateItemSalePricing(null, null, nowMs);
  }
  if (matchedVariation) {
    return evaluateItemSalePricing(matchedVariation, product, nowMs);
  }
  if (Array.isArray(product.variations) && product.variations.length > 0) {
    const evaluated = product.variations
      .map((v: any) => evaluateItemSalePricing(v, product, nowMs))
      .filter((r: EffectivePriceResult) => r.sellingPriceMinor > 0);
    if (evaluated.length > 0) {
      // Prefer the lowest active selling price (and attach active scheduled timer if any variation has one)
      evaluated.sort((a: EffectivePriceResult, b: EffectivePriceResult) => a.sellingPriceMinor - b.sellingPriceMinor);
      const lowest = evaluated[0];
      if (!lowest.isScheduledActive) {
        const scheduledVar = evaluated.find((r: EffectivePriceResult) => r.isScheduledActive);
        if (scheduledVar) {
          return {
            ...lowest,
            isScheduledActive: true,
            saleStartDate: scheduledVar.saleStartDate,
            saleEndDate: scheduledVar.saleEndDate,
          };
        }
      }
      return lowest;
    }
  }
  return evaluateItemSalePricing(product, null, nowMs);
}
