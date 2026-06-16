import { Droplet, Minus, Plus } from "lucide-react";
import { actions, useSettings } from "@/lib/store";
import { SectionCard, Progress } from "../SectionCard";

export function WaterSection({
  dateKey,
  cups,
}: {
  dateKey: string;
  cups: number;
}) {
  const settings = useSettings();
  const goal = settings.waterGoal || 8;
  const pct = (cups / goal) * 100;

  return (
    <SectionCard
      title="Consumo de água"
      accent="teal"
      icon={<Droplet size={18} className="text-[color:var(--teal)]" />}
      right={
        <span className="text-xs whitespace-nowrap">
          <span className="font-medium text-[color:var(--teal-deep)]">{cups}</span>
          <span className="text-muted-foreground"> / {goal} copos</span>
        </span>
      }
    >
      <Progress value={pct} color="teal" />

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={() => actions.setWater(dateKey, cups - 1)}
          className="h-10 w-10 rounded-full border border-border grid place-items-center hover:bg-muted transition"
          aria-label="Menos"
        >
          <Minus size={16} />
        </button>
        <div className="flex-1 text-center">
          <p className="font-serif text-3xl leading-none">{cups}</p>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide mt-1">
            copos hoje
          </p>
        </div>
        <button
          onClick={() => actions.setWater(dateKey, cups + 1)}
          className="h-10 w-10 rounded-full bg-[color:var(--teal)] text-white grid place-items-center hover:opacity-90 transition"
          aria-label="Mais"
        >
          <Plus size={16} />
        </button>
      </div>
    </SectionCard>
  );
}
