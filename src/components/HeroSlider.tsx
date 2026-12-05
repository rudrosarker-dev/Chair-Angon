import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '../context/RouterContext';
import type { HeroSlide } from '../types/cms';
import { RichTextView } from './RichTextView';
import { SafeImage } from './SafeImage';

/**
 * Full-Width Swipe-Only Hero Slider:
 * - Zero left/right arrow buttons.
 * - Supports mouse drag/swipe on desktop (pointer events) and touch swipe on mobile.
 * - Minimal bottom-center pagination dots + configurable auto-slide interval.
 */
export function HeroSlider({
  slides,
  autoSlideMs = 5000,
}: {
  slides: HeroSlide[];
  autoSlideMs?: number;
}) {
  const visibleSlides = slides
    .filter((s) => s.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const [index, setIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  const count = visibleSlides.length;

  useEffect(() => {
    if (index >= count && count > 0) setIndex(0);
  }, [count, index]);

  useEffect(() => {
    if (count <= 1 || isDragging) return;
    const delay = Math.max(2500, autoSlideMs || 5000);
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, delay);
    return () => window.clearInterval(timer);
  }, [count, autoSlideMs, isDragging]);

  const finishDrag = useCallback(
    (deltaX: number) => {
      const threshold = 48;
      if (deltaX < -threshold && count > 1) {
        setIndex((prev) => (prev + 1) % count);
      } else if (deltaX > threshold && count > 1) {
        setIndex((prev) => (prev - 1 + count) % count);
      }
      startXRef.current = null;
      pointerIdRef.current = null;
      setIsDragging(false);
      setDragOffset(0);
    },
    [count]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow CTA links and pagination dots to click cleanly
    if ((e.target as HTMLElement).closest('a, button')) return;
    startXRef.current = e.clientX;
    pointerIdRef.current = e.pointerId;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startXRef.current === null) return;
    setDragOffset(e.clientX - startXRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startXRef.current === null) return;
    const delta = e.clientX - startXRef.current;
    if (pointerIdRef.current !== null && e.currentTarget.hasPointerCapture(pointerIdRef.current)) {
      e.currentTarget.releasePointerCapture(pointerIdRef.current);
    }
    finishDrag(delta);
  };

  if (count === 0) return null;

  return (
    <section
      aria-label="Featured Collection Slider"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-full h-[70vh] min-h-[460px] lg:h-screen lg:min-h-[640px] max-h-[960px] overflow-hidden select-none touch-pan-y cursor-grab active:cursor-grabbing warm-banner-shimmer"
    >
      {/* Stacked slides with crossfade. A sliding track showed both
          slides' text mid-transition and black frames while the next
          lazy image loaded; crossfade + eager preload avoids both. */}
      {visibleSlides.map((slide, idx) => (
        <div
          key={slide.id}
          aria-hidden={idx !== index}
          className={`absolute inset-0 transition-opacity duration-700 ease-out ${
            idx === index ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
          }`}
          style={
            isDragging && idx === index
              ? { transform: `translate3d(${dragOffset * 0.25}px, 0, 0)` }
              : undefined
          }
        >
          <SafeImage
            src={slide.imageUrl}
            alt={slide.eyebrow || `CHAIR ANGAN slide ${idx + 1}`}
            loading="eager"
            fetchPriority={idx === 0 ? 'high' : 'auto'}
            fade={false}
            className="w-full h-full object-cover pointer-events-none"
          />
          {/* Measured contrast scrim */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/35 to-black/65 pointer-events-none" />

          {/* Centered Editorial Typography */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white px-5 sm:px-8 pt-12">
            <div className="max-w-2xl mx-auto space-y-3 sm:space-y-4">
              {slide.eyebrow && (
                <p className="text-[11px] sm:text-xs font-medium tracking-[0.22em] uppercase text-white/85">
                  {slide.eyebrow}
                </p>
              )}

              {idx === 0 ? (
                <h1 className="text-[1.75rem] sm:text-4xl lg:text-[3.25rem] font-semibold leading-[1.2] tracking-tight">
                  <RichTextView as="span" html={slide.titleHtml} />
                </h1>
              ) : (
                <h2 className="text-[1.75rem] sm:text-4xl lg:text-[3.25rem] font-semibold leading-[1.2] tracking-tight">
                  <RichTextView as="span" html={slide.titleHtml} />
                </h2>
              )}

              <div className="flex items-center justify-center gap-3 py-1">
                <span className="h-px w-8 sm:w-12 bg-white/45" aria-hidden="true" />
                <p className="text-xs sm:text-sm lg:text-base text-white/90 font-normal max-w-lg leading-relaxed">
                  <RichTextView as="span" html={slide.subtitleHtml} />
                </p>
                <span className="h-px w-8 sm:w-12 bg-white/45" aria-hidden="true" />
              </div>

              {slide.ctaLabel && (
                <div className="pt-2">
                  <Link
                    to={slide.ctaHref || '/shop'}
                    className="inline-block text-xs sm:text-sm font-medium tracking-[0.12em] uppercase text-white border-b border-white/80 pb-1.5 hover:border-white hover:opacity-85 transition-opacity"
                  >
                    {slide.ctaLabel}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}

      {/* Minimal Bottom-Center Pagination Dots ONLY (Zero Arrows) */}
      {count > 1 && (
        <div
          className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2.5 z-20"
          role="tablist"
          aria-label="Hero slides"
        >
          {visibleSlides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={idx === index}
              aria-label={`Go to slide ${idx + 1}`}
              onClick={() => setIndex(idx)}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                idx === index ? 'w-7 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
