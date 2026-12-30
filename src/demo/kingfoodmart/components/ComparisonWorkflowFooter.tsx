import React, { useState } from 'react';
import { WorkflowStackingSection } from './WorkflowStackingSection';
import { useDemoLocale } from '../i18n/context';

export interface ComparisonWorkflowFooterProps {
  reducedMotion: boolean;
}

export const ComparisonWorkflowFooter: React.FC<ComparisonWorkflowFooterProps> = ({
  reducedMotion,
}) => {
  const { t } = useDemoLocale();
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('mizu2711@gmail.com');
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2400);
    } catch {
      window.location.href = 'mailto:mizu2711@gmail.com';
    }
  };

  return (
    <>
      {/* KHỐI 3: BẢNG SO SÁNH HIỆU SUẤT (TRƯỚC & SAU) */}
      <section id="comparison" className="section-band">
        <div className="layout-shell">
          <div className="section-header">
            <div>
              <div className="section-eyebrow type-mono-tag">
                <span>{t.comparison.eyebrow}</span>
              </div>
              <h2 className="section-title">
                {t.comparison.titlePrefix}{' '}
                <span className="type-editorial-accent">{t.comparison.titleAccent}</span>
              </h2>
            </div>
            <p className="section-lead">
              {t.comparison.lead}
            </p>
          </div>

          <div className="comparison-table-wrap">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>{t.comparison.headers.criterion}</th>
                  <th>{t.comparison.headers.manual}</th>
                  <th className="col-engine">{t.comparison.headers.engine}</th>
                </tr>
              </thead>
              <tbody>
                {t.comparison.rows.map((row, idx) => (
                  <tr key={row.criterion}>
                    <td className="col-criterion">{row.criterion}</td>
                    <td className="col-manual" data-label={t.comparison.headers.manual}>
                      {row.manualValue && (
                        <>
                          <span className="comparison-muted-val">{row.manualValue}</span>
                          <br />
                        </>
                      )}
                      {row.manualBody}
                    </td>
                    <td className="col-engine" data-label={t.comparison.headers.engine}>
                      {idx === 0 ? (
                        <>
                          <span className="comparison-highlight">{row.engineStrong}</span>
                          <br />
                          {row.engineBody}
                        </>
                      ) : (
                        <>
                          <strong>{row.engineStrong}</strong> {row.engineBody}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* KHỐI 4: CƠ CHẾ "PLUG-AND-PLAY" — 3 THẺ NGANG STACKING CARDS + INFOGRAPHIC ĐỘNG */}
      <WorkflowStackingSection reducedMotion={reducedMotion} />

      {/* KHỐI 5: LỜI NHẮN KẾT & CTA CHỐT BUỔI TRAO ĐỔI */}
      <section id="contact" className="closing-section">
        <div className="layout-shell">
          <div className="glass-panel hud-brackets closing-card">
            <div className="type-mono-tag" style={{ color: 'var(--accent)', marginBottom: 14 }}>
              {t.closing.eyebrow}
            </div>

            <h2 className="closing-title">
              {t.closing.titlePrefix}{' '}
              <span className="type-editorial-accent">{t.closing.titleAccent}</span>
            </h2>

            <p className="closing-quote">
              {t.closing.quoteBefore}{' '}
              <strong style={{ color: 'var(--fg)', fontStyle: 'normal' }}>
                {t.closing.quoteHighlight}
              </strong>
              {t.closing.quoteAfter}
            </p>

            <div className="closing-actions">
              <a
                href="https://thuy-vu-designer.framer.website/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-roll btn-roll--accent"
              >
                <span className="btn-roll__fill" aria-hidden="true" />
                <span className="btn-roll__viewport">
                  <span className="btn-roll__track">
                    <span>{t.closing.portfolioBtn}</span>
                    <span aria-hidden="true">{t.closing.portfolioBtn}</span>
                  </span>
                </span>
                <span className="btn-roll__icon" aria-hidden="true">↗</span>
              </a>

              <a
                href="https://mizublue2711.github.io/mizublue2711/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-roll btn-roll--ghost"
              >
                <span className="btn-roll__fill" aria-hidden="true" />
                <span className="btn-roll__viewport">
                  <span className="btn-roll__track">
                    <span>{t.closing.cvBtn}</span>
                    <span aria-hidden="true">{t.closing.cvBtn}</span>
                  </span>
                </span>
                <span className="btn-roll__icon" aria-hidden="true">↗</span>
              </a>
            </div>

            <div className="closing-footnote">
              <span className="type-mono-tag">{t.closing.footnoteTag}</span>
              <button
                type="button"
                id="copy-email-btn"
                className="copy-email-btn"
                onClick={handleCopyEmail}
              >
                <span id="copy-email-label">
                  {copiedEmail ? t.closing.copyEmailDone : t.closing.copyEmailBtn}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
