export type Role = "marketing" | "admissions";

export type PlanStatus =
  | "draft"
  | "plan_approved"
  | "assets_drafted"
  | "ready_to_launch"
  | "launched";

export type AssetKind = "ad" | "landing" | "form";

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

export interface FormField {
  name: string;
  type: string;
  required: boolean;
}

export interface AssetContent {
  headline: string;
  description: string;
  body: string;
  fields: FormField[];
}

export interface Asset {
  id: string;
  kind: AssetKind;
  channel: string | null;
  content: AssetContent;
  approved: boolean;
}

export interface AuditEvent {
  id: string;
  userId: string;
  role: Role;
  action: string;
  planId: string;
  assetId: string | null;
  timestamp: string;
}

export interface LiveCampaign {
  channel: string;
  kind: AssetKind;
  budget: number;
  headline: string;
}

export interface CampaignPlan {
  id: string;
  status: PlanStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  brief: Brief;
  options: ChannelOption[];
  assets: Asset[];
  launchedAt?: string;
  live?: LiveCampaign[];
}

export interface Database {
  users: User[];
  plans: CampaignPlan[];
  audit: AuditEvent[];
}

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}
