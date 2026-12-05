import { useCallback, useEffect, useState } from 'react';
import { sanitizeSafeImageSrc } from '../utils/security';
import { BrandMark } from './BrandLogo';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  /** Set false for hero/banner images that must never flash blank. */
  fade?: boolean;
}

/**
 * Zero-Broken-Image & Zero-Black-Flash resilient image renderer.
 * - Cached images display instantaneously in 0ms without opacity flicker.
 * - Uncached network images fade smoothly over a warm editorial surface.
 */
export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  loading = 'lazy',
  fetchPriority,
  fade = true,
}: SafeImageProps) {
  const safeSrc = sanitizeSafeImageSrc(src);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(() => Boolean(safeSrc && safeSrc.startsWith('data:')));

  useEffect(() => {
    setFailed(false);
    setLoaded(Boolean(safeSrc && safeSrc.startsWith('data:')));
  }, [safeSrc]);

  const imgRefCallback = useCallback((el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);

  if (!safeSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EFEAE0] via-[#E8E1D3] to-[#DDD4C2] text-[#555B66] p-4 text-center select-none ${className}`}
      >
        <BrandMark className="w-10 h-10 text-[#111111]/35 mb-2" />
        <span className="text-xs font-medium tracking-wide text-[#111111]/65 line-clamp-2 max-w-[180px]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      ref={imgRefCallback}
      src={safeSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={fade ? `${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}` : className}
    />
  );
}
