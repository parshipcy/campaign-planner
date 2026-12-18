import type { ChannelOption } from "./types";

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function estimatedRegistrations(option: ChannelOption): number {
  if (option.costPerRegistration <= 0) return 0;
  return Math.floor(option.budget / option.costPerRegistration);
}

export function selectedRegistrationTotal(options: ChannelOption[]): number {
  return options
    .filter((option) => option.selected)
    .reduce((sum, option) => sum + estimatedRegistrations(option), 0);
}

export function selectedBudgetTotal(options: ChannelOption[]): number {
  return options
    .filter((option) => option.selected)
    .reduce((sum, option) => sum + option.budget, 0);
}
