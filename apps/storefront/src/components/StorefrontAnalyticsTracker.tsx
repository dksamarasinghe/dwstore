'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export default function StorefrontAnalyticsTracker() {
  const pathname = usePathname();
  const lastPathRef = useRef<string>('');

  useEffect(() => {
    // Generate or retrieve persistent visitor ID (dw_vid)
    let vid = '';
    try {
      vid = localStorage.getItem('dw_vid') || '';
      if (!vid) {
        vid = 'v_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
        localStorage.setItem('dw_vid', vid);
      }
    } catch {}

    // Generate or retrieve session ID (dw_sid)
    let sid = '';
    try {
      sid = sessionStorage.getItem('dw_sid') || '';
      if (!sid) {
        sid = 's_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
        sessionStorage.setItem('dw_sid', sid);
      }
    } catch {}

    // Detect device
    const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
    let device: 'mobile' | 'tablet' | 'desktop' = 'desktop';
    if (/tablet|ipad|playbook|silk/i.test(ua) || (width >= 768 && width <= 1024)) {
      device = 'tablet';
    } else if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua) || width < 768) {
      device = 'mobile';
    }

    // Detect referrer / channel
    const ref = typeof document !== 'undefined' ? (document.referrer || '').toLowerCase() : '';
    const search = typeof window !== 'undefined' ? (window.location.search || '').toLowerCase() : '';
    let channel: 'whatsapp' | 'meta' | 'google' | 'direct' = 'direct';
    if (ref.includes('whatsapp') || ref.includes('wa.me') || search.includes('whatsapp') || search.includes('source=wa')) {
      channel = 'whatsapp';
    } else if (
      ref.includes('facebook') ||
      ref.includes('instagram') ||
      ref.includes('fbclid') ||
      search.includes('fbclid') ||
      search.includes('igshid') ||
      search.includes('meta')
    ) {
      channel = 'meta';
    } else if (ref.includes('google') || search.includes('gclid') || search.includes('google')) {
      channel = 'google';
    }

    // If path is /product/[slug], extract slug
    let productId: string | undefined = undefined;
    if (pathname && pathname.startsWith('/product/')) {
      productId = pathname.replace('/product/', '').split('/')[0].split('?')[0];
    }

    const sendPing = (event: 'page_view' | 'heartbeat' = 'page_view') => {
      try {
        const payload = {
          visitorId: vid,
          sessionId: sid,
          path: pathname,
          productId,
          device,
          channel,
          event,
          timestamp: Date.now(),
        };

        if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
          const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
          navigator.sendBeacon('/api/analytics', blob);
        } else {
          fetch('/api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            keepalive: true,
          }).catch(() => {});
        }
      } catch {}
    };

    // Send page_view on navigation
    if (lastPathRef.current !== pathname) {
      lastPathRef.current = pathname;
      sendPing('page_view');
    }

    // Heartbeat every 40s while tab is visible
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        sendPing('heartbeat');
      }
    }, 40000);

    return () => clearInterval(interval);
  }, [pathname]);

  return null;
}
