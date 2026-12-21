// Three historical timestamps are out of order and an index is unused.
// Never renumber old migrations. Only enforce ordering after the deployed prefix.
const lastLegacy = { tag: "0060_push_notifications", idx: 62, when: 1802200000000 };

export function checkMigrationOrder(entries) {
  const anchor = entries.findIndex(row => row.tag === lastLegacy.tag);
  if (anchor !== 61 || entries[anchor].idx !== lastLegacy.idx || entries[anchor].when !== lastLegacy.when) {
    return ["Le point de référence du journal des 62 migrations a changé."];
  }
  const errors = [];
  const seen = new Set();
  let previousTime = 0;
  for (const [i, row] of entries.entries()) {
    if (!/^\d{4,}_[a-zA-Z0-9_-]+$/.test(row.tag)) errors.push("Nom de migration incorrect à la position " + i);
    if (!Number.isSafeInteger(row.idx) || row.idx < 0 || seen.has(row.idx)) {
      errors.push(row.tag + " : index incorrect ou en double.");
    }
    seen.add(row.idx);
    if (!Number.isSafeInteger(row.when) || row.when <= 0) errors.push(row.tag + " : date incorrecte.");
    if (i > anchor) {
      if (row.idx !== entries[i - 1].idx + 1) errors.push(row.tag + " : index non consécutif.");
      if (row.when <= previousTime) {
        errors.push(row.tag + " : la date doit dépasser " + previousTime + " pour une base déjà migrée.");
      }
    }
    previousTime = Math.max(previousTime, row.when);
  }
  return errors;
}
