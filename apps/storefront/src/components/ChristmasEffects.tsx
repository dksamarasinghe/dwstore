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

interface ReindeerProps {
  x: number;
  y: number;
  scale?: number;
  delaySec: number;
  coatGradId: string;
  darkCoat: string;
  bellyColor: string;
  isRudolph?: boolean;
  opacity?: number;
}

/**
 * Fully articulated galloping reindeer with 2-segment bending front & hind legs,
 * animated hooves, nodding antlered head, bouncing tail, and festive harness with bell.
 * Every limb pivots around local (0, 0) inside a translated joint group for 100% cross-browser precision.
 */
function AnimatedReindeer({
  x,
  y,
  scale = 1,
  delaySec,
  coatGradId,
  darkCoat,
  bellyColor,
  isRudolph = false,
  opacity = 1,
}: ReindeerProps) {
  const d = `${delaySec}s`;
  const dNear = `${(delaySec - 0.14).toFixed(2)}s`;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} opacity={opacity}>
      <g className="dw-deer-stride" style={{ animationDelay: d }}>
        {/* FAR HIND LEG (behind torso) */}
        <g transform="translate(22, 62)">
          <g className="dw-hind-upper" style={{ animationDelay: d }}>
            <path
              d="M -6,-5 C -10,8 -14,20 -8,28 C -3,31 4,26 5,14 C 7,5 6,-4 0,-6 Z"
              fill={darkCoat}
            />
            <g transform="translate(-4, 24)">
              <g className="dw-hind-lower" style={{ animationDelay: d }}>
                <path d="M -3,-2 L -7,22 L -1,24 L 3,0 Z" fill={darkCoat} />
                <path d="M -8,21 L -1,22 L 1,28 L -7,28 Z" fill="#1e130c" />
              </g>
            </g>
          </g>
        </g>

        {/* FAR FRONT LEG (behind torso) */}
        <g transform="translate(76, 56)">
          <g className="dw-front-upper" style={{ animationDelay: d }}>
            <path
              d="M -5,-4 C -3,9 -1,19 4,24 C 9,25 11,18 9,8 C 8,-1 4,-6 -2,-5 Z"
              fill={darkCoat}
            />
            <g transform="translate(4, 21)">
              <g className="dw-front-lower" style={{ animationDelay: d }}>
                <path d="M -3,-2 L 1,23 L 6,22 L 3,-2 Z" fill={darkCoat} />
                <path d="M 0,21 L 7,20 L 9,26 L 2,27 Z" fill="#1e130c" />
              </g>
            </g>
          </g>
        </g>

        {/* TAIL */}
        <g transform="translate(10, 48)">
          <g className="dw-deer-tail" style={{ animationDelay: d }}>
            <path d="M 0,0 C -8,-5 -13,-1 -10,5 C -7,8 -2,7 2,4 Z" fill={darkCoat} />
            <path d="M -2,2 C -7,2 -10,4 -7,7 C -4,8 0,6 2,4 Z" fill="#f5ede0" />
          </g>
        </g>

        {/* TORSO & MUSCULAR CHEST */}
        <path
          d="M 12,48 C 12,38 28,35 48,37 C 66,39 82,36 90,46 C 95,54 91,66 78,69 C 61,72 37,70 20,68 C 11,66 8,58 12,48 Z"
          fill={`url(#${coatGradId})`}
        />
        {/* Soft cream belly & chest fur highlight */}
        <path
          d="M 24,65 C 40,68 62,69 78,66 C 86,64 90,58 88,52 C 83,59 70,62 50,62 C 36,62 28,61 24,65 Z"
          fill={bellyColor}
          opacity="0.88"
        />

        {/* NECK, HEAD & ANTLERS */}
        <g transform="translate(82, 44)">
          <g className="dw-deer-head" style={{ animationDelay: d }}>
            {/* Neck */}
            <path
              d="M -8,14 C -2,0 3,-14 10,-22 C 16,-27 24,-24 22,-14 C 19,-4 15,8 10,18 Z"
              fill={`url(#${coatGradId})`}
            />
            {/* Chest white mane ruff */}
            <path
              d="M 8,16 C 14,10 18,-1 19,-10 C 23,-2 19,12 12,20 Z"
              fill="#f3e9dc"
              opacity="0.82"
            />

            {/* Back Antler */}
            <path
              d="M 11,-24 C 6,-38 -1,-46 -6,-52 M 4,-38 C -3,-40 -7,-44 -10,-48 M 8,-32 C 12,-42 12,-48 10,-54"
              stroke="#5c422c"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
            {/* Front Antler */}
            <path
              d="M 16,-24 C 18,-39 24,-49 30,-56 M 20,-39 C 14,-44 13,-49 12,-54 M 23,-44 C 29,-46 33,-49 36,-52 M 18,-31 C 25,-34 29,-37 32,-40"
              stroke="#7a583b"
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
            />

            {/* Ear */}
            <path d="M 9,-22 C 2,-28 -3,-27 -1,-21 C 2,-18 7,-18 10,-19 Z" fill={darkCoat} />
            <path d="M 7,-21 C 3,-25 0,-24 1,-21 Z" fill="#d9b99b" />

            {/* Head & Snout */}
            <path
              d="M 8,-22 C 13,-27 23,-25 29,-20 C 35,-17 41,-15 42,-11 C 42,-7 36,-5 29,-6 C 22,-7 15,-7 10,-11 Z"
              fill={`url(#${coatGradId})`}
            />
            {/* Lower Jaw highlight */}
            <path d="M 24,-7 C 31,-6 37,-7 39,-9 C 35,-9 28,-9 22,-10 Z" fill="#eadbc8" opacity="0.7" />

            {/* Glossy Eye */}
            <circle cx="24" cy="-18" r="2.1" fill="#160d08" />
            <circle cx="24.7" cy="-18.7" r="0.7" fill="#ffffff" />

            {/* Nose (Glowing Red Rudolph Nose on lead reindeer!) */}
            {isRudolph ? (
              <>
                <circle cx="41.5" cy="-11.5" r="6" fill="url(#dwRudolphGlow)" className="dw-rudolph-glow" />
                <circle cx="41.5" cy="-11.5" r="2.9" fill="#ef4444" stroke="#991b1b" strokeWidth="0.6" />
                <circle cx="40.7" cy="-12.4" r="0.9" fill="#fecaca" />
              </>
            ) : (
              <ellipse cx="41" cy="-11.5" rx="2.4" ry="1.9" fill="#1c110b" />
            )}

            {/* Bridle */}
            <path d="M 15,-22 L 34,-14 M 22,-11 L 34,-14" stroke="#b91c1c" strokeWidth="1.5" fill="none" />
            <circle cx="33" cy="-13.5" r="1.7" fill="#fbbf24" />
          </g>
        </g>

        {/* FESTIVE RED LEATHER HARNESS & GOLDEN JINGLE BELL */}
        <path
          d="M 65,37 C 61,51 64,63 72,70"
          stroke="#b91c1c"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 65,37 C 61,51 64,63 72,70"
          stroke="#fbbf24"
          strokeWidth="1.3"
          strokeDasharray="2 5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 88,47 C 79,54 70,58 58,58"
          stroke="#b91c1c"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        {/* Golden Bell */}
        <circle cx="84" cy="61" r="3.4" fill="url(#dwGoldGrad)" stroke="#92400e" strokeWidth="0.7" />
        <circle cx="83.3" cy="60" r="1" fill="#fef3c7" />

        {/* NEAR HIND LEG (foreground, muscular + knee bend) */}
        <g transform="translate(26, 60)">
          <g className="dw-hind-upper" style={{ animationDelay: dNear }}>
            <path
              d="M -7,-6 C -11,8 -15,21 -8,29 C -2,32 5,27 7,15 C 9,4 7,-5 0,-7 Z"
              fill={`url(#${coatGradId})`}
            />
            <g transform="translate(-4, 25)">
              <g className="dw-hind-lower" style={{ animationDelay: dNear }}>
                <path d="M -3,-2 L -7,24 L -1,25 L 4,0 Z" fill={`url(#${coatGradId})`} />
                <path d="M -8,22 L -1,23 L 1,29 L -7,29 Z" fill="#170e08" />
              </g>
            </g>
          </g>
        </g>

        {/* NEAR FRONT LEG (foreground, crisp reach & fold) */}
        <g transform="translate(79, 55)">
          <g className="dw-front-upper" style={{ animationDelay: dNear }}>
            <path
              d="M -5,-4 C -3,9 -1,20 5,25 C 10,26 12,18 10,8 C 9,-1 4,-6 -2,-5 Z"
              fill={`url(#${coatGradId})`}
            />
            <g transform="translate(5, 22)">
              <g className="dw-front-lower" style={{ animationDelay: dNear }}>
                <path d="M -3,-2 L 2,24 L 7,22 L 3,-2 Z" fill={`url(#${coatGradId})`} />
                <path d="M 1,22 L 8,20 L 10,26 L 3,28 Z" fill="#170e08" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

