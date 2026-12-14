import { useState } from "react";
import { Plus, Trash2, Apple, Sparkles, Loader2 } from "lucide-react";
import { actions, type FoodItem, type MealKey, useSettings } from "@/lib/store";
import { estimateFoodCalories } from "@/lib/api/calories.functions";
import { SectionCard, Progress } from "../SectionCard";


const meals: { key: MealKey; label: string }[] = [
  { key: "breakfast", label: "Café" },
  { key: "lunch", label: "Almoço" },
  { key: "snack", label: "Lanche" },
  { key: "dinner", label: "Jantar" },
];

export function FoodSection({
  dateKey,
  food,
}: {
  dateKey: string;
  food: FoodItem[];
}) {
  const settings = useSettings();
  const [active, setActive] = useState<MealKey>("breakfast");
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [estimating, setEstimating] = useState(false);
  const [aiHint, setAiHint] = useState<string | null>(null);

  const total = food.reduce((s, f) => s + (Number(f.kcal) || 0), 0);
  const pct = (total / settings.kcalGoal) * 100;

  async function estimate() {
    if (!name.trim() || estimating) return;
    setEstimating(true);
    setAiHint(null);
    try {
      const res = await estimateFoodCalories({ data: { food: name.trim() } });
      setKcal(String(res.kcal));
      setAiHint(`Estimativa da IA · ${res.label}`);
    } catch (err) {
      setAiHint(err instanceof Error ? err.message : "Falha ao estimar.");
    } finally {
      setEstimating(false);
    }
  }

  function add() {
    if (!name.trim() || !kcal) return;
    actions.addFood(dateKey, {
      meal: active,
      name: name.trim(),
      kcal: Number(kcal) || 0,
    });
    setName("");
    setKcal("");
    setAiHint(null);
  }

  const filtered = food.filter((f) => f.meal === active);


  return (
    <SectionCard
      title="Alimentação & calorias"
      accent="pink"
      icon={<Apple size={18} className="text-[color:var(--pink)]" />}
      right={
        <span className="text-xs whitespace-nowrap">
          <span className="font-medium text-[color:var(--pink)]">{total}</span>
          <span className="text-muted-foreground"> / {settings.kcalGoal} kcal</span>
        </span>
      }
    >
      <Progress value={pct} color="pink" />

      <div className="mt-4 flex flex-wrap gap-2">
        {meals.map((m) => (
          <button
            key={m.key}
            onClick={() => setActive(m.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
              active === m.key
                ? "bg-[color:var(--pink)] text-white"
                : "bg-[color:var(--pink-bg)] text-[color:var(--teal-deep)] hover:opacity-80"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <ul className="mt-4 divide-y divide-border">
        {filtered.length === 0 && (
          <li className="text-sm text-muted-foreground py-3">
            Nada registrado em {meals.find((m) => m.key === active)?.label}.
          </li>
        )}
        {filtered.map((f) => (
          <li key={f.id} className="flex items-center gap-3 py-2.5 group">
            <div className="flex-1 min-w-0">
              <p className="text-sm">{f.name}</p>
            </div>
            <span className="text-sm font-medium text-[color:var(--pink)]">
              {f.kcal} kcal
            </span>
            <button
              onClick={() => actions.removeFood(dateKey, f.id)}
              className="p-2 -m-1 rounded-full can-hover:opacity-0 can-hover:group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_6rem] sm:grid-cols-[minmax(0,1fr)_6rem_auto_auto] gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Alimento"
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <input
          value={kcal}
          onChange={(e) => setKcal(e.target.value)}
          type="number"
          placeholder="kcal"
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <button
          onClick={estimate}
          disabled={!name.trim() || estimating}
          title="Estimar calorias com IA"
          className="inline-flex items-center justify-center gap-1 rounded-md border border-[color:var(--teal)] text-[color:var(--teal-deep)] px-3 py-2 text-sm font-medium hover:bg-[color:var(--teal-soft)] transition disabled:opacity-40"
        >
          {estimating ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Sparkles size={16} />
          )}
          <span className="sm:hidden">Estimar kcal</span>
        </button>
        <button
          onClick={add}
          className="inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--pink)] text-white px-3 py-2 text-sm font-medium hover:opacity-90 transition"
        >
          <Plus size={16} /> Adicionar
        </button>
      </div>
      {aiHint && (
        <p className="mt-2 text-xs text-muted-foreground">{aiHint}</p>
      )}

    </SectionCard>
  );
}
