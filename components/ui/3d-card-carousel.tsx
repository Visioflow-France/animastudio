'use client';

// Référence du composant source (21st.dev — 3d-card-carousel). L'animation de ce composant a
// d'abord été portée en vanilla JS dans index.html (section #expertises), puis remplacée sur
// demande par un carrousel horizontal simple : une capsule visible à la fois, glissement
// gauche/droite sans rotation, deux flèches sous la capsule (mini animation « push » au clic).
// Ce fichier sert uniquement de référence visuelle, il n'est pas exécuté par le site statique.

import React, { useState, useEffect, useRef } from 'react';

export interface BankCardDetails {
  number: string;
  name: string;
  cvv: string;
  video?: string;
}

export interface BankCardCarouselProps {
  cards?: BankCardDetails[];
  className?: string;
}

const DEFAULT_CARD_VIDEOS = [
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260506_030111_a9e15665-d379-4a7f-8116-695bbe452ad1.mp4',
  'https://cdn.21st.dev/assets/mirror/41/411414503858dc4e6cdc16c745bf97fc2f193682974a8bd60129e588a3c3cf71.mp4',
  'https://cdn.21st.dev/assets/mirror/b3/b3b33a6e27dfcc09904dd89bce008009318faaca678acfef7a1edb8a4f2441d5.mp4',
  'https://cdn.21st.dev/assets/mirror/e8/e826a0ded2ebaca867be8ab7d16f4a72c4b1591e0e92a076562fb8c0da76408b.mp4',
  'https://cdn.21st.dev/assets/mirror/51/51caf262b7f176c29946a01b94f7c03ac6bd50969743730f413f9a14fe4c8e93.mp4',
];

const DEFAULT_CARD_DETAILS: BankCardDetails[] = [
  { number: '4232 8908 1121 4892', name: 'ZACHARY MERCER', cvv: '382', video: DEFAULT_CARD_VIDEOS[0] },
  { number: '4154 7831 9904 5124', name: 'SOPHIA MARTINEZ', cvv: '109', video: DEFAULT_CARD_VIDEOS[1] },
  { number: '5457 4120 7733 9035', name: 'BENJAMIN CARTER', cvv: '764', video: DEFAULT_CARD_VIDEOS[2] },
  { number: '4441 5567 1223 2468', name: 'EMILY MORRISON', cvv: '491', video: DEFAULT_CARD_VIDEOS[3] },
  { number: '5375 8891 2234 7713', name: 'JACKSON REID', cvv: '255', video: DEFAULT_CARD_VIDEOS[4] },
];

