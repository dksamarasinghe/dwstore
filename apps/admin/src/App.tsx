import React, { useState, useEffect, useRef } from 'react';
import { TabType, ProductItem, AttributeItem, OrderItem, ReviewItem, CategoryItem, BrandItem, CouponItem, ShipmentItem, AbandonedCartItem, CustomerItem } from './types';
import {
  initialReviews,
  initialCoupons,
  initialAbandonedCarts
} from './data/mockData';
import { realProducts, realCategories } from './data/realCatalog';
import { realBrands } from './data/realBrands';
import { realOrders, realCustomers, realShipments } from './data/realOrdersData';
import { normalizeOrder } from './utils/normalizer';
import { getStorefrontUrl } from './config';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { NotificationToast } from './components/layout/NotificationToast';

import { DashboardView } from './components/views/DashboardView';
import { OrdersView } from './components/views/OrdersView';
import { ProductsView } from './components/views/ProductsView';
import { AddProductView } from './components/views/AddProductView';
import { CategoriesView } from './components/views/CategoriesView';
import { BrandsView } from './components/views/BrandsView';
import { HomeCustomizerView } from './components/views/HomeCustomizerView';
import { MediaLibraryView } from './components/views/MediaLibraryView';
import { InventoryView } from './components/views/InventoryView';
import { CustomersView } from './components/views/CustomersView';
import { ReviewsView } from './components/views/ReviewsView';
import { DiscountsView } from './components/views/DiscountsView';
import { PaymentsView } from './components/views/PaymentsView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { ShipmentsView } from './components/views/ShipmentsView';
import { ReturnsView } from './components/views/ReturnsView';
import { AbandonedCartsView } from './components/views/AbandonedCartsView';
import { ImportsView } from './components/views/ImportsView';
import { SettingsView } from './components/views/SettingsView';
import { IntegrationsView } from './components/views/IntegrationsView';
import { LoginView } from './components/auth/LoginView';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [userSession, setUserSession] = useState<{
    authenticated: boolean;
    name?: string;
    email?: string;
    role?: string;
  }>(() => {
    try {
      const saved = localStorage.getItem('dwstore_admin_auth');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      authenticated: true,
      name: 'DWstore Admin',
      email: 'admin@dwstore.lk',
      role: 'Super Administrator'
    };
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('khamba-theme') as 'light' | 'dark') || 'dark';
  });
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('khamba-collapsed') === '1';
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Helper: Merge loaded items with realCatalog so variations & attributes are never lost
  const mergeCatalogWithReal = (items: ProductItem[]): ProductItem[] => {
    const realMap = new Map<string, ProductItem>();
    realProducts.forEach((rp) => {
      realMap.set(String(rp.id), rp);
      if (rp.sku) realMap.set(rp.sku.trim().toLowerCase(), rp);
      realMap.set(rp.name.trim().toLowerCase(), rp);
    });

    return items.map((p) => {
      const rp =
        realMap.get(String(p.id)) ||
        (p.sku ? realMap.get(p.sku.trim().toLowerCase()) : undefined) ||
        realMap.get(p.name?.trim().toLowerCase());

      const correctedStatus =
        (p.stock > 0 && p.status === 'Out of stock') ? 'Active' : (p.status || 'Active');

      if (!rp) return { ...p, status: correctedStatus };

      const hasRealVars = Array.isArray(rp.variations) && rp.variations.length > 0;
      const hasParsedVars = Array.isArray(p.variations) && p.variations.length > 0;
      const hasRealAttrs = Array.isArray(rp.attributes) && rp.attributes.length > 0;
      const hasParsedAttrs = Array.isArray(p.attributes) && p.attributes.length > 0;
      const isVar = rp.productType === 'variable' || p.productType === 'variable' || hasRealVars || hasParsedVars || hasRealAttrs || hasParsedAttrs;

      return {
        ...p,
        status: correctedStatus,
        productType: isVar ? 'variable' : (p.productType || 'simple'),
        type: isVar ? 'variable' : (p.productType || 'simple'),
        attributes: (hasRealAttrs && (!hasParsedAttrs || p.attributes!.length === 0)) ? rp.attributes : (p.attributes || rp.attributes || []),
        variations: (hasRealVars && (!hasParsedVars || p.variations!.length === 0)) ? rp.variations : (p.variations || rp.variations || []),
      };
    });
  };

  // Main entity states with 100% Real WooCommerce Database & Koombiyo Logistics
  const [products, setProducts] = useState<ProductItem[]>(() => {
    try {
      const savedV6 = localStorage.getItem('dwstore_admin_products_v6');
      if (savedV6) {
        const parsed: ProductItem[] = JSON.parse(savedV6);
        if (Array.isArray(parsed) && parsed.length > 0) return mergeCatalogWithReal(parsed);
      }
      const savedOld = localStorage.getItem('dwstore_admin_products_v5') || localStorage.getItem('dwstore_admin_products_v4') || localStorage.getItem('dwstore_admin_products_v2') || localStorage.getItem('dwstore_admin_products_v1');
      if (savedOld) {
        const parsed: ProductItem[] = JSON.parse(savedOld);
        if (Array.isArray(parsed) && parsed.length > 0) return mergeCatalogWithReal(parsed);
      }
    } catch (e) {}
    return realProducts;
  });

  useEffect(() => {
    try {
      localStorage.setItem('dwstore_admin_products_v6', JSON.stringify(products));
      localStorage.setItem('dwstore_admin_products_v5', JSON.stringify(products));
    } catch (e) {}
  }, [products]);

  // Sync products with Storefront API on mount and every 15s / window focus
  useEffect(() => {
    let isSubscribed = true;

    const mapApiItemToProduct = (apiItem: any): ProductItem => {
      const regPrice =
        apiItem.regularPrice !== undefined && apiItem.regularPrice !== null
          ? Number(apiItem.regularPrice)
          : apiItem.regularPriceMinor
          ? Math.round(Number(apiItem.regularPriceMinor) / 100)
          : 0;
      const sPrice =
        apiItem.salePrice !== undefined && apiItem.salePrice !== null
          ? Number(apiItem.salePrice)
          : apiItem.salePriceMinor
          ? Math.round(Number(apiItem.salePriceMinor) / 100)
          : regPrice;
      const stock =
        apiItem.stock !== undefined && apiItem.stock !== null
          ? Number(apiItem.stock)
          : apiItem.stockQty !== undefined && apiItem.stockQty !== null
          ? Number(apiItem.stockQty)
          : 10;

      const hasVars = Array.isArray(apiItem.variations) && apiItem.variations.length > 0;
      const isVar = apiItem.type === 'variable' || apiItem.productType === 'variable' || hasVars;

      let normalizedAttributes: any[] = [];
      if (apiItem.attributes) {
        if (Array.isArray(apiItem.attributes)) {
          normalizedAttributes = apiItem.attributes;
        } else if (typeof apiItem.attributes === 'object') {
          normalizedAttributes = Object.entries(apiItem.attributes)
            .filter(([k]) => k.toLowerCase() !== 'warranty')
            .map(([k, v]) => ({
              name: k.trim(),
              values: Array.isArray(v) ? (v as string[]).join(', ') : String(v),
            }));
        }
      }

      const normalizedVars = hasVars
        ? apiItem.variations.map((v: any, idx: number) => ({
            id: String(v.id || `var-${idx}`),
            sku: v.sku || '',
            attributes: v.attributes || {},
            regularPrice:
              v.regularPrice !== undefined
                ? Number(v.regularPrice)
                : v.regularPriceMinor
                ? Math.round(Number(v.regularPriceMinor) / 100)
                : regPrice,
            salePrice:
              v.salePrice !== undefined
                ? Number(v.salePrice)
                : v.salePriceMinor
                ? Math.round(Number(v.salePriceMinor) / 100)
                : sPrice,
            saleDiscountType: v.saleDiscountType === 'scheduled' ? 'scheduled' : 'fixed',
            saleStartDate: v.saleStartDate || null,
            saleEndDate: v.saleEndDate || null,
            costPrice: 0,
            stock:
              v.stock !== undefined && v.stock !== null
                ? Number(v.stock)
                : v.stockQty !== undefined && v.stockQty !== null
                ? Number(v.stockQty)
                : 10,
            image: v.displayImage || v.image || '',
            displayImage: v.displayImage || v.image || '',
          }))
        : [];

      const resolvedStatus: 'Active' | 'Low stock' | 'Out of stock' | 'Draft' =
        apiItem.status === 'Active' ||
        apiItem.status === 'Low stock' ||
        apiItem.status === 'Out of stock' ||
        apiItem.status === 'Draft'
          ? apiItem.status
          : apiItem.inStock === true
          ? 'Active'
          : apiItem.inStock === false
          ? 'Out of stock'
          : stock > 0
          ? 'Active'
          : 'Out of stock';

      const primaryImg =
        apiItem.displayImage ||
        apiItem.image ||
        (Array.isArray(apiItem.galleryImages) && apiItem.galleryImages[0]) ||
        (Array.isArray(apiItem.imageUrls) && apiItem.imageUrls[0]) ||
        '';
      const rawGallery =
        Array.isArray(apiItem.galleryImages) && apiItem.galleryImages.length > 0
          ? apiItem.galleryImages
          : Array.isArray(apiItem.imageUrls) && apiItem.imageUrls.length > 0
          ? apiItem.imageUrls
          : Array.isArray(apiItem.localImages) && apiItem.localImages.length > 0
          ? apiItem.localImages
          : [];
      const gallery = Array.from(
        new Set(
          [primaryImg, ...rawGallery].filter(
            (u): u is string => typeof u === 'string' && u.trim().length > 0
          )
        )
      );

      const rawCat = apiItem.category && apiItem.category !== 'Uncategorized' ? apiItem.category : '';
      const arrayCat = Array.isArray(apiItem.categories) && apiItem.categories[0] && apiItem.categories[0] !== 'Uncategorized' ? apiItem.categories[0] : '';
      const slugCat = Array.isArray(apiItem.categorySlugs) && apiItem.categorySlugs[0] ? apiItem.categorySlugs[0] : '';
      const matchedCatName =
        rawCat ||
        arrayCat ||
        (slugCat ? (categories.find((c) => c.slug === slugCat || c.id === slugCat)?.name || slugCat.replace(/-/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())) : '') ||
        'General';

      return {
        id: String(apiItem.id),
        name: apiItem.name || apiItem.title || 'Untitled Product',
        sku: apiItem.sku || `DWS-${String(apiItem.id).slice(-6)}`,
        brand: apiItem.brand || '',
        category: matchedCatName,
        productType: isVar ? 'variable' : 'simple',
        type: isVar ? 'variable' : 'simple',
        regularPrice: regPrice,
        salePrice: sPrice,
        saleDiscountType: apiItem.saleDiscountType === 'scheduled' ? 'scheduled' : 'fixed',
        saleStartDate: apiItem.saleStartDate || null,
        saleEndDate: apiItem.saleEndDate || null,
        costPrice: apiItem.costPrice ? Number(apiItem.costPrice) : 0,
        stock,
        stockAlertLevel: apiItem.stockAlertLevel ? Number(apiItem.stockAlertLevel) : 5,
        status: resolvedStatus,
        salesCount: apiItem.salesCount ? Number(apiItem.salesCount) : 0,
        image: primaryImg,
        displayImage: primaryImg,
        galleryImages: gallery,
        imageUrls: gallery,
        rating: apiItem.rating ? Number(apiItem.rating) : 5,
        shortDesc: apiItem.shortDesc || apiItem.shortDescription || '',
        description: apiItem.description || '',
        warrantyPeriod: apiItem.warrantyPeriod || '',
        shipping: apiItem.shipping || undefined,
        comboDeal: (apiItem.comboDeal && apiItem.comboDeal.enabled) ? apiItem.comboDeal : undefined,
        groupedProductIds: apiItem.groupedProductIds || undefined,
        groupedProducts: apiItem.groupedProducts || undefined,
        allowedPaymentMethods: apiItem.allowedPaymentMethods || undefined,
        attributes: normalizedAttributes,
        variations: normalizedVars,
        createdAt: apiItem.createdAt || new Date().toISOString(),
        createdAtTimestamp:
          apiItem.createdAtTimestamp ||
          (apiItem.createdAt ? new Date(apiItem.createdAt).getTime() : Date.now()),
        updatedAt: apiItem.updatedAt || new Date().toISOString(),
        updatedAtTimestamp:
          apiItem.updatedAtTimestamp ||
          (apiItem.updatedAt ? new Date(apiItem.updatedAt).getTime() : Date.now()),
      };
    };

    const syncProducts = async () => {
      const endpoints = [
        `${getStorefrontUrl()}/api/products?t=${Date.now()}`,
        `/api/products?t=${Date.now()}`,
      ];
      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint);
          if (res.ok && isSubscribed) {
            const apiProds = await res.json();
            if (Array.isArray(apiProds) && apiProds.length > 0) {
              const apiMap = new Map(apiProds.map((item: any) => [String(item.id), item]));
              const realMap = new Map(realProducts.map((rp) => [rp.id, rp]));

              setProducts((prev) => {
                const existingIdSet = new Set(prev.map((p) => String(p.id)));

                // 1. Update existing products with latest server data
                const updatedExisting: ProductItem[] = prev.map((p): ProductItem => {
                  const apiItem = apiMap.get(String(p.id));
                  const rp = realMap.get(p.id);
                  if (!apiItem) {
                    if (
                      rp &&
                      rp.productType === 'variable' &&
                      (!p.variations || p.variations.length === 0)
                    ) {
                      return {
                        ...p,
                        productType: 'variable' as const,
                        type: 'variable' as const,
                        attributes: rp.attributes || [],
                        variations: rp.variations || [],
                      };
                    }
                    return p;
                  }

                  const hasVars =
                    Array.isArray(apiItem.variations) && apiItem.variations.length > 0;
                  const isVar =
                    apiItem.type === 'variable' ||
                    hasVars ||
                    rp?.productType === 'variable' ||
                    p.productType === 'variable';

                  let normalizedAttributes = p.attributes || [];
                  if (apiItem.attributes) {
                    if (Array.isArray(apiItem.attributes)) {
                      normalizedAttributes = apiItem.attributes;
                    } else if (typeof apiItem.attributes === 'object') {
                      normalizedAttributes = Object.entries(apiItem.attributes)
                        .filter(([k]) => k.toLowerCase() !== 'warranty')
                        .map(([k, v]) => ({
                          name: k.trim(),
                          values: Array.isArray(v) ? v.join(', ') : String(v),
                        }));
                    }
                  } else if (rp?.attributes && rp.attributes.length > 0) {
                    normalizedAttributes = rp.attributes;
                  }

                  const normalizedVars = hasVars
                    ? apiItem.variations.map((v: any, idx: number) => {
                        const isOut =
                          v.status === 'Out of stock' ||
                          v.status === 'Out of Stock' ||
                          v.stockStatus === 'Out of Stock' ||
                          v.stockStatus === 'out_of_stock' ||
                          v.inStock === false;
                        return {
                          id: String(v.id || `var-${idx}`),
                          sku: v.sku || '',
                          attributes: v.attributes || {},
                          regularPrice:
                            v.regularPrice !== undefined
                              ? Number(v.regularPrice)
                              : v.regularPriceMinor
                              ? Math.round(Number(v.regularPriceMinor) / 100)
                              : p.regularPrice,
                          salePrice:
                            v.salePrice !== undefined
                              ? Number(v.salePrice)
                              : v.salePriceMinor
                              ? Math.round(Number(v.salePriceMinor) / 100)
                              : p.salePrice,
                          saleDiscountType: v.saleDiscountType === 'scheduled' ? 'scheduled' : 'fixed',
                          saleStartDate: v.saleStartDate || null,
                          saleEndDate: v.saleEndDate || null,
                          costPrice: 0,
                          stock:
                            v.stock !== undefined && v.stock !== null
                              ? Number(v.stock)
                              : v.stockQty !== undefined && v.stockQty !== null
                              ? Number(v.stockQty)
                              : 10,
                          status: isOut ? 'Out of stock' : 'Active',
                          stockStatus: isOut ? 'Out of Stock' : 'In Stock',
                          inStock: !isOut,
                          image: v.displayImage || v.image || '',
                          displayImage: v.displayImage || v.image || '',
                        };
                      })
                    : p.variations && p.variations.length > 0
                    ? p.variations
                    : rp?.variations || [];

                  // Determine status robustly
                  const resolvedStatus =
                    apiItem.status === 'Active' ||
                    apiItem.status === 'Low stock' ||
                    apiItem.status === 'Out of stock' ||
                    apiItem.status === 'Draft'
                      ? apiItem.status
                      : apiItem.inStock === true
                      ? 'Active'
                      : apiItem.inStock === false
                      ? 'Out of stock'
                      : apiItem.stockQty !== undefined && Number(apiItem.stockQty) > 0
                      ? 'Active'
                      : p.stock > 0
                      ? 'Active'
                      : p.status || 'Active';

                  const finalType: 'simple' | 'variable' = isVar ? 'variable' : (p.productType === 'variable' ? 'variable' : 'simple');

                  const resolvedCategory =
                    apiItem.category && apiItem.category !== 'Uncategorized'
                      ? apiItem.category
                      : p.category && p.category !== 'Uncategorized'
                      ? p.category
                      : (rp?.category && rp.category !== 'Uncategorized'
                          ? rp.category
                          : (Array.isArray(apiItem.categorySlugs) && apiItem.categorySlugs[0]
                              ? (categories.find((c) => c.slug === apiItem.categorySlugs[0] || c.id === apiItem.categorySlugs[0])?.name ||
                                 apiItem.categorySlugs[0].replace(/-/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()))
                              : 'General'));

                  const resolvedRegPrice =
                    apiItem.regularPriceMinor !== undefined && apiItem.regularPriceMinor !== null && Number(apiItem.regularPriceMinor) > 0
                      ? Math.round(Number(apiItem.regularPriceMinor) / 100)
                      : (apiItem.regularPrice !== undefined && Number(apiItem.regularPrice) > 0 ? Number(apiItem.regularPrice) : p.regularPrice);
                  const resolvedSalePrice =
                    apiItem.salePriceMinor !== undefined && apiItem.salePriceMinor !== null && Number(apiItem.salePriceMinor) > 0
                      ? Math.round(Number(apiItem.salePriceMinor) / 100)
                      : (apiItem.salePrice !== undefined && apiItem.salePrice !== null && Number(apiItem.salePrice) > 0
                          ? Number(apiItem.salePrice)
                          : resolvedRegPrice);

                  return {
                    ...p,
                    category: resolvedCategory,
                    status: resolvedStatus,
                    productType: finalType,
                    type: finalType,
                    regularPrice: resolvedRegPrice,
                    salePrice: resolvedSalePrice,
                    saleDiscountType: apiItem.saleDiscountType !== undefined
                      ? (apiItem.saleDiscountType === 'scheduled' ? 'scheduled' : 'fixed')
                      : (p.saleDiscountType || 'fixed'),
                    saleStartDate: apiItem.saleStartDate !== undefined ? apiItem.saleStartDate : (p.saleStartDate || null),
                    saleEndDate: apiItem.saleEndDate !== undefined ? apiItem.saleEndDate : (p.saleEndDate || null),
                    stock:
                      apiItem.stockQty !== undefined && apiItem.stockQty !== null
                        ? Number(apiItem.stockQty)
                        : p.stock,
                    attributes: normalizedAttributes,
                    variations: normalizedVars,
                    image: apiItem.displayImage || p.image || rp?.image || '',
                    displayImage:
                      apiItem.displayImage || p.displayImage || rp?.displayImage || '',
                    imageUrls:
                      (Array.isArray(apiItem.galleryImages) && apiItem.galleryImages.length > 0
                        ? apiItem.galleryImages
                        : Array.isArray(apiItem.imageUrls) && apiItem.imageUrls.length > 0
                        ? apiItem.imageUrls
                        : p.imageUrls?.length
                        ? p.imageUrls
                        : rp?.imageUrls) || [],
                    galleryImages:
                      (Array.isArray(apiItem.galleryImages) && apiItem.galleryImages.length > 0
                        ? apiItem.galleryImages
                        : Array.isArray(apiItem.imageUrls) && apiItem.imageUrls.length > 0
                        ? apiItem.imageUrls
                        : p.galleryImages?.length
                        ? p.galleryImages
                        : rp?.galleryImages) || [],
                    comboDeal: (apiItem.comboDeal && apiItem.comboDeal.enabled)
                      ? apiItem.comboDeal
                      : (apiItem.comboDeal === null || apiItem.comboDeal?.enabled === false ? undefined : (p.comboDeal?.enabled ? p.comboDeal : undefined)),
                    groupedProductIds: apiItem.groupedProductIds || p.groupedProductIds,
                    groupedProducts: apiItem.groupedProducts || p.groupedProducts,
                    allowedPaymentMethods: apiItem.allowedPaymentMethods || p.allowedPaymentMethods,
                    createdAt: apiItem.createdAt || p.createdAt,
                    createdAtTimestamp: apiItem.createdAtTimestamp || p.createdAtTimestamp,
                    updatedAt: apiItem.updatedAt || p.updatedAt,
                    updatedAtTimestamp: apiItem.updatedAtTimestamp || p.updatedAtTimestamp,
                  };
                });

                // 2. Identify any brand new products created via storefront / API not yet in prev
                const brandNewFromApi = apiProds
                  .filter((item: any) => item && item.id && !existingIdSet.has(String(item.id)))
                  .map(mapApiItemToProduct);

                const mergedCatalog = [...brandNewFromApi, ...updatedExisting];

                // 3. Keep sorted: newest products always on top
                return mergedCatalog.sort((a: any, b: any) => {
                  const timeA =
                    a.updatedAtTimestamp ||
                    (a.updatedAt ? new Date(a.updatedAt).getTime() : 0) ||
                    a.createdAtTimestamp ||
                    (a.createdAt ? new Date(a.createdAt).getTime() : 0) ||
                    0;
                  const timeB =
                    b.updatedAtTimestamp ||
                    (b.updatedAt ? new Date(b.updatedAt).getTime() : 0) ||
                    b.createdAtTimestamp ||
                    (b.createdAt ? new Date(b.createdAt).getTime() : 0) ||
                    0;
                  if (timeA !== timeB) return timeB - timeA;
                  return 0;
                });
              });
              break;
            }
          }
        } catch {}
      }
    };

    syncProducts();
    const interval = setInterval(syncProducts, 15000);
    window.addEventListener('focus', syncProducts);

    return () => {
      isSubscribed = false;
      clearInterval(interval);
      window.removeEventListener('focus', syncProducts);
    };
  }, []);
  const [orders, setOrders] = useState<OrderItem[]>(() => {
    try {
      const saved = localStorage.getItem('dwstore_admin_orders_v4');
      if (saved) return JSON.parse(saved);

      const oldSaved = localStorage.getItem('dwstore_admin_orders_v3') || localStorage.getItem('dwstore_admin_orders');
      if (oldSaved) {
        const parsed: OrderItem[] = JSON.parse(oldSaved);
        const map = new Map(realOrders.map(ro => [ro.orderId, ro]));
        return parsed.map(o => {
          const ro = map.get(o.orderId);
          return {
            ...o,
            carrier: 'Koombiyo Delivery',
            trackingNumber: o.trackingNumber || ro?.trackingNumber || '',
            dispatchedDate: o.dispatchedDate || ro?.dispatchedDate || ''
          };
        });
      }
    } catch (e) {}
    return realOrders;
  });
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>(initialReviews);
  const [revStats, setRevStats] = useState({ rating: 4.9, totalReviews: 112 });
  const [categories, setCategories] = useState<CategoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('dwstore_admin_categories');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return realCategories;
  });
  const [brands, setBrands] = useState<BrandItem[]>(() => {
    try {
      const savedV2 = localStorage.getItem('dwstore_admin_brands_v2');
      if (savedV2) return JSON.parse(savedV2);
      const saved = localStorage.getItem('dwstore_admin_brands');
      if (saved) {
        const parsed = JSON.parse(saved);
        const hasLogos = Array.isArray(parsed) && parsed.filter((b: any) => Boolean(b.logo)).length > 10;
        if (hasLogos) return parsed;
      }
    } catch (e) {}
    return realBrands;
  });

  useEffect(() => {
    try {
      localStorage.setItem('dwstore_admin_products_v1', JSON.stringify(products));
    } catch (e) {}
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem('dwstore_admin_orders_v4', JSON.stringify(orders));
    } catch (e) {}
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem('dwstore_admin_categories', JSON.stringify(categories));
    } catch (e) {}
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem('dwstore_admin_brands_v2', JSON.stringify(brands));
      localStorage.setItem('dwstore_admin_brands', JSON.stringify(brands));
    } catch (e) {}
  }, [brands]);

  // Sync brands with Storefront API
  useEffect(() => {
    fetch(`${getStorefrontUrl()}/api/brands?t=${Date.now()}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.brands) && data.brands.length > 0) {
          setBrands(data.brands);
          try {
            localStorage.setItem('dwstore_admin_brands_v2', JSON.stringify(data.brands));
            localStorage.setItem('dwstore_admin_brands', JSON.stringify(data.brands));
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const [coupons, setCoupons] = useState<CouponItem[]>(initialCoupons);

  // Sync coupons with Storefront API
  useEffect(() => {
    fetch(`${getStorefrontUrl()}/api/coupons`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.coupons)) {
          setCoupons(data.coupons);
        }
      })
      .catch((err) => console.warn('Failed to load coupons from API:', err));

    // Sync categories with Storefront API
    fetch(`${getStorefrontUrl()}/api/categories`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
      })
      .catch((err) => console.warn('Failed to load categories from API:', err));
  }, []);
  const [shipments, setShipments] = useState<ShipmentItem[]>(() => {
    try {
      const saved = localStorage.getItem('dwstore_admin_shipments_v3');
      if (saved) {
        const parsed: ShipmentItem[] = JSON.parse(saved);
        const hasLegacyCarrier = parsed.some(s => s.carrier !== 'Koombiyo Delivery');
        if (!hasLegacyCarrier && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return realShipments;
  });

  useEffect(() => {
    try {
      localStorage.setItem('dwstore_admin_shipments_v3', JSON.stringify(shipments));
    } catch (e) {}
  }, [shipments]);
  const [syncingCourier, setSyncingCourier] = useState(false);

  // Auto-sync active shipments against live Koombiyo Delivery status
  const handleSyncCourierStatus = async (isManual = false) => {
    setSyncingCourier(true);
    try {
      const res = await fetch(`${getStorefrontUrl()}/api/orders/sync-courier`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data && data.success) {
        if (data.updatedCount > 0 && Array.isArray(data.updatedOrderIds)) {
          const updatedSet = new Set(data.updatedOrderIds);
          setOrders((prev) =>
            prev.map((o) =>
              updatedSet.has(o.orderId)
                ? { ...o, status: 'delivered', paymentStatus: 'Paid' }
                : o
            )
          );
          setShipments((prev) =>
            prev.map((s) =>
              updatedSet.has(s.orderId)
                ? { ...s, status: 'Delivered' }
                : s
            )
          );
          showNotification(
            `⚡ Koombiyo Auto-Sync: ${data.updatedCount} order(s) marked as Delivered!`
          );
        } else if (isManual) {
          showNotification('⚡ Koombiyo Delivery Sync: All shipments are up to date.');
        }
      }
    } catch (e) {
      console.warn('Sync courier error:', e);
    } finally {
      setSyncingCourier(false);
    }
  };

  // Background sync every 1 hour (3600000 ms)
  useEffect(() => {
    handleSyncCourierStatus(false);
    const ONE_HOUR_MS = 60 * 60 * 1000; // 1 hour
    const interval = setInterval(() => {
      handleSyncCourierStatus(false);
    }, ONE_HOUR_MS);
    return () => clearInterval(interval);
  }, []);

  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCartItem[]>(initialAbandonedCarts);
  const [customers, setCustomers] = useState<CustomerItem[]>(() => {
    try {
      const saved = localStorage.getItem('dwstore_admin_customers_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return realCustomers;
  });

  useEffect(() => {
    try {
      localStorage.setItem('dwstore_admin_customers_v1', JSON.stringify(customers));
    } catch (e) {}
  }, [customers]);
  const [editingProductForForm, setEditingProductForForm] = useState<ProductItem | null>(null);

  const handleStartEditProduct = async (prod: ProductItem) => {
    const realProd = realProducts.find(
      (rp) =>
        String(rp.id) === String(prod.id) ||
        (rp.sku && prod.sku && rp.sku.trim().toLowerCase() === String(prod.sku).trim().toLowerCase()) ||
        rp.name.trim().toLowerCase() === String(prod.name).trim().toLowerCase()
    );

    // Initial best candidate from local state & realCatalog
    const initialAttrs =
      prod.attributes && prod.attributes.length > 0
        ? prod.attributes
        : realProd?.attributes && realProd.attributes.length > 0
        ? realProd.attributes
        : [];

    const initialVars =
      prod.variations && prod.variations.length > 0
        ? prod.variations
        : realProd?.variations && realProd.variations.length > 0
        ? realProd.variations
        : [];

    const initialIsVar =
      prod.productType === 'variable' ||
      prod.type === 'variable' ||
      initialVars.length > 0 ||
      initialAttrs.some((a: any) => a && a.name && a.name.trim().toLowerCase() !== 'warranty') ||
      realProd?.productType === 'variable';

    const initialMerged: ProductItem = {
      ...realProd,
      ...prod,
      category: prod.category && prod.category !== 'Uncategorized' ? prod.category : (realProd?.category || 'General'),
      productType: initialIsVar ? 'variable' : 'simple',
      type: initialIsVar ? 'variable' : 'simple',
      attributes: initialAttrs,
      variations: initialVars,
      image: prod.image || prod.displayImage || realProd?.image || '',
      displayImage: prod.displayImage || prod.image || realProd?.displayImage || '',
      galleryImages:
        prod.galleryImages && prod.galleryImages.length > 0
          ? prod.galleryImages
          : prod.imageUrls && prod.imageUrls.length > 0
          ? prod.imageUrls
          : realProd?.galleryImages || [],
      imageUrls:
        prod.imageUrls && prod.imageUrls.length > 0
          ? prod.imageUrls
          : prod.galleryImages && prod.galleryImages.length > 0
          ? prod.galleryImages
          : realProd?.imageUrls || [],
      comboDeal: (prod.comboDeal && prod.comboDeal.enabled)
        ? prod.comboDeal
        : (realProd?.comboDeal && realProd.comboDeal.enabled ? realProd.comboDeal : undefined),
      groupedProductIds: prod.groupedProductIds || realProd?.groupedProductIds || undefined,
      groupedProducts: prod.groupedProducts || realProd?.groupedProducts || undefined,
      allowedPaymentMethods: prod.allowedPaymentMethods || realProd?.allowedPaymentMethods || undefined,
    };

    // 1. Immediately open form with complete merged data (Zero lag, no waiting for network)
    setEditingProductForForm(initialMerged);
    setActiveTab('add-product');

    // 2. Asynchronously sync latest product details from API in background
    try {
      const endpoints = [
        `${getStorefrontUrl()}/api/products?id=${encodeURIComponent(prod.id)}`,
        `/api/products?id=${encodeURIComponent(prod.id)}`,
      ];

      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint, { cache: 'no-store' });
          if (res.ok) {
            const fullProd = await res.json();
            if (fullProd && !fullProd.error) {
              let normalizedAttributes: AttributeItem[] = initialAttrs;
              if (fullProd.attributes) {
                if (Array.isArray(fullProd.attributes)) {
                  normalizedAttributes = fullProd.attributes;
                } else if (typeof fullProd.attributes === 'object') {
                  normalizedAttributes = Object.entries(fullProd.attributes)
                    .filter(([k]) => k.toLowerCase() !== 'warranty')
                    .map(([name, vals]) => ({
                      name: name.trim(),
                      values: Array.isArray(vals) ? vals.join(', ') : String(vals),
                    }));
                }
              }

              const normalizedVars =
                Array.isArray(fullProd.variations) && fullProd.variations.length > 0
                  ? fullProd.variations.map((v: any, idx: number) => {
                      const isOut =
                        v.status === 'Out of stock' ||
                        v.status === 'Out of Stock' ||
                        v.stockStatus === 'Out of Stock' ||
                        v.stockStatus === 'out_of_stock' ||
                        v.inStock === false;
                      return {
                        id: String(v.id || `var-${idx}`),
                        sku: v.sku || '',
                        attributes: v.attributes || {},
                        regularPrice:
                          v.regularPrice !== undefined
                            ? Number(v.regularPrice)
                            : v.regularPriceMinor
                            ? Math.round(Number(v.regularPriceMinor) / 100)
                            : prod.regularPrice,
                        salePrice:
                          v.salePrice !== undefined
                            ? Number(v.salePrice)
                            : v.salePriceMinor
                            ? Math.round(Number(v.salePriceMinor) / 100)
                            : prod.salePrice,
                        costPrice: 0,
                        stock:
                          v.stock !== undefined && v.stock !== null
                            ? Number(v.stock)
                            : v.stockQty !== undefined && v.stockQty !== null
                            ? Number(v.stockQty)
                            : 10,
                        status: isOut ? 'Out of stock' : 'Active',
                        stockStatus: isOut ? 'Out of Stock' : 'In Stock',
                        inStock: !isOut,
                        image: v.displayImage || v.image || '',
                        displayImage: v.displayImage || v.image || '',
                      };
                    })
                  : initialVars;

              const isVar =
                fullProd.type === 'variable' ||
                normalizedVars.length > 0 ||
                normalizedAttributes.some((a: any) => a && a.name && a.name.trim().toLowerCase() !== 'warranty') ||
                initialIsVar;

              const resolvedEditStatus =
                fullProd.status === 'Active' || fullProd.status === 'Low stock' || fullProd.status === 'Out of stock'
                  ? fullProd.status
                  : fullProd.inStock === true
                  ? 'Active'
                  : fullProd.inStock === false
                  ? 'Out of stock'
                  : (fullProd.stockQty !== undefined && Number(fullProd.stockQty) > 0)
                  ? 'Active'
                  : prod.status || 'Active';

              const resolvedEditCategory =
                fullProd.category && fullProd.category !== 'Uncategorized'
                  ? fullProd.category
                  : (Array.isArray(fullProd.categories) && fullProd.categories[0] && fullProd.categories[0] !== 'Uncategorized'
                      ? fullProd.categories[0]
                      : prod.category && prod.category !== 'Uncategorized'
                      ? prod.category
                      : realProd?.category && realProd.category !== 'Uncategorized'
                      ? realProd.category
                      : (Array.isArray(fullProd.categorySlugs) && fullProd.categorySlugs[0]
                          ? (categories.find((c) => c.slug === fullProd.categorySlugs[0] || c.id === fullProd.categorySlugs[0])?.name ||
                             fullProd.categorySlugs[0].replace(/-/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()))
                          : 'General'));

              const merged: ProductItem = {
                ...realProd,
                ...prod,
                category: resolvedEditCategory,
                status: resolvedEditStatus,
                productType: isVar ? 'variable' : 'simple',
                type: isVar ? 'variable' : 'simple',
                regularPrice: fullProd.regularPriceMinor
                  ? Math.round(fullProd.regularPriceMinor / 100)
                  : (prod.regularPrice || realProd?.regularPrice || 0),
                salePrice: fullProd.salePriceMinor
                  ? Math.round(fullProd.salePriceMinor / 100)
                  : (prod.salePrice || realProd?.salePrice || 0),
                stock:
                  fullProd.stockQty !== undefined && fullProd.stockQty !== null
                    ? Number(fullProd.stockQty)
                    : (prod.stock !== undefined ? prod.stock : realProd?.stock || 10),
                attributes: normalizedAttributes.length > 0 ? normalizedAttributes : initialAttrs,
                variations: normalizedVars.length > 0 ? normalizedVars : initialVars,
                image: fullProd.displayImage || prod.image || realProd?.image || initialMerged.image,
                displayImage:
                  fullProd.displayImage || prod.displayImage || realProd?.displayImage || initialMerged.displayImage,
                imageUrls:
                  (Array.isArray(fullProd.galleryImages) && fullProd.galleryImages.length > 0
                    ? fullProd.galleryImages
                    : Array.isArray(fullProd.imageUrls) && fullProd.imageUrls.length > 0
                    ? fullProd.imageUrls
                    : prod.imageUrls?.length
                    ? prod.imageUrls
                    : realProd?.imageUrls?.length
                    ? realProd.imageUrls
                    : initialMerged.imageUrls) || [],
                galleryImages:
                  (Array.isArray(fullProd.galleryImages) && fullProd.galleryImages.length > 0
                    ? fullProd.galleryImages
                    : Array.isArray(fullProd.imageUrls) && fullProd.imageUrls.length > 0
                    ? fullProd.imageUrls
                    : prod.galleryImages?.length
                    ? prod.galleryImages
                    : realProd?.galleryImages?.length
                    ? realProd.galleryImages
                    : initialMerged.galleryImages) || [],
                comboDeal: (fullProd.comboDeal && fullProd.comboDeal.enabled)
                  ? fullProd.comboDeal
                  : (fullProd.comboDeal === null || fullProd.comboDeal?.enabled === false)
                  ? undefined
                  : (prod.comboDeal && prod.comboDeal.enabled)
                  ? prod.comboDeal
                  : (realProd?.comboDeal && realProd.comboDeal.enabled ? realProd.comboDeal : undefined),
                groupedProductIds: fullProd.groupedProductIds || prod.groupedProductIds || realProd?.groupedProductIds || undefined,
                groupedProducts: fullProd.groupedProducts || prod.groupedProducts || realProd?.groupedProducts || undefined,
                allowedPaymentMethods: fullProd.allowedPaymentMethods || prod.allowedPaymentMethods || realProd?.allowedPaymentMethods || undefined,
              };
              setEditingProductForForm((curr) => {
                if (!curr || String(curr.id) !== String(prod.id)) return curr;
                return { ...curr, ...merged };
              });
              return;
            }
          }
        } catch {}
      }
    } catch (e) {
      console.warn('Could not fetch single product details from API:', e);
    }
  };

  const handleOpenAddProduct = () => {
    setEditingProductForForm(null);
    setActiveTab('add-product');
  };

  // Sync theme changes with HTML document
  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem('khamba-theme', theme);
  }, [theme]);

  // Sync sidebar collapsed state
  useEffect(() => {
    localStorage.setItem('khamba-collapsed', collapsed ? '1' : '0');
    if (collapsed) {
      document.body.classList.add('collapsed');
    } else {
      document.body.classList.remove('collapsed');
    }
  }, [collapsed]);

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  // Track recently manually modified order statuses / payment statuses to prevent background polling from reverting admin actions
  const recentOrderOverrides = useRef<Map<string, { status?: string; paymentStatus?: string; timestamp: number }>>(new Map());

  // Helper functions for persistent manual overrides in localStorage (retained across page reloads)
  const getStoredOverrides = (): Record<string, { status?: string; paymentStatus?: string; timestamp: number }> => {
    try {
      const raw = localStorage.getItem('dwstore_manual_order_overrides_v1');
      if (raw) return JSON.parse(raw);
    } catch {}
    return {};
  };

  const setStoredOverride = (orderId: string, override: { status?: string; paymentStatus?: string }) => {
    try {
      const cleanId = String(orderId).replace(/^#+/, '').trim().toUpperCase();
      const current = getStoredOverrides();
      current[cleanId] = {
        ...current[cleanId],
        ...override,
        timestamp: Date.now(),
      };
      localStorage.setItem('dwstore_manual_order_overrides_v1', JSON.stringify(current));
    } catch {}
  };

  const clearStoredOverrideIfMatched = (orderId: string, serverStatus?: string, serverPaymentStatus?: string) => {
    try {
      const cleanId = String(orderId).replace(/^#+/, '').trim().toUpperCase();
      const current = getStoredOverrides();
      const existing = current[cleanId];
      if (!existing) return;

      const statusMatches = !existing.status || (serverStatus && serverStatus.toLowerCase() === existing.status.toLowerCase());
      const paymentMatches = !existing.paymentStatus || (serverPaymentStatus && serverPaymentStatus.toLowerCase() === existing.paymentStatus.toLowerCase());

      if (statusMatches && paymentMatches) {
        delete current[cleanId];
        localStorage.setItem('dwstore_manual_order_overrides_v1', JSON.stringify(current));
      }
    } catch {}
  };

  // Fetch orders from API with normalization (syncs latest status & customer updates)
  const fetchOrders = () => {
    fetch(`${getStorefrontUrl()}/api/orders?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.orders) && data.orders.length > 0) {
          const normalized = data.orders.map(normalizeOrder);
          const now = Date.now();
          const storedOverrides = getStoredOverrides();

          setOrders((prev) => {
            // Index existing orders by normalized key (without #, lowercase)
            const map = new Map<string, OrderItem>();
            prev.forEach((o) => {
              const k = String(o.orderId || '').replace(/^#+/, '').trim().toLowerCase();
              if (k) map.set(k, o);
            });

            const newlyAdded: OrderItem[] = [];
            normalized.forEach((n) => {
              const cleanNId = String(n.orderId || '').replace(/^#+/, '').trim();
              const upperNId = cleanNId.toUpperCase();
              const lowerKey = cleanNId.toLowerCase();

              // Check in-memory override or localStorage override (retained across page reloads)
              const memOverride = recentOrderOverrides.current.get(cleanNId) || recentOrderOverrides.current.get(upperNId);
              const diskOverride = storedOverrides[upperNId] || storedOverrides[cleanNId];
              const override = memOverride || diskOverride;

              let itemToMerge = n;

              // If admin modified status/paymentStatus within last 24 hours, keep admin's values
              if (override) {
                const age = now - (override.timestamp || 0);
                if (age < 86400000) {
                  itemToMerge = {
                    ...n,
                    status: (override.status as any) || n.status,
                    paymentStatus: (override.paymentStatus as any) || n.paymentStatus,
                  };
                }
              }

              // If server has updated to match admin's manual override, retire disk override
              if (diskOverride) {
                clearStoredOverrideIfMatched(cleanNId, n.status, n.paymentStatus);
              }

              const existing = map.get(lowerKey);
              if (existing) {
                // If status changed to delivered (e.g. from customer portal)
                if (itemToMerge.status === 'delivered' && existing.status !== 'delivered') {
                  setShipments((shps) =>
                    shps.map((s) => {
                      const sClean = String(s.orderId || '').replace(/^#+/, '').trim().toLowerCase();
                      return sClean === lowerKey ? { ...s, status: 'Delivered' } : s;
                    })
                  );
                }
                map.set(lowerKey, {
                  ...existing,
                  ...itemToMerge,
                  orderId: existing.orderId, // preserve original formatting
                });
              } else {
                newlyAdded.push(itemToMerge);
              }
            });

            const result = newlyAdded.length > 0 ? [...newlyAdded, ...Array.from(map.values())] : Array.from(map.values());
            try {
              localStorage.setItem('dwstore_admin_orders_v4', JSON.stringify(result));
            } catch (e) {}
            return result;
          });
        }
      })
      .catch(() => {});
  };

  // Sync reviews from Storefront API
  const fetchReviews = () => {
    fetch(`${getStorefrontUrl()}/api/reviews`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.reviews) && data.reviews.length > 0) {
          setReviews(data.reviews);
          if (data.stats) setRevStats(data.stats);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchOrders();
    fetchReviews();
    const interval = setInterval(fetchOrders, 8000);
    return () => clearInterval(interval);
  }, []);

  // Update order status PATCH API (with POST fallback and persistent local override)
  const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
    const cleanId = String(orderId).replace(/^#+/, '').trim();
    // 0. Lock manual override in memory and in localStorage (persists across page reloads!)
    recentOrderOverrides.current.set(cleanId, { status: newStatus, timestamp: Date.now() });
    recentOrderOverrides.current.set(cleanId.toUpperCase(), { status: newStatus, timestamp: Date.now() });
    setStoredOverride(cleanId, { status: newStatus });

    // 1. Update order status locally and in localStorage
    setOrders((prev) => {
      const targetLower = cleanId.toLowerCase();
      const next = prev.map((o) => {
        const oClean = String(o.orderId).replace(/^#+/, '').trim().toLowerCase();
        return (oClean === targetLower || o.orderId === orderId)
          ? { ...o, status: newStatus as any }
          : o;
      });
      try {
        localStorage.setItem('dwstore_admin_orders_v4', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    if (selectedOrder) {
      const selClean = String(selectedOrder.orderId).replace(/^#+/, '').trim().toLowerCase();
      if (selClean === cleanId.toLowerCase() || selectedOrder.orderId === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, status: newStatus as any } : null));
      }
    }

    // 2. If status is delivered, update matching shipment in ShipmentsView
    if (newStatus === 'delivered') {
      setShipments((prev) =>
        prev.map((s) => {
          const sClean = String(s.orderId).replace(/^#+/, '').trim().toLowerCase();
          return (sClean === cleanId.toLowerCase() || s.orderId === orderId) ? { ...s, status: 'Delivered' } : s;
        })
      );
    } else if (newStatus === 'shipped') {
      const ord = orders.find((o) => {
        const oClean = String(o.orderId).replace(/^#+/, '').trim().toLowerCase();
        return oClean === cleanId.toLowerCase() || o.orderId === orderId;
      });
      if (ord) {
        const carrier = (ord.carrier || 'Koombiyo Delivery') as any;
        const trackingNumber = ord.trackingNumber || '';
        const dispatchedDate = ord.dispatchedDate || new Date().toISOString().split('T')[0];
        setShipments((prev) => {
          const idx = prev.findIndex((s) => {
            const sClean = String(s.orderId).replace(/^#+/, '').trim().toLowerCase();
            return sClean === cleanId.toLowerCase() || s.orderId === orderId;
          });
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = { ...copy[idx], status: 'In Transit', carrier, trackingNumber, dispatchedDate };
            return copy;
          }
          return [
            {
              id: `shp-${cleanId}`,
              orderId: cleanId,
              customerName: ord.customerName,
              carrier,
              trackingNumber,
              dispatchedDate,
              status: 'In Transit',
              destinationCity: ord.city,
            },
            ...prev,
          ];
        });
      }
    }

    showNotification(`Order #${cleanId} status set to ${newStatus.replace(/_/g, ' ').toUpperCase()}`);

    const endpoints = [
      `${getStorefrontUrl()}/api/orders`,
      `/api/orders`,
    ];

    let updated = false;
    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: cleanId, status: newStatus }),
        });
        if (res.ok) {
          updated = true;
          break;
        }
      } catch {}

      // Fallback to POST if PATCH was dropped or failed
      try {
        const postRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'update_status', orderId: cleanId, status: newStatus }),
        });
        if (postRes.ok) {
          updated = true;
          break;
        }
      } catch {}
    }
  };

  // Update order payment status PATCH API (Paid | Unpaid | Refunded)
  const handleUpdatePaymentStatus = async (orderId: string, newPaymentStatus: 'Paid' | 'Unpaid' | 'Refunded') => {
    const cleanId = String(orderId).replace(/^#+/, '').trim();
    recentOrderOverrides.current.set(cleanId, { paymentStatus: newPaymentStatus, timestamp: Date.now() });
    recentOrderOverrides.current.set(cleanId.toUpperCase(), { paymentStatus: newPaymentStatus, timestamp: Date.now() });
    setStoredOverride(cleanId, { paymentStatus: newPaymentStatus });

    setOrders((prev) => {
      const targetLower = cleanId.toLowerCase();
      const next = prev.map((o) => {
        const oClean = String(o.orderId).replace(/^#+/, '').trim().toLowerCase();
        return (oClean === targetLower || o.orderId === orderId)
          ? { ...o, paymentStatus: newPaymentStatus }
          : o;
      });
      try {
        localStorage.setItem('dwstore_admin_orders_v4', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    if (selectedOrder) {
      const selClean = String(selectedOrder.orderId).replace(/^#+/, '').trim().toLowerCase();
      if (selClean === cleanId.toLowerCase() || selectedOrder.orderId === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, paymentStatus: newPaymentStatus } : null));
      }
    }

    showNotification(`Order #${cleanId} payment status set to ${newPaymentStatus.toUpperCase()}`);

    const endpoints = [
      `${getStorefrontUrl()}/api/orders`,
      `/api/orders`,
    ];
    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: cleanId, paymentStatus: newPaymentStatus }),
        });
        if (res.ok) break;
      } catch {}

      // Fallback to POST
      try {
        const postRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'update_payment', orderId: cleanId, paymentStatus: newPaymentStatus }),
        });
        if (postRes.ok) break;
      } catch {}
    }
  };

  // Dispatch Order with Courier Partner and Tracking Number
  const handleDispatchOrder = async (
    orderId: string,
    carrier: string,
    trackingNumber: string,
    dispatchedDate: string
  ) => {
    const cleanId = String(orderId).replace(/^#+/, '');
    // 1. Update orders state locally and in localStorage
    setOrders((prev) => {
      const next = prev.map((o) => {
        const oClean = String(o.orderId).replace(/^#+/, '');
        return (oClean === cleanId || o.orderId === orderId)
          ? {
              ...o,
              status: 'shipped' as any,
              carrier: carrier as any,
              trackingNumber,
              dispatchedDate,
            }
          : o;
      });
      try {
        localStorage.setItem('dwstore_admin_orders_v4', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    // 2. Add or update Shipment in ShipmentsView
    const ord = orders.find((o) => {
      const oClean = String(o.orderId).replace(/^#+/, '');
      return oClean === cleanId || o.orderId === orderId;
    });
    const customerName = ord?.customerName || 'Customer';
    const destinationCity = ord?.city || 'Colombo';

    setShipments((prev) => {
      const idx = prev.findIndex((s) => {
        const sClean = String(s.orderId).replace(/^#+/, '');
        return sClean === cleanId || s.orderId === orderId;
      });
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          carrier: carrier as any,
          trackingNumber,
          dispatchedDate,
          customerName,
          destinationCity,
          status: 'In Transit',
        };
        return copy;
      }
      const newShipment: ShipmentItem = {
        id: `shp-${cleanId}`,
        orderId: cleanId,
        customerName,
        carrier: carrier as any,
        trackingNumber,
        dispatchedDate,
        status: 'In Transit',
        destinationCity,
      };
      return [newShipment, ...prev];
    });

    // 3. Sync to Storefront API (try multiple endpoints)
    const endpoints = [
      `${getStorefrontUrl()}/api/orders`,
      `/api/orders`,
    ];
    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: cleanId,
            status: 'shipped',
            carrier,
            trackingNumber,
            courierTrackingNumber: trackingNumber,
            dispatchedDate,
          }),
        });
        if (res.ok) break;
      } catch (e) {
        console.warn('Sync dispatch error:', e);
      }
    }
  };

  // Full Order Update
  const handleUpdateFullOrder = async (updatedOrder: OrderItem) => {
    const cleanId = String(updatedOrder.orderId).replace(/^#+/, '');
    const standardizedOrder: OrderItem = {
      ...updatedOrder,
      orderId: cleanId,
    };

    // 1. Update orders state locally and in localStorage
    setOrders((prev) => {
      const next = prev.map((o) => {
        const oClean = String(o.orderId).replace(/^#+/, '');
        return (oClean === cleanId || o.orderId === updatedOrder.orderId)
          ? standardizedOrder
          : o;
      });
      try {
        localStorage.setItem('dwstore_admin_orders_v4', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    if (selectedOrder) {
      const selClean = String(selectedOrder.orderId).replace(/^#+/, '');
      if (selClean === cleanId || selectedOrder.orderId === updatedOrder.orderId) {
        setSelectedOrder(standardizedOrder);
      }
    }

    // 2. Sync shipments if shipped or tracking number is present
    if (
      standardizedOrder.status === 'shipped' ||
      standardizedOrder.status === 'delivered' ||
      standardizedOrder.trackingNumber
    ) {
      const carrier = (standardizedOrder.carrier || 'Koombiyo Delivery') as any;
      const trackingNumber = standardizedOrder.trackingNumber || '';
      const dispatchedDate =
        standardizedOrder.dispatchedDate || new Date().toISOString().split('T')[0];
      const shipmentStatus =
        standardizedOrder.status === 'delivered' ? 'Delivered' : 'In Transit';

      setShipments((prev) => {
        const idx = prev.findIndex((s) => {
          const sClean = String(s.orderId).replace(/^#+/, '');
          return sClean === cleanId || s.orderId === updatedOrder.orderId;
        });
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = {
            ...copy[idx],
            carrier,
            trackingNumber,
            dispatchedDate,
            customerName: standardizedOrder.customerName,
            destinationCity: standardizedOrder.city,
            status: shipmentStatus,
          };
          return copy;
        }
        const newShipment: ShipmentItem = {
          id: `shp-${cleanId}`,
          orderId: cleanId,
          customerName: standardizedOrder.customerName,
          carrier,
          trackingNumber,
          dispatchedDate,
          status: shipmentStatus,
          destinationCity: standardizedOrder.city,
        };
        return [newShipment, ...prev];
      });
    }

    setStoredOverride(cleanId, {
      status: standardizedOrder.status,
      paymentStatus: standardizedOrder.paymentStatus,
    });

    // 3. Sync to Storefront API (try multiple endpoints)
    const endpoints = [
      `${getStorefrontUrl()}/api/orders`,
      `/api/orders`,
    ];
    const payload = {
      action: 'update',
      orderId: cleanId,
      status: standardizedOrder.status,
      carrier: standardizedOrder.carrier,
      trackingNumber: standardizedOrder.trackingNumber,
      courierTrackingNumber: standardizedOrder.trackingNumber,
      dispatchedDate: standardizedOrder.dispatchedDate,
      customerName: standardizedOrder.customerName,
      customerPhone: standardizedOrder.customerPhone,
      customerEmail: standardizedOrder.customerEmail,
      shippingAddress: standardizedOrder.shippingAddress,
      city: standardizedOrder.city,
      district: standardizedOrder.district,
      postalCode: standardizedOrder.postalCode,
      paymentStatus: standardizedOrder.paymentStatus,
      paymentMethod: standardizedOrder.paymentMethod,
      total: standardizedOrder.total,
      notes: standardizedOrder.notes,
    };

    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) break;
      } catch (e) {
        console.warn('Sync order update error:', e);
      }

      // Fallback to POST
      try {
        const postRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (postRes.ok) break;
      } catch {}
    }
  };

  // Create custom manual order
  const handleCreateOrder = async (newOrder: OrderItem) => {
    setOrders((prev) => [newOrder, ...prev]);

    if (newOrder.carrier && newOrder.trackingNumber) {
      const newShipment: ShipmentItem = {
        id: `shp-${newOrder.orderId}`,
        orderId: newOrder.orderId,
        customerName: newOrder.customerName,
        carrier: newOrder.carrier,
        trackingNumber: newOrder.trackingNumber,
        dispatchedDate: newOrder.dispatchedDate || new Date().toISOString().split('T')[0],
        status: newOrder.status === 'delivered' ? 'Delivered' : 'In Transit',
        destinationCity: newOrder.city,
      };
      setShipments((prev) => [newShipment, ...prev]);
    }

    if (newOrder.customerPhone || newOrder.customerName) {
      setCustomers((prev) => {
        const existingIdx = prev.findIndex(
          (c) =>
            (c.phone && newOrder.customerPhone && c.phone === newOrder.customerPhone) ||
            (c.email && newOrder.customerEmail && c.email.toLowerCase() === newOrder.customerEmail.toLowerCase())
        );
        if (existingIdx >= 0) {
          const updated = [...prev];
          const curr = updated[existingIdx];
          updated[existingIdx] = {
            ...curr,
            totalOrders: (curr.totalOrders || 0) + 1,
            totalSpent: (curr.totalSpent || 0) + (newOrder.total || 0),
            lastOrderDate: newOrder.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
          };
          return updated;
        } else {
          const newCust: CustomerItem = {
            id: `cust-${Date.now().toString().slice(-5)}`,
            name: newOrder.customerName,
            phone: newOrder.customerPhone,
            email: newOrder.customerEmail || '',
            city: newOrder.city,
            totalOrders: 1,
            totalSpent: newOrder.total || 0,
            lastOrderDate: newOrder.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
            status: 'New',
          };
          return [newCust, ...prev];
        }
      });
    }

    try {
      await fetch(`${getStorefrontUrl()}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrder),
      });
    } catch (e) {
      console.warn('Sync custom order error:', e);
    }
  };

  // Add review POST API
  const handleAddReview = async (reviewPayload: any) => {
    try {
      const res = await fetch(`${getStorefrontUrl()}/api/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reviewPayload),
      });
      const result = await res.json();
      if (result.success && result.data?.reviews) {
        setReviews(result.data.reviews);
        if (result.data.stats) setRevStats(result.data.stats);
      } else {
        setReviews((prev) => [{ id: `rev-${Date.now()}`, ...reviewPayload }, ...prev]);
      }
    } catch {
      setReviews((prev) => [{ id: `rev-${Date.now()}`, ...reviewPayload }, ...prev]);
    }
    showNotification('Google review successfully published to Storefront!');
  };

  // Delete review DELETE API
  const handleDeleteReview = async (id: string) => {
    try {
      const res = await fetch(`${getStorefrontUrl()}/api/reviews?id=${id}`, {
        method: 'DELETE',
      });
      const result = await res.json();
      if (result.success && result.data?.reviews) {
        setReviews(result.data.reviews);
      } else {
        setReviews((prev) => prev.filter((r) => r.id !== id));
      }
    } catch {
      setReviews((prev) => prev.filter((r) => r.id !== id));
    }
    showNotification('Review removed successfully.');
  };

  // Products CRUD
  const handleAddProduct = async (newProd: ProductItem) => {
    const withTimestamp: ProductItem = {
      ...newProd,
      createdAt: newProd.createdAt || new Date().toISOString(),
      createdAtTimestamp: newProd.createdAtTimestamp || Date.now(),
      updatedAt: new Date().toISOString(),
      updatedAtTimestamp: Date.now(),
    };
    setProducts((prev) => {
      const next = [withTimestamp, ...prev];
      try {
        localStorage.setItem('dwstore_admin_products_v6', JSON.stringify(next));
        localStorage.setItem('dwstore_admin_products_v5', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    try {
      const endpoints = [
        `${getStorefrontUrl()}/api/products`,
        `/api/products`,
      ];
      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(withTimestamp),
          });
          if (res.ok) break;
        } catch {}
      }
    } catch (e) {
      console.warn('Storefront product sync:', e);
    }
  };

  const handleUpdateProduct = async (updatedProduct: ProductItem) => {
    const withTimestamp: ProductItem = {
      ...updatedProduct,
      updatedAt: new Date().toISOString(),
      updatedAtTimestamp: Date.now(),
    };
    setProducts((prev) => {
      // Move newly edited product straight to the top of the list
      const filtered = prev.filter((p) => p.id !== updatedProduct.id);
      const next = [withTimestamp, ...filtered];
      try {
        localStorage.setItem('dwstore_admin_products_v6', JSON.stringify(next));
        localStorage.setItem('dwstore_admin_products_v5', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    try {
      const endpoints = [
        `${getStorefrontUrl()}/api/products`,
        `/api/products`,
      ];
      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(withTimestamp),
          });
          if (res.ok) break;
        } catch {}
      }
    } catch (e) {
      console.warn('Storefront product sync:', e);
    }
    showNotification(`Product "${updatedProduct.name.slice(0, 24)}..." updated successfully!`);
  };

  const handleDeleteProduct = async (id: string) => {
    setProducts((prev) => {
      const next = prev.filter((p) => String(p.id) !== String(id));
      try {
        localStorage.setItem('dwstore_admin_products_v6', JSON.stringify(next));
        localStorage.setItem('dwstore_admin_products_v5', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    showNotification('Product removed from catalog.');

    try {
      const endpoints = [
        `${getStorefrontUrl()}/api/products?id=${encodeURIComponent(id)}`,
        `/api/products?id=${encodeURIComponent(id)}`,
      ];
      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint, {
            method: 'DELETE',
          });
          if (res.ok) break;
        } catch {}
      }
    } catch (e) {
      console.warn('Storefront product delete sync failed:', e);
    }
  };

  const handleUpdateStock = (productId: string, newStock: number) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              stock: newStock,
              status: p.status === 'Out of stock' && newStock > 0 ? 'Active' : p.status,
            }
          : p
      )
    );
  };

  // Category handlers
  const handleAddCategory = async (cat: CategoryItem) => {
    setCategories((prev) => [...prev, cat]);
    showNotification(`Category "${cat.name}" created!`);
    try {
      await fetch(`${getStorefrontUrl()}/api/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cat),
      });
    } catch (e) {
      console.warn('Failed to sync category create with API:', e);
    }
  };

  const handleUpdateCategory = async (cat: CategoryItem) => {
    setCategories((prev) => prev.map((c) => (c.id === cat.id ? cat : c)));
    showNotification(`Category "${cat.name}" updated!`);
    try {
      await fetch(`${getStorefrontUrl()}/api/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cat),
      });
    } catch (e) {
      console.warn('Failed to sync category update with API:', e);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    showNotification('Category removed.');
    try {
      await fetch(`${getStorefrontUrl()}/api/categories?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.warn('Failed to sync category delete with API:', e);
    }
  };

  // Brand handlers with Storefront API sync
  const handleAddBrand = async (brand: BrandItem) => {
    setBrands((prev) => [brand, ...prev]);
    try {
      await fetch(`${getStorefrontUrl()}/api/brands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(brand),
      });
    } catch (e) {
      console.warn('Failed to sync brand with API:', e);
    }
  };

  const handleUpdateBrand = async (brand: BrandItem) => {
    setBrands((prev) => prev.map((b) => (b.id === brand.id ? brand : b)));
    try {
      await fetch(`${getStorefrontUrl()}/api/brands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(brand),
      });
    } catch (e) {
      console.warn('Failed to sync brand update with API:', e);
    }
  };

  const handleDeleteBrand = async (id: string) => {
    setBrands((prev) => prev.filter((b) => b.id !== id));
    showNotification('Brand deleted.');
    try {
      await fetch(`${getStorefrontUrl()}/api/brands?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.warn('Failed to sync brand delete with API:', e);
    }
  };

  // Bulk CSV Import Handlers
  const handleImportProducts = (importedProducts: ProductItem[]) => {
    setProducts((prev) => {
      const map = new Map(prev.map((p) => [p.id, p]));
      importedProducts.forEach((ip) => {
        const existingBySku = prev.find((p) => p.sku && p.sku.toLowerCase() === ip.sku.toLowerCase());
        if (existingBySku) {
          map.set(existingBySku.id, { ...existingBySku, ...ip, id: existingBySku.id });
        } else {
          map.set(ip.id, ip);
        }
      });
      return Array.from(map.values());
    });
    showNotification(`Imported ${importedProducts.length} products to catalog successfully!`);
  };

  const handleImportOrders = (importedOrders: OrderItem[]) => {
    setOrders((prev) => {
      const map = new Map(prev.map((o) => [o.orderId.toLowerCase(), o]));
      importedOrders.forEach((io) => {
        const existing = map.get(io.orderId.toLowerCase());
        if (existing) {
          map.set(io.orderId.toLowerCase(), { ...existing, ...io });
        } else {
          map.set(io.orderId.toLowerCase(), io);
        }
      });
      return Array.from(map.values());
    });
    showNotification(`Imported ${importedOrders.length} orders successfully!`);
  };

  const handleImportCustomers = (importedCustomers: CustomerItem[]) => {
    setCustomers((prev) => {
      const map = new Map(prev.map((c) => [c.id, c]));
      importedCustomers.forEach((ic) => {
        const existingByPhone = prev.find((c) => c.phone && c.phone === ic.phone);
        if (existingByPhone) {
          map.set(existingByPhone.id, { ...existingByPhone, ...ic, id: existingByPhone.id });
        } else {
          map.set(ic.id, ic);
        }
      });
      return Array.from(map.values());
    });
    showNotification(`Imported ${importedCustomers.length} customers successfully!`);
  };

  // Coupon handlers with API persistence
  const handleAddCoupon = async (cp: CouponItem) => {
    setCoupons((prev) => [cp, ...prev]);
    try {
      const res = await fetch(`${getStorefrontUrl()}/api/coupons`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cp),
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
      }
    } catch (e) {
      console.warn('API coupon save error:', e);
    }
    showNotification(`Coupon "${cp.code}" is live on Storefront cart & checkout!`);
  };

  const handleDeleteCoupon = async (id: string) => {
    setCoupons((prev) => prev.filter((c) => c.id !== id));
    try {
      const res = await fetch(`${getStorefrontUrl()}/api/coupons?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
      }
    } catch (e) {
      console.warn('API coupon delete error:', e);
    }
    showNotification('Coupon deleted.');
  };

  // Abandoned recovery
  const handleSendRecovery = (id: string) => {
    setAbandonedCarts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, recoverySent: true } : c))
    );
  };

  // Authentication session handlers
  const handleLogin = (user: { name: string; email: string; role: string }) => {
    const session = { authenticated: true, ...user };
    setUserSession(session);
    localStorage.setItem('dwstore_admin_auth', JSON.stringify(session));
    showNotification(`Welcome, ${user.name}! Terminal unlocked.`);
  };

  const handleLogout = () => {
    const session = { authenticated: false };
    setUserSession(session);
    localStorage.setItem('dwstore_admin_auth', JSON.stringify(session));
    showNotification('Session locked. Enter credentials or PIN to re-enter.');
  };

  // If not authenticated, show modern login view
  if (!userSession.authenticated) {
    return (
      <LoginView
        onLogin={handleLogin}
        theme={theme}
        setTheme={setTheme}
      />
    );
  }

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <div className="d-flex min-vh-100">
      {/* 1. SaaS Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        pendingOrdersCount={pendingOrdersCount}
        reviewsCount={reviews.length}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* 2. Main Area */}
      <div
        className="main flex-grow-1 d-flex flex-column"
        style={{
          minHeight: '100vh',
          minWidth: 0,
        }}
      >
        {/* Topbar */}
        <Topbar
          theme={theme}
          setTheme={setTheme}
          onMobileToggle={() => setMobileOpen(true)}
          setActiveTab={setActiveTab}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onLogout={handleLogout}
        />

        {/* View Content based on activeTab */}
        <div className="flex-grow-1">
          {activeTab === 'dashboard' && (
            <DashboardView
              orders={orders}
              products={products}
              reviews={reviews}
              setActiveTab={(tab) => {
                if (tab === 'add-product') setEditingProductForForm(null);
                setActiveTab(tab);
              }}
              setSelectedOrder={setSelectedOrder}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersView
              orders={orders}
              onUpdateStatus={handleUpdateOrderStatus}
              onUpdatePaymentStatus={handleUpdatePaymentStatus}
              onUpdateOrder={handleUpdateFullOrder}
              onDispatchOrder={handleDispatchOrder}
              onCreateOrder={handleCreateOrder}
              onImportOrders={handleImportOrders}
              products={products}
              customers={customers}
              selectedOrder={selectedOrder}
              setSelectedOrder={setSelectedOrder}
              showNotification={showNotification}
              onSyncCourier={() => handleSyncCourierStatus(true)}
              syncingCourier={syncingCourier}
            />
          )}

          {activeTab === 'products' && (
            <ProductsView
              products={products}
              brands={brands}
              onDeleteProduct={handleDeleteProduct}
              onUpdateProduct={handleUpdateProduct}
              onImportProducts={handleImportProducts}
              onStartEditProduct={handleStartEditProduct}
              onOpenAddProduct={handleOpenAddProduct}
              setActiveTab={(tab) => {
                if (tab === 'add-product') setEditingProductForForm(null);
                setActiveTab(tab);
              }}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'add-product' && (
            <AddProductView
              initialProduct={editingProductForForm}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              products={products}
              categories={categories}
              onAddCategory={handleAddCategory}
              brands={brands}
              onAddBrand={handleAddBrand}
              setActiveTab={(tab) => {
                if (tab !== 'add-product') setEditingProductForForm(null);
                setActiveTab(tab);
              }}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'categories' && (
            <CategoriesView
              categories={categories}
              onAddCategory={handleAddCategory}
              onUpdateCategory={handleUpdateCategory}
              onDeleteCategory={handleDeleteCategory}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'brands' && (
            <BrandsView
              brands={brands}
              onAddBrand={handleAddBrand}
              onUpdateBrand={handleUpdateBrand}
              onDeleteBrand={handleDeleteBrand}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'home-customizer' && (
            <HomeCustomizerView
              products={products}
              categories={categories}
              brands={brands}
              showNotification={showNotification}
              setActiveTab={setActiveTab}
            />
          )}

          {activeTab === 'media' && (
            <MediaLibraryView showNotification={showNotification} />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              products={products}
              onUpdateStock={handleUpdateStock}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersView
              customers={customers}
              onImportCustomers={handleImportCustomers}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'reviews' && (
            <ReviewsView
              reviews={reviews}
              stats={revStats}
              onAddReview={handleAddReview}
              onDeleteReview={handleDeleteReview}
            />
          )}

          {(activeTab === 'discounts' || activeTab === 'coupons') && (
            <DiscountsView
              coupons={coupons}
              onAddCoupon={handleAddCoupon}
              onDeleteCoupon={handleDeleteCoupon}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentsView orders={orders} />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView products={products} orders={orders} />
          )}

          {activeTab === 'shipments' && (
            <ShipmentsView
              shipments={shipments}
              onSyncCourier={() => handleSyncCourierStatus(true)}
              syncingCourier={syncingCourier}
            />
          )}

          {activeTab === 'returns' && (
            <ReturnsView
              orders={orders}
              onUpdateOrder={handleUpdateFullOrder}
              onUpdateStatus={handleUpdateOrderStatus}
              showNotification={showNotification}
              setSelectedOrder={setSelectedOrder}
            />
          )}

          {activeTab === 'abandoned-carts' && (
            <AbandonedCartsView
              carts={abandonedCarts}
              onSendRecovery={handleSendRecovery}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'imports' && (
            <ImportsView showNotification={showNotification} />
          )}

          {activeTab === 'logs' && (
            <div className="content">
              <div className="page-head">
                <div>
                  <h1>System Activity Logs</h1>
                  <p>Audit trail of admin operations, status changes, and catalog updates.</p>
                </div>
              </div>
              <div className="card-x">
                <div className="d-flex flex-column gap-2" style={{ fontSize: '13px' }}>
                  <div className="d-flex justify-content-between p-2 rounded-2" style={{ background: 'var(--hover)' }}>
                    <span>Order #DW-10482 status updated to <b>PROCESSING</b></span>
                    <small className="text-muted">10 minutes ago</small>
                  </div>
                  <div className="d-flex justify-content-between p-2 rounded-2" style={{ background: 'var(--hover)' }}>
                    <span>Google review by <b>Sisira Ranasinghe</b> published to homepage</span>
                    <small className="text-muted">2 hours ago</small>
                  </div>
                  <div className="d-flex justify-content-between p-2 rounded-2" style={{ background: 'var(--hover)' }}>
                    <span>Stock updated (+50 units) on <b>T900 Ultra 2</b></span>
                    <small className="text-muted">Yesterday</small>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <SettingsView showNotification={showNotification} />
          )}

          {activeTab === 'integrations' && (
            <IntegrationsView showNotification={showNotification} />
          )}
        </div>
      </div>

      {/* Floating Toast Notification */}
      <NotificationToast
        message={notification}
        onClose={() => setNotification(null)}
      />
    </div>
  );
}
