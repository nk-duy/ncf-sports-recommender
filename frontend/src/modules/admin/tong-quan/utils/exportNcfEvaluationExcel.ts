import { notifications } from '@mantine/notifications';
import type { EvaluationMetricsData } from '../types';

export const NCF_EVALUATION_EXCEL_FILENAME = 'Bao_Cao_Thuc_Nghiem_NCF_KADY_Sports.xlsx';

// --- Style IDs in xl/styles.xml ---
const STYLE_NORMAL = 0;
const STYLE_TITLE = 1;
const STYLE_META = 2;
const STYLE_SECTION = 3;
const STYLE_TH = 4;
const STYLE_TD_LEFT = 5;
const STYLE_TD_CENTER = 6;
const STYLE_TD_BOLD_LEFT = 7;
const STYLE_NUM_DEC4 = 8;
const STYLE_NUM_DEC2 = 9;
const STYLE_NUM_INT = 10;
const STYLE_BEST_LEFT = 11;
const STYLE_BEST_DEC4 = 12;
const STYLE_BEST_DEC2 = 13;
const STYLE_BEST_CENTER = 14;

interface SheetCell {
  value: string | number | null | undefined;
  style?: number;
}

interface SheetRow {
  cells: SheetCell[];
  height?: number;
}

interface MergeRange {
  startCol: number; // 0-based
  startRow: number; // 1-based
  endCol: number; // 0-based
  endRow: number; // 1-based
}

interface SheetDefinition {
  name: string;
  colWidths: number[];
  rows: SheetRow[];
  merges?: MergeRange[];
}

function escapeXml(raw: string): string {
  // Remove XML 1.0 illegal control characters while preserving tab/newline/CR
  const sanitized = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return sanitized
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(colIndex: number): string {
  let idx = colIndex;
  let letters = '';
  while (idx >= 0) {
    letters = String.fromCharCode((idx % 26) + 65) + letters;
    idx = Math.floor(idx / 26) - 1;
  }
  return letters;
}

function buildWorksheetXml(sheet: SheetDefinition): string {
  const colsXml = sheet.colWidths
    .map(
      (width, i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`
    )
    .join('');

  const rowsXml = sheet.rows
    .map((row, rowIdx) => {
      const rNum = rowIdx + 1;
      const htAttr = row.height ? ` ht="${row.height}" customHeight="1"` : '';
      const cellsXml = row.cells
        .map((cell, colIdx) => {
          const ref = `${colIndexToLetter(colIdx)}${rNum}`;
          const sAttr = cell.style !== undefined ? ` s="${cell.style}"` : '';

          if (cell.value === null || cell.value === undefined || cell.value === '') {
            return `<c r="${ref}"${sAttr}/>`;
          }

          if (typeof cell.value === 'number' && Number.isFinite(cell.value)) {
            return `<c r="${ref}" t="n"${sAttr}><v>${cell.value}</v></c>`;
          }

          const strVal = String(cell.value);
          const preserveSpace = /^\s|\s$/.test(strVal) ? ' xml:space="preserve"' : '';
          return `<c r="${ref}" t="inlineStr"${sAttr}><is><t${preserveSpace}>${escapeXml(
            strVal
          )}</t></is></c>`;
        })
        .join('');

      return `<row r="${rNum}"${htAttr}>${cellsXml}</row>`;
    })
    .join('');

  const mergesXml =
    sheet.merges && sheet.merges.length > 0
      ? `<mergeCells count="${sheet.merges.length}">${sheet.merges
          .map(
            (m) =>
              `<mergeCell ref="${colIndexToLetter(m.startCol)}${m.startRow}:${colIndexToLetter(
                m.endCol
              )}${m.endRow}"/>`
          )
          .join('')}</mergeCells>`
      : '';

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    `<cols>${colsXml}</cols>`,
    `<sheetData>${rowsXml}</sheetData>`,
    mergesXml,
    '</worksheet>',
  ].join('');
}

function buildStylesXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<numFmts count="3">',
    '<numFmt numFmtId="164" formatCode="0.0000"/>',
    '<numFmt numFmtId="165" formatCode="0.00"/>',
    '<numFmt numFmtId="166" formatCode="#,##0"/>',
    '</numFmts>',
    '<fonts count="6">',
    '<font><sz val="10"/><color rgb="FF0F172A"/><name val="Segoe UI"/></font>',
    '<font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>',
    '<font><i/><sz val="10"/><color rgb="FF475569"/><name val="Segoe UI"/></font>',
    '<font><b/><sz val="11"/><color rgb="FF1E40AF"/><name val="Segoe UI"/></font>',
    '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>',
    '<font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Segoe UI"/></font>',
    '</fonts>',
    '<fills count="6">',
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/><bgColor indexed="64"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/><bgColor indexed="64"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/><bgColor indexed="64"/></patternFill></fill>',
    '</fills>',
    '<borders count="2">',
    '<border><left/><right/><top/><bottom/><diagonal/></border>',
    '<border>',
    '<left style="thin"><color rgb="FFCBD5E1"/></left>',
    '<right style="thin"><color rgb="FFCBD5E1"/></right>',
    '<top style="thin"><color rgb="FFCBD5E1"/></top>',
    '<bottom style="thin"><color rgb="FFCBD5E1"/></bottom>',
    '<diagonal/>',
    '</border>',
    '</borders>',
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
    '<cellXfs count="15">',
    // 0: STYLE_NORMAL
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    // 1: STYLE_TITLE
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 2: STYLE_META
    '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 3: STYLE_SECTION
    '<xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    // 4: STYLE_TH
    '<xf numFmtId="0" fontId="4" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 5: STYLE_TD_LEFT
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
    // 6: STYLE_TD_CENTER
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 7: STYLE_TD_BOLD_LEFT
    '<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
    // 8: STYLE_NUM_DEC4
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    // 9: STYLE_NUM_DEC2
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    // 10: STYLE_NUM_INT
    '<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    // 11: STYLE_BEST_LEFT
    '<xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
    // 12: STYLE_BEST_DEC4
    '<xf numFmtId="164" fontId="3" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    // 13: STYLE_BEST_DEC2
    '<xf numFmtId="165" fontId="3" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    // 14: STYLE_BEST_CENTER
    '<xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '</cellXfs>',
    '</styleSheet>',
  ].join('');
}

function buildContentTypesXml(sheetCount: number): string {
  const sheetOverrides = Array.from({ length: sheetCount }, (_, i) => {
    const idx = i + 1;
    return `<Override PartName="/xl/worksheets/sheet${idx}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  }).join('');

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    sheetOverrides,
    '</Types>',
  ].join('');
}

function buildRootRelsXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
    '</Relationships>',
  ].join('');
}

