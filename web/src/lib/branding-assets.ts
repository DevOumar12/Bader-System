'use client';

export interface BrandingAssets {
  letterheadDataUrl: string | null;
  letterheadUpdatedAt: string | null;
  stampDataUrl: string | null;
  stampUpdatedAt: string | null;
}

const STORAGE_KEY = 'abk_branding_assets_v1';

const EMPTY_ASSETS: BrandingAssets = {
  letterheadDataUrl: null,
  letterheadUpdatedAt: null,
  stampDataUrl: null,
  stampUpdatedAt: null,
};

function formatNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function optimizeImageFile(
  file: File,
  opts: { maxWidth: number; preserveAlpha: boolean }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const scale = img.naturalWidth > opts.maxWidth ? opts.maxWidth / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const out = opts.preserveAlpha
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.88);
        resolve(out);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const brandingAssets = {
  get(): BrandingAssets {
    if (typeof window === 'undefined') return EMPTY_ASSETS;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return EMPTY_ASSETS;
      const parsed = JSON.parse(raw) as Partial<BrandingAssets>;
      return {
        letterheadDataUrl: parsed.letterheadDataUrl || null,
        letterheadUpdatedAt: parsed.letterheadUpdatedAt || null,
        stampDataUrl: parsed.stampDataUrl || null,
        stampUpdatedAt: parsed.stampUpdatedAt || null,
      };
    } catch {
      return EMPTY_ASSETS;
    }
  },

  setLetterhead(dataUrl: string | null): BrandingAssets {
    const current = this.get();
    const next: BrandingAssets = {
      ...current,
      letterheadDataUrl: dataUrl,
      letterheadUpdatedAt: dataUrl ? formatNow() : null,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  },

  setStamp(dataUrl: string | null): BrandingAssets {
    const current = this.get();
    const next: BrandingAssets = {
      ...current,
      stampDataUrl: dataUrl,
      stampUpdatedAt: dataUrl ? formatNow() : null,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  },
};
