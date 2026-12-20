/**
 * Client-side PDF & CSV statement text extraction.
 *
 * Uses lazy-loaded `pdfjs-dist` so the PDF parser adds 0 KB to the initial app
 * bundle and password-protected bank statements are decrypted entirely inside
 * the user's browser — neither the PDF binary nor its password ever leaves the device.
 */

let pdfjsPromise = null;

const loadPdfJs = async () => {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjsLib, workerMod]) => {
      if (pdfjsLib.GlobalWorkerOptions && workerMod?.default) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
      }
      return pdfjsLib;
    });
  }
  return pdfjsPromise;
};

/**
 * Group pdf.js text content items into visual horizontal lines by Y coordinate
 * (top-to-bottom) and left-to-right X coordinate so multi-column statement tables
 * (including CAMS/KFintech CAS and SBI loan statements whose cells are emitted
 * out of visual order) keep each row's columns cleanly aligned.
 */
export const groupPdfItemsIntoLines = (items = []) => {
  const positioned = [];

  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    if (!item || typeof item.str !== 'string') continue;
    const trimmed = item.str.trim();
    if (!trimmed) continue;
    const hasTransform = Array.isArray(item.transform) && item.transform.length >= 6;
    const x = hasTransform && Number.isFinite(item.transform[4]) ? item.transform[4] : idx;
    const y = hasTransform && Number.isFinite(item.transform[5]) ? item.transform[5] : null;
    positioned.push({ str: trimmed, x, y, idx });
  }

  if (positioned.length === 0) return [];

  if (positioned.every((p) => p.y === null)) {
    return [positioned.map((p) => p.str).join(' ').replace(/\s+/g, ' ').trim()];
  }

  positioned.sort((a, b) => {
    const ay = a.y ?? 0;
    const by = b.y ?? 0;
    if (Math.abs(ay - by) > 3) return by - ay;
    if (a.x !== b.x) return a.x - b.x;
    return a.idx - b.idx;
  });

  const rows = [];
  for (const token of positioned) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && token.y !== null && lastRow.y !== null && Math.abs(token.y - lastRow.y) <= 3) {
      lastRow.tokens.push(token);
    } else {
      rows.push({ y: token.y, tokens: [token] });
    }
  }

  return rows
    .map((row) =>
      row.tokens
        .sort((a, b) => a.x - b.x || a.idx - b.idx)
        .map((t) => t.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);
};

export const extractPdfText = async (fileOrBuffer, password = '') => {
  const pdfjsLib = await loadPdfJs();
  const buffer =
    fileOrBuffer instanceof ArrayBuffer
      ? fileOrBuffer
      : await fileOrBuffer.arrayBuffer();
  const data = new Uint8Array(buffer);

  let doc;
  try {
    const task = pdfjsLib.getDocument({
      data,
      password: password || undefined,
      useSystemFonts: true,
    });
    doc = await task.promise;
  } catch (error) {
    if (error?.name === 'PasswordException') {
      const needsPassword =
        error.code === pdfjsLib.PasswordResponses?.NEED_PASSWORD || error.code === 1;
      const err = new Error(
        needsPassword
          ? 'This PDF is password-protected. Enter the statement password below.'
          : 'Incorrect PDF password. Please check the password and try again.',
        { cause: error }
      );
      err.code = needsPassword ? 'PDF_PASSWORD_REQUIRED' : 'PDF_PASSWORD_INCORRECT';
      throw err;
    }
    throw new Error(error?.message || 'Could not read this PDF file.', { cause: error });
  }

  try {
    const pages = [];
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      const lines = groupPdfItemsIntoLines(content.items);
      pages.push(lines.join('\n'));
    }
    return {
      text: pages.filter(Boolean).join('\n'),
      pageCount: doc.numPages,
    };
  } finally {
    await doc.destroy?.();
  }
};

export const isPdfFile = (file) => {
  if (!file) return false;
  const name = String(file.name || '').toLowerCase();
  return file.type === 'application/pdf' || name.endsWith('.pdf');
};

export const readStatementFile = async (file, password = '') => {
  if (!file) {
    throw new Error('Select a statement file first.');
  }

  if (isPdfFile(file)) {
    const { text, pageCount } = await extractPdfText(file, password);
    return {
      inputKind: 'statementText',
      text,
      pageCount,
    };
  }

  const text = await file.text();
  const name = String(file.name || '').toLowerCase();
  const looksLikeCsv =
    name.endsWith('.csv') ||
    /^(?:date|txn date|value date|post date)\s*,/im.test(text.trim());

  return {
    inputKind: looksLikeCsv ? 'csv' : 'statementText',
    text,
    pageCount: null,
  };
};
