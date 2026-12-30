import React, { useState } from 'react';

export const ComparisonWorkflowFooter: React.FC = () => {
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
                <span>03 // SO SÁNH HIỆU SUẤT SẢN XUẤT</span>
              </div>
              <h2 className="section-title">
                Tại sao làm tay chậm ở bản sửa thứ hai, còn cỗ máy thắng ở{' '}
                <span className="type-editorial-accent">tốc độ nhân bản?</span>
              </h2>
            </div>
            <p className="section-lead">
              Video đầu tiên có thể dựng thủ công, nhưng khi cần 11 biến thể A/B Test và 3 tỷ lệ cho lịch khuyến mãi dày đặc, quy trình thủ công trở thành nút cổ chai.
            </p>
          </div>

          <div className="comparison-table-wrap">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Hạng mục</th>
                  <th>Cách dựng thủ công hiện tại</th>
                  <th className="col-engine">Hệ thống Tự động hóa (Plug-and-Play)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="col-criterion">Tốc độ ra biến thể mới</td>
                  <td className="col-manual">
                    <span className="comparison-muted-val">1 – 2 tiếng / clip</span>
                    <br />
                    Phải mở lại file gốc, thay từng hình sản phẩm, căn chỉnh lại chữ và chờ xuất file.
                  </td>
                  <td className="col-engine">
                    <span className="comparison-highlight">5 – 10 phút / clip</span>
                    <br />
                    Chỉ cần nhập thông tin deal mới, hệ thống tự lắp ráp hoàn chỉnh.
                  </td>
                </tr>
                <tr>
                  <td className="col-criterion">Thử nghiệm A/B Test (Đổi tệp khách)</td>
                  <td className="col-manual">
                    Thường chỉ làm 1–2 bản vì tốn công sửa lại toàn bộ phần mở đầu cho từng nhóm khách.
                  </td>
                  <td className="col-engine">
                    <strong>Tách riêng 3 giây đầu (Hook)</strong> — Dễ dàng nhân bản 10+ biến thể (đánh vào giá rẻ, combo gia đình, hàng tươi sống) trên cùng 1 phần thân.
                  </td>
                </tr>
                <tr>
                  <td className="col-criterion">Định dạng đa kênh (TikTok, FB, IG)</td>
                  <td className="col-manual">
                    Cắt khung thủ công hoặc thêm 2 dải nền mờ 2 bên làm giảm tính thẩm mỹ trên Facebook/IG.
                  </td>
                  <td className="col-engine">
                    <strong>Tự động tái bố cục tràn viền 100% cho cả 9:16, 4:5 và 1:1</strong> — sắc nét ở mọi vị trí hiển thị.
                  </td>
                </tr>
                <tr>
                  <td className="col-criterion">Kiểm soát lỗi hiển thị (Safe-Zone)</td>
                  <td className="col-manual">
                    Kiểm tra bằng mắt thường nên dễ bị nút Like/Share của TikTok che mất bảng giá khi chạy gấp.
                  </td>
                  <td className="col-engine">
                    <strong>Tự động khóa vùng an toàn &amp; quét lỗi định dạng trước khi xuất file</strong> — đảm bảo 0 lỗi chồng lấn.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* KHỐI 4: CƠ CHẾ "PLUG-AND-PLAY" — 3 BƯỚC VẬN HÀNH TINH GỌN */}
      <section id="workflow" className="section-band">
        <div className="layout-shell">
          <div className="section-header">
            <div>
              <div className="section-eyebrow type-mono-tag">
                <span>04 // QUY TRÌNH PLUG-AND-PLAY</span>
              </div>
              <h2 className="section-title">
                Tương thích 100% với cách làm việc hiện tại của{' '}
                <span className="type-editorial-italic">các Brand</span>
              </h2>
            </div>
            <p className="section-lead">
              Không yêu cầu team Marketing học phần mềm mới hay thay đổi quy trình duyệt bài — chỉ cần gửi tài nguyên vốn có.
            </p>
          </div>

          <div className="steps-grid">
            <article className="step-col">
              <div className="step-numeral" aria-hidden="true">01</div>
              <h3 className="step-title">Nhận đầu vào có sẵn</h3>
              <p className="step-desc">
                Tận dụng ngay file chương trình khuyến mãi, hình sản phẩm trên website Kingfoodmart hoặc clip quay điện thoại tại siêu thị mà team đang có.
              </p>
              <div className="step-tag type-mono-tag">KHÔNG CẦN QUAY DỰNG LẠI TỪ ĐẦU</div>
            </article>

            <article className="step-col">
              <div className="step-numeral" aria-hidden="true">02</div>
              <h3 className="step-title">Đóng gói &amp; Nhân bản (5–10 phút/bản)</h3>
              <p className="step-desc">
                Hệ thống tự lắp chuẩn khung nhận diện Kingfoodmart, sinh hàng loạt biến thể Hook A/B Test, tự quét lỗi đè chữ và xuất đủ 3 tỷ lệ đa kênh.
              </p>
              <div className="step-tag type-mono-tag">ĐỒNG BỘ NHẬN DIỆN · ĐỦ 3 TỶ LỆ</div>
            </article>

            <article className="step-col">
              <div className="step-numeral" aria-hidden="true">03</div>
              <h3 className="step-title">Bàn giao &amp; Tối ưu theo số liệu</h3>
              <p className="step-desc">
                Team chạy quảng cáo đo hiệu quả thực tế; thấy hướng Hook hoặc nhóm sản phẩm nào ra đơn tốt, nhân bản tiếp các biến thể mở rộng chỉ trong vài phút.
              </p>
              <div className="step-tag type-mono-tag">PHẢN ỨNG NHANH THEO DOANH THU</div>
            </article>
          </div>
        </div>
      </section>

      {/* KHỐI 5: LỜI NHẮN KẾT & CTA CHỐT BUỔI TRAO ĐỔI */}
      <section id="contact" className="closing-section">
        <div className="layout-shell">
          <div className="glass-panel hud-brackets closing-card">
            <div className="type-mono-tag" style={{ color: 'var(--accent)', marginBottom: 14 }}>
              05 // SẴN SÀNG TRIỂN KHAI THỰC TẾ
            </div>

            <h2 className="closing-title">
              Sẵn sàng đưa vào chạy thử nghiệm ngay cho{' '}
              <span className="type-editorial-accent">chiến dịch tiếp theo</span>
            </h2>

            <p className="closing-quote">
              “Đây là bản thử nghiệm dựng từ dữ liệu công khai của chiến dịch Đại tiệc cuối năm Kingfoodmart. Khi đồng hành cùng team, hệ thống này sẽ đóng vai trò một{' '}
              <strong style={{ color: 'var(--fg)', fontStyle: 'normal' }}>
                trạm tăng tốc độc lập
              </strong>
              : không làm thay đổi quy trình hiện tại của các brand, nhưng giúp nhân bản nhanh các biến thể video để team liên tục chạy test và tối ưu doanh thu thực tế.”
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
                    <span>Mở Portfolio chính</span>
                    <span aria-hidden="true">Mở Portfolio chính</span>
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
                    <span>Xem CV &amp; Liên hệ</span>
                    <span aria-hidden="true">Xem CV &amp; Liên hệ</span>
                  </span>
                </span>
                <span className="btn-roll__icon" aria-hidden="true">↗</span>
              </a>
            </div>

            <div className="closing-footnote">
              <span className="type-mono-tag">KINGFOODMART CAMPAIGN ENGINE · DEMO BY THUY VU</span>
              <button
                type="button"
                id="copy-email-btn"
                className="copy-email-btn"
                onClick={handleCopyEmail}
              >
                <span id="copy-email-label">
                  {copiedEmail
                    ? '✓ Đã sao chép: mizu2711@gmail.com'
                    : 'Sao chép email: mizu2711@gmail.com'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
