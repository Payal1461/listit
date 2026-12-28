export type MoneyDirection = "get" | "give";

export type OrderLine = {
  total: number;
  paid: number;
  direction: MoneyDirection;
};

export function calculateBalance(total: number, paid: number): number {
  return Math.max(total - paid, 0);
}

export function calculateTotals(lines: OrderLine[]): { toGet: number; toGive: number } {
  return lines.reduce(
    (totals, line) => {
      const balance = calculateBalance(line.total, line.paid);
      if (line.direction === "get") totals.toGet += balance;
      if (line.direction === "give") totals.toGive += balance;
      return totals;
    },
    { toGet: 0, toGive: 0 },
  );
}

export function classifyMoneyDirection(text: string): MoneyDirection | "unclear" {
  const normalized = text.toLowerCase().replace(/[.,!?]/g, " ");
  if (/(ne mujhe|owes me|milega|mujhe milne|receive|to get)/.test(normalized)) return "get";
  if (/(mujhe|i owe|i need to give|give money|pay)\s+\w+\s+\d+/.test(normalized) || /den[ae]\s+hain/.test(normalized)) return "give";
  return "unclear";
}
