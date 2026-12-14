import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Proposal } from "@/lib/proposals";

const CATEGORIES =
  "Alimentação, Carro, Lazer, Saúde, Estudos, Fitness, Beleza, Casa, Outros";

const ITEM_SCHEMA = `Cada item da lista é UM destes formatos:
{"kind":"task","title":string,"date":"YYYY-MM-DD","time":"HH:MM"|null,"priority":"Alta"|"Média"|"Baixa","taskKind":"work"|"personal","notes":string|null}
{"kind":"expense","desc":string,"amount":number,"category":uma de [${CATEGORIES}],"date":"YYYY-MM-DD","method":"pix"|"credito"|"debito"|"vale"|"dinheiro"|null}
{"kind":"food","name":string,"kcal":number,"meal":"breakfast"|"lunch"|"snack"|"dinner","date":"YYYY-MM-DD"}
{"kind":"water","liters":number,"date":"YYYY-MM-DD"}
{"kind":"income","desc":string,"amount":number,"incomeType":"salario"|"pix_recebido"|"rendimento"|"reembolso"|"freela"|"beneficio"|"outros","date":"YYYY-MM-DD"}
{"kind":"exercise","title":string,"kcal":number|null,"time":"HH:MM"|null,"date":"YYYY-MM-DD"}`;

function contextLine(today: string, now: string) {
  return `Hoje é ${today} (dia da semana: ${new Date(today + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long" })}), agora são ${now}. Fuso: America/Sao_Paulo.`;
}

// ---------------------------------------------------------------------------
// 1) Captura rápida: frase falada ou escrita (+ foto opcional de refeição)
// ---------------------------------------------------------------------------
export const parseCapture = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      text: z.string().max(4000),
      today: z.string(),
      now: z.string(),
      image: z
        .object({ mediaType: z.string(), base64: z.string().max(7_000_000) })
        .optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { askJson } = await import("./ai.server");
    const system = `Você é a assistente pessoal de uma agenda em português do Brasil. A usuária fala ou escreve de forma informal e você transforma em registros.
${contextLine(data.today, data.now)}
Regras:
- "gastei/paguei/comprei X" → expense (valor em reais, número). Escolha a categoria mais provável.
- Forma de pagamento ("method"): "no pix" → pix; "no cartão"/"no crédito"/"parcelado" → credito; "no débito" → debito; "no Caju"/"no VR"/"no vale"/"voucher"/"vale-refeição" → vale; "em dinheiro" → dinheiro. Se ela não disser, null.
- "comi/almocei/jantei/tomei café..." → food, com estimativa realista de calorias de uma porção comum brasileira. Refeição pelo horário ou pela frase (café da manhã=breakfast, almoço=lunch, lanche=snack, jantar=dinner). Um item por alimento só se forem coisas bem diferentes; prato feito é um item só.
- "recebi/caiu/entrou X", "me pagaram X" → income (dinheiro que entrou). Tipo: salário, Pix recebido, freela, rendimento, reembolso etc.
- "bebi X ml/litros de água" → water (litros).
- "treinei/corri/academia..." → exercise.
- Qualquer coisa a fazer, lembrar, reunião, compromisso → task. "work" se for do trabalho, senão "personal". Datas relativas (amanhã, sexta) viram datas reais. Sem data = hoje.
- Se houver foto de comida, identifique os alimentos e estime as calorias do que aparece.
Responda APENAS com JSON: {"items":[...]}.
${ITEM_SCHEMA}`;

    const content: Array<
      | { type: "text"; text: string }
      | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
    > = [];
    if (data.image) {
      content.push({
        type: "image",
        source: { type: "base64", media_type: data.image.mediaType, data: data.image.base64 },
      });
    }
    content.push({ type: "text", text: data.text.trim() || "Registre a refeição da foto." });

    const res = await askJson<{ items: Proposal[] }>({ system, content, maxTokens: 1500 });
    return { items: Array.isArray(res.items) ? res.items : [] };
  });

// ---------------------------------------------------------------------------
// 2) Reunião: transcrição do Teams → tarefas + resumo
// ---------------------------------------------------------------------------
export const extractMeeting = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      transcript: z.string().min(20).max(250_000),
      myName: z.string().max(120).optional(),
      today: z.string(),
      now: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    const { askJson } = await import("./ai.server");
    const who = data.myName?.trim()
      ? `A usuária se chama "${data.myName.trim()}" (pode aparecer só o primeiro nome ou o nome completo na transcrição).`
      : "Não sabemos o nome da usuária; inclua tarefas atribuídas a ela ou ao grupo e indique o responsável nas notas.";
    const system = `Você lê transcrições de reuniões do Microsoft Teams (em português) e extrai o que a usuária precisa fazer.
${contextLine(data.today, data.now)}
${who}
Regras:
- Liste só ações concretas que cabem à usuária (ou que ela precisa acompanhar). Ignore conversa sem ação.
- Título curto começando com verbo (ex.: "Enviar proposta revisada ao cliente").
- Prazo dito na reunião vira "date"; sem prazo, use o próximo dia útil.
- taskKind = "work". Prioridade pela urgência mencionada.
- Em "notes", diga em 1 frase o contexto e quem pediu.
Responda APENAS com JSON: {"title": título curto da reunião, "summary": resumo em até 5 frases, "decisions": [frases curtas], "items": [tarefas no formato abaixo]}
${ITEM_SCHEMA}`;

    const res = await askJson<{
      title?: string;
      summary?: string;
      decisions?: string[];
      items?: Proposal[];
    }>({ system, content: data.transcript, maxTokens: 3000 });
    return {
      title: res.title ?? "Reunião",
      summary: res.summary ?? "",
      decisions: Array.isArray(res.decisions) ? res.decisions : [],
      items: Array.isArray(res.items) ? res.items.filter((i) => i.kind === "task") : [],
    };
  });

