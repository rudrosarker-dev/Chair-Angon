export function BrandMark({
  className = 'w-8 h-8',
  color = 'currentColor',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M31 12C20.2 12 14 18.2 14 27.2C14 35.4 19.4 40 28 40H45.5C47.2 40 48.2 39 48.2 37.6C48.2 36 47 35 45 35H28.5C22.4 35 19.6 32 19.6 27.2C19.6 21.7 23.6 17.6 31 17.6H32.8V12H31Z"
        fill={color}
      />
      <path d="M22.8 41.8L16.4 55H21.2L28.2 41.8H22.8Z" fill={color} />
      <path d="M39.5 41.8L45.8 55H50.6L44.2 41.8H39.5Z" fill={color} />
    </svg>
  );
}

export function BrandLogo({
  brandName = 'CHAIR ANGAN',
  inverted = false,
  compact = false,
}: {
  brandName?: string;
  inverted?: boolean;
  compact?: boolean;
}) {
  const colorClass = inverted ? 'text-white' : 'text-[#111111]';
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${colorClass}`}>
      <BrandMark className={compact ? 'w-7 h-7' : 'w-8 h-8'} />
      <span
        className={`font-semibold tracking-[0.16em] uppercase ${
          compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-[15px]'
        }`}
      >
        {brandName}
      </span>
    </span>
  );
}
