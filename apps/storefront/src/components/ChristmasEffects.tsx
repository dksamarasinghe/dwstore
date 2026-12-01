'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface ChristmasModeConfig {
  enabled: boolean;
  showSantaSleigh?: boolean;
  showSnowfall?: boolean;
  snowIntensity?: 'light' | 'medium' | 'heavy';
  sleighSpeedSeconds?: number;
}

const DEFAULT_CHRISTMAS_CONFIG: ChristmasModeConfig = {
  enabled: true,
  showSantaSleigh: true,
  showSnowfall: true,
  snowIntensity: 'medium',
  sleighSpeedSeconds: 18,
};

function useChristmasConfig(initialConfig?: ChristmasModeConfig | null) {
  const [config, setConfig] = useState<ChristmasModeConfig>(() =>
    initialConfig !== undefined && initialConfig !== null
      ? { ...DEFAULT_CHRISTMAS_CONFIG, ...initialConfig }
      : DEFAULT_CHRISTMAS_CONFIG
  );

  useEffect(() => {
    if (initialConfig !== undefined && initialConfig !== null) {
      setConfig({ ...DEFAULT_CHRISTMAS_CONFIG, ...initialConfig });
    }
  }, [initialConfig]);

  useEffect(() => {
    let isMounted = true;
    const sync = () => {
      fetch('/api/homepage?t=' + Date.now(), { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (isMounted && data?.config?.christmasMode) {
            setConfig({ ...DEFAULT_CHRISTMAS_CONFIG, ...data.config.christmasMode });
          }
        })
        .catch(() => {});
    };

    sync();
    const interval = setInterval(sync, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return config;
}

/**
 * Flying Santa Claus & 4 Reindeer Sleigh gliding across the top edge of the Hero Section.
 * Non-blocking (pointer-events-none), hardware-accelerated, and controlled via Admin Home Customizer.
 */
export function ChristmasSantaTrack({ initialConfig }: { initialConfig?: ChristmasModeConfig | null }) {
  const config = useChristmasConfig(initialConfig);

  if (!config.enabled || config.showSantaSleigh === false) {
    return null;
  }

  const duration = Math.max(8, Math.min(35, Number(config.sleighSpeedSeconds) || 18));

  return (
    <div
      aria-hidden="true"
      className="relative w-full h-0 overflow-visible pointer-events-none select-none z-30"
    >
      <div className="relative w-full h-[115px] sm:h-[140px] -mt-[56px] sm:-mt-[74px] -mb-[59px] sm:-mb-[66px] overflow-x-clip overflow-y-visible pointer-events-none">
        <div
          className="dw-santa-flight absolute top-2 sm:top-1 left-0 flex items-center will-change-transform"
          style={{ animationDuration: `${duration}s` }}
        >
          <div className="dw-santa-gallop relative flex items-center">
            {/* Magical golden stardust sparkle trail behind the sleigh */}
            <div className="absolute -left-10 sm:-left-16 top-1/2 -translate-y-1/2 w-14 sm:w-20 h-10 pointer-events-none">
              <span className="dw-sparkle absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_#fbbf24]" />
              <span
                className="dw-sparkle absolute top-5 left-5 w-2 h-2 rounded-full bg-yellow-200 shadow-[0_0_10px_#fde047]"
                style={{ animationDelay: '0.35s' }}
              />
              <span
                className="dw-sparkle absolute top-3 left-9 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#93c5fd]"
                style={{ animationDelay: '0.7s' }}
              />
              <span
                className="dw-sparkle absolute top-7 left-12 w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_8px_#f59e0b]"
                style={{ animationDelay: '0.15s' }}
              />
            </div>

            <img
              src="/christmas-santa-sleigh.png"
              alt=""
              width={680}
              height={234}
              draggable={false}
              className="w-[185px] sm:w-[250px] md:w-[300px] lg:w-[325px] h-auto object-contain drop-shadow-[0_6px_12px_rgba(15,23,42,0.35)]"
            />
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes dwSantaFlyAcross {
          0% {
            transform: translate3d(-360px, 6px, 0);
            opacity: 0;
          }
          3% {
            opacity: 1;
          }
          50% {
            transform: translate3d(50vw, -4px, 0);
            opacity: 1;
          }
          95% {
            opacity: 1;
          }
          100% {
            transform: translate3d(calc(100vw + 80px), 4px, 0);
            opacity: 0;
          }
        }

        @keyframes dwSantaGallop {
          0%, 100% {
            transform: translateY(0px) rotate(-1.5deg);
          }
          50% {
            transform: translateY(-6px) rotate(1.5deg);
          }
        }

        @keyframes dwSparklePulse {
          0%, 100% {
            opacity: 0.2;
            transform: scale(0.7);
          }
          50% {
            opacity: 1;
            transform: scale(1.3);
          }
        }

        .dw-santa-flight {
          animation-name: dwSantaFlyAcross;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }

        .dw-santa-gallop {
          animation: dwSantaGallop 1.35s ease-in-out infinite;
        }

        .dw-sparkle {
          animation: dwSparklePulse 1.1s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}

/**
 * Smooth 60fps global falling snowflakes overlay across the entire website.
 * Designed with soft icy-blue halos + crisp white cores so flakes look great on BOTH white & dark surfaces.
 */
export function ChristmasSnowfall({ initialConfig }: { initialConfig?: ChristmasModeConfig | null }) {
  const config = useChristmasConfig(initialConfig);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const isActive = Boolean(config.enabled && config.showSnowfall !== false);
  const intensity = config.snowIntensity || 'medium';

  useEffect(() => {
    if (!isActive) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrameId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const isMobile = width < 640;
    const baseCount =
      intensity === 'light'
        ? isMobile ? 22 : 38
        : intensity === 'heavy'
        ? isMobile ? 55 : 100
        : isMobile ? 35 : 65;

    interface Flake {
      x: number;
      y: number;
      r: number;
      speedY: number;
      driftX: number;
      swayAmp: number;
      swaySpeed: number;
      phase: number;
      opacity: number;
      isCrystal: boolean;
      rot: number;
      rotSpeed: number;
    }

    const createFlake = (randomY: boolean): Flake => {
      const isCrystal = Math.random() < 0.25;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12 - Math.random() * 40,
        r: isCrystal ? 3.2 + Math.random() * 3.4 : 1.6 + Math.random() * 2.8,
        speedY: 0.45 + Math.random() * 1.15,
        driftX: (Math.random() - 0.5) * 0.35,
        swayAmp: 0.3 + Math.random() * 0.7,
        swaySpeed: 0.008 + Math.random() * 0.015,
        phase: Math.random() * Math.PI * 2,
        opacity: 0.45 + Math.random() * 0.5,
        isCrystal,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 0.018,
      };
    };

    const flakes: Flake[] = Array.from({ length: baseCount }, () => createFlake(true));

    const drawCrystal = (x: number, y: number, r: number, rot: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.shadowColor = 'rgba(96, 165, 250, 0.85)';
      ctx.shadowBlur = 4;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.stroke();
        ctx.rotate(Math.PI / 3);
      }
      ctx.restore();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.phase += f.swaySpeed;
        f.y += f.speedY;
        f.x += f.driftX + Math.sin(f.phase) * f.swayAmp;
        f.rot += f.rotSpeed;

        if (f.y > height + 16) {
          Object.assign(f, createFlake(false));
        } else if (f.x > width + 16) {
          f.x = -12;
        } else if (f.x < -16) {
          f.x = width + 12;
        }

        if (f.isCrystal) {
          drawCrystal(f.x, f.y, f.r, f.rot, f.opacity);
        } else {
          ctx.save();
          ctx.globalAlpha = f.opacity;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(96, 165, 250, 0.8)';
          ctx.shadowBlur = 5;
          ctx.fill();
          ctx.restore();
        }
      }

      animFrameId = window.requestAnimationFrame(render);
    };

    animFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animFrameId);
      window.removeEventListener('resize', resize);
    };
  }, [isActive, intensity]);

  if (!isActive) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[45] pointer-events-none select-none"
    />
  );
}
