// Independent, illustrative fixtures. Use the shared ledger's first six seeds
// only for baseline amounts. No order IDs, real accounts or learned weights.
const scenarios = [
  // Description, amount multiple, attempt references in ten minutes, new device
  ["Higher amount", 4, ["a", "b"], true],
  ["Repeated attempts", 1, ["c", "d", "e"], true],
  ["Receipt replay", 1, ["f", "f", "f"], true],
  ["Missing ID", 5, [null, "g", "h"], true],
  ["Familiar device", 3, ["i", "j", "k"], false],
  ["Usual activity", 1, ["l"], false],
];
export function transactions(rows) {
  return scenarios.map(([title, multiple, receipts, newDevice], i) => {
    const typical = 100 * (20 + (rows[i].seed % 81));
    return {
      id: "T0" + (i + 1),
      title,
      typical,
      amount: typical * multiple,
      receipts: [...receipts],
      newDevice,
    };
  });
}
export function assess(tx, threshold) {
  const count = new Set(tx.receipts).size;
  if (tx.receipts.some((id) => !id?.trim()))
    return { score: null, route: "Repair ID", factors: [], review: false };
  const factors = [
    ["Amount ≥ 3× typical", 40, tx.amount >= 3 * tx.typical],
    ["3+ distinct attempts in 10 min", 35, count >= 3],
    ["New device", 25, tx.newDevice],
  ];
  const score = factors.reduce(
    (n, [, weight, trigger]) => n + (trigger ? weight : 0),
    0,
  );
  const review = score >= threshold;
  return {
    score,
    route: review ? "Human review" : "Below threshold",
    review,
    factors,
    count,
    duplicates: tx.receipts.length - count,
  };
}
