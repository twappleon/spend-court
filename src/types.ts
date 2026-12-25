export type CurrencyCode = 'TWD' | 'HKD' | 'CNY' | 'USD' | 'JPY';

export type RequestCategory =
  | 'food'
  | 'tech'
  | 'fashion'
  | 'big_impulse'
  | 'tiny_absurd'
  | 'lifestyle';

export type AiTone = 'roast' | 'approve_lean' | 'warning' | 'absurd';

export type VoteDecision = 'approve' | 'reject';

export interface UserProfile {
  ownerId: string;
  alias: string;
  totalVotesCast: number;
  totalApproved: number;
  totalRejected: number;
  totalSavedTwd: number;
  createdAt: number;
  updatedAt: number;
}

export interface ApprovalRequest {
  id: string;
  ownerId: string;
  authorAlias: string;
  title: string;
  price: number;
  currency: CurrencyCode;
  priceTwd: number;
  reason: string;
  category: RequestCategory;
  durationHours: number;
  expiresAt: number;
  createdAt: number;
  approveCount: number;
  rejectCount: number;
  watcherCount: number;
  aiVerdict: string;
  aiTone: AiTone;
  priceComparison: string;
  resisted: boolean;
  featured: boolean;
  groupId?: string;
}

export interface VoteRecord {
  id: string;
  requestId: string;
  ownerId: string;
  voterAlias: string;
  decision: VoteDecision;
  comment: string;
  createdAt: number;
}

export interface WatchRecord {
  id: string;
  requestId: string;
  ownerId: string;
  createdAt: number;
}

export interface ApprovalGroup {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  inviteCode: string;
  lastJoinProof: string;
  memberIds: string[];
  createdAt: number;
}

export interface GroupInvite {
  groupId: string;
  groupName: string;
  ownerId: string;
  createdAt: number;
}
