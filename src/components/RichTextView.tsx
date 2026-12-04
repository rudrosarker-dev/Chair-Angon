import { sanitizeRichHtml } from '../utils/security';

export function RichTextView({
  html,
  className = '',
  as = 'div',
}: {
  html: string;
  className?: string;
  as?: 'div' | 'span';
}) {
  const cleanHtml = sanitizeRichHtml(html);
  if (as === 'span') {
    return <span className={className} dangerouslySetInnerHTML={{ __html: cleanHtml }} />;
  }
  return (
    <div
      className={`cms-richtext ${className}`}
      dangerouslySetInnerHTML={{ __html: cleanHtml }}
    />
  );
}