// ---------------------------------------------------------------------------
// 3) Extrato/fatura: categoriza as transações já lidas no aparelho
// ---------------------------------------------------------------------------
export const categorizeTransactions = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ descriptions: z.array(z.string().max(200)).min(1).max(400) }),
  )
  .handler(async ({ data }) => {
    const { askJson } = await import("./ai.server");
    const system = `Classifique cada descrição de compra de cartão/conta brasileira em UMA categoria: ${CATEGORIES}.
Dicas: iFood, mercado, padaria, restaurante → Alimentação; posto, Uber, 99, estacionamento, Sem Parar → Carro; farmácia, clínica → Saúde; academia, Gympass/Wellhub → Fitness; salão, cosméticos → Beleza; streaming, cinema, viagem → Lazer; aluguel, luz, internet, móveis → Casa; cursos, livros → Estudos.
Também devolva um nome curto e legível para cada uma (ex.: "IFD*RESTAURANTE XYZ" → "iFood · Restaurante XYZ").
Responda APENAS com JSON: {"items":[{"category":string,"label":string}]} na MESMA ordem e quantidade da entrada.`;
    const res = await askJson<{ items: Array<{ category: string; label: string }> }>({
      system,
      content: JSON.stringify(data.descriptions),
      maxTokens: 6000,
    });
    return { items: Array.isArray(res.items) ? res.items : [] };
  });

// ---------------------------------------------------------------------------
// 4) Print do extrato (Caju ou qualquer app): lê as compras da imagem
// ---------------------------------------------------------------------------
export const readStatementImages = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      images: z
        .array(z.object({ mediaType: z.string(), base64: z.string().max(7_000_000) }))
        .min(1)
        .max(6),
      today: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    const { askJson } = await import("./ai.server");
    const system = `Você lê prints (capturas de tela) de extratos de apps de banco e de cartões de benefício brasileiros (Caju, Flash, VR, Alelo, Pluxee, Nubank etc.).
Hoje é ${data.today}. Datas como "Hoje", "Ontem", "12 dez" ou "12/12" devem virar datas completas YYYY-MM-DD (se o mês for depois do mês atual, é do ano passado).
Regras:
- Liste compras/pagamentos/saídas com "direction":"saida".
- Liste também as ENTRADAS de dinheiro com "direction":"entrada" e um "incomeType" (salario, freela, pix_recebido, rendimento, reembolso, beneficio, transferencia_propria, estorno, pagamento_fatura).
- Em apps de benefício (Caju, Flash, VR, Alelo, Pluxee): o dinheiro que a empresa deposita é ENTRADA com incomeType "beneficio". Ele costuma aparecer como "Crédito", "Benefício recebido", "Recarga", "Depósito", "Disponibilização", "Saldo adicionado", com o nome da empresa, sinal de "+" ou valor em verde. Liste cada um, com a carteira no label (ex.: "Caju · Refeição", "Caju · Alimentação").
- Ignore a linha de saldo total e as transferências entre carteiras/saldos do próprio app (ex.: mover de Alimentação para Refeição).
- Valores com "+" ou em verde são entradas; com "-" ou sem sinal numa lista de compras são saídas.
- Se vários prints mostrarem a mesma compra (mesma data, valor e estabelecimento), liste uma vez só.
- "amount" é o valor positivo em reais (número, ponto como separador decimal).
- "label" é um nome curto e legível do estabelecimento.
- "category" é uma de: ${CATEGORIES}.
- "source" é o nome do app/cartão que aparece no print (ex.: "Caju"), ou null se não der para saber.
- Se não der para ler a data de uma compra, use a data da compra anterior na lista.
- "method": "vale" para apps de benefício (Caju, Flash, VR, Alelo, Pluxee); em banco, "pix" se a linha disser Pix, "credito" se for fatura/cartão de crédito, "debito" se for compra no débito; senão null.
Responda APENAS com JSON: {"items":[{"direction":"saida"|"entrada","date":"YYYY-MM-DD","label":string,"amount":number,"category":string|null,"source":string|null,"method":string|null,"incomeType":string|null}]}`;
    const content = [
      ...data.images.map((img) => ({
        type: "image" as const,
        source: { type: "base64" as const, media_type: img.mediaType, data: img.base64 },
      })),
      { type: "text" as const, text: "Extraia as compras destes prints." },
    ];
    const res = await askJson<{
      items: Array<{
        date: string;
        label: string;
        amount: number;
        category: string;
        source: string | null;
        method: string | null;
        direction?: "saida" | "entrada";
        incomeType?: string | null;
      }>;
    }>({ system, content, maxTokens: 4000 });
    return { items: Array.isArray(res.items) ? res.items : [] };
  });