/**
 * Full Articulated Santa Claus + Ornate Red/Gold Sleigh + 4 Galloping Reindeer SVG.
 */
export function AnimatedSantaSleighSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 780 215"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dwSleighRed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dc2626" />
          <stop offset="55%" stopColor="#991b1b" />
          <stop offset="100%" stopColor="#580a0a" />
        </linearGradient>
        <linearGradient id="dwGoldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#a16207" />
        </linearGradient>
        <linearGradient id="dwDeerLight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a4693a" />
          <stop offset="55%" stopColor="#7c4720" />
          <stop offset="100%" stopColor="#4f2a10" />
        </linearGradient>
        <linearGradient id="dwDeerDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7a4c2a" />
          <stop offset="55%" stopColor="#523017" />
          <stop offset="100%" stopColor="#321a0b" />
        </linearGradient>
        <linearGradient id="dwSantaSuit" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="60%" stopColor="#b91c1c" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </linearGradient>
        <linearGradient id="dwGiftGreen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#065f46" />
        </linearGradient>
        <radialGradient id="dwRudolphGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff4d4d" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#ef4444" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
        </radialGradient>
        <filter id="dwSoftShadow" x="-10%" y="-10%" width="125%" height="130%">
          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#090d16" floodOpacity="0.42" />
        </filter>
      </defs>

      <g filter="url(#dwSoftShadow)">
        {/* ── BACK PAIR OF REINDEER (staggered slightly higher for 3D depth) ── */}
        <AnimatedReindeer
          x={370}
          y={42}
          scale={0.93}
          delaySec={-0.36}
          coatGradId="dwDeerLight"
          darkCoat="#4a2810"
          bellyColor="#e7d4bc"
          opacity={0.94}
        />
        <AnimatedReindeer
          x={565}
          y={38}
          scale={0.94}
          delaySec={-0.18}
          coatGradId="dwDeerDark"
          darkCoat="#2f1809"
          bellyColor="#dcc5aa"
          opacity={0.95}
        />

        {/* ── FLEXING GOLDEN REINS (Santa hands -> all 4 reindeer) ── */}
        <g className="dw-reins-wave">
          <path
            d="M 222,102 C 295,120 385,112 456,82"
            stroke="url(#dwGoldGrad)"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M 222,105 C 310,128 415,124 495,94"
            stroke="url(#dwGoldGrad)"
            strokeWidth="2.1"
            fill="none"
          />
          <path
            d="M 222,106 C 365,134 525,115 654,78"
            stroke="url(#dwGoldGrad)"
            strokeWidth="1.8"
            fill="none"
            opacity="0.9"
          />
          <path
            d="M 222,109 C 385,142 560,126 692,89"
            stroke="url(#dwGoldGrad)"
            strokeWidth="2"
            fill="none"
          />
          {/* Lower trace straps from sleigh front to harnesses */}
          <path
            d="M 275,152 C 340,148 395,132 458,122"
            stroke="#b91c1c"
            strokeWidth="2.2"
            fill="none"
          />
          <path
            d="M 468,122 C 535,126 595,122 652,116"
            stroke="#b91c1c"
            strokeWidth="2.2"
            fill="none"
          />
        </g>

        {/* ── FOREGROUND PAIR OF REINDEER (including Rudolph leading!) ── */}
        <AnimatedReindeer
          x={405}
          y={58}
          scale={1.03}
          delaySec={0}
          coatGradId="dwDeerLight"
          darkCoat="#522c12"
          bellyColor="#f0e0ca"
        />
        <AnimatedReindeer
          x={600}
          y={54}
          scale={1.05}
          delaySec={-0.46}
          coatGradId="dwDeerDark"
          darkCoat="#2e180a"
          bellyColor="#e4cfb6"
          isRudolph
        />

        {/* ── SANTA CLAUS & ORNATE SLEIGH ── */}
        <g className="dw-sleigh-bob">
          {/* Gift Boxes Packed Behind Santa */}
          <g transform="translate(50, 62)">
            {/* Back tall gold box */}
            <rect x="26" y="4" width="28" height="34" rx="3" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
            <rect x="37" y="4" width="6" height="34" fill="#dc2626" />
            <rect x="26" y="18" width="28" height="6" fill="#dc2626" />
            <path d="M 40,4 C 35,-4 28,-2 33,4 M 40,4 C 45,-4 52,-2 47,4" stroke="#ef4444" strokeWidth="2.4" fill="none" />

            {/* Left emerald gift box */}
            <rect x="6" y="20" width="26" height="28" rx="3" fill="url(#dwGiftGreen)" stroke="#064e3b" strokeWidth="1.2" />
            <rect x="16" y="20" width="5" height="28" fill="#fbbf24" />
            <rect x="6" y="31" width="26" height="5" fill="#fbbf24" />

            {/* Front red festive gift box */}
            <rect x="38" y="22" width="32" height="30" rx="3" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
            <rect x="51" y="22" width="6" height="30" fill="#fde047" />
            <rect x="38" y="34" width="32" height="6" fill="#fde047" />
            <path d="M 54,22 C 48,14 42,16 48,22 M 54,22 C 60,14 66,16 60,22" stroke="#fde047" strokeWidth="2.4" fill="none" />

            {/* Extra velvet toy sack */}
            <path d="M 64,20 C 78,12 96,18 92,48 L 62,50 Z" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
          </g>

          {/* Sleigh Backrest Cushion */}
          <path
            d="M 102,102 C 110,94 134,94 148,100 L 146,138 L 98,136 Z"
            fill="#7f1d1d"
            stroke="#450a0a"
            strokeWidth="1.5"
          />

          {/* SANTA CLAUS */}
          <g transform="translate(132, 48)">
            {/* Santa Torso & Red Coat */}
            <path
              d="M 12,48 C 12,30 34,26 52,36 C 64,44 68,62 66,80 L 14,82 C 10,72 10,58 12,48 Z"
              fill="url(#dwSantaSuit)"
              stroke="#7f1d1d"
              strokeWidth="1.2"
            />
            {/* Black Belt & Gold Buckle */}
            <path d="M 13,66 C 32,70 50,70 66,65 L 66,73 C 50,78 32,78 13,74 Z" fill="#18181b" />
            <rect x="44" y="65" width="11" height="10" rx="2" fill="none" stroke="url(#dwGoldGrad)" strokeWidth="2.4" />

            {/* White Fur Trim along coat bottom */}
            <path
              d="M 12,78 C 28,84 52,84 68,78 C 70,84 65,88 50,89 C 30,90 14,87 12,78 Z"
              fill="#f8fafc"
            />

            {/* Santa Boot */}
            <path d="M 60,82 L 80,82 C 88,82 90,90 83,93 L 58,93 Z" fill="#111827" />

            {/* Santa Arm holding Reins (animated gentle tug) */}
            <g transform="translate(46, 46)">
              <g className="dw-santa-arm">
                <path
                  d="M -4,-4 C 12,-2 26,2 38,6 C 41,10 38,17 32,16 C 19,14 6,12 -6,9 Z"
                  fill="url(#dwSantaSuit)"
                />
                {/* White cuff */}
                <ellipse cx="34" cy="10" rx="5.5" ry="7.5" fill="#f8fafc" />
                {/* Gloved hand */}
                <path
                  d="M 37,5 C 44,4 48,7 48,12 C 47,16 42,17 37,15 Z"
                  fill="#78350f"
                  stroke="#451a03"
                  strokeWidth="1"
                />
              </g>
            </g>

            {/* Santa Head */}
            <circle cx="38" cy="24" r="14.5" fill="#fed7aa" />
            {/* Rosy Cheek & Nose */}
            <circle cx="45" cy="25" r="3.2" fill="#fca5a5" opacity="0.7" />
            <circle cx="51" cy="23.5" r="2.7" fill="#f87171" />
            {/* Eye & Eyebrow */}
            <circle cx="44.5" cy="20.5" r="1.7" fill="#1e293b" />
            <path d="M 41,17.5 Q 44.5,15.5 48,17.5" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" fill="none" />

            {/* Fluffy Layered White Beard & Mustache */}
            <path
              d="M 27,26 C 24,38 30,54 44,56 C 56,57 62,46 57,33 C 54,28 48,26 42,27 Z"
              fill="#ffffff"
              stroke="#e2e8f0"
              strokeWidth="0.9"
            />
            <path
              d="M 41,27 C 46,25 53,26 56,30 C 51,32 45,31 41,29 Z"
              fill="#f8fafc"
              stroke="#cbd5e1"
              strokeWidth="0.7"
            />

            {/* Santa Hat + Fluffy White Brim & Pom-Pom */}
            <path
              d="M 21,17 C 22,2 38,-4 48,8 C 38,8 28,12 21,17 Z"
              fill="#dc2626"
            />
            <path
              d="M 23,14 C 14,14 9,19 8,24 C 14,24 19,21 24,18 Z"
              fill="#b91c1c"
            />
            <circle cx="7" cy="24" r="5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.8" />
            <path
              d="M 20,17 C 29,11 43,10 51,16 C 53,19 50,22 44,21 C 36,18 27,19 21,22 C 18,22 18,19 20,17 Z"
              fill="#ffffff"
              stroke="#e2e8f0"
              strokeWidth="0.8"
            />
          </g>

          {/* SLEIGH BODY (Ornate Crimson & Gold Scrollwork) */}
          <path
            d="M 34,104 C 24,104 20,116 32,122 C 45,127 56,144 64,160 C 72,172 95,176 146,176 L 236,176 C 258,176 270,164 274,145 C 276,133 274,116 262,114 C 251,112 246,124 252,130 C 258,135 253,146 238,146 L 178,146 C 144,146 124,132 106,120 C 84,106 58,104 34,104 Z"
            fill="url(#dwSleighRed)"
            stroke="url(#dwGoldGrad)"
            strokeWidth="4"
          />

          {/* Gold Decorative Filigree Swirls on Sleigh Side */}
          <path
            d="M 78,154 C 94,138 118,142 126,158 C 134,170 156,168 164,154 C 172,142 192,144 198,158 C 204,168 228,166 238,154"
            stroke="url(#dwGoldGrad)"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="98" cy="153" r="3" fill="#fef08a" />
          <circle cx="148" cy="158" r="3" fill="#fef08a" />
          <circle cx="216" cy="156" r="3" fill="#fef08a" />

          {/* Sleigh Golden Runners & Support Struts */}
          <path
            d="M 88,176 L 76,196 M 136,176 L 128,196 M 192,176 L 188,196 M 240,174 L 246,194"
            stroke="url(#dwGoldGrad)"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M 44,197 L 254,197 C 282,197 298,176 296,156 C 294,140 278,136 270,148 C 266,155 274,163 280,158"
            stroke="url(#dwGoldGrad)"
            strokeWidth="5.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 48,192 C 88,186 135,186 184,190"
            stroke="#fef08a"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />
        </g>
      </g>
    </svg>
  );
}

