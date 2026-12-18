export type Role = "marketing" | "admissions";

export type PlanStatus =
  | "draft"
  | "plan_approved"
  | "assets_drafted"
  | "ready_to_launch"
  | "launched";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface Brief {
  eventType: string;
  program: string;
  title: string;
  datetime: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface ChannelOption {
  id: string;
  channel: string;
  audience: string;
  reason: string;
  budget: number;
  costPerRegistration: number;
  selected: boolean;
}

export interface CampaignPlan {
  id: string;
  status: PlanStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  brief: Brief;
  options: ChannelOption[];
}
