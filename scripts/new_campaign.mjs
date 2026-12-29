#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CAMPAIGNS_DIR = path.join(ROOT_DIR, 'campaigns');
const TEMPLATE_DIR = path.join(CAMPAIGNS_DIR, '_template_campaign');

function formatBrandName(slug) {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const campaignName = args.find((arg) => !arg.startsWith('--'));

  if (!campaignName) {
    console.error('Lỗi: Vui lòng truyền tên chiến dịch.');
    console.error('Cách dùng: npm run new-campaign -- <campaign_name>');
    process.exit(1);
  }

  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(campaignName)) {
    console.error(
      `Lỗi: Tên chiến dịch "${campaignName}" không hợp lệ. Chỉ dùng chữ cái, số, dấu "-" hoặc "_".`
    );
    process.exit(1);
  }

  if (campaignName === '_template_campaign') {
    console.error('Lỗi: Không thể ghi đè thư mục mẫu "_template_campaign".');
    process.exit(1);
  }

  if (!fs.existsSync(TEMPLATE_DIR)) {
    console.error(`Lỗi: Không tìm thấy thư mục mẫu tại ${TEMPLATE_DIR}`);
    process.exit(1);
  }

  const targetDir = path.join(CAMPAIGNS_DIR, campaignName);
  if (fs.existsSync(targetDir)) {
    console.error(
      `Lỗi: Chiến dịch "${campaignName}" đã tồn tại tại ${path.relative(ROOT_DIR, targetDir)}.`
    );
    console.error('Vui lòng chọn tên khác hoặc xóa thư mục cũ trước khi tạo lại.');
    process.exit(1);
  }

  fs.cpSync(TEMPLATE_DIR, targetDir, { recursive: true });

  const configPath = path.join(targetDir, 'campaign.config.json');
  const brandName = formatBrandName(campaignName);

  if (fs.existsSync(configPath)) {
    const raw = fs.readFileSync(configPath, 'utf8');
    const config = JSON.parse(raw);
    config.brandName = brandName;
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
  }

  console.log(`\n✅ Đã tạo chiến dịch mới: campaigns/${campaignName}/`);
  console.log(`   brandName đã cập nhật thành: "${brandName}"`);
  console.log('\nCác bước tiếp theo:');
  console.log(`  1. Thả file media (.mp4, .mov, .webm, .png, .jpg, .jpeg, .webp) vào:`);
  console.log(`     - campaigns/${campaignName}/00_brand_audio/    (logo, vo, bgm, captions.json)`);
  console.log(`     - campaigns/${campaignName}/01_hook/`);
  console.log(`     - campaigns/${campaignName}/02_body/`);
  console.log(`     - campaigns/${campaignName}/03_proof_usecase/`);
  console.log(`     - campaigns/${campaignName}/04_outro_cta/`);
  console.log(`  2. Chỉnh nội dung thương hiệu tại campaigns/${campaignName}/campaign.config.json`);
  console.log(`  3. Chạy render hàng loạt:`);
  console.log(`     npm run render:variants -- ${campaignName} --all\n`);
}

main();
