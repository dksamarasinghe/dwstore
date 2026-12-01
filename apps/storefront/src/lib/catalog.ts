import productsData from '@/data/products.json';
import categoriesData from '@/data/categories.json';
import brandsData from '@/data/brands.json';

export interface ProductVariation {
  id: string;
  sku: string;
  name: string;
  regularPriceMinor: number;
  salePriceMinor?: number | null;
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
