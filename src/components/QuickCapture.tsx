import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, FileText, ImageIcon, Loader2, MessageCircle, Mic, MicOff, Receipt, Sparkles, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  parseCapture,
  extractMeeting,
  categorizeTransactions,
  classifyCredits,
  extractChatTasks,
  readStatementImages,
} from "@/lib/api/assistant.functions";
import { getIncomeEntries, safeIncomeType, useIncomeEntries } from "@/lib/income";
import { applyProposal, describeProposal, safeCategory, type Proposal } from "@/lib/proposals";
import {
  detectMethod,
  readStatement,
  readTranscript,
  readWhatsAppExport,
  type BankTx,
  type ChatExport,
} from "@/lib/import-parsers";
import { getDay, todayKey, useSettings } from "@/lib/store";

function nowHHMM() {
  return new Date().toTimeString().slice(0, 5);
}

// ---------------------------------------------------------------------------
// Ditado por voz (Chrome do Android tem reconhecimento em português grátis)
// ---------------------------------------------------------------------------
type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function useDictation(onText: (t: string) => void) {
  const [listening, setListening] = useState(false);
  const rec = useRef<SR | null>(null);
  const Ctor =
    typeof window !== "undefined"
      ? ((window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR })
          .SpeechRecognition ??
        (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition)
      : undefined;

  function start() {
    if (!Ctor) {
      toast.error("Seu navegador não tem ditado. Use o microfone do teclado.");
      return;
    }
    const r = new Ctor();
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      let t = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript;
      if (t) onText(t.trim());
    };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      if (e.error !== "no-speech") toast.error("Não consegui ouvir. Verifique a permissão do microfone.");
    };
    rec.current = r;
    r.start();
    setListening(true);
  }
  function stop() {
    rec.current?.stop();
    setListening(false);
  }
  useEffect(() => () => rec.current?.stop(), []);
  return { listening, start, stop, supported: !!Ctor };
}

async function imageToBase64(file: File, maxSide = 1280): Promise<{ mediaType: string; base64: string }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.82);
  return { mediaType: "image/jpeg", base64: url.split(",")[1] };
}

// ---------------------------------------------------------------------------
// Lista de sugestões com caixinhas para confirmar
// ---------------------------------------------------------------------------
type Row = { p: Proposal; on: boolean; note?: string };

