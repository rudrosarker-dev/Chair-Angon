import { useState } from 'react';
import { sanitizeSafeImageSrc } from '../utils/security';
import { BrandMark } from './BrandLogo';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
}

/**
 * Zero-Broken-Image resilient image renderer.
 * Always specifies referrerPolicy="no-referrer" and gracefully renders an editorial
 * fallback surface with the CHAIR ANGAN mark if an image fails to load.
 */
export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  loading = 'lazy',
  fetchPriority,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeSafeImageSrc(src);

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
      src={safeSrc}
      alt={alt}
      loading={loading}
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
