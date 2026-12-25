/**
 * Client-side media optimization & low-bandwidth network detection.
 * Compresses images to WebP (with JPEG fallback) before uploading so users
 * on limited mobile data save 60%–90% of bandwidth per photo.
 */

export interface NetworkConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export function getNetworkConnection(): NetworkConnectionLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & {
    connection?: NetworkConnectionLike;
    mozConnection?: NetworkConnectionLike;
    webkitConnection?: NetworkConnectionLike;
  };
  return nav.connection || nav.mozConnection || nav.webkitConnection || null;
}

export function detectLowBandwidth(): boolean {
  const conn = getNetworkConnection();
  if (!conn) return false;
  if (conn.saveData) return true;
  const eff = (conn.effectiveType || '').toLowerCase();
  return eff === 'slow-2g' || eff === '2g' || eff === '3g';
}

export function getNetworkLabel(): string {
  const conn = getNetworkConnection();
  if (!conn) return 'Auto';
  const eff = (conn.effectiveType || '').toUpperCase();
  if (conn.saveData) return eff ? `${eff} · Economia` : 'Economia ativa';
  return eff || 'Normal';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao ler imagem para compressão'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export interface CompressionResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
}

/**
 * Resizes and re-encodes raster images (JPEG/PNG/WebP) before upload.
 * Skips GIFs (preserves animation), SVGs, videos, and audio.
 */
export async function compressImageForUpload(
  file: File,
  dataSaver: boolean,
): Promise<CompressionResult> {
  const originalBytes = file.size;
  const isCompressibleImage =
    file.type.startsWith('image/') &&
    file.type !== 'image/gif' &&
    file.type !== 'image/svg+xml';

  if (!isCompressibleImage || typeof document === 'undefined') {
    return { file, originalBytes, compressedBytes: originalBytes, savedPercent: 0 };
  }

  // Already tiny images don't need re-encoding unless dataSaver is active
  if (!dataSaver && originalBytes < 120 * 1024) {
    return { file, originalBytes, compressedBytes: originalBytes, savedPercent: 0 };
  }

  try {
    const img = await loadImageFromFile(file);
    const maxDim = dataSaver ? 800 : 1280;
    const quality = dataSaver ? 0.6 : 0.78;

    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;

    if (targetW > maxDim || targetH > maxDim) {
      const ratio = Math.min(maxDim / targetW, maxDim / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { file, originalBytes, compressedBytes: originalBytes, savedPercent: 0 };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP for dramatically smaller payloads; fallback to JPEG
    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    let outMime = 'image/webp';
    let outExt = 'webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      outMime = 'image/jpeg';
      outExt = 'jpg';
    }

    if (!blob || blob.size >= originalBytes) {
      return { file, originalBytes, compressedBytes: originalBytes, savedPercent: 0 };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'imagem';
    const compressedFile = new File([blob], `${baseName}.${outExt}`, {
      type: outMime,
      lastModified: Date.now(),
    });
    const savedPercent = Math.max(0, Math.round(((originalBytes - blob.size) / originalBytes) * 100));

    return {
      file: compressedFile,
      originalBytes,
      compressedBytes: blob.size,
      savedPercent,
    };
  } catch {
    return { file, originalBytes, compressedBytes: originalBytes, savedPercent: 0 };
  }
}
