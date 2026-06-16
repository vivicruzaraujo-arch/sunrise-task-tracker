import { Droplet, Minus, Plus } from "lucide-react";
import { actions, useSettings } from "@/lib/store";
import { SectionCard, Progress } from "../SectionCard";

const STEP = 0.25; // litros por toque (≈ 1 copo)

function fmt(n: number) {
  return (Math.round(n * 100) / 100).toFixed(n % 1 === 0 ? 1 : 2);
}

export function WaterSection({
  dateKey,
  liters,
}: {
  dateKey: string;
  liters: number;
}) {
  const settings = useSettings();
  const goal = settings.waterGoal || 2.5;
  const pct = (liters / goal) * 100;

  return (
    <SectionCard
      title="Consumo de água"
      accent="teal"
      icon={<Droplet size={18} className="text-[color:var(--teal)]" />}
      right={
        <span className="text-xs whitespace-nowrap">
          <span className="font-medium text-[color:var(--teal-deep)]">{fmt(liters)}</span>
          <span className="text-muted-foreground"> / {fmt(goal)} L</span>
        </span>
      }
    >
      <Progress value={pct} color="teal" />

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={() => actions.setWater(dateKey, liters - STEP)}
          className="h-10 w-10 rounded-full border border-border grid place-items-center hover:bg-muted transition"
          aria-label="Menos"
        >
          <Minus size={16} />
        </button>
        <div className="flex-1 text-center">
          <p className="font-serif text-3xl leading-none">
            {fmt(liters)}<span className="text-base text-muted-foreground ml-1">L</span>
          </p>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide mt-1">
            hoje · +{fmt(STEP)} L por toque
          </p>
        </div>
        <button
          onClick={() => actions.setWater(dateKey, liters + STEP)}
          className="h-10 w-10 rounded-full bg-[color:var(--teal)] text-white grid place-items-center hover:opacity-90 transition"
          aria-label="Mais"
        >
          <Plus size={16} />
        </button>
      </div>
    </SectionCard>
  );
}
