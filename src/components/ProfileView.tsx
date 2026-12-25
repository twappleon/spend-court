import React, { useState } from 'react';
import {
  Award,
  Check,
  Edit3,
  Eye,
  Gavel,
  LogOut,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type {
  ApprovalRequest,
  CurrencyCode,
  UserProfile,
  VoteDecision,
  VoteRecord,
} from '../types';
import {
  formatMoney,
  fromTwd,
  getJudgeRank,
} from '../utils/judgeEngine';
import { RequestCard } from './RequestCard';
import {
  CREATOR_STICKER,
  getLineStickerStoreUrl,
  getOptionalTipJar,
  trackMonetizeClick,
} from '../utils/monetization';

interface ProfileViewProps {
  uid: string | null;
  profile: UserProfile | null;
  displayCurrency: CurrencyCode;
  allRequests: ApprovalRequest[];
  allVotes: VoteRecord[];
  watchedIds: Set<string>;
  onSignIn: () => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onUpdateAlias: (alias: string) => Promise<void>;
  onVote: (request: ApprovalRequest, decision: VoteDecision, comment: string) => Promise<void>;
  onToggleWatch: (request: ApprovalRequest) => Promise<void>;
  onOpenDetail?: (request: ApprovalRequest) => void;
  onOpenPoster: (request: ApprovalRequest, topRemark?: string) => void;
  onConfirmResisted: (request: ApprovalRequest) => Promise<void>;
  onDeleteRequest: (request: ApprovalRequest) => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  uid,
  profile,
  displayCurrency,
  allRequests,
  allVotes,
  watchedIds,
  onSignIn,
  onSignOut,
  onUpdateAlias,
  onVote,
  onToggleWatch,
  onOpenDetail,
  onOpenPoster,
  onConfirmResisted,
  onDeleteRequest,
}) => {
  const [subTab, setSubTab] = useState<'mine' | 'judged' | 'watched'>('mine');
  const [editingAlias, setEditingAlias] = useState(false);
  const [aliasDraft, setAliasDraft] = useState('');

  if (!uid || !profile) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center border border-[#E7DEC8] shadow-xs mt-2">
        <div className="w-16 h-16 mx-auto rounded-full bg-[#E6FAF3] text-[#00A878] flex items-center justify-center mb-4">
          <Award className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-extrabold text-[#18181B] mb-1.5">
          領取你的「消費法庭」執照
        </h3>
        <p className="text-xs text-[#6E7C76] leading-relaxed mb-5">
          登入後會自動配發匿名編號（如理性消費者4460331），累積審案晉升頭銜（實習書記官 → 鐵面御史 → 終極錢包守護神），並記錄你成功守住了多少錢！
        </p>
        <button
          type="button"
          onClick={() => void onSignIn()}
          className="px-6 py-2.5 rounded-full bg-[#00A878] text-white text-sm font-bold hover:bg-[#008F66] cursor-pointer"
        >
          使用 Google 帳號登入
        </button>
      </div>
    );
  }

  const rank = getJudgeRank(profile.totalVotesCast);
  const savedDisplay =
    displayCurrency === 'TWD'
      ? formatMoney(Math.round(profile.totalSavedTwd), 'TWD')
      : formatMoney(fromTwd(profile.totalSavedTwd, displayCurrency), displayCurrency);

  const votesByReq = new Map<string, VoteRecord[]>();
  const myVotesByReq = new Map<string, VoteRecord>();
  for (const v of allVotes) {
    const arr = votesByReq.get(v.requestId) ?? [];
    arr.push(v);
    votesByReq.set(v.requestId, arr);
    if (v.ownerId === uid) myVotesByReq.set(v.requestId, v);
  }

  const myRequests = allRequests.filter((r) => r.ownerId === uid);
  const judgedRequests = allRequests.filter((r) => myVotesByReq.has(r.id));
  const watchedRequests = allRequests.filter((r) => watchedIds.has(r.id));

  const shownList =
    subTab === 'mine' ? myRequests : subTab === 'judged' ? judgedRequests : watchedRequests;

  const handleSaveAlias = async () => {
    if (!aliasDraft.trim()) return;
    await onUpdateAlias(aliasDraft.trim());
    setEditingAlias(false);
  };

  return (
    <div className="space-y-4">
      {/* Rank & Savings Hero Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1D4ED8] to-[#00A878] text-white p-5 shadow-lg relative overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-2xl shrink-0">
              {rank.badge}
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#FFD43B]/20 text-[#FFD43B] text-[11px] font-bold mb-1">
                {rank.title}
              </div>
              {editingAlias ? (
                <div className="flex items-center gap-1.5 min-w-0">
                  <input
                    type="text"
                    maxLength={32}
                    value={aliasDraft}
                    onChange={(e) => setAliasDraft(e.target.value)}
                    className="flex-1 min-w-0 w-full max-w-[160px] rounded-lg bg-white/15 border border-white/30 px-2 py-1 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveAlias()}
                    className="p-1.5 rounded-lg bg-[#FFD43B] text-[#22352E] shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <h2 className="text-base font-extrabold truncate">{profile.alias}</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setAliasDraft(profile.alias);
                      setEditingAlias(true);
                    }}
                    className="text-white/65 hover:text-white cursor-pointer"
                    title="修改匿名暱稱"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] text-white/85 cursor-pointer shrink-0"
          >
            <LogOut className="w-3 h-3" /> 登出
          </button>
        </div>

        {/* Rank Progress */}
        <div className="mt-4">
          <div className="flex justify-between text-[11px] text-white/75 mb-1">
            <span>已審理 {profile.totalVotesCast} 件案件</span>
            <span>
              {rank.nextTitle && rank.nextAt
                ? `距離「${rank.nextTitle}」還差 ${Math.max(0, rank.nextAt - profile.totalVotesCast)} 案`
                : '已達最高判官殿堂！'}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#FFD43B] rounded-full transition-all duration-500"
              style={{ width: `${rank.progress}%` }}
            />
          </div>
        </div>

        {/* Savings & Stats Grid */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-[10px] text-white/70 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#9AE3C4]" /> 守護金額
            </div>
            <div className="text-base font-black text-[#FFD43B] tabular-nums mt-0.5 truncate">
              {savedDisplay}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-[10px] text-white/70 flex items-center gap-1">
              <Gavel className="w-3 h-3" /> 勸退次數
            </div>
            <div className="text-base font-black tabular-nums mt-0.5">
              {profile.totalRejected}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-[10px] text-white/70 flex items-center gap-1">
              <Wallet className="w-3 h-3" /> 准買次數
            </div>
            <div className="text-base font-black tabular-nums mt-0.5">
              {profile.totalApproved}
            </div>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-2 bg-white p-1.5 rounded-2xl border border-[#E7DEC8]">
        {[
          { id: 'mine' as const, label: `我發的單 (${myRequests.length})` },
          { id: 'judged' as const, label: `我審的單 (${judgedRequests.length})` },
          { id: 'watched' as const, label: `我圍觀的 (${watchedRequests.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              subTab === t.id
                ? 'bg-[#00A878] text-white'
                : 'text-[#61706A] hover:bg-[#F7F1E3]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filtered List */}
      {shownList.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center border border-[#E7DEC8]">
          <div className="text-2xl mb-2">
            {subTab === 'mine' ? '📝' : subTab === 'judged' ? '⚖️' : '👀'}
          </div>
          <p className="text-sm font-bold text-[#3F4D47] mb-1">
            {subTab === 'mine'
              ? '你還沒有提交過購買審批單'
              : subTab === 'judged'
              ? '你還沒有審批過任何案件'
              : '你還沒有圍觀任何審批單'}
          </p>
          <p className="text-xs text-[#828F89]">
            {subTab === 'mine'
              ? '點右下角綠色按鈕，把想買的東西丟上來讓大家審審看！'
              : subTab === 'judged'
              ? '回廣場當一回鐵面判官，幫陌生人守住錢包吧！'
              : '在廣場卡片右上角點「圍觀」，就能追蹤這筆消費的最終結局！'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {shownList.map((req) => (
            <RequestCard
              key={req.id}
              request={req}
              displayCurrency={displayCurrency}
              votes={votesByReq.get(req.id) ?? []}
              userVote={myVotesByReq.get(req.id)}
              isWatching={watchedIds.has(req.id)}
              isOwner={req.ownerId === uid}
              onOpenDetail={onOpenDetail}
              onVote={onVote}
              onToggleWatch={onToggleWatch}
              onOpenPoster={onOpenPoster}
              onConfirmResisted={onConfirmResisted}
              onDelete={onDeleteRequest}
            />
          ))}
        </div>
      )}

      {/* Subtle watch hint */}
      {subTab === 'watched' && watchedRequests.length > 0 && (
        <p className="text-center text-[11px] text-[#8A9691] flex items-center justify-center gap-1">
          <Eye className="w-3 h-3" /> 隨時回來看看你圍觀的案件最後有沒有剁手！
        </p>
      )}

      {/* Earned-moment subtle creator support note (shown only after saving or judging >= 3 cases) */}
      {(profile.totalSavedTwd > 0 || profile.totalVotesCast >= 3) && (() => {
        const tipJar = getOptionalTipJar('profile_earned');
        return (
          <div className="rounded-2xl bg-[#FFF8D6] border-2 border-[#18181B]/25 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="text-[11px] text-[#451A03] leading-relaxed">
              <strong className="font-black text-[#18181B]">
                🐸 謝啦大判官！本站永遠免費無廣告
              </strong>
              <span className="ml-1">
                若覺得有趣，歡迎順手看看同作者「{CREATOR_STICKER.name}」原創 LINE 貼圖～
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <a
                href={getLineStickerStoreUrl('profile_earned')}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackMonetizeClick('profile_earned', 'line_sticker_bobo')}
                className="px-3 py-1.5 rounded-full bg-[#00A878] text-white border border-[#18181B] text-[11px] font-black whitespace-nowrap"
              >
                逛波波貼圖 →
              </a>
              {tipJar && (
                <a
                  href={tipJar.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackMonetizeClick('profile_earned', 'tip_jar')}
                  className="px-3 py-1.5 rounded-full bg-white text-[#18181B] border border-[#18181B] text-[11px] font-black whitespace-nowrap"
                >
                  🧋 {tipJar.label}
                </a>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
