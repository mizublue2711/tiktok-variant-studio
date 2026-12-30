import React, { useEffect, useRef, useState } from 'react';

export interface ViewportResourceGateProps {
  /** IntersectionObserver rootMargin (default '120% 0px' for smooth pre-mount ahead of scroll). */
  rootMargin?: string;
  /** Optional className for outer height-locking container. */
  className?: string;
  /** Optional id for anchor navigation. */
  id?: string;
  /** Fallback min-height before first measurement. */
  initialMinHeight?: string;
  /** Render prop receiving whether the section is within the active RAM/GPU budget window. */
  children: (isActive: boolean) => React.ReactNode;
}

/**
 * Releases off-screen <canvas> and pauses <video> without collapsing layout height:
 * - Outer container holds `minHeight` locked to the last measured inner height.
 * - ResizeObserver is attached strictly to the INNER wrapper so unmounting children
 *   never zeroes out the height lock or opens blank whitespace gaps.
 */
export const ViewportResourceGate: React.FC<ViewportResourceGateProps> = ({
  rootMargin = '120% 0px',
  className,
  id,
  initialMinHeight,
  children,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [lockedHeight, setLockedHeight] = useState<number | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    if (!outer || typeof IntersectionObserver === 'undefined') return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsActive(entry.isIntersecting);
      },
      { rootMargin, threshold: 0 }
    );

    io.observe(outer);
    return () => io.disconnect();
  }, [rootMargin]);

  useEffect(() => {
    if (!isActive) return;
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === 'undefined') return;

    const measure = () => {
      const h = Math.round(inner.getBoundingClientRect().height);
      if (h > 40) {
        setLockedHeight((prev) => (prev !== h ? h : prev));
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [isActive]);

  const outerStyle: React.CSSProperties = {
    minHeight: lockedHeight !== null ? `${lockedHeight}px` : initialMinHeight,
    overflowX: 'clip',
  };

  return (
    <div id={id} ref={outerRef} className={className} style={outerStyle}>
      {isActive ? (
        <div ref={innerRef} style={{ width: '100%', overflowX: 'clip' }}>
          {children(true)}
        </div>
      ) : (
        <div
          aria-hidden="true"
          style={{
            width: '100%',
            height: lockedHeight !== null ? `${lockedHeight}px` : initialMinHeight,
          }}
        />
      )}
    </div>
  );
};