function buildWorkbookXml(sheetNames: string[]): string {
  const sheetsXml = sheetNames
    .map(
      (name, idx) =>
        `<sheet name="${escapeXml(name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
    )
    .join('');

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
    `<sheets>${sheetsXml}</sheets>`,
    '</workbook>',
  ].join('');
}

function buildWorkbookRelsXml(sheetCount: number): string {
  const sheetRels = Array.from({ length: sheetCount }, (_, i) => {
    const idx = i + 1;
    return `<Relationship Id="rId${idx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx}.xml"/>`;
  }).join('');

  const stylesRel = `<Relationship Id="rId${sheetCount + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    sheetRels,
    stylesRel,
    '</Relationships>',
  ].join('');
}

// --- Minimal ZIP STORE (method 0) archiver for OOXML (.xlsx) ---
const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

function createZipArchive(entries: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const now = new Date();
  const { dosTime, dosDate } = getDosDateTime(now);

  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = computeCrc32(dataBytes);

    // Local File Header (30 bytes + name length)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(localHeader.buffer);
    ldv.setUint32(0, 0x04034b50, true); // signature
    ldv.setUint16(4, 20, true); // version needed
    ldv.setUint16(6, 0x0800, true); // UTF-8 flag
    ldv.setUint16(8, 0, true); // compression: STORE
    ldv.setUint16(10, dosTime, true);
    ldv.setUint16(12, dosDate, true);
    ldv.setUint32(14, crc, true);
    ldv.setUint32(18, dataBytes.length, true); // compressed size
    ldv.setUint32(22, dataBytes.length, true); // uncompressed size
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true); // extra field length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + name length)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(centralHeader.buffer);
    cdv.setUint32(0, 0x02014b50, true); // signature
    cdv.setUint16(4, 20, true); // version made by
    cdv.setUint16(6, 20, true); // version needed
    cdv.setUint16(8, 0x0800, true); // UTF-8 flag
    cdv.setUint16(10, 0, true); // compression: STORE
    cdv.setUint16(12, dosTime, true);
    cdv.setUint16(14, dosDate, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, dataBytes.length, true);
    cdv.setUint32(24, dataBytes.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true); // extra length
    cdv.setUint16(32, 0, true); // comment length
    cdv.setUint16(34, 0, true); // disk number start
    cdv.setUint16(36, 0, true); // internal attrs
    cdv.setUint32(38, 0, true); // external attrs
    cdv.setUint32(42, offset, true); // relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralDirSize = centralParts.reduce((sum, part) => sum + part.length, 0);

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const edv = new DataView(eocd.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, entries.length, true);
  edv.setUint16(10, entries.length, true);
  edv.setUint32(12, centralDirSize, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  const totalSize = offset + centralDirSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;

  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);

  return output;
}

