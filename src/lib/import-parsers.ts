// Leitura de arquivos no próprio aparelho (nada é enviado sem a usuária confirmar).

// ---------------------------------------------------------------------------
// Transcrições do Teams (.vtt, .docx, .txt)
// ---------------------------------------------------------------------------
export async function readTranscript(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return compactTranscript(value);
  }
  const text = await file.text();
  if (name.endsWith(".vtt") || text.startsWith("WEBVTT")) return vttToText(text);
  return compactTranscript(text);
}

/** WEBVTT do Teams: "<v Fulano>fala</v>" com marcações de tempo. */
export function vttToText(vtt: string): string {
  const out: string[] = [];
  let last = "";
  for (const raw of vtt.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line === "WEBVTT" || line.includes("-->") || /^[0-9a-f-]{8,}(\/\d+-\d+)?$/i.test(line) || /^\d+$/.test(line)) continue;
    const m = line.match(/^<v ([^>]+)>(.*?)(<\/v>)?$/);
    const speaker = m ? m[1].trim() : "";
    const said = (m ? m[2] : line).replace(/<[^>]+>/g, "").trim();
    if (!said) continue;
    if (speaker && speaker === last) out[out.length - 1] += " " + said;
    else {
      out.push(speaker ? `${speaker}: ${said}` : said);
      last = speaker;
    }
  }
  return out.join("\n");
}

function compactTranscript(text: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^\d{1,2}:\d{2}(:\d{2})?$/.test(l))
    .join("\n");
}

// ---------------------------------------------------------------------------
// Extratos e faturas (.csv do Nubank/genérico, .ofx de qualquer banco)
// ---------------------------------------------------------------------------
export interface BankTx {
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // positivo = gasto
  method?: "pix" | "credito" | "debito";
}

const VOUCHER_RE = /\b(caju|flash|vr|alelo|pluxee|sodexo|ticket|ben\s?vis[aã]o|swile|ifood benef[ií]cios)\b/i;

/**
 * Descobre como foi pago a partir do texto do extrato e de onde ele veio.
 * Regra fixa (não depende da IA): voucher → Pix → débito → crédito.
 */
export function detectMethod(
  text: string,
  opts: { source?: string | null; isCard?: boolean; aiGuess?: string | null } = {},
): "pix" | "credito" | "debito" | "vale" | "dinheiro" | undefined {
  const all = `${opts.source ?? ""} ${text}`;
  if (VOUCHER_RE.test(all) || /vale[-\s]?(refei|alimenta)|voucher|benef[ií]cio/i.test(all)) return "vale";
  if (/\bpix\b/i.test(text)) return "pix";
  if (/d[eé]bito/i.test(text)) return "debito";
  if (opts.isCard || /cr[eé]dito|fatura|parcela \d/i.test(text)) return "credito";
  if (/saque|dinheiro/i.test(text)) return "dinheiro";
  const ai = opts.aiGuess ?? undefined;
  return ai === "pix" || ai === "credito" || ai === "debito" || ai === "vale" || ai === "dinheiro" ? ai : undefined;
}

function guessMethod(desc: string, isCard: boolean): BankTx["method"] {
  if (isCard) return "credito";
  if (/\bpix\b/i.test(desc)) return "pix";
  if (/d[eé]bito|compra no cart/i.test(desc)) return "debito";
  return undefined;
}

export async function readStatement(file: File): Promise<BankTx[]> {
  const buf = await file.arrayBuffer();
  let text = new TextDecoder("utf-8").decode(buf);
  if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
  const name = file.name.toLowerCase();
  const txs = name.endsWith(".ofx") || /<OFX>/i.test(text) ? parseOfx(text) : parseCsv(text);
  // amount > 0 = saída (gasto); amount < 0 = entrada de dinheiro
  return txs.filter((t) => t.amount !== 0 && !Number.isNaN(t.amount) && t.date && t.description);
}