/**
 * Flying Santa Claus & 4 Galloping Reindeer Sleigh gliding across the MIDDLE of the Hero Section.
 * Non-blocking (pointer-events-none), 60fps skeletal leg animation, controlled via Admin Home Customizer.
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
      className="absolute inset-x-0 top-[21%] sm:top-[30%] lg:top-1/2 lg:-translate-y-1/2 z-30 pointer-events-none select-none overflow-hidden py-4"
    >
      <div
        className="dw-santa-flight inline-flex items-center will-change-transform"
        style={{ animationDuration: `${duration}s` }}
      >
        <div className="relative flex items-center">
          {/* Magical golden stardust trail behind the sleigh */}
          <div className="absolute -left-14 sm:-left-20 top-1/2 -translate-y-1/2 w-16 sm:w-24 h-12 pointer-events-none">
            <span className="dw-sparkle absolute top-1 left-2 w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_#fbbf24]" />
            <span
              className="dw-sparkle absolute top-6 left-6 w-2 h-2 rounded-full bg-yellow-200 shadow-[0_0_10px_#fde047]"
              style={{ animationDelay: '0.35s' }}
            />
            <span
              className="dw-sparkle absolute top-3 left-11 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#93c5fd]"
              style={{ animationDelay: '0.7s' }}
            />
            <span
              className="dw-sparkle absolute top-8 left-15 w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_8px_#f59e0b]"
              style={{ animationDelay: '0.15s' }}
            />
          </div>

          <AnimatedSantaSleighSvg className="w-[235px] sm:w-[330px] md:w-[400px] lg:w-[450px] h-auto" />
        </div>
      </div>

      <style jsx global>{`
        @keyframes dwSantaFlyAcross {
          0% {
            transform: translate3d(-480px, 8px, 0);
            opacity: 0;
          }
          3% {
            opacity: 1;
          }
          50% {
            transform: translate3d(50vw, -8px, 0);
            opacity: 1;
          }
          95% {
            opacity: 1;
          }
          100% {
            transform: translate3d(calc(100vw + 80px), 6px, 0);
            opacity: 0;
          }
        }

        /* Realistic 4-beat galloping stride animations (60fps) */
        @keyframes dwDeerStride {
          0%, 100% {
            transform: translateY(0px) rotate(-3deg);
          }
          50% {
            transform: translateY(-9px) rotate(3.5deg);
          }
        }

        @keyframes dwFrontUpper {
          0% { transform: rotate(-42deg); }
          35% { transform: rotate(24deg); }
          65% { transform: rotate(36deg); }
          100% { transform: rotate(-42deg); }
        }

        @keyframes dwFrontLower {
          0% { transform: rotate(12deg); }
          30% { transform: rotate(58deg); }
          65% { transform: rotate(20deg); }
          100% { transform: rotate(12deg); }
        }

        @keyframes dwHindUpper {
          0% { transform: rotate(40deg); }
          40% { transform: rotate(-28deg); }
          70% { transform: rotate(-36deg); }
          100% { transform: rotate(40deg); }
        }

        @keyframes dwHindLower {
          0% { transform: rotate(-10deg); }
          40% { transform: rotate(-48deg); }
          75% { transform: rotate(-16deg); }
          100% { transform: rotate(-10deg); }
        }

        @keyframes dwDeerHead {
          0%, 100% { transform: rotate(-4deg); }
          50% { transform: rotate(5deg); }
        }

        @keyframes dwDeerTail {
          0%, 100% { transform: rotate(-8deg); }
          50% { transform: rotate(10deg); }
        }

        @keyframes dwSleighBob {
          0%, 100% { transform: translateY(0px) rotate(-1.2deg); }
          50% { transform: translateY(-5px) rotate(1.2deg); }
        }

        @keyframes dwSantaArm {
          0%, 100% { transform: rotate(-4deg); }
          50% { transform: rotate(5deg); }
        }

        @keyframes dwReinsWave {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3px); }
        }

        @keyframes dwRudolphPulse {
          0%, 100% { opacity: 0.65; }
          50% { opacity: 1; }
        }

        @keyframes dwSparklePulse {
          0%, 100% {
            opacity: 0.2;
            transform: scale(0.7);
          }
          50% {
            opacity: 1;
            transform: scale(1.35);
          }
        }

        .dw-santa-flight {
          animation-name: dwSantaFlyAcross;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }

        .dw-deer-stride {
          animation: dwDeerStride 0.62s ease-in-out infinite;
          transform-origin: 50px 52px;
        }

        .dw-front-upper {
          animation: dwFrontUpper 0.62s ease-in-out infinite;
          transform-origin: 0px 0px;
        }

        .dw-front-lower {
          animation: dwFrontLower 0.62s ease-in-out infinite;
          transform-origin: 0px 0px;
        }

        .dw-hind-upper {
          animation: dwHindUpper 0.62s ease-in-out infinite;
          transform-origin: 0px 0px;
        }

        .dw-hind-lower {
          animation: dwHindLower 0.62s ease-in-out infinite;
          transform-origin: 0px 0px;
        }

        .dw-deer-head {
          animation: dwDeerHead 0.62s ease-in-out infinite;
          transform-origin: 0px 0px;
        }

        .dw-deer-tail {
          animation: dwDeerTail 0.62s ease-in-out infinite;
          transform-origin: 0px 0px;
        }

        .dw-sleigh-bob {
          animation: dwSleighBob 1.24s ease-in-out infinite;
          transform-origin: 160px 140px;
        }

        .dw-santa-arm {
          animation: dwSantaArm 0.9s ease-in-out infinite;
          transform-origin: 0px 0px;
        }

        .dw-reins-wave {
          animation: dwReinsWave 0.62s ease-in-out infinite;
        }

        .dw-rudolph-glow {
          animation: dwRudolphPulse 0.8s ease-in-out infinite;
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