export function Component({
  cards = DEFAULT_CARD_DETAILS,
  className = '',
}: BankCardCarouselProps) {
  const cardCount = cards.length;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardsRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frameId = useRef<number>(0);

  const progress = useRef<number>(0);
  const targetProgress = useRef<number>(0);
  const lastScrollTime = useRef<number>(0);
  const touchStartY = useRef<number | null>(null);
  const isTouching = useRef<boolean>(false);

  const mouse = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  const [metrics, setMetrics] = useState({
    cardW: 336,
    cardH: 211,
  });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const rx = (e.clientX - window.innerWidth / 2) / (window.innerWidth / 2);
      const ry = (e.clientY - window.innerHeight / 2) / (window.innerHeight / 2);
      mouse.current.targetX = Math.max(-1, Math.min(1, rx));
      mouse.current.targetY = Math.max(-1, Math.min(1, ry));
    };

    const handleMouseLeave = () => {
      mouse.current.targetX = 0;
      mouse.current.targetY = 0;
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= window.innerHeight;
      if (Math.abs(delta) < 0.01 && Math.abs(e.deltaX) > 0.01) {
        delta = e.deltaX;
      }
      targetProgress.current -= delta * 0.0018;
      lastScrollTime.current = performance.now();
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        isTouching.current = true;
        touchStartY.current = e.touches[0].clientY;
        lastScrollTime.current = performance.now();
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (touchStartY.current === null || e.touches.length === 0) return;
      e.preventDefault();
      const currentY = e.touches[0].clientY;
      const dy = currentY - touchStartY.current;
      touchStartY.current = currentY;
      targetProgress.current += dy * 0.0045;
      lastScrollTime.current = performance.now();
    };

    const handleTouchEnd = () => {
      isTouching.current = false;
      touchStartY.current = null;
      lastScrollTime.current = performance.now();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        targetProgress.current -= 1;
        lastScrollTime.current = performance.now();
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        targetProgress.current += 1;
        lastScrollTime.current = performance.now();
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('touchcancel', handleTouchEnd);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      const w = containerRef.current?.clientWidth || window.innerWidth;
      const h = containerRef.current?.clientHeight || window.innerHeight;

      let cardW = Math.round(w * 0.16 + 130);
      const heightFactor = Math.min(1.0, Math.max(0.65, h / 850));
      cardW = Math.round(cardW * heightFactor);
      cardW = Math.min(336, Math.max(150, cardW));
      const cardH = Math.round(cardW / 1.5925);

      setMetrics({ cardW, cardH });
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const renderLoop = () => {
      const now = performance.now();
      if (!isTouching.current && now - lastScrollTime.current > 180) {
        const nearestCard = Math.round(targetProgress.current);
        targetProgress.current += (nearestCard - targetProgress.current) * 0.08;
      }

      progress.current += (targetProgress.current - progress.current) * 0.1;
      mouse.current.x += (mouse.current.targetX - mouse.current.x) * 0.08;
      mouse.current.y += (mouse.current.targetY - mouse.current.y) * 0.08;

      const cardEls = cardsRefs.current;
      const h = containerRef.current?.clientHeight || window.innerHeight;
      const { cardH } = metrics;
      const virtualActiveIndex = progress.current;

      for (let i = 0; i < cardCount; i++) {
        const card = cardEls[i];
        if (!card) continue;

        let offset = i - virtualActiveIndex;
        const halfCount = cardCount / 2;
        while (offset > halfCount) offset -= cardCount;
        while (offset < -halfCount) offset += cardCount;

        const absOffset = Math.abs(offset);
        const sign = Math.sign(offset);

        if (absOffset > 3.0) {
          card.style.visibility = 'hidden';
          continue;
        } else {
          card.style.visibility = 'visible';
        }

        const gap = 36;
        const peekAmount = -55;
        const D = 1350;

        let y = 0;
        let z = 0;
        let rot = 0;

        if (absOffset <= 1) {
          const t = absOffset;
          const easedT = t * t * (3 - 2 * t);
          const targetY = cardH + gap;
          y = -sign * (easedT * targetY);
          z = 400 + easedT * (220 - 400);
          rot = easedT * 132;
        } else if (absOffset <= 2) {
          const t = absOffset - 1;
          const easedT = t * t * (3 - 2 * t);
          const yStart = cardH + gap;
          const zStart = 220;
          const rotStart = 132;
          const zEnd = -60;
          const rotEnd = 175;
          const sEnd = D / (D - zEnd);
          const yEnd = (h / 2 - peekAmount) / sEnd - cardH / 2;
          const currentY = yStart + easedT * (yEnd - yStart);
          y = -sign * currentY;
          z = zStart + easedT * (zEnd - zStart);
          rot = rotStart + easedT * (rotEnd - rotStart);
        } else {
          const t = Math.min(absOffset - 2, 1);
          const easedT = t * t * (3 - 2 * t);
          const zStart = -60;
          const rotStart = 175;
          const zEnd3 = -250;
          const rotEnd3 = 195;
          const sEnd2 = D / (D - zStart);
          const yEnd2 = (h / 2 - peekAmount) / sEnd2 - cardH / 2;
          const sEnd3 = D / (D - zEnd3);
          const yEnd3 = (h / 2 + 100) / sEnd3 + cardH / 2;
          const currentY = yEnd2 + easedT * (yEnd3 - yEnd2);
          y = -sign * currentY;
          z = zStart + easedT * (zEnd3 - zStart);
          rot = rotStart + easedT * (rotEnd3 - rotStart);
        }

        const localCardRotation = -sign * rot;
        const centerFactor = Math.max(0, 1 - absOffset);
        const maxTiltY = 15;
        const maxTiltX = 12;

        const activeTiltX = -mouse.current.y * maxTiltX * centerFactor;
        const activeTiltY = mouse.current.x * maxTiltY * centerFactor;

        const totalRotX = localCardRotation + activeTiltX;
        const totalRotY = activeTiltY;

        card.style.zIndex = Math.round(z).toString();
        card.style.opacity = '1';
        card.style.transform = `translateY(${y.toFixed(2)}px) translateZ(${z.toFixed(2)}px) rotateX(${totalRotX.toFixed(2)}deg) rotateY(${totalRotY.toFixed(2)}deg) rotateZ(-3deg)`;
      }
    };

    const tick = () => {
      renderLoop();
      frameId.current = requestAnimationFrame(tick);
    };

    frameId.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId.current);
  }, [metrics, cardCount]);

  const thicknessLayers = [-1.47, -0.73, 0, 0.73, 1.47];

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-[#000000] text-white flex items-center justify-center overflow-hidden select-none ${className}`}
    >
      <div
        className="relative w-full h-full flex items-center justify-center pointer-events-none"
        style={{ perspective: '1350px' }}
      >
        <div
          className="absolute"
          style={{
            width: `${metrics.cardW}px`,
            height: `${metrics.cardH}px`,
            transformStyle: 'preserve-3d',
          }}
        >
          {cards.map((details, i) => (
            <div
              key={i}
              ref={(el) => {
                cardsRefs.current[i] = el;
              }}
              className="absolute inset-0"
              style={{
                width: `${metrics.cardW}px`,
                height: `${metrics.cardH}px`,
                transformStyle: 'preserve-3d',
                backfaceVisibility: 'visible',
              }}
            >
              {thicknessLayers.map((zOffset, layerIdx) => {
                const isFrontFace = layerIdx === thicknessLayers.length - 1;
                const isBackFace = layerIdx === 0;
                const videoSrc = details.video ?? DEFAULT_CARD_VIDEOS[i % DEFAULT_CARD_VIDEOS.length];

                if (!isFrontFace && !isBackFace) {
                  return (
                    <div
                      key={layerIdx}
                      className="absolute inset-0 rounded-[16px] border border-[#808080] pointer-events-none overflow-hidden"
                      style={{
                        backgroundColor: '#808080',
                        transform: `translateZ(${zOffset}px)`,
                      }}
                    />
                  );
                }

                if (isFrontFace) {
                  return (
                    <div
                      key={layerIdx}
                      className="absolute inset-0 rounded-[16px] border border-white/15 pointer-events-none overflow-hidden"
                      style={{
                        backgroundColor: '#0f0f0f',
                        transform: `translateZ(${zOffset}px)`,
                        backfaceVisibility: 'hidden',
                        boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.15)',
                      }}
                    >
                      <video
                        src={videoSrc}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="absolute inset-0 w-full h-full object-cover rounded-[16px]"
                      />

                      <div className="absolute inset-0 p-5 sm:p-6 text-white h-full w-full font-sans z-10 bg-black/15">
                        <div className="absolute left-5 sm:left-6 top-1/2 -translate-y-1/2">
                          <svg
                            className="w-6 h-6 sm:w-[29px] sm:h-[29px]"
                            viewBox="0 0 60 60"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path
                              fillRule="evenodd"
                              clipRule="evenodd"
                              d="M20 8H40V14C40.0016 14.5299 40.2128 15.0377 40.5875 15.4125C40.9623 15.7872 41.4701 15.9984 42 16H59V24H42C41.4701 24.0016 40.9623 24.2128 40.5875 24.5875C40.2128 24.9623 40.0016 25.4701 40 26V52H20V8ZM18 8H8.00039C4.47435 8 1.56576 10.6083 1.08 14H18V8ZM1 16V24V26V34V36V44H18V36H1V34H18V26H1V24H18V16H1ZM1.08 46C1.56576 49.3917 4.47435 52 8.00039 52H18V46H1.08ZM42 14V8H52.0004C55.5264 8 58.4342 10.6084 58.92 14H42ZM59 26H42V34H59V26ZM59 36H42V44H59V36ZM52.0004 52H42V46H58.92C58.4342 49.3916 55.5264 52 52.0004 52Z"
                              fill={`url(#paint0_linear_chip_${i})`}
                            />
                            <path
                              fillRule="evenodd"
                              clipRule="evenodd"
                              d="M1.02453 14.4146C1.00608 14.609 0.998061 14.6045 1.00039 15C1.00039 14.8028 1.00854 14.6076 1.02453 14.4146ZM1.00039 45C0.998061 45.1955 0.998061 45.391 1.02453 45.5854C1.00854 45.3924 1.00039 45.1972 1.00039 45ZM59.0004 15C59.0026 14.8176 58.9955 14.6353 58.9794 14.4538C58.9933 14.634 59.0004 14.8162 59.0004 15ZM59.0004 45C59.0004 45.1838 58.9933 45.366 58.9794 45.5462C58.9955 45.3647 59.0004 45.1824 59.0004 45Z"
                              fill="#B7B7B7"
                            />
                            <defs>
                              <linearGradient
                                id={`paint0_linear_chip_${i}`}
                                x1="30"
                                y1="8"
                                x2="30"
                                y2="52"
                                gradientUnits="userSpaceOnUse"
                              >
                                <stop stopColor="white" />
                                <stop offset="1" stopColor="#999999" />
                              </linearGradient>
                            </defs>
                          </svg>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (isBackFace) {
                  return (
                    <div
                      key={layerIdx}
                      className="absolute inset-0 rounded-[16px] border border-white/15 pointer-events-none overflow-hidden"
                      style={{
                        backgroundColor: '#0f0f0f',
                        transform: `translateZ(${zOffset}px) rotateX(180deg)`,
                        backfaceVisibility: 'hidden',
                        boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.15)',
                      }}
                    >
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{ filter: 'blur(16px)', transform: 'scale(1.15)' }}
                      >
                        <video
                          src={videoSrc}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      </div>

                      <div className="absolute left-0 right-0 top-4 sm:top-5 h-7 sm:h-9 bg-black/85 backdrop-blur-md z-10" />

                      <div
                        className="absolute left-4 sm:left-6 bottom-4 sm:bottom-5 z-20 flex flex-col gap-0.5 sm:gap-1 text-left"
                        style={{ fontFamily: '"JetBrains Mono", monospace' }}
                      >
                        <div className="font-mono text-[10px] sm:text-[12px] font-medium tracking-[0.14em] text-white select-none">
                          {details.number}
                        </div>
                        <div className="font-mono text-[7px] sm:text-[9px] font-medium text-white/70 tracking-wide flex items-center gap-2 select-none">
                          <span className="uppercase">{details.name}</span>
                          <span className="text-white/40 font-light">•</span>
                          <span>CVV: {details.cvv}</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                return null;
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Component;
