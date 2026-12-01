import React from 'react';
import fs from 'fs';
import path from 'path';
import Header from '@/components/Header';
import HeroSection from '@/components/HeroSection';
import BrandLogos from '@/components/BrandLogos';
import PromoBannerSlider from '@/components/PromoBannerSlider';
import CategoryCircles from '@/components/CategoryCircles';
import TodaySuperDeals from '@/components/TodaySuperDeals';
import BestSelling from '@/components/BestSelling';
import BentoPromo from '@/components/BentoPromo';
import FeaturedProducts from '@/components/FeaturedProducts';
import CategoryShowcase from '@/components/CategoryShowcase';
import FindFavoriteProducts from '@/components/FindFavoriteProducts';
import GoogleReviewsSlider from '@/components/GoogleReviewsSlider';
import StoreVideoBanner from '@/components/StoreVideoBanner';
import EntryPopupBanner from '@/components/EntryPopupBanner';
import Footer from '@/components/Footer';
import { ChristmasSantaTrack } from '@/components/ChristmasEffects';

import { readDataJson } from '@/lib/data-paths';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function getHomepageConfig(): any {
  return readDataJson<any>('homepage.json', null);
}

function getBrandsData(): any[] {
  return readDataJson<any[]>('brands.json', []);
}

function getLiveProductSummaries(): any[] {
  const products = readDataJson<any[]>('products.json', []);
  if (!Array.isArray(products)) return [];
  return products.map((p: any) => ({
    id: p.id,
    slug: p.slug ? String(p.slug).replace(/-\d+$/, '') : p.slug,
    name: p.name,
    sku: p.sku,
    brand: p.brand,
    category: p.category,
    categorySlugs: p.categorySlugs,
    type: p.type,
    productType: p.productType,
    status: p.status,
    catalogStatus: p.catalogStatus,
    stockStatus: p.stockStatus,
    inStock: p.inStock,
    stockQty: p.stockQty,
    regularPriceMinor: p.regularPriceMinor,
    salePriceMinor: p.salePriceMinor,
    saleDiscountType: p.saleDiscountType || 'fixed',
    saleStartDate: p.saleStartDate || null,
    saleEndDate: p.saleEndDate || null,
    minPriceMinor: p.minPriceMinor,
    displayImage: p.displayImage,
    image: p.image,
    imageUrls: Array.isArray(p.imageUrls) && p.imageUrls.length > 0 ? [p.imageUrls[0]] : [],
    variations: Array.isArray(p.variations)
      ? p.variations.map((v: any) => ({
          id: v.id,
          inStock: v.inStock,
          status: v.status,
          stockStatus: v.stockStatus,
          stockQty: v.stockQty,
          regularPriceMinor: v.regularPriceMinor,
          salePriceMinor: v.salePriceMinor,
          saleDiscountType: v.saleDiscountType || 'fixed',
          saleStartDate: v.saleStartDate || null,
          saleEndDate: v.saleEndDate || null,
          minPriceMinor: v.minPriceMinor,
        }))
      : [],
    createdAt: p.createdAt,
    createdAtTimestamp: p.createdAtTimestamp,
    updatedAt: p.updatedAt,
    updatedAtTimestamp: p.updatedAtTimestamp,
  }));
}

function getLiveSalesCountMap(): Record<string, number> {
  const orders = readDataJson<any[]>('orders.json', []);
  const map: Record<string, number> = {};
  if (Array.isArray(orders)) {
    orders.forEach((order: any) => {
      (order.items || []).forEach((item: any) => {
        const id = String(item.productId || item.id || '');
        if (id) {
          map[id] = (map[id] || 0) + (Number(item.quantity) || 1);
        }
      });
    });
  }
  return map;
}

export default function HomePage() {
  const config = getHomepageConfig();
  const brandsData = getBrandsData();
  const liveProducts = getLiveProductSummaries();
  const salesCountMap = getLiveSalesCountMap();
  const isBrandsEnabled = config?.brandsBar?.enabled !== false;
  const isPromoEnabled = Boolean(
    config?.promoBanners?.enabled === true && 
    (config?.promoBanners?.banners?.length || 0) > 0
  );
  const isCategoriesEnabled = config?.shopByCategories?.enabled !== false;
  const isSuperDealsEnabled = Boolean(
    config?.superDeals?.enabled !== false && 
    ((config?.superDeals?.productIds?.length || config?.superDeals?.items?.length || 0) > 0)
  );
  const isBentoEnabled = config?.bentoGrid?.enabled !== false;

  return (
    <main className="min-h-screen flex flex-col bg-white">
      {/* 1. Header with Top Announcement Bar, Main Navigation & Sub-nav */}
      <Header />

      {/* 2. Hero Section (Customizable 3 Boxes) + Seasonal Flying Santa Sleigh across the middle */}
      <div className="relative overflow-x-clip">
        <HeroSection initialData={config?.hero} />
        <ChristmasSantaTrack initialConfig={config?.christmasMode} />
      </div>

      {/* 3. Brand Logos Bar */}
      {isBrandsEnabled && (
        <BrandLogos initialConfig={config?.brandsBar} brandsData={brandsData} />
      )}

      {/* 4. Promotional Banners Slider (Below Brand Logos - 11.11 & Seasonal Promo) */}
      {isPromoEnabled && <PromoBannerSlider initialConfig={config?.promoBanners} />}

      {/* 5. Shop by Categories */}
      {isCategoriesEnabled && <CategoryCircles initialConfig={config?.shopByCategories} />}

      {/* 6. Today's Super Deals Slider (Between Categories & Best Selling) */}
      {isSuperDealsEnabled && (
        <TodaySuperDeals initialConfig={config?.superDeals} initialProducts={liveProducts} />
      )}

      {/* 7. Best Selling Products */}
      <BestSelling initialProducts={liveProducts} initialSalesCountMap={salesCountMap} />

      {/* 8. Bento Promotional Grid */}
      {isBentoEnabled && <BentoPromo initialConfig={config?.bentoGrid} />}

      {/* 9. Featured Products */}
      <FeaturedProducts initialProducts={liveProducts} />

      {/* 10. Category Showcase Rows (Smartwatches, Power Banks, Security Cameras) */}
      <CategoryShowcase initialProducts={liveProducts} />

      {/* 11. DWstore Certified Spotlight */}
      <FindFavoriteProducts initialConfig={config?.certifiedSpotlight} initialProducts={liveProducts} />

      {/* 12. Google Reviews Carousel (4.9 Rating / 111 Reviews) */}
      <GoogleReviewsSlider />

      {/* 13. Flagship Store Video Loop Banner */}
      <StoreVideoBanner />

      {/* 14. Global Footer */}
      <Footer />

      {/* 15. Welcome / Promotional Entry Modal Popup */}
      <EntryPopupBanner initialConfig={config?.entryPopup} />
    </main>
  );
}
