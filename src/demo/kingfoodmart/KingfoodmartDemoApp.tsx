import React, { useCallback, useEffect, useState } from 'react';
import { LOBBY_ITEMS, type AspectRatioKey, type VariantId } from './data';
import { CinemaCylinderLobby } from './components/CinemaCylinderLobby';
import { ScrollytellingRail } from './components/ScrollytellingRail';
import {
  PlaygroundSection,
  type PlaygroundRequest,
} from './components/PlaygroundSection';
import { ComparisonWorkflowFooter } from './components/ComparisonWorkflowFooter';
import { ViewportResourceGate } from './components/ViewportResourceGate';

export const KingfoodmartDemoApp: React.FC = () => {
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [playRequest, setPlayRequest] = useState<PlaygroundRequest | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  const jumpToPlayground = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = document.getElementById('playground');
    if (el) {
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 64);
      window.scrollTo({
        top,
        behavior: (behavior === 'auto' ? 'instant' : behavior) as ScrollBehavior,
      });
    }
  }, []);

  const handleWatchFullClip = useCallback(
    (variantId: VariantId, ratioKey: AspectRatioKey) => {
      setPlayRequest({ variantId, ratioKey, unmute: false, seq: Date.now() });
      jumpToPlayground(reducedMotion ? 'auto' : 'smooth');
    },
    [jumpToPlayground, reducedMotion]
  );

  return (
    <div className="app-root">
      {/* Subtle Atmospheric Film Grain (Inline SVG, Zero External Asset) */}
      <div className="film-grain-layer" aria-hidden="true">
        <svg xmlns="http://www.w3.org/2000/svg">
          <filter id="obsidian-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.8"
              numOctaves="3"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#obsidian-grain)" />
        </svg>
      </div>

      {/* FIXED NAVBAR (64px, backdrop-filter: blur(12px)) */}
      <header className="site-nav">
        <div className="layout-shell site-nav__inner">
          <a href="#hero" className="site-nav__brand">
            <span className="ac-rec-dot" aria-hidden="true" />
            <span className="site-nav__brand-name">Kingfoodmart Campaign Engine</span>
          </a>

          <nav className="site-nav__links" aria-label="Điều hướng chính">
            <a href="#hero" className="site-nav__link">Sảnh 3D</a>
            <a href="#scrollytelling" className="site-nav__link">Hành trình</a>
            <a href="#playground" className="site-nav__link">Thử Hook</a>
            <a href="#comparison" className="site-nav__link">So sánh</a>
            <a href="#contact" className="site-nav__link">Liên hệ</a>
          </nav>

          <a href="#playground" className="btn-roll btn-roll--accent btn-roll--sm btn-roll--nav">
            <span className="btn-roll__fill" aria-hidden="true" />
            <span className="btn-roll__icon" aria-hidden="true">▶</span>
            <span className="btn-roll__viewport">
              <span className="btn-roll__track">
                <span className="nav-cta-desktop">Bấm chạy thử ngay</span>
                <span className="nav-cta-mobile">Chạy thử ngay</span>
                <span className="nav-cta-desktop" aria-hidden="true">Bấm chạy thử ngay</span>
                <span className="nav-cta-mobile" aria-hidden="true">Chạy thử ngay</span>
              </span>
            </span>
          </a>
        </div>
      </header>

      <main className="main-flow">
        {/* PHẦN 2: SẢNH RẠP TRÌNH CHIẾU 3D (100vh, Non-Sticky) */}
        <ViewportResourceGate
          rootMargin="120% 0px"
          initialMinHeight="100vh"
          className="lobby-gate"
        >
          {(isActive) => (
            <CinemaCylinderLobby
              items={LOBBY_ITEMS}
              isActive={isActive}
              reducedMotion={reducedMotion}
              onWatchFullClip={handleWatchFullClip}
            />
          )}
        </ViewportResourceGate>

        {/* PHẦN 3: HÀNH TRÌNH SCROLLYTELLING FULL-SCREEN 4 NẤC (360vh, sticky top-0 h-screen) */}
        <ViewportResourceGate
          id="scrollytelling"
          rootMargin="120% 0px"
          initialMinHeight={reducedMotion ? 'auto' : '360vh'}
          className="rail-gate"
        >
          {(isActive) => (
            <ScrollytellingRail
              isActive={isActive}
              reducedMotion={reducedMotion}
            />
          )}
        </ViewportResourceGate>

        {/* DẢI NGẮT NHỊP KHỔ LỚN MỞ ĐẦU TRẠM THỬ #playground */}
        <section className="playground-interlude" aria-label="Chuyển sang trạm tương tác">
          <div className="layout-shell playground-interlude__inner">
            <div className="type-mono-tag playground-interlude__tag">
              <span className="ac-rec-dot" aria-hidden="true" />
              <span>100% · KẾT THÚC PHẦN XEM TỰ ĐỘNG</span>
            </div>
            <h2 className="playground-interlude__title">
              Đã xong phần xem tự động —{' '}
              <span className="type-editorial-accent">
                Dừng tay bấm thử tỷ lệ &amp; đổi Hook trực tiếp bên dưới
              </span>
            </h2>
            <p className="playground-interlude__sub">
              Tự do chuyển 9:16 · 4:5 · 1:1, bật giả lập nút TikTok, nghe âm thanh hoặc gõ tiêu đề Hook riêng cho chiến dịch.
            </p>
          </div>
        </section>

        {/* PHẦN 4: ĐIỂM DỪNG CUỐI TRANG (TƯƠNG TÁC BẮT BUỘC + SO SÁNH + WORKFLOW + CTA) */}
        <PlaygroundSection request={playRequest} />
        <ComparisonWorkflowFooter reducedMotion={reducedMotion} />
      </main>
    </div>
  );
};
