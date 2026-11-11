import PizZip from 'pizzip';

/**
 * Standart shartnoma shabloni (.docx) ni dasturiy yaratadi.
 * Kompaniya o'z shablonini `STORAGE_DIR/templates/<companyId>.docx` ga joylashi mumkin —
 * unda shu yerdagi teglar ({number}, {clientName}, {#schedule}...{/schedule}) ishlatiladi.
 */

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function p(text: string, opts: { bold?: boolean; center?: boolean; size?: number } = {}) {
  const pPr = opts.center ? '<w:pPr><w:jc w:val="center"/></w:pPr>' : '';
  const rPr = `<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>${
    opts.bold ? '<w:b/>' : ''
  }<w:sz w:val="${opts.size ?? 24}"/></w:rPr>`;
  return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
}

function cell(text: string, bold = false, width = 3000) {
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${p(text, { bold })}</w:tc>`;
}

function scheduleTable() {
  const border = (n: string) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`;
  const borders = `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map(border)
    .join('')}</w:tblBorders>`;
  const header = `<w:tr>${cell('№', true, 1200)}${cell("To'lov sanasi", true)}${cell('Summa', true)}</w:tr>`;
  // Qator takrorlanadi: {#schedule} birinchi katakda, {/schedule} oxirgisida
  const row = `<w:tr>${cell('{#schedule}{no}', false, 1200)}${cell('{dueDate}')}${cell('{amount}{/schedule}')}</w:tr>`;
  const total = `<w:tr>${cell('', true, 1200)}${cell('Jami', true)}${cell('{totalAmount} {currency}', true)}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="7200" w:type="dxa"/>${borders}</w:tblPr>${header}${row}${total}</w:tbl>`;
}

export function buildDefaultTemplate(): Buffer {
  const body = [
    p('XONADON OLDI-SOTDI (BO‘LIB TO‘LASH) SHARTNOMASI № {number}', { bold: true, center: true, size: 28 }),
    p('{city}                                                                      {date}'),
    p(''),
    p(
      '«{companyName}» MChJ (STIR: {companyInn}), keyingi o‘rinlarda «Sotuvchi» deb ataladi, direktor {directorName} nomidan, bir tomondan, ' +
        'va fuqaro {clientName} (pasport: {passport}, JSHSHIR: {pinfl}, manzil: {clientAddress}, tel: {clientPhone}), ' +
        'keyingi o‘rinlarda «Xaridor» deb ataladi, ikkinchi tomondan, quyidagilar haqida ushbu shartnomani tuzdilar:',
    ),
    p('1. SHARTNOMA PREDMETI', { bold: true }),
    p(
      '1.1. Sotuvchi Xaridorga «{projectName}» turar-joy majmuasi, {blockName}-blok, {entrance}-podyezd, {floor}-qavatda joylashgan ' +
        '№{apartmentNumber} {rooms} xonali, umumiy maydoni {area} m² bo‘lgan xonadonni sotadi, Xaridor esa uni qabul qilib, haqini to‘laydi.',
    ),
    p('2. NARX VA TO‘LOV TARTIBI', { bold: true }),
    p('2.1. 1 m² narxi: {pricePerM2} {currency}.'),
    p('2.2. Chegirma: {discount} {currency}.'),
    p('2.3. Shartnomaning umumiy summasi: {totalAmount} {currency}.'),
    p('2.4. Boshlang‘ich to‘lov: {downPayment} {currency}. Bo‘lib to‘lash muddati: {months} oy.'),
    p('2.5. To‘lovlar quyidagi grafik asosida amalga oshiriladi:'),
    scheduleTable(),
    p(''),
    p('3. TOMONLARNING MAJBURIYATLARI', { bold: true }),
    p('3.1. Xaridor to‘lovlarni grafikda ko‘rsatilgan muddatlarda o‘z vaqtida amalga oshiradi.'),
    p('3.2. Sotuvchi to‘liq to‘lov amalga oshirilgandan so‘ng xonadonni dalolatnoma asosida topshiradi.'),
    p(''),
    p('TOMONLARNING IMZOLARI', { bold: true, center: true }),
    p('Sotuvchi: ____________ {directorName}'),
    p('Xaridor:  ____________ {clientName}'),
  ].join('');

  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>` +
    '<w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1418" w:header="708" w:footer="708" w:gutter="0"/>' +
    '</w:sectPr></w:body></w:document>';

  const zip = new PizZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
  );
  zip.file('word/document.xml', documentXml);
  return zip.generate({ type: 'nodebuffer' });
}
