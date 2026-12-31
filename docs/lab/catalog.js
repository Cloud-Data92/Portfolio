import { pipeline } from "./pipeline.js";
import { webhook } from "./webhook.js";
import { capacity } from "./capacity.js";
pipeline.variants = [{ layer: "Staging", mode: "Mixed defects" }];
webhook.variants = [
  { mode: "Status conflict", rule: "Event time" },
  { window: 15 },
];
capacity.variants = [
  { radius: 2, mix: 0, weekday: "Friday" },
  { peak: "Central +30%", window: "AM" },
];
export const cases = { pipeline, webhook, capacity };
import { risk, billing, commerce } from "./finance.js";
Object.assign(cases, { risk, billing, commerce });
