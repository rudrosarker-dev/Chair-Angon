import { validateImageUpload } from './security';

export interface CompressedImageResult {
  ok: boolean;
  dataUrl?: string;
  mimeType?: string;
  sizeBytes?: number;
  originalBytes?: number;
  error?: string;
}

/**
 * Client-side High-Fidelity WebP Image Optimizer:
 * - Validates file via strict MIME allowlist (blocks SVG/XSS)
 * - Scales down oversized photos cleanly to maxDimension (default 1600px) preserving aspect ratio
 * - Encodes to crisp WebP (quality 0.84) so multi-MB uploads shrink to ~120–240 KB with near-identical visual sharpness
 */
export async function compressImageUpload(
  file: File,
  maxDimension = 1600,
  quality = 0.84
): Promise<CompressedImageResult> {
  const validation = validateImageUpload(file);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas unavailable');
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', quality);
        let mimeType = 'image/webp';
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
          mimeType = 'image/jpeg';
        }

        const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
        resolve({
          ok: true,
          dataUrl,
          mimeType,
          sizeBytes: approxBytes,
          originalBytes: file.size,
        });
      } catch {
        // Fallback to raw DataURL if canvas fails
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            resolve({
              ok: true,
              dataUrl: reader.result,
              mimeType: file.type,
              sizeBytes: file.size,
              originalBytes: file.size,
            });
          } else {
            resolve({ ok: false, error: 'Failed to process image.' });
          }
        };
        reader.onerror = () => resolve({ ok: false, error: 'Failed to read image file.' });
        reader.readAsDataURL(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ ok: false, error: 'Invalid or corrupted image file.' });
    };

    img.src = objectUrl;
  });
}
