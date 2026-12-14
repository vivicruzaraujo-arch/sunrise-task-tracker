import process from "node:process";

// Modelo barato e rápido para tudo que é "entender e organizar".
// Se quiser mais precisão, troque por "claude-sonnet-4-5".
const MODEL = "claude-haiku-4-5";

type ContentBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      source: { type: "base64"; media_type: string; data: string };
    };

/** Chama a IA e devolve o JSON da resposta (objeto ou lista). */
export async function askJson<T>(opts: {
  system: string;
  content: string | ContentBlock[];
  maxTokens?: number;
}): Promise<T> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY não configurada.");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 2000,
      system: opts.system,
      messages: [{ role: "user", content: opts.content }],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error(`[Anthropic] ${response.status}: ${body}`);
    if (response.status === 401) throw new Error("Chave da Anthropic inválida.");
    if (response.status === 429) throw new Error("Limite de uso da IA atingido. Tente em instantes.");
    throw new Error(`Erro na IA (${response.status}).`);
  }

  const data = (await response.json()) as { content?: Array<{ type: string; text?: string }> };
  const text = (data.content ?? [])
    .map((p) => (p.type === "text" ? (p.text ?? "") : ""))
    .join("")
    .trim();

  const match = text.match(/[[{][\s\S]*[\]}]/);
  if (!match) throw new Error("A IA não devolveu uma resposta válida.");
  return JSON.parse(match[0]) as T;
}