function ReviewList({ rows, setRows, onSaved }: { rows: Row[]; setRows: (r: Row[]) => void; onSaved: () => void }) {
  const today = todayKey();
  const selected = rows.filter((r) => r.on).length;
  if (!rows.length) return null;
  return (
    <div className="mt-4 space-y-3">
      <div className="max-h-[42vh] overflow-y-auto rounded-xl border border-border divide-y divide-border bg-card">
        {rows.map((r, i) => {
          const d = describeProposal(r.p);
          return (
            <label key={i} className="flex items-start gap-3 p-3 cursor-pointer hover:bg-[color:var(--pink-bg)]/40">
              <input
                type="checkbox"
                checked={r.on}
                onChange={() => setRows(rows.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}
                className="mt-1 h-4 w-4 accent-[color:var(--strawberry)]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase tracking-wider px-2 py-0.5 rounded-full bg-[color:var(--matcha-pale)] text-[color:var(--matcha-deep)]">
                    {d.tag}
                  </span>
                  {r.note && <span className="text-xs text-[color:var(--strawberry)]">{r.note}</span>}
                </div>
                <p className="text-sm mt-1 break-words">{d.text}</p>
                {d.detail && <p className="text-xs text-muted-foreground mt-0.5 break-words">{d.detail}</p>}
              </div>
            </label>
          );
        })}
      </div>
      <button
        disabled={!selected}
        onClick={() => {
          rows.filter((r) => r.on).forEach((r) => applyProposal(r.p, today));
          toast.success(`${selected} ${selected === 1 ? "item salvo" : "itens salvos"} ✿`);
          onSaved();
        }}
        className="w-full rounded-full py-3 text-sm font-medium text-white bg-[color:var(--strawberry)] disabled:opacity-40"
      >
        Salvar {selected} {selected === 1 ? "item" : "itens"}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Aba 1: falar ou escrever
// ---------------------------------------------------------------------------
function CaptureTab({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const dict = useDictation((t) => setText((prev) => (prev ? prev + " " : "") + t));
  const fileRef = useRef<HTMLInputElement>(null);

  async function organize() {
    if (!text.trim() && !photo) return;
    dict.stop();
    setBusy(true);
    try {
      const image = photo ? await imageToBase64(photo) : undefined;
      const res = await parseCapture({ data: { text, today: todayKey(), now: nowHHMM(), image } });
      if (!res.items.length) toast("Não encontrei nada para registrar. Tente descrever de outro jeito.");
      setRows(res.items.map((p) => ({ p, on: true })));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder={'Ex.: "gastei 42 no almoço no ifood, comi um poke de salmão, bebi 500ml de água e amanhã às 10h preciso ligar pro contador"'}
        className="w-full rounded-xl border border-border bg-card p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[color:var(--strawberry-soft)]"
      />
      {photo && (
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Camera size={14} /> {photo.name}
          <button onClick={() => setPhoto(null)} aria-label="Remover foto">
            <X size={14} />
          </button>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <button
          onClick={dict.listening ? dict.stop : dict.start}
          className={`flex-1 flex items-center justify-center gap-2 rounded-full py-3 text-sm border ${
            dict.listening
              ? "bg-[color:var(--strawberry)] text-white border-transparent animate-pulse"
              : "border-[color:var(--matcha)] text-[color:var(--matcha-deep)]"
          }`}
        >
          {dict.listening ? <MicOff size={16} /> : <Mic size={16} />}
          {dict.listening ? "Parar" : "Falar"}
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center justify-center gap-2 rounded-full px-4 py-3 text-sm border border-[color:var(--matcha)] text-[color:var(--matcha-deep)]"
        >
          <Camera size={16} /> Foto do prato
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
        />
      </div>
      <button
        onClick={organize}
        disabled={busy || (!text.trim() && !photo)}
        className="mt-3 w-full flex items-center justify-center gap-2 rounded-full py-3 text-sm font-medium text-white bg-[color:var(--matcha-deep)] disabled:opacity-40"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
        Organizar para mim
      </button>
      <ReviewList
        rows={rows}
        setRows={setRows}
        onSaved={() => {
          setRows([]);
          setText("");
          setPhoto(null);
          onDone();
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Aba 2: reunião do Teams
// ---------------------------------------------------------------------------
const NAME_KEY = "rotina.meetingName";

function MeetingTab({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState(() => (typeof localStorage !== "undefined" ? localStorage.getItem(NAME_KEY) ?? "" : ""));
  const [transcript, setTranscript] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ title: string; summary: string; decisions: string[] } | null>(null);
  const [rows, setRows] = useState<Row[]>([]);

  async function onFile(f?: File) {
    if (!f) return;
    try {
      setTranscript(await readTranscript(f));
      setFileName(f.name);
    } catch {
      toast.error("Não consegui ler esse arquivo. Baixe a transcrição do Teams em .docx ou .vtt.");
    }
  }

  async function analyze() {
    if (transcript.trim().length < 20) return;
    localStorage.setItem(NAME_KEY, name);
    setBusy(true);
    try {
      const res = await extractMeeting({
        data: { transcript: transcript.slice(0, 250_000), myName: name, today: todayKey(), now: nowHHMM() },
      });
      setResult(res);
      setRows(res.items.map((p) => ({ p, on: true })));
      if (!res.items.length) toast("Nenhuma tarefa sua apareceu nessa reunião.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-xs text-muted-foreground">
        No Teams: abra a reunião → <b>Resumo</b> → <b>Transcrição</b> → <b>Baixar</b> (.docx ou .vtt). Depois escolha o arquivo aqui.
      </p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Seu nome como aparece no Teams"
        className="mt-3 w-full rounded-xl border border-border bg-card p-3 text-sm"
      />
      <label className="mt-3 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[color:var(--matcha-soft)] p-5 text-sm text-[color:var(--matcha-deep)] cursor-pointer hover:bg-[color:var(--matcha-pale)]/50">
        <FileText size={18} />
        {fileName || "Escolher transcrição (.docx, .vtt, .txt)"}
        <input type="file" accept=".docx,.vtt,.txt,text/vtt,text/plain" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer">ou colar o texto</summary>
        <textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          rows={4}
          className="mt-2 w-full rounded-xl border border-border bg-card p-3 text-sm"
        />
      </details>
      <button
        onClick={analyze}
        disabled={busy || transcript.trim().length < 20}
        className="mt-3 w-full flex items-center justify-center gap-2 rounded-full py-3 text-sm font-medium text-white bg-[color:var(--matcha-deep)] disabled:opacity-40"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
        Ver o que eu preciso fazer
      </button>
      {result && (
        <div className="mt-4 rounded-xl bg-[color:var(--pink-bg)] p-4">
          <p className="font-serif text-lg">{result.title}</p>
          <p className="text-sm mt-1">{result.summary}</p>
          {result.decisions.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
              {result.decisions.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <ReviewList
        rows={rows}
        setRows={setRows}
        onSaved={() => {
          setRows([]);
          setResult(null);
          setTranscript("");
          setFileName("");
          onDone();
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Aba 3: extrato ou fatura
// ---------------------------------------------------------------------------
function alreadyLogged(tx: { date: string; amount: number }): boolean {
  return (getDay(tx.date).expenses ?? []).some((e) => Math.abs(e.amount - tx.amount) < 0.01);
}

type ReadTx = Omit<BankTx, "method"> & { label?: string; category?: string; method?: string | null };

function toRows(txs: ReadTx[]): Row[] {
  return txs.map((t) => {
    const dup = alreadyLogged(t);
    const isBillPayment = /pagamento.*fatura|pgto.*fatura|fatura.*cart/i.test(t.description);
    return {
      p: {
        kind: "expense",
        desc: t.label || t.description,
        amount: t.amount,
        category: safeCategory(t.category),
        date: t.date,
        method: t.method ?? null,
      },
      on: !dup && !isBillPayment,
      note: dup ? "já lançado" : isBillPayment ? "pagamento de fatura" : undefined,
    };
  });
}

type CreditTx = { date: string; amount: number; label: string; type: string; isIncome: boolean };

const NOT_INCOME_NOTE: Record<string, string> = {
  transferencia_propria: "entre suas contas",
  estorno: "estorno",
  pagamento_fatura: "pagamento de fatura",
};

function creditRows(credits: CreditTx[], salaryTyped: boolean): Row[] {
  return credits.map((c) => {
    const dup = getIncomeEntries().some((e) => e.date === c.date && Math.abs(e.amount - c.amount) < 0.01);
    const salaryNote = c.type === "salario" && salaryTyped ? "salário já digitado em “Quanto ganhei”?" : undefined;
    const notIncome = !c.isIncome ? NOT_INCOME_NOTE[c.type] ?? "não parece ganho" : undefined;
    return {
      p: {
        kind: "income",
        desc: c.label,
        amount: c.amount,
        incomeType: safeIncomeType(c.type),
        date: c.date,
      },
      on: !dup && !salaryNote && !notIncome,
      note: dup ? "já lançado" : salaryNote ?? notIncome,
    };
  });
}

function StatementTab({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState<"file" | "print" | null>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const settings = useSettings();
  const { missingTable } = useIncomeEntries();
  const myName = typeof localStorage !== "undefined" ? localStorage.getItem(NAME_KEY) ?? "" : "";

  async function onFile(f?: File) {
    if (!f) return;
    setFileName(f.name);
    setBusy("file");
    try {
      const all = (await readStatement(f)).slice(0, 500);
      const outs = all.filter((t) => t.amount > 0);
      const ins = all.filter((t) => t.amount < 0).map((t) => ({ ...t, amount: -t.amount }));
      if (!all.length) {
        toast("Não encontrei movimentações nesse arquivo.");
        return;
      }
      const [cats, credits] = await Promise.all([
        outs.length
          ? categorizeTransactions({ data: { descriptions: outs.map((t) => t.description) } })
          : Promise.resolve({ items: [] as Array<{ category: string; label: string }> }),
        ins.length
          ? classifyCredits({ data: { descriptions: ins.map((t) => t.description), myName } })
          : Promise.resolve({ items: [] as Array<{ type: string; isIncome: boolean; label: string }> }),
      ]);
      if (!ins.length)
        toast("Encontrei só saídas nesse arquivo, nenhuma entrada de dinheiro. Fatura de cartão não tem ganhos: use o extrato da conta.");
      else toast(`Encontrei ${ins.length} ${ins.length === 1 ? "entrada" : "entradas"} e ${outs.length} ${outs.length === 1 ? "gasto" : "gastos"}.`);
      setRows([
        ...creditRows(
          ins.map((t, i) => ({
            date: t.date,
            amount: Math.round(t.amount * 100) / 100,
            label: credits.items[i]?.label || t.description,
            type: credits.items[i]?.type ?? "outros",
            isIncome: credits.items[i]?.isIncome ?? true,
          })),
          settings.income > 0,
        ),
        ...toRows(outs.map((t, i) => ({ ...t, label: cats.items[i]?.label, category: cats.items[i]?.category }))),
      ]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui ler o arquivo.");
    } finally {
      setBusy(null);
    }
  }

  async function onPrints(list: FileList | null) {
    const files = Array.from(list ?? []).slice(0, 6);
    if (!files.length) return;
    setFileName(files.length === 1 ? files[0].name : `${files.length} prints`);
    setBusy("print");
    try {
      // Prints são compridos: lado maior até 1800px para as letras ficarem legíveis.
      const images = await Promise.all(files.map((f) => imageToBase64(f, 1800)));
      const res = await readStatementImages({ data: { images, today: todayKey() } });
      const valid = res.items.filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t.date) && Number(t.amount) > 0);
      const outs: ReadTx[] = valid
        .filter((t) => t.direction !== "entrada")
        .map((t) => ({
          date: t.date,
          description: t.label,
          amount: Math.round(Number(t.amount) * 100) / 100,
          label: t.source ? `${t.label} (${t.source})` : t.label,
          category: t.category ?? undefined,
          // Print do Caju (ou outro vale) vira Voucher; linha com Pix vira Pix etc.
          method: detectMethod(t.label, { source: t.source, aiGuess: t.method }),
        }));
      const ins: CreditTx[] = valid
        .filter((t) => t.direction === "entrada")
        .map((t) => {
          const type = t.incomeType ?? "outros";
          return {
            date: t.date,
            amount: Math.round(Number(t.amount) * 100) / 100,
            label: t.source ? `${t.label} (${t.source})` : t.label,
            type,
            isIncome: !(type in NOT_INCOME_NOTE),
          };
        });
      if (!outs.length && !ins.length)
        toast("Não encontrei movimentações nesse print. Tente um print mais nítido da tela de extrato.");
      if (outs.length || ins.length)
        toast(`Encontrei ${ins.length} ${ins.length === 1 ? "entrada" : "entradas"} e ${outs.length} ${outs.length === 1 ? "gasto" : "gastos"}.`);
      setRows([...creditRows(ins, settings.income > 0), ...toRows(outs)]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui ler o print.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <p className="text-xs text-muted-foreground">
        <b>Caju e outros apps:</b> tire print da tela de extrato (pode mandar vários de uma vez).{" "}
        <b>Nubank:</b> exporte a fatura ou o extrato em .csv. <b>Caixa e XP:</b> baixe o extrato em <b>.ofx</b>. Gastos
        e entradas e entradas (salário, Pix recebido) que você já lançou aparecem desmarcados; transferências entre suas contas e estornos também.
      </p>
      {missingTable && (
        <p className="mt-3 rounded-xl bg-[color:var(--strawberry-pale)] p-3 text-xs text-[color:var(--strawberry)]">
          As entradas (ganhos) ainda não podem ser salvas: falta aplicar no Lovable a migration <b>entradas</b>. Os
          gastos funcionam normalmente.
        </p>
      )}
      <label className="mt-3 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[color:var(--strawberry-soft)] p-5 text-sm text-[color:var(--strawberry)] cursor-pointer hover:bg-[color:var(--pink-bg)]/60">
        {busy === "print" ? <Loader2 size={18} className="animate-spin" /> : <ImageIcon size={18} />}
        {busy === "print" ? "Lendo os prints…" : "Enviar print do extrato (Caju etc.)"}
        <input
          type="file"
          accept="image/*"
          multiple
          hidden
          disabled={!!busy}
          onChange={(e) => {
            onPrints(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <label className="mt-2 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[color:var(--matcha-soft)] p-4 text-sm text-[color:var(--matcha-deep)] cursor-pointer hover:bg-[color:var(--matcha-pale)]/50">
        {busy === "file" ? <Loader2 size={18} className="animate-spin" /> : <Receipt size={18} />}
        {busy === "file" ? "Lendo e organizando…" : "Escolher arquivo do banco (.csv, .ofx)"}
        <input
          type="file"
          accept=".csv,.ofx,text/csv"
          hidden
          disabled={!!busy}
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {fileName && !busy && rows.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{fileName}</p>}
      <ReviewList
        rows={rows}
        setRows={setRows}
        onSaved={() => {
          setRows([]);
          setFileName("");
          onDone();
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Aba 4: conversas do WhatsApp exportadas → demandas
// ---------------------------------------------------------------------------
function daysAgoIso(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return todayKey(d);
}

function WhatsAppTab({ onDone }: { onDone: () => void }) {
  const [period, setPeriod] = useState(7);
  const [chats, setChats] = useState<ChatExport[]>([]);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const myName = typeof localStorage !== "undefined" ? localStorage.getItem(NAME_KEY) ?? "" : "";

  async function onFiles(list: FileList | null) {
    const files = Array.from(list ?? []).slice(0, 10);
    if (!files.length) return;
    try {
      const read = await Promise.all(files.map((f) => readWhatsAppExport(f, daysAgoIso(period))));
      setChats((prev) => [...prev, ...read].slice(0, 10));
      const empty = read.filter((c) => !c.messages).map((c) => c.name);
      if (empty.length) toast(`Sem mensagens no período em: ${empty.join(", ")}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui ler a conversa.");
    }
  }

  async function analyze() {
    const withText = chats.filter((c) => c.messages > 0);
    if (!withText.length) return;
    setBusy(true);
    try {
      const res = await extractChatTasks({
        data: {
          chats: withText.map((c) => ({ name: c.name, text: c.text.slice(-200_000) })),
          myName,
          today: todayKey(),
          now: nowHHMM(),
        },
      });
      setRows(res.items.map((p) => ({ p, on: true })));
      if (!res.items.length) toast("Não encontrei demandas para você nessas conversas ✿");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-xs text-muted-foreground">
        No WhatsApp: abra a conversa ou o grupo → <b>⋮</b> → <b>Mais</b> → <b>Exportar conversa</b> →{" "}
        <b>Sem mídia</b> → salve no aparelho. Depois escolha o arquivo aqui (pode juntar várias conversas).
      </p>
      <div className="mt-3 flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Ler mensagens dos últimos</span>
        <select
          value={period}
          onChange={(e) => {
            setPeriod(Number(e.target.value));
            setChats([]);
            setRows([]);
          }}
          className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
        >
          {[1, 3, 7, 14, 30].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? "1 dia" : `${n} dias`}
            </option>
          ))}
        </select>
      </div>
      <label className="mt-3 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[color:var(--matcha-soft)] p-5 text-sm text-[color:var(--matcha-deep)] cursor-pointer hover:bg-[color:var(--matcha-pale)]/50">
        <MessageCircle size={18} />
        Escolher conversas exportadas (.txt ou .zip)
        <input
          type="file"
          accept=".txt,.zip,text/plain,application/zip"
          multiple
          hidden
          onChange={(e) => {
            onFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {chats.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {chats.map((c, i) => (
            <li key={i} className="flex items-center justify-between gap-2">
              <span className="truncate">💬 {c.name}</span>
              <span className="shrink-0">
                {c.messages} msgs
                <button
                  onClick={() => setChats(chats.filter((_, j) => j !== i))}
                  className="ml-2 align-middle"
                  aria-label={`Tirar ${c.name}`}
                >
                  <X size={12} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <button
        onClick={analyze}
        disabled={busy || !chats.some((c) => c.messages > 0)}
        className="mt-3 w-full flex items-center justify-center gap-2 rounded-full py-3 text-sm font-medium text-white bg-[color:var(--matcha-deep)] disabled:opacity-40"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
        Ver o que preciso fazer
      </button>
      <ReviewList
        rows={rows}
        setRows={setRows}
        onSaved={() => {
          setRows([]);
          setChats([]);
          onDone();
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Botão flutuante + janela
// ---------------------------------------------------------------------------
export function QuickCapture() {
  const [open, setOpen] = useState(false);
  useIncomeEntries(); // carrega as entradas para evitar lançar em dobro
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Anotar rápido"
        className="fixed z-40 right-5 bottom-28 lg:bottom-8 h-16 w-16 rounded-full grid place-items-center text-white shadow-lg shadow-[color:var(--strawberry)]/30 bg-[color:var(--strawberry)] hover:scale-105 active:scale-95 transition-transform"
      >
        <Mic size={26} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[color:var(--background)]">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              <span className="text-[color:var(--matcha-deep)]">me </span>
              <span className="font-script text-[color:var(--strawberry)] text-3xl">conta</span>
            </DialogTitle>
            <DialogDescription>Fale do seu jeito. Eu organizo e você só confirma.</DialogDescription>
          </DialogHeader>
          <Tabs defaultValue="capture">
            <TabsList className="grid grid-cols-4 w-full rounded-full bg-[color:var(--matcha-pale)]">
              <TabsTrigger value="capture" className="rounded-full px-1">Anotar</TabsTrigger>
              <TabsTrigger value="meeting" className="rounded-full px-1">Reunião</TabsTrigger>
              <TabsTrigger value="whatsapp" className="rounded-full px-1">WhatsApp</TabsTrigger>
              <TabsTrigger value="statement" className="rounded-full px-1">Extrato</TabsTrigger>
            </TabsList>
            <TabsContent value="capture" className="mt-4">
              <CaptureTab onDone={() => setOpen(false)} />
            </TabsContent>
            <TabsContent value="meeting" className="mt-4">
              <MeetingTab onDone={() => setOpen(false)} />
            </TabsContent>
            <TabsContent value="whatsapp" className="mt-4">
              <WhatsAppTab onDone={() => setOpen(false)} />
            </TabsContent>
            <TabsContent value="statement" className="mt-4">
              <StatementTab onDone={() => setOpen(false)} />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}