/**
 * Tạo mảng byte của file .xlsx gồm 3 sheet tương ứng 3 tab trong Modal Đánh giá NCF:
 * 1. Sieu_tham_so
 * 2. Lich_su_huan_luyen
 * 3. Doi_sanh_mo_hinh
 */
export function buildNcfEvaluationXlsxBytes(metricsData: EvaluationMetricsData): Uint8Array {
  const dataset = metricsData.dataset_summary;
  const hyperparams = metricsData.hyperparameters;
  const evalMetrics = metricsData.evaluation_metrics;
  const epochHistory = metricsData.epoch_history ?? [];
  const benchmarkComparison = metricsData.benchmark_comparison ?? [];

  const exportTimeStr = new Date().toLocaleString('vi-VN');
  const trainedAtStr = metricsData.trained_at || 'Chưa ghi nhận';
  const trainingDurationStr =
    typeof metricsData.total_training_time_sec === 'number'
      ? `${metricsData.total_training_time_sec} giây`
      : 'Chưa ghi nhận';

  // ==================== SHEET 1: Sieu_tham_so ====================
  const sheet1Rows: SheetRow[] = [];
  const sheet1Merges: MergeRange[] = [];

  const addSheet1Banner = (text: string, style: number, height: number) => {
    const rowNum = sheet1Rows.length + 1;
    sheet1Rows.push({
      height,
      cells: [
        { value: text, style },
        { value: '', style },
        { value: '', style },
        { value: '', style },
      ],
    });
    sheet1Merges.push({ startCol: 0, startRow: rowNum, endCol: 3, endRow: rowNum });
  };

  addSheet1Banner(
    'BÁO CÁO THỰC NGHIỆM & ĐÁNH GIÁ MÔ HÌNH NEURAL COLLABORATIVE FILTERING (NCF) - KADY SPORTS',
    STYLE_TITLE,
    30
  );
  addSheet1Banner(
    `Huấn luyện lúc: ${trainedAtStr} | Tổng thời gian huấn luyện: ${trainingDurationStr} | Xuất báo cáo lúc: ${exportTimeStr}`,
    STYLE_META,
    22
  );
  sheet1Rows.push({ height: 10, cells: [{ value: '', style: STYLE_NORMAL }] });

  // Section 1.1: Hyperparameters
  addSheet1Banner('1. CẤU HÌNH SIÊU THAM SỐ & KHÔNG GIAN VECTOR ẨN (HYPERPARAMETERS)', STYLE_SECTION, 24);
  sheet1Rows.push({
    height: 24,
    cells: [
      { value: 'STT', style: STYLE_TH },
      { value: 'Siêu tham số / Cấu hình', style: STYLE_TH },
      { value: 'Giá trị', style: STYLE_TH },
      { value: 'Chi tiết & Ý nghĩa kỹ thuật', style: STYLE_TH },
    ],
  });

  const embeddingGmf = hyperparams?.embedding_dim_gmf ?? 16;
  const embeddingMlp = hyperparams?.embedding_dim_mlp ?? 16;
  const totalEmbedding = hyperparams?.total_embedding_dim ?? embeddingGmf + embeddingMlp;
  const mlpLayersStr = hyperparams?.mlp_layers ? `[${hyperparams.mlp_layers.join(', ')}]` : '[32, 16, 8]';
  const negRatio = hyperparams?.negative_sampling_ratio ?? '1:4';
  const testNegatives = hyperparams?.test_negatives ?? 99;
  const optimizer = hyperparams?.optimizer ?? 'Adam';
  const lossFn = hyperparams?.loss_function ?? 'Binary Cross-Entropy (BCELoss)';
  const epochs = hyperparams?.epochs ?? epochHistory.length;
  const batchSize = hyperparams?.batch_size ?? 128;
  const latencyMs = evalMetrics?.inference_latency_ms ?? hyperparams?.inference_latency_ms ?? 0;

  const hyperparamRows: Array<[string, string | number, number, string]> = [
    [
      'Embedding Dim (Tổng chiều ẩn)',
      totalEmbedding,
      STYLE_NUM_INT,
      `${embeddingGmf}D GMF + ${embeddingMlp}D MLP (kết hợp nhánh tuyến tính và phi tuyến)`,
    ],
    ['Embedding Dim (Nhánh GMF)', embeddingGmf, STYLE_NUM_INT, 'Số chiều vector ẩn nhánh Generalized Matrix Factorization'],
    ['Embedding Dim (Nhánh MLP)', embeddingMlp, STYLE_NUM_INT, 'Số chiều vector ẩn nhánh Multi-Layer Perceptron'],
    ['Tầng ẩn MLP (MLP Layers)', mlpLayersStr, STYLE_TD_CENTER, 'Kiến trúc tháp 3 lớp ẩn phi tuyến với hàm kích hoạt ReLU'],
    ['Tỷ lệ Negative Sampling (Train)', negRatio, STYLE_TD_CENTER, 'Số mẫu âm lấy ngẫu nhiên trên mỗi cặp tương tác dương khi huấn luyện'],
    ['Số mẫu âm kiểm thử (Test Negatives)', testNegatives, STYLE_NUM_INT, `Đánh giá Leave-One-Out: 1 mẫu dương + ${testNegatives} mẫu âm`],
    ['Thuật toán tối ưu (Optimizer)', optimizer, STYLE_TD_CENTER, 'Cập nhật trọng số mạng nơ-ron bằng gradient thích nghi'],
    ['Hàm mất mát (Loss Function)', lossFn, STYLE_TD_CENTER, 'Tối ưu xác suất nhị phân tương tác (0/1) với đầu ra Sigmoid'],
    ['Số chu kỳ huấn luyện (Epochs)', epochs, STYLE_NUM_INT, 'Tổng số vòng duyệt toàn bộ tập mẫu huấn luyện'],
    ['Kích thước lô (Batch Size)', batchSize, STYLE_NUM_INT, 'Số mẫu xử lý song song trong một bước cập nhật gradient'],
    ['Độ trễ suy luận (Inference Latency - ms)', latencyMs, STYLE_NUM_DEC2, 'Thời gian suy luận gợi ý trung bình (Real-time < 50ms)'],
  ];

  if (typeof hyperparams?.random_seed === 'number') {
    hyperparamRows.push([
      'Random Seed',
      hyperparams.random_seed,
      STYLE_NUM_INT,
      'Cố định hạt giống ngẫu nhiên đảm bảo tính tái lập thực nghiệm',
    ]);
  }

  hyperparamRows.forEach(([label, val, valStyle, desc], idx) => {
    sheet1Rows.push({
      height: 22,
      cells: [
        { value: idx + 1, style: STYLE_NUM_INT },
        { value: label, style: STYLE_TD_BOLD_LEFT },
        { value: val, style: valStyle },
        { value: desc, style: STYLE_TD_LEFT },
      ],
    });
  });

  sheet1Rows.push({ height: 10, cells: [{ value: '', style: STYLE_NORMAL }] });

  // Section 1.2: Dataset Space
  addSheet1Banner('2. KHÔNG GIAN DỮ LIỆU & GIAO THỨC KIỂM THỬ (DATASET SPACE)', STYLE_SECTION, 24);
  sheet1Rows.push({
    height: 24,
    cells: [
      { value: 'STT', style: STYLE_TH },
      { value: 'Chỉ tiêu không gian dữ liệu', style: STYLE_TH },
      { value: 'Giá trị', style: STYLE_TH },
      { value: 'Diễn giải', style: STYLE_TH },
    ],
  });

  const numUsers = dataset?.num_users ?? 0;
  const numItems = dataset?.num_items ?? 0;
  const positivePairs = dataset?.positive_pairs ?? dataset?.total_interactions ?? 0;
  const totalInteractions = dataset?.total_interactions ?? 0;
  const trainSamples = dataset?.train_samples ?? 0;
  const testInstances = dataset?.test_instances ?? 0;
  const sparsityPercent = dataset?.sparsity_percent ?? 0;
  const evalProtocol =
    evalMetrics?.evaluation_protocol ??
    `Leave-One-Out Test: ${testInstances} Users (1 Pos + ${testNegatives} Negs)`;

  const datasetRows: Array<[string, string | number, number, string]> = [
    [
      'Không gian ma trận (Users × Items)',
      `${numUsers} Users × ${numItems} Items`,
      STYLE_TD_CENTER,
      `Tổng kích thước không gian tương tác: ${(numUsers * numItems).toLocaleString('vi-VN')} cặp`,
    ],
    ['Số người dùng (Users)', numUsers, STYLE_NUM_INT, 'Tập người dùng có lịch sử tương tác đưa vào ma trận NCF'],
    ['Số sản phẩm (Items)', numItems, STYLE_NUM_INT, 'Tập sản phẩm thể thao KADY Sports trong không gian gợi ý'],
    ['Cặp tương tác dương duy nhất (Positive Pairs)', positivePairs, STYLE_NUM_INT, 'Số cặp (User, Item) dương duy nhất trong ma trận'],
    ['Tổng bản ghi tương tác (Total Interactions)', totalInteractions, STYLE_NUM_INT, 'Tổng lượt tương tác thu thập từ hệ thống (view, cart, purchase...)'],
    ['Mẫu học sau Negative Sampling (Train Samples)', trainSamples, STYLE_NUM_INT, `Tập mẫu huấn luyện gồm mẫu dương + mẫu âm tỷ lệ ${negRatio}`],
    ['Độ thưa dữ liệu (Sparsity %)', sparsityPercent, STYLE_NUM_DEC2, 'Tỷ lệ phần trăm ô trống trong ma trận tương tác User × Item'],
    [
      'Tập kiểm thử Leave-One-Out (Test Instances)',
      testInstances,
      STYLE_NUM_INT,
      `Leave-One-Out trên ${testInstances} Users (mỗi user đánh giá 1 Positive + ${testNegatives} Negatives)`,
    ],
    ['Giao thức đánh giá (Evaluation Protocol)', evalProtocol, STYLE_TD_CENTER, 'Chuẩn đánh giá xếp hạng Top-K phổ biến cho bài toán NCF'],
  ];

  datasetRows.forEach(([label, val, valStyle, desc], idx) => {
    sheet1Rows.push({
      height: 22,
      cells: [
        { value: idx + 1, style: STYLE_NUM_INT },
        { value: label, style: STYLE_TD_BOLD_LEFT },
        { value: val, style: valStyle },
        { value: desc, style: STYLE_TD_LEFT },
      ],
    });
  });

  sheet1Rows.push({ height: 10, cells: [{ value: '', style: STYLE_NORMAL }] });

  // Section 1.3: Final Evaluation Metrics Summary
  addSheet1Banner('3. TỔNG HỢP CHỈ SỐ ĐÁNH GIÁ CUỐI CÙNG (FINAL EVALUATION METRICS)', STYLE_SECTION, 24);
  sheet1Rows.push({
    height: 24,
    cells: [
      { value: 'STT', style: STYLE_TH },
      { value: 'Chỉ số đánh giá', style: STYLE_TH },
      { value: 'Giá trị đạt được', style: STYLE_TH },
      { value: 'Ý nghĩa đo lường', style: STYLE_TH },
    ],
  });

  const evalSummaryRows: Array<[string, number, number, string]> = [];
  if (evalMetrics) {
    evalSummaryRows.push(
      ['Final BCE Loss', evalMetrics.final_bce_loss, STYLE_NUM_DEC4, 'Giá trị hàm mất mát Binary Cross-Entropy ở Epoch cuối (càng thấp càng tốt)'],
      ['Hit Ratio @ 8 (HR@8 - %)', evalMetrics.hr_at_8, STYLE_NUM_DEC2, 'Tỷ lệ sản phẩm mục tiêu xuất hiện trong Top-8 gợi ý (Hybrid NCF)'],
      ['NDCG @ 8', evalMetrics.ndcg_at_8, STYLE_NUM_DEC4, 'Chất lượng xếp hạng có trọng số vị trí trong Top-8 (Hybrid NCF)'],
      ['Hit Ratio @ 10 (HR@10 - %)', evalMetrics.hr_at_10, STYLE_NUM_DEC2, 'Tỷ lệ sản phẩm mục tiêu xuất hiện trong Top-10 gợi ý (Hybrid NCF)'],
      ['NDCG @ 10', evalMetrics.ndcg_at_10, STYLE_NUM_DEC4, 'Chất lượng xếp hạng có trọng số vị trí trong Top-10 (Hybrid NCF)']
    );
    if (typeof evalMetrics.pure_ncf_hr_at_8 === 'number') {
      evalSummaryRows.push([
        'Pure NCF HR@8 (%)',
        evalMetrics.pure_ncf_hr_at_8,
        STYLE_NUM_DEC2,
        'Hit Ratio @ 8 thuần mạng nơ-ron NeuMF (chưa pha trộn content/hybrid)',
      ]);
    }
    if (typeof evalMetrics.pure_ncf_ndcg_at_8 === 'number') {
      evalSummaryRows.push([
        'Pure NCF NDCG@8',
        evalMetrics.pure_ncf_ndcg_at_8,
        STYLE_NUM_DEC4,
        'NDCG @ 8 thuần mạng nơ-ron NeuMF',
      ]);
    }
    if (typeof evalMetrics.pure_ncf_hr_at_10 === 'number') {
      evalSummaryRows.push([
        'Pure NCF HR@10 (%)',
        evalMetrics.pure_ncf_hr_at_10,
        STYLE_NUM_DEC2,
        'Hit Ratio @ 10 thuần mạng nơ-ron NeuMF',
      ]);
    }
    if (typeof evalMetrics.pure_ncf_ndcg_at_10 === 'number') {
      evalSummaryRows.push([
        'Pure NCF NDCG@10',
        evalMetrics.pure_ncf_ndcg_at_10,
        STYLE_NUM_DEC4,
        'NDCG @ 10 thuần mạng nơ-ron NeuMF',
      ]);
    }
  }

  evalSummaryRows.forEach(([label, val, valStyle, desc], idx) => {
    sheet1Rows.push({
      height: 22,
      cells: [
        { value: idx + 1, style: STYLE_NUM_INT },
        { value: label, style: STYLE_TD_BOLD_LEFT },
        { value: val, style: valStyle },
        { value: desc, style: STYLE_TD_LEFT },
      ],
    });
  });

  // ==================== SHEET 2: Lich_su_huan_luyen ====================
  const sheet2Rows: SheetRow[] = [];
  const sheet2Merges: MergeRange[] = [];

  const hasPureColumns = epochHistory.some(
    (ep) => typeof ep.pure_hr_at_8 === 'number' || typeof ep.pure_ndcg_at_8 === 'number'
  );
  const sheet2ColCount = hasPureColumns ? 8 : 6;
  const sheet2LastCol = sheet2ColCount - 1;

  const padCells = (text: string, style: number, count: number): SheetCell[] =>
    Array.from({ length: count }, (_, idx) => ({ value: idx === 0 ? text : '', style }));

  sheet2Rows.push({
    height: 28,
    cells: padCells(
      'LỊCH SỬ HUẤN LUYỆN MÔ HÌNH NCF QUA TỪNG EPOCH (DỮ LIỆU VẼ BIỂU ĐỒ)',
      STYLE_TITLE,
      sheet2ColCount
    ),
  });
  sheet2Merges.push({ startCol: 0, startRow: 1, endCol: sheet2LastCol, endRow: 1 });

  const lastEpoch = epochHistory.length > 0 ? epochHistory[epochHistory.length - 1] : null;
  sheet2Rows.push({
    height: 22,
    cells: padCells(
      `Tổng số Epoch: ${epochHistory.length} | BCE Loss cuối: ${
        lastEpoch ? lastEpoch.bce_loss.toFixed(4) : 'N/A'
      } | HR@8 cuối: ${lastEpoch ? `${lastEpoch.hr_at_8}%` : 'N/A'} | NDCG@8 cuối: ${
        lastEpoch ? lastEpoch.ndcg_at_8.toFixed(4) : 'N/A'
      }`,
      STYLE_META,
      sheet2ColCount
    ),
  });
  sheet2Merges.push({ startCol: 0, startRow: 2, endCol: sheet2LastCol, endRow: 2 });

  sheet2Rows.push({ height: 10, cells: [{ value: '', style: STYLE_NORMAL }] });

  const epochHeaders: SheetCell[] = [
    { value: 'Epoch', style: STYLE_TH },
    { value: 'BCE Loss', style: STYLE_TH },
    { value: 'HR@8 (%)', style: STYLE_TH },
    { value: 'NDCG@8', style: STYLE_TH },
    { value: 'HR@10 (%)', style: STYLE_TH },
    { value: 'NDCG@10', style: STYLE_TH },
  ];
  if (hasPureColumns) {
    epochHeaders.push(
      { value: 'Pure NCF HR@8 (%)', style: STYLE_TH },
      { value: 'Pure NCF NDCG@8', style: STYLE_TH }
    );
  }
  sheet2Rows.push({ height: 26, cells: epochHeaders });

  epochHistory.forEach((point) => {
    const rowCells: SheetCell[] = [
      { value: point.epoch, style: STYLE_NUM_INT },
      { value: point.bce_loss, style: STYLE_NUM_DEC4 },
      { value: point.hr_at_8, style: STYLE_NUM_DEC2 },
      { value: point.ndcg_at_8, style: STYLE_NUM_DEC4 },
      {
        value: typeof point.hr_at_10 === 'number' ? point.hr_at_10 : null,
        style: STYLE_NUM_DEC2,
      },
      {
        value: typeof point.ndcg_at_10 === 'number' ? point.ndcg_at_10 : null,
        style: STYLE_NUM_DEC4,
      },
    ];
    if (hasPureColumns) {
      rowCells.push(
        {
          value: typeof point.pure_hr_at_8 === 'number' ? point.pure_hr_at_8 : null,
          style: STYLE_NUM_DEC2,
        },
        {
          value: typeof point.pure_ndcg_at_8 === 'number' ? point.pure_ndcg_at_8 : null,
          style: STYLE_NUM_DEC4,
        }
      );
    }
    sheet2Rows.push({ height: 21, cells: rowCells });
  });

  // ==================== SHEET 3: Doi_sanh_mo_hinh ====================
  const sheet3Rows: SheetRow[] = [];
  const sheet3Merges: MergeRange[] = [];
  const sheet3ColCount = 11;
  const sheet3LastCol = sheet3ColCount - 1;

  sheet3Rows.push({
    height: 28,
    cells: padCells(
      'BẢNG ĐỐI SÁNH KẾT QUẢ THỰC NGHIỆM GIỮA CÁC MÔ HÌNH GỢI Ý (BENCHMARK COMPARISON)',
      STYLE_TITLE,
      sheet3ColCount
    ),
  });
  sheet3Merges.push({ startCol: 0, startRow: 1, endCol: sheet3LastCol, endRow: 1 });

  sheet3Rows.push({
    height: 22,
    cells: padCells(
      `Giao thức kiểm thử: ${evalProtocol} | Số mô hình đối sánh: ${benchmarkComparison.length}`,
      STYLE_META,
      sheet3ColCount
    ),
  });
  sheet3Merges.push({ startCol: 0, startRow: 2, endCol: sheet3LastCol, endRow: 2 });

  sheet3Rows.push({ height: 10, cells: [{ value: '', style: STYLE_NORMAL }] });

  sheet3Rows.push({
    height: 28,
    cells: [
      { value: 'STT', style: STYLE_TH },
      { value: 'Phương pháp', style: STYLE_TH },
      { value: 'Tên mô hình', style: STYLE_TH },
      { value: 'Bản chất Kiến trúc học máy', style: STYLE_TH },
      { value: 'BCE Loss', style: STYLE_TH },
      { value: 'HR@8 (%)', style: STYLE_TH },
      { value: 'NDCG@8', style: STYLE_TH },
      { value: 'HR@10 (%)', style: STYLE_TH },
      { value: 'NDCG@10', style: STYLE_TH },
      { value: 'Độ trễ (ms)', style: STYLE_TH },
      { value: 'Đánh giá & Kết luận', style: STYLE_TH },
    ],
  });

  benchmarkComparison.forEach((row, idx) => {
    const isBest = Boolean(row.is_best || row.method.includes('NeuMF'));
    const displayName =
      row.method === 'Popularity' ||
      row.name?.includes('Non-personalized') ||
      row.name?.includes('Phổ biến')
        ? 'Gợi ý theo Độ phổ biến (Popularity)'
        : row.name || row.method;

    const conclusion = isBest ? 'Tối ưu hóa toàn diện (Đề xuất)' : 'Mô hình Baseline';

    sheet3Rows.push({
      height: 26,
      cells: [
        { value: idx + 1, style: isBest ? STYLE_BEST_CENTER : STYLE_NUM_INT },
        { value: row.method, style: isBest ? STYLE_BEST_LEFT : STYLE_TD_BOLD_LEFT },
        { value: displayName, style: isBest ? STYLE_BEST_LEFT : STYLE_TD_LEFT },
        { value: row.description, style: isBest ? STYLE_BEST_LEFT : STYLE_TD_LEFT },
        { value: row.bce_loss, style: isBest ? STYLE_BEST_DEC4 : STYLE_NUM_DEC4 },
        { value: row.hr_at_8, style: isBest ? STYLE_BEST_DEC2 : STYLE_NUM_DEC2 },
        { value: row.ndcg_at_8, style: isBest ? STYLE_BEST_DEC4 : STYLE_NUM_DEC4 },
        {
          value: typeof row.hr_at_10 === 'number' ? row.hr_at_10 : null,
          style: isBest ? STYLE_BEST_DEC2 : STYLE_NUM_DEC2,
        },
        {
          value: typeof row.ndcg_at_10 === 'number' ? row.ndcg_at_10 : null,
          style: isBest ? STYLE_BEST_DEC4 : STYLE_NUM_DEC4,
        },
        {
          value: typeof row.latency_ms === 'number' ? row.latency_ms : null,
          style: isBest ? STYLE_BEST_DEC2 : STYLE_NUM_DEC2,
        },
        { value: conclusion, style: isBest ? STYLE_BEST_CENTER : STYLE_TD_CENTER },
      ],
    });
  });

  const sheets: SheetDefinition[] = [
    {
      name: 'Sieu_tham_so',
      colWidths: [8, 38, 30, 58],
      rows: sheet1Rows,
      merges: sheet1Merges,
    },
    {
      name: 'Lich_su_huan_luyen',
      colWidths: hasPureColumns ? [10, 14, 14, 14, 14, 14, 20, 18] : [10, 14, 14, 14, 14, 14],
      rows: sheet2Rows,
      merges: sheet2Merges,
    },
    {
      name: 'Doi_sanh_mo_hinh',
      colWidths: [7, 20, 34, 48, 12, 12, 12, 12, 12, 13, 30],
      rows: sheet3Rows,
      merges: sheet3Merges,
    },
  ];

  const entries: Array<{ name: string; content: string }> = [
    { name: '[Content_Types].xml', content: buildContentTypesXml(sheets.length) },
    { name: '_rels/.rels', content: buildRootRelsXml() },
    { name: 'xl/workbook.xml', content: buildWorkbookXml(sheets.map((s) => s.name)) },
    { name: 'xl/_rels/workbook.xml.rels', content: buildWorkbookRelsXml(sheets.length) },
    { name: 'xl/styles.xml', content: buildStylesXml() },
    ...sheets.map((sheet, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      content: buildWorksheetXml(sheet),
    })),
  ];

  return createZipArchive(entries);
}

