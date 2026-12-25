import type { Workbook } from 'exceljs';
import { companyLogoUrl, loadCompanyProfile } from './company';

const BRAND_LOGO = '/brand-mark.png';

async function readLogo(url: string) {
  const response = await fetch(url);
  if (!response.ok) return null;
  const blob = await response.blob();
  const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpeg' : null;
  if (!extension) return null;
  const size = await createImageBitmap(blob);
  return { buffer: await blob.arrayBuffer(), extension: extension as 'png' | 'jpeg', ratio: size.width / size.height };
}

/** يضيف شعار الشركة واسمها فوق جدول كل ورقة قبل تنزيل الملف */
export async function brandWorkbook(workbook: Workbook) {
  const profile = await loadCompanyProfile();
  const logo = (profile.hasLogo ? await readLogo(companyLogoUrl(profile.logoVersion)).catch(() => null) : null)
    ?? await readLogo(BRAND_LOGO).catch(() => null);
  const imageId = logo ? workbook.addImage({ buffer: logo.buffer, extension: logo.extension }) : null;
  const rightToLeft = document.documentElement.dir === 'rtl';

  workbook.worksheets.forEach((sheet) => {
    sheet.spliceRows(1, 0, [], [], []);
    sheet.getRow(1).height = 24;
    sheet.getRow(2).height = 24;
    const title = sheet.getCell('B1');
    title.value = profile.companyName;
    title.font = { bold: true, size: 14, color: { argb: 'FF2A4173' } };
    const name = sheet.getCell('B2');
    name.value = sheet.name;
    name.font = { size: 11, color: { argb: 'FF626B80' } };
    sheet.getRow(4).font = { bold: true, color: { argb: 'FF111C35' } };
    if (imageId !== null && logo) {
      const height = 60;
      sheet.addImage(imageId, { tl: { col: 0.15, row: 0.1 }, ext: { width: Math.min(110, Math.round(height * logo.ratio)), height } });
    }
    sheet.views = [{ rightToLeft, state: 'frozen', ySplit: 4 }];
  });
}