export function parseOfx(ofx: string): BankTx[] {
  const blocks = ofx.split(/<STMTTRN>/i).slice(1);
  const tag = (b: string, t: string) => {
    const m = b.match(new RegExp(`<${t}>([^<\\r\\n]*)`, "i"));
    return m ? m[1].trim() : "";
  };
  return blocks.map((b) => {
    const d = tag(b, "DTPOSTED");
    const amt = Number(tag(b, "TRNAMT").replace(",", "."));
    const desc = tag(b, "MEMO") || tag(b, "NAME");
    // Em conta corrente, saída vem negativa; em fatura de cartão alguns bancos mandam positivo.
    const isCard = /<CREDITCARDMSGSRSV1>/i.test(ofx);
    return {
      date: d.length >= 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : "",
      description: desc,
      amount: isCard ? (amt < 0 ? Math.abs(amt) : -amt) : -amt,
      method: guessMethod(desc, isCard),
    };
  });
}

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === sep && !q) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

function toIsoDate(s: string): string {
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return "";
}

function toNumber(s: string): number {
  let t = s.replace(/[R$\s]/g, "");
  // "1.234,56" → 1234.56 ; "1234.56" fica igual
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  return Number(t);
}

export function parseCsv(text: string): BankTx[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const sep = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const header = splitCsvLine(lines[0], sep).map((h) => h.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""));
  const find = (...names: string[]) => header.findIndex((h) => names.some((n) => h.includes(n)));
  const iDate = find("date", "data");
  const iDesc = find("title", "descricao", "description", "historico", "estabelecimento", "lancamento");
  const iAmt = find("amount", "valor");
  if (iDate < 0 || iDesc < 0 || iAmt < 0) {
    throw new Error("Não reconheci as colunas do arquivo. Preciso de data, descrição e valor.");
  }
  // Fatura do cartão Nubank ("date,title,amount"): compra positiva, pagamento negativo.
  // Extrato de conta ("Data,Valor,...,Descrição"): saída negativa.
  const isCardStyle = header[iAmt] === "amount" && header[iDesc] === "title";
  return lines.slice(1).map((l) => {
    const c = splitCsvLine(l, sep);
    const v = toNumber(c[iAmt] ?? "");
    const description = (c[iDesc] ?? "").trim();
    return {
      date: toIsoDate(c[iDate] ?? ""),
      description,
      amount: isCardStyle ? v : -v,
      method: guessMethod(description, isCardStyle),
    };
  });
}

// ---------------------------------------------------------------------------
// Conversas exportadas do WhatsApp (.txt ou .zip)
// ---------------------------------------------------------------------------
export interface ChatExport {
  name: string;
  text: string; // só as mensagens do período escolhido
  messages: number;
}

// Android: "14/12/2026 10:32 - Nome: msg"   iPhone: "[14/12/2026, 10:32:05] Nome: msg"
const WA_LINE =
  /^\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?(?:\s?[ap]\.?\s?m\.?)?\]?\s*[-–]?\s*(.*)$/i;

function chatNameFromFile(fileName: string): string {
  const base = fileName.replace(/\.(txt|zip)$/i, "");
  const m = base.match(/(?:conversa do whatsapp com|whatsapp chat with|whatsapp chat -)\s*(.+)/i);
  return (m ? m[1] : base).trim();
}

export async function readWhatsAppExport(file: File, sinceIso: string): Promise<ChatExport> {
  let raw: string;
  if (/\.zip$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import("fflate");
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
    const txt = Object.keys(files).find((k) => k.toLowerCase().endsWith(".txt"));
    if (!txt) throw new Error("Não achei o texto da conversa dentro do .zip.");
    raw = strFromU8(files[txt]);
  } else {
    raw = await file.text();
  }

  const keep: string[] = [];
  let inRange = false;
  let count = 0;
  for (const line of raw.replace(/‎|‏/g, "").split(/\r?\n/)) {
    const m = line.match(WA_LINE);
    if (m) {
      const y = m[3].length === 2 ? `20${m[3]}` : m[3];
      const iso = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
      inRange = iso >= sinceIso;
      if (inRange) {
        const body = m[5];
        if (/<m[íi]dia oculta>|<media omitted>|mensagem apagada|this message was deleted/i.test(body)) continue;
        keep.push(`${iso.slice(8, 10)}/${iso.slice(5, 7)} ${m[4]} ${body}`);
        count++;
      }
    } else if (inRange && line.trim() && keep.length) {
      keep[keep.length - 1] += " " + line.trim(); // mensagem com várias linhas
    }
  }
  return { name: chatNameFromFile(file.name), text: keep.join("\n"), messages: count };
}
