import process from "node:process";

export type CalorieEstimate = {
  kcal: number;
  label: string;
};

const SYSTEM_PROMPT =
  "Você é um nutricionista. Dado o nome de um alimento ou refeição em português, estime as calorias totais de uma porção comum. Responda APENAS com um JSON no formato {\"kcal\": number, \"label\": string} onde label é uma descrição curta da porção considerada (ex.: '1 prato médio'). Sem texto extra.";

export async function estimateCalories(food: string): Promise<CalorieEstimate> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY não configurada.");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-5",
      max_tokens: 200,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: food }],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error(`[Anthropic] ${response.status}: ${body}`);
    if (response.status === 401) throw new Error("Chave da Anthropic inválida.");
    if (response.status === 429) throw new Error("Limite de uso da Anthropic atingido.");
    throw new Error(`Erro na Anthropic (${response.status}).`);
  }

  const data = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = (data.content ?? [])
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join("")
    .trim();

  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Não consegui estimar as calorias.");

  const parsed = JSON.parse(match[0]) as { kcal?: unknown; label?: unknown };
  const kcal = Math.max(0, Math.round(Number(parsed.kcal) || 0));
  const label = typeof parsed.label === "string" ? parsed.label : "porção comum";
  if (!kcal) throw new Error("Não consegui estimar as calorias.");

  return { kcal, label };
}
