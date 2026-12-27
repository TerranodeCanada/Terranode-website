/** @OnlyCurrentDoc */
function onEdit(e) {
  if (!e || !e.range) return;
  const cell = e.range;
  const sheet = cell.getSheet();
  if (sheet.getName() === 'Setup' && cell.getA1Notation() === 'B4' && e.value === 'Enable') {
    cell.setValue('Ready');
    return;
  }
  if (sheet.getName() !== 'Takeoff, Rates & Costing' || cell.getColumn() !== 2 ||
      cell.getRow() < 6 || cell.getNumColumns() !== 1 || cell.getNumRows() !== 1 ||
      !e.value || e.value === 'Use heading') return;
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(4500)) return;
  try {
    const rows = sheet.getRange(1, 1, sheet.getLastRow(), 3).getDisplayValues();
    const end = rows.findIndex(row => row[0].trim() === 'Category reference' && row[1].includes('item rows'));
    const from = cell.getRow() - 1;
    if (end < 5 || from >= end || rows[from][1] !== e.value ||
        rows[3][1] !== 'Move to' || rows[3][2] !== 'Client quote') return;
    const list = rows.slice(end + 2).filter(row => row[0] !== '');
    const headings = list.map(row => Number(row[1]) - 1);
    if (headings.includes(from) || headings[0] !== 4 ||
        list.some(([name], i) => headings[i] >= end || !rows[headings[i]] ||
          rows[headings[i]][0] !== name || (i && headings[i] <= headings[i - 1]))) return;
    const target = list.findIndex(row => row[0] === e.value);
    if (target < 0) return;
    const first = headings[target] + 1;
    const next = headings[target + 1] || end;
    let at = next;
    while (at > first && !rows[at - 1][0]) at--;
    const same = from >= first && from < next;
    if (!same) sheet.moveRows(sheet.getRange(from + 1, 1), at + 1);
    const moved = sheet.getRange(same ? from + 1 : at + (from < at ? 0 : 1), 2);
    if (moved.getValue() === e.value) moved.setValue('Use heading');
    SpreadsheetApp.flush();
    moved.activate();
  } finally {
    lock.releaseLock();
  }
}
