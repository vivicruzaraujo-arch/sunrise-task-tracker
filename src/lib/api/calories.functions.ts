import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const estimateFoodCalories = createServerFn({ method: "POST" })
  .inputValidator(z.object({ food: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const { estimateCalories } = await import("./calories.server");
    return estimateCalories(data.food);
  });