/**
 * Xuất báo cáo thực nghiệm & đánh giá mô hình NCF ra file Excel (.xlsx) gồm 3 sheet:
 * - Sieu_tham_so
 * - Lich_su_huan_luyen
 * - Doi_sanh_mo_hinh
 */
export function exportNcfEvaluationExcel(metricsData: EvaluationMetricsData | null): void {
  if (!metricsData?.evaluation_metrics?.evaluation_protocol || !metricsData.epoch_history?.length) {
    notifications.show({
      title: 'Chưa có dữ liệu thực nghiệm NCF',
      message: 'Hãy chạy lại huấn luyện NCF để có kết quả theo quy trình đánh giá hiện tại.',
      color: 'orange',
    });
    return;
  }

  const xlsxBytes = buildNcfEvaluationXlsxBytes(metricsData);
  const arrayBuffer = xlsxBytes.buffer.slice(
    xlsxBytes.byteOffset,
    xlsxBytes.byteOffset + xlsxBytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', NCF_EVALUATION_EXCEL_FILENAME);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  notifications.show({
    title: 'Xuất báo cáo thực nghiệm NCF thành công',
    message: `Đã tải xuống tệp ${NCF_EVALUATION_EXCEL_FILENAME} (3 sheet: Siêu tham số, Lịch sử huấn luyện, Đối sánh mô hình).`,
    color: 'teal',
  });
}

