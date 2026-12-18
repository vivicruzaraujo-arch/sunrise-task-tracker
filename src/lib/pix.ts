// Ranking das pessoas para quem você mais fez Pix.
// O nome vem da descrição do gasto (lançado à mão ou importado do extrato),
// então agrupamos ignorando maiúsculas, acentos e palavras como "Pix" e "enviado".

export interface PixRecipient {
  name: string;
  total: number;
  count: number;
}

export function pixKey(desc: string): string {
  return desc
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(pix|enviado|enviada|envio|transferencia)\b/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Nome para exibir: tira o prefixo do extrato ("Pix - Enviado ...").
export function displayName(desc: string): string {
  return desc.trim().replace(/^pix\s*[-–:]?\s*(enviad[oa]\s*[-–:]?\s*)?/i, "").trim() || desc.trim();
}

export function topPixRecipients(
  expenses: Array<{ desc: string; amount: number; method?: string }>,
  limit = 5,
): PixRecipient[] {
  const groups = new Map<string, PixRecipient>();
  for (const e of expenses) {
    if (e.method !== "pix") continue;
    const key = pixKey(e.desc);
    if (!key) continue;
    const amount = Number(e.amount) || 0;
    const g = groups.get(key);
    if (g) {
      g.total += amount;
      g.count += 1;
    } else {
      groups.set(key, { name: displayName(e.desc), total: amount, count: 1 });
    }
  }
  return [...groups.values()]
    .map((g) => ({ ...g, total: Math.round(g.total * 100) / 100 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}
