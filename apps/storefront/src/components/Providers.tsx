'use client';

import React from 'react';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import CartDrawer from '@/components/CartDrawer';
import { ChristmasSnowfall } from '@/components/ChristmasEffects';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <WishlistProvider>
        {children}
        <CartDrawer />
        <ChristmasSnowfall />
      </WishlistProvider>
    </CartProvider>
  );
}
