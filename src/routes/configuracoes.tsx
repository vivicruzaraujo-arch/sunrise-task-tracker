import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useSettings, actions } from "@/lib/store";
import { LogOut, Save } from "lucide-react";
import { signOut } from "@/lib/auth";
import { setShowVoucher, useShowVoucher } from "@/lib/prefs";

export const Route = createFileRoute("/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — Rotina" },
      { name: "description", content: "Defina suas metas e preferências diárias." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);
  const showVoucher = useShowVoucher();

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  function save(e: React.FormEvent) {
    e.preventDefault();
    actions.updateSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <header className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--pink)] font-medium">
            Preferências
          </p>
          <h1 className="font-serif text-3xl md:text-5xl mt-2">Configurações</h1>
        </header>

        <form onSubmit={save} className="card-base p-6 md:p-8 space-y-6">
          <Group title="Metas diárias">
            <Field label="Meta de calorias (kcal)">
              <input
                type="number"
                value={form.kcalGoal}
                onChange={(e) => setForm({ ...form, kcalGoal: Number(e.target.value) })}
                className="input"
              />
            </Field>
            <Field label="Meta de páginas">
              <input
                type="number"
                value={form.pagesGoal}
                onChange={(e) => setForm({ ...form, pagesGoal: Number(e.target.value) })}
                className="input"
              />
            </Field>
            <Field label="Gasto máximo diário (R$)">
              <input
                type="number"
                step="0.01"
                value={form.spendMax}
                onChange={(e) => setForm({ ...form, spendMax: Number(e.target.value) })}
                className="input"
              />
            </Field>
            <Field label="Meta de litros de água (L)">
              <input
                type="number"
                min={0.5}
                step={0.1}
                value={form.waterGoal}
                onChange={(e) => setForm({ ...form, waterGoal: Number(e.target.value) })}
                className="input"
              />
            </Field>
          </Group>

          <Group title="Horários fixos">
            <Field label="Horário de trabalho (padrão)">
              <input
                value={form.workTime}
                onChange={(e) => setForm({ ...form, workTime: e.target.value })}
                placeholder="09:00-18:00"
                className="input"
              />
            </Field>
            <div>
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                Horário por dia da semana (deixe vazio para usar o padrão)
              </span>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(["1","2","3","4","5","6","0"] as const).map((d) => {
                  const labels: Record<string,string> = {
                    "0":"Domingo","1":"Segunda","2":"Terça","3":"Quarta",
                    "4":"Quinta","5":"Sexta","6":"Sábado",
                  };
                  return (
                    <label key={d} className="flex items-center gap-2 text-sm">
                      <span className="w-20 text-xs text-muted-foreground">{labels[d]}</span>
                      <input
                        value={form.workTimes?.[d] ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            workTimes: {
                              ...form.workTimes,
                              [d]: e.target.value,
                            },
                          })
                        }
                        placeholder={form.workTime || "09:00-18:00"}
                        className="input flex-1"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
            <Field label="Horário de leitura">
              <input
                value={form.readingTime}
                onChange={(e) => setForm({ ...form, readingTime: e.target.value })}
                placeholder="21:00-22:00"
                className="input"
              />
            </Field>
            <Field label="Horário de estudos">
              <input
                value={form.studyTime}
                onChange={(e) => setForm({ ...form, studyTime: e.target.value })}
                placeholder="19:00-20:00"
                className="input"
              />
            </Field>
          </Group>

          <Group title="Livro atual">
            <Field label="Título">
              <input
                value={form.currentBook.title}
                onChange={(e) =>
                  setForm({
                    ...form,
                    currentBook: { ...form.currentBook, title: e.target.value },
                  })
                }
                className="input"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Página atual">
                <input
                  type="number"
                  value={form.currentBook.page}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      currentBook: {
                        ...form.currentBook,
                        page: Number(e.target.value),
                      },
                    })
                  }
                  className="input"
                />
              </Field>
              <Field label="Total de páginas">
                <input
                  type="number"
                  value={form.currentBook.total}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      currentBook: {
                        ...form.currentBook,
                        total: Number(e.target.value),
                      },
                    })
                  }
                  className="input"
                />
              </Field>
            </div>
          </Group>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md bg-[color:var(--pink)] text-white px-4 py-2.5 text-sm font-medium hover:opacity-90"
            >
              <Save size={16} /> Salvar
            </button>
            {saved && (
              <span className="text-sm text-[color:var(--teal-deep)]">
                Tudo certo ✓
              </span>
            )}
          </div>
        </form>

        <div className="card-base p-6 md:p-8 mt-6">
          <h3 className="font-serif text-lg mb-3">Finanças</h3>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showVoucher}
              onChange={(e) => setShowVoucher(e.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>
              <span className="block">Mostrar o voucher (Caju) nas finanças</span>
              <span className="block text-xs text-muted-foreground mt-1">
                Desligado, o cartão do Caju e a forma “Voucher (Caju)” somem das finanças. Os gastos com voucher continuam fora do seu dinheiro. Vale só neste aparelho.
              </span>
            </span>
          </label>
        </div>

        <button
          type="button"
          onClick={async () => {
            await signOut();
            navigate({ to: "/auth" });
          }}
          className="mt-8 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm text-muted-foreground hover:bg-muted"
        >
          <LogOut size={16} /> Sair da conta
        </button>
      </div>

      <style>{`
        .input {
          width: 100%;
          border-radius: 8px;
          border: 1px solid var(--color-input);
          background: var(--color-background);
          padding: 0.55rem 0.75rem;
          font-size: 0.875rem;
        }
        .input:focus {
          outline: none;
          border-color: var(--pink);
          box-shadow: 0 0 0 3px color-mix(in oklab, var(--pink) 20%, transparent);
        }
      `}</style>
    </AppLayout>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-serif text-lg mb-3">{title}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