// ---------------------------------------------------------------------------
// 5) Entradas do extrato: separa ganho de verdade de transferências e estornos
// ---------------------------------------------------------------------------
const CREDIT_RULES = `Para cada ENTRADA de dinheiro num extrato brasileiro, decida o tipo e se conta como ganho:
- "salario": salário, pagamento da empresa, folha, pró-labore, 13º, férias → isIncome true
- "freela": serviço prestado, nota fiscal, cliente → isIncome true
- "pix_recebido": Pix ou TED de outra pessoa → isIncome true
- "rendimento": rendimento, juros, dividendos, resgate com lucro → isIncome true
- "reembolso": reembolso de despesa, alguém pagando a parte de uma conta → isIncome true
- "beneficio": crédito/recarga de vale ou benefício pago pela empresa (Caju, VR, Alelo, Flash, Pluxee) → isIncome true
- "transferencia_propria": entre contas da própria pessoa (mesmo nome dela, "transferência entre contas", resgate de investimento/caixinha/porquinho, aplicação) → isIncome false
- "estorno": estorno, devolução de compra, cashback → isIncome false
- "pagamento_fatura": "pagamento recebido" em fatura de cartão → isIncome false
Também devolva "label": um nome curto e legível (ex.: "Salário · Empresa X", "Pix de Maria").`;

export const classifyCredits = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      descriptions: z.array(z.string().max(200)).min(1).max(300),
      myName: z.string().max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { askJson } = await import("./ai.server");
    const who = data.myName?.trim()
      ? `A dona do extrato se chama "${data.myName.trim()}": dinheiro vindo dela mesma é transferencia_propria.`
      : "";
    const system = `${CREDIT_RULES}
${who}
Responda APENAS com JSON: {"items":[{"type":string,"isIncome":boolean,"label":string}]} na MESMA ordem e quantidade da entrada.`;
    const res = await askJson<{ items: Array<{ type: string; isIncome: boolean; label: string }> }>({
      system,
      content: JSON.stringify(data.descriptions),
      maxTokens: 5000,
    });
    return { items: Array.isArray(res.items) ? res.items : [] };
  });

// ---------------------------------------------------------------------------
// 6) WhatsApp: conversas exportadas → demandas para a agenda
// ---------------------------------------------------------------------------
export const extractChatTasks = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      chats: z
        .array(z.object({ name: z.string().max(200), text: z.string().max(200_000) }))
        .min(1)
        .max(10),
      myName: z.string().max(120).optional(),
      today: z.string(),
      now: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    const { askJson } = await import("./ai.server");
    const who = data.myName?.trim()
      ? `A usuária aparece nas conversas como "${data.myName.trim()}" (ou "Você"/"You").`
      : 'As mensagens da usuária aparecem como "Você"/"You" ou pelo nome dela; deduza pelo contexto.';
    const system = `Você lê conversas exportadas do WhatsApp (em português) e encontra o que a usuária precisa fazer.
${contextLine(data.today, data.now)}
${who}
Procure:
- pedidos feitos a ela ("consegue me mandar...", "preciso que você...", "pode ver...");
- coisas que ela prometeu ("vou mandar", "deixa comigo", "amanhã eu vejo", "te aviso");
- compromissos marcados com dia/hora (reunião, consulta, entrega) → tarefa com date e time;
- contas, pagamentos ou documentos que ela precisa enviar.
Ignore conversa social, memes, bom dia, e coisas que outra pessoa ficou de fazer, e demandas que já aparecem resolvidas depois na conversa ("enviado", "feito", "obrigada, recebi").
Para cada demanda: título curto começando com verbo; "taskKind" "work" se for de trabalho, senão "personal"; prazo dito vira "date" (sem prazo: hoje se urgente, senão o próximo dia útil); "notes" com quem pediu e em qual conversa, em 1 frase.
Responda APENAS com JSON: {"items":[...]} usando o formato de tarefa:
{"kind":"task","title":string,"date":"YYYY-MM-DD","time":"HH:MM"|null,"priority":"Alta"|"Média"|"Baixa","taskKind":"work"|"personal","notes":string|null}`;
    const content = data.chats.map((c) => `### Conversa: ${c.name}\n${c.text}`).join("\n\n").slice(0, 300_000);
    const res = await askJson<{ items?: Proposal[] }>({ system, content, maxTokens: 3000 });
    return { items: Array.isArray(res.items) ? res.items.filter((i) => i.kind === "task") : [] };
  });
