/**
 * Pure helper utilities for shared UI primitives (Combobox filtering,
 * active filter chip derivation, and Command Palette grouping).
 */

/**
 * Filters combobox options by label, group, or optional keywords, and appends
 * a synthetic "Create" option when `allowCreate` is enabled and no exact match exists.
 */
export function filterComboboxOptions(options = [], rawQuery = '', { allowCreate = false } = {}) {
  const query = String(rawQuery || '').trim();
  const normalized = query.toLowerCase();

  const matches = !normalized
    ? options
    : options.filter((opt) => {
        const label = String(opt?.label || '').toLowerCase();
        const group = String(opt?.group || '').toLowerCase();
        const keywords = String(opt?.keywords || '').toLowerCase();
        return (
          label.includes(normalized) ||
          group.includes(normalized) ||
          keywords.includes(normalized)
        );
      });

  const hasExactMatch =
    normalized.length > 0 &&
    options.some((opt) => String(opt?.label || '').trim().toLowerCase() === normalized);

  const createOption =
    allowCreate && query.length > 0 && !hasExactMatch
      ? { value: query, label: query, isCreate: true }
      : null;

  return { matches, createOption };
}

/**
 * Builds removable active filter chip descriptors for the Expenses ledger.
 */
export function buildActiveExpenseFilterChips({
  search = '',
  categoryId = '',
  merchant = '',
  month = '',
  year = '',
  accountId = '',
  channel = '',
  tagId = '',
  categories = [],
  accounts = [],
  tags = [],
  monthOptions = [],
  getModeDisplay = null,
}) {
  const chips = [];

  if (search && search.trim()) {
    chips.push({ key: 'search', label: `Search: "${search.trim()}"` });
  }

  if (categoryId) {
    const cat = categories.find((c) => c.id === categoryId);
    chips.push({
      key: 'categoryId',
      label: cat ? `Category: ${cat.name}` : 'Category',
    });
  }

  if (merchant) {
    chips.push({ key: 'merchant', label: `Merchant: ${merchant}` });
  }

  if (month) {
    const found = monthOptions.find((m) => String(m.value) === String(month));
    chips.push({ key: 'month', label: `Month: ${found ? found.label : month}` });
  }

  if (year) {
    chips.push({ key: 'year', label: `Year: ${year}` });
  }

  if (accountId) {
    const acc = accounts.find((a) => a.id === accountId);
    chips.push({ key: 'accountId', label: acc ? `Account: ${acc.name}` : 'Account' });
  }

  if (channel) {
    const modeLabel = getModeDisplay ? getModeDisplay(channel)?.label || channel : channel;
    chips.push({ key: 'channel', label: `Mode: ${modeLabel}` });
  }

  if (tagId) {
    const tag = tags.find((t) => t.id === tagId);
    chips.push({ key: 'tagId', label: tag ? `#${tag.name}` : 'Tag' });
  }

  return chips;
}

/**
 * Groups flat Command Palette items by `group` preserving first-seen group order
 * while attaching each item's flat keyboard index (`flatIndex`).
 */
export function groupCommandsBySection(items = []) {
  const groups = [];
  const byName = new Map();

  items.forEach((item, flatIndex) => {
    const name = item.group || 'Other';
    let bucket = byName.get(name);
    if (!bucket) {
      bucket = { group: name, items: [] };
      byName.set(name, bucket);
      groups.push(bucket);
    }
    bucket.items.push({ ...item, flatIndex });
  });

  return groups;
}

/**
 * Groups amortization schedule rows by calendar year with annual rollups
 * for Year-grouped Accordion rendering.
 */
export function groupAmortizationByYear(rows = []) {
  const groups = [];
  const byYear = new Map();

  rows.forEach((row) => {
    const parsed = row?.date ? new Date(row.date) : null;
    const year = parsed && !Number.isNaN(parsed.getTime()) ? String(parsed.getFullYear()) : 'Other';
    let bucket = byYear.get(year);
    if (!bucket) {
      bucket = {
        year,
        rows: [],
        totalPrincipal: 0,
        totalInterest: 0,
        totalExtra: 0,
        totalEmi: 0,
        paidCount: 0,
        closingBalance: 0,
      };
      byYear.set(year, bucket);
      groups.push(bucket);
    }
    bucket.rows.push(row);
    bucket.totalPrincipal += Number(row?.principal || 0);
    bucket.totalInterest += Number(row?.interest || 0);
    bucket.totalExtra += Number(row?.extraPrincipal || 0);
    bucket.totalEmi += Number(row?.emi || 0);
    if (row?.status === 'PAID') bucket.paidCount += 1;
    bucket.closingBalance = Number(row?.closingBalance ?? bucket.closingBalance);
  });

  return groups;
}
