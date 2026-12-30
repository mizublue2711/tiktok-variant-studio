import React, { useEffect, useRef } from 'react';
import type { MotionValue } from 'motion/react';

export interface AlphaSequenceCanvasProps {
  /** Single contiguous array of transparent RGBA .webp frame URLs. */
  frames: readonly string[];
  /** motion/react progress value (0..1) driving frame selection without React setState. */
  progress: MotionValue<number>;
  /** Cap devicePixelRatio to keep mobile/Safari GPU memory bounded (default 2). */
  maxDpr?: number;
  /** Number of leading frames prioritized before remaining frames (default 30). */
  priorityCount?: number;
  /** Max concurrent image fetches (default 4). */
  concurrency?: number;
  /** Strictly false by default to avoid Safari iOS ImageBitmap RAM blowups. */
  useImageBitmap?: false;
  /** Render static hero frame when user prefers reduced motion. */
  reducedMotion?: boolean;
  /** Static frame index used for reducedMotion mode (default 78). */
  staticFrameIndex?: number;
  /** Optional className for canvas sizing wrapper. */
  className?: string;
  /** Optional accessible label. */
  ariaLabel?: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const AlphaSequenceCanvas: React.FC<AlphaSequenceCanvasProps> = ({
  frames,
  progress,
  maxDpr = 2,
  priorityCount = 30,
  concurrency = 4,
  useImageBitmap: _useImageBitmap = false,
  reducedMotion = false,
  staticFrameIndex = 78,
  className,
  ariaLabel = 'Hoạt ảnh xe đẩy 3D Kingfoodmart đóng gói tự động',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<Array<HTMLImageElement | null>>([]);
  const loadedFlagsRef = useRef<boolean[]>([]);
  const loadedCountRef = useRef<number>(0);
  const currentFrameRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const total = frames.length;
    if (total === 0) return;

    let cancelled = false;
    const images: Array<HTMLImageElement | null> = new Array(total).fill(null);
    const loadedFlags: boolean[] = new Array(total).fill(false);
    imagesRef.current = images;
    loadedFlagsRef.current = loadedFlags;
    loadedCountRef.current = 0;

    const findNearestLoaded = (targetIdx: number): HTMLImageElement | null => {
      if (loadedFlags[targetIdx] && images[targetIdx]) {
        return images[targetIdx];
      }
      for (let d = 1; d < total; d++) {
        const back = targetIdx - d;
        if (back >= 0 && loadedFlags[back] && images[back]) {
          return images[back];
        }
        const fwd = targetIdx + d;
        if (fwd < total && loadedFlags[fwd] && images[fwd]) {
          return images[fwd];
        }
      }
      return null;
    };

    const drawFrame = (rawIdx: number) => {
      const canvas = canvasRef.current;
      if (!canvas || canvas.width === 0 || canvas.height === 0) return;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      const targetIdx = clamp(Math.round(rawIdx), 0, total - 1);
      currentFrameRef.current = targetIdx;
      const img = findNearestLoaded(targetIdx);

      // Clear before every draw to guarantee zero alpha ghosting
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      canvas.dataset.frameIndex = String(targetIdx);
      canvas.dataset.loadedCount = String(loadedCountRef.current);

      if (!img || !img.naturalWidth || !img.naturalHeight) return;

      const cw = canvas.width;
      const ch = canvas.height;
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const canvasAspect = cw / ch;

      let dw = cw;
      let dh = ch;
      if (imgAspect > canvasAspect) {
        dh = cw / imgAspect;
      } else {
        dw = ch * imgAspect;
      }
      const dx = (cw - dw) * 0.5;
      const dy = (ch - dh) * 0.5;
      ctx.drawImage(img, dx, dy, dw, dh);
    };

    const scheduleDraw = (targetIdx: number) => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        drawFrame(targetIdx);
      });
    };

    const resizeCanvas = () => {
      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      if (!wrap || !canvas) return;
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const nextW = Math.round(rect.width * dpr);
      const nextH = Math.round(rect.height * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      const target = reducedMotion
        ? clamp(staticFrameIndex, 0, total - 1)
        : clamp(Math.round(progress.get() * (total - 1)), 0, total - 1);
      drawFrame(target);
    };

    resizeCanvas();
    const ro =
      typeof ResizeObserver !== 'undefined' && wrapRef.current
        ? new ResizeObserver(resizeCanvas)
        : null;
    if (ro && wrapRef.current) {
      ro.observe(wrapRef.current);
    }

    // Priority preload queue (0..priorityCount-1 first, then remaining frames)
    const pLimit = Math.min(priorityCount, total);
    const queue: number[] = [];
    if (reducedMotion) {
      queue.push(clamp(staticFrameIndex, 0, total - 1));
    } else {
      for (let i = 0; i < pLimit; i++) queue.push(i);
      for (let i = pLimit; i < total; i++) queue.push(i);
    }

    let cursor = 0;
    const loadOne = (idx: number): Promise<void> =>
      new Promise((resolve) => {
        if (cancelled) {
          resolve();
          return;
        }
        const img = new Image();
        img.decoding = 'async';
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (cancelled) {
            resolve();
            return;
          }
          images[idx] = img;
          loadedFlags[idx] = true;
          loadedCountRef.current += 1;
          const desired = reducedMotion
            ? clamp(staticFrameIndex, 0, total - 1)
            : currentFrameRef.current;
          if (idx === desired || loadedCountRef.current === 1 || Math.abs(idx - desired) <= 2) {
            scheduleDraw(desired);
          } else if (canvasRef.current) {
            canvasRef.current.dataset.loadedCount = String(loadedCountRef.current);
          }
          resolve();
        };
        img.onerror = () => {
          resolve();
        };
        img.src = frames[idx];
      });

    const runWorker = async () => {
      while (!cancelled && cursor < queue.length) {
        const nextIdx = queue[cursor++];
        await loadOne(nextIdx);
      }
    };

    const workerCount = Math.min(Math.max(1, concurrency), queue.length);
    for (let w = 0; w < workerCount; w++) {
      void runWorker();
    }

    const unsubscribe = reducedMotion
      ? undefined
      : progress.on('change', (latest) => {
          const nextIdx = clamp(Math.round(latest * (total - 1)), 0, total - 1);
          if (nextIdx !== currentFrameRef.current) {
            scheduleDraw(nextIdx);
          }
        });

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
      if (ro) ro.disconnect();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      // Explicitly release canvas backing store & image references for Safari RAM hygiene
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
      for (let i = 0; i < images.length; i++) {
        const img = images[i];
        if (img) {
          img.onload = null;
          img.onerror = null;
          img.src = '';
        }
      }
      imagesRef.current = [];
      loadedFlagsRef.current = [];
    };
  }, [frames, progress, maxDpr, priorityCount, concurrency, reducedMotion, staticFrameIndex]);

  return (
    <div ref={wrapRef} className={className}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        data-frame-index="0"
        data-loaded-count="0"
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
    </div>
  );
};
