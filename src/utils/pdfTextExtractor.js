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
 * so multi-column statement tables keep each row's columns cleanly aligned.
 */
export const groupPdfItemsIntoLines = (items = []) => {
  const lines = [];
  let currentY = null;
  let currentLine = [];

  for (const item of items) {
    if (!item || typeof item.str !== 'string') continue;
    const trimmed = item.str.trim();
    const y = Array.isArray(item.transform) ? Math.round(item.transform[5] / 2) * 2 : currentY;

    if (currentY !== null && y !== null && Math.abs(y - currentY) > 3) {
      if (currentLine.length > 0) {
        lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
        currentLine = [];
      }
    }

    if (trimmed) currentLine.push(trimmed);
    if (y !== null) currentY = y;
  }

  if (currentLine.length > 0) {
    lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
  }

  return lines.filter(Boolean);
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
