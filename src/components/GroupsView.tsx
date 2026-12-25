import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  LogOut,
  Plus,
  Users,
} from 'lucide-react';
import type {
  ApprovalGroup,
  ApprovalRequest,
  CurrencyCode,
  VoteDecision,
  VoteRecord,
} from '../types';
import {
  subscribeGroupRequests,
  subscribeGroupVotes,
} from '../services/firestoreService';
import { RequestCard } from './RequestCard';
import { RequestDetailModal } from './RequestDetailModal';

interface GroupsViewProps {
  uid: string | null;
  groups: ApprovalGroup[];
  displayCurrency: CurrencyCode;
  onRequireSignIn: () => Promise<boolean>;
  onCreateGroup: (name: string, description: string) => Promise<void>;
  onJoinGroup: (inviteCode: string) => Promise<void>;
  onLeaveGroup: (groupId: string) => Promise<void>;
  onOpenCreateForGroup: (groupId: string) => void;
  onVote: (request: ApprovalRequest, decision: VoteDecision, comment: string) => Promise<void>;
  onOpenPoster: (request: ApprovalRequest, topRemark?: string) => void;
  onConfirmResisted: (request: ApprovalRequest) => Promise<void>;
  onDeleteRequest: (request: ApprovalRequest) => Promise<void>;
}

export const GroupsView: React.FC<GroupsViewProps> = ({
  uid,
  groups,
  displayCurrency,
  onRequireSignIn,
  onCreateGroup,
  onJoinGroup,
  onLeaveGroup,
  onOpenCreateForGroup,
  onVote,
  onOpenPoster,
  onConfirmResisted,
  onDeleteRequest,
}) => {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedDetailReqId, setSelectedDetailReqId] = useState<string | null>(null);
  const [groupRequests, setGroupRequests] = useState<ApprovalRequest[]>([]);
  const [groupVotes, setGroupVotes] = useState<VoteRecord[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? null;

  useEffect(() => {
    if (!uid || !activeGroup) {
      setGroupRequests([]);
      setGroupVotes([]);
      setSelectedDetailReqId(null);
      return;
    }
    const unsubReq = subscribeGroupRequests(activeGroup.id, setGroupRequests);
    const unsubVotes = subscribeGroupVotes(activeGroup.id, setGroupVotes);
    return () => {
      unsubReq();
      unsubVotes();
    };
  }, [uid, activeGroup?.id]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onCreateGroup(newName.trim(), newDesc.trim());
      setNewName('');
      setNewDesc('');
      setShowCreateForm(false);
      setFeedback({ type: 'ok', text: '私密審批群建立完成！把邀請碼傳給朋友吧。' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : '建立群組失敗，請稍後再試。',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onJoinGroup(joinCode.trim());
      setJoinCode('');
      setFeedback({ type: 'ok', text: '成功加入私密審批群！' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : '加入群組失敗。',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!uid) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] mt-2">
        <div className="w-14 h-14 rounded-full bg-[#E6FAF3] border-2 border-[#18181B] text-[#00A878] mx-auto flex items-center justify-center mb-3">
          <Users className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-black text-[#18181B] mb-1.5">
          私密親友審批群
        </h3>
        <p className="text-xs text-[#6E7C76] leading-relaxed mb-5">
          跟另一半、室友或省錢搭子建立專屬邀請碼群組，彼此互相把關預算、勸退衝動消費。登入後即可建立或加入群組！
        </p>
        <button
          type="button"
          onClick={() => void onRequireSignIn()}
          className="px-6 py-2.5 rounded-full bg-[#00A878] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-white text-sm font-black hover:bg-[#008F66] cursor-pointer"
        >
          Google 登入啟用群組
        </button>
      </div>
    );
  }

  if (activeGroup) {
    const votesByReq = new Map<string, VoteRecord[]>();
    for (const v of groupVotes) {
      const list = votesByReq.get(v.requestId) ?? [];
      list.push(v);
      votesByReq.set(v.requestId, list);
    }
    const activeDetailReq = selectedDetailReqId
      ? groupRequests.find((r) => r.id === selectedDetailReqId) ?? null
      : null;

    return (
      <div className="space-y-3">
        {/* Group Header */}
        <div className="rounded-2xl bg-white p-4 border-2 border-[#18181B] shadow-[3px_3px_0_#18181B]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <button
              type="button"
              onClick={() => setSelectedGroupId(null)}
              className="inline-flex items-center gap-1 text-xs font-black text-[#00A878] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> 返回群組列表
            </button>
            {activeGroup.ownerId !== uid && (
              <button
                type="button"
                onClick={async () => {
                  await onLeaveGroup(activeGroup.id);
                  setSelectedGroupId(null);
                }}
                className="inline-flex items-center gap-1 text-xs text-[#9AA49F] hover:text-[#FF4D3D] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> 退出群組
              </button>
            )}
          </div>

          <h2 className="text-lg font-black text-[#18181B]">{activeGroup.name}</h2>
          {activeGroup.description && (
            <p className="text-xs text-[#6B7973] mt-0.5">{activeGroup.description}</p>
          )}

          <div className="mt-3 flex items-center justify-between flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCode(activeGroup.inviteCode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFF6FF] border border-[#18181B] text-[#00A878] text-xs font-bold cursor-pointer hover:bg-[#DBEAFE]"
            >
              <KeyRound className="w-3.5 h-3.5" />
              邀請碼：{activeGroup.inviteCode}
              {copiedCode === activeGroup.inviteCode ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenCreateForGroup(activeGroup.id)}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#00A878] border-2 border-[#18181B] text-white text-xs font-black hover:bg-[#008F66] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> 在此群組發單
            </button>
          </div>
        </div>

        {/* Group Requests */}
        {groupRequests.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center border-2 border-[#18181B]">
            <p className="text-sm font-black text-[#3D4B45] mb-1">群組內還沒有審批單</p>
            <p className="text-xs text-[#808D87] mb-4">
              把邀請碼「{activeGroup.inviteCode}」傳給朋友，發第一筆購買申請讓大家公審！
            </p>
            <button
              type="button"
              onClick={() => onOpenCreateForGroup(activeGroup.id)}
              className="px-5 py-2 rounded-full bg-[#00A878] border-2 border-[#18181B] text-white text-xs font-black cursor-pointer"
            >
              發起第一張審批單
            </button>
          </div>
        ) : (
          groupRequests.map((req) => {
            const reqVotes = votesByReq.get(req.id) ?? [];
            const myVote = reqVotes.find((v) => v.ownerId === uid);
            return (
              <RequestCard
                key={req.id}
                request={req}
                displayCurrency={displayCurrency}
                votes={reqVotes}
                userVote={myVote}
                isWatching={false}
                isOwner={req.ownerId === uid}
                isPrivateGroup
                onOpenDetail={(r) => setSelectedDetailReqId(r.id)}
                onVote={onVote}
                onOpenPoster={onOpenPoster}
                onConfirmResisted={onConfirmResisted}
                onDelete={onDeleteRequest}
              />
            );
          })
        )}

        {activeDetailReq && (
          <RequestDetailModal
            request={activeDetailReq}
            displayCurrency={displayCurrency}
            votes={votesByReq.get(activeDetailReq.id) ?? []}
            userVote={(votesByReq.get(activeDetailReq.id) ?? []).find((v) => v.ownerId === uid)}
            isWatching={false}
            isOwner={activeDetailReq.ownerId === uid}
            isPrivateGroup
            onClose={() => setSelectedDetailReqId(null)}
            onVote={onVote}
            onOpenPoster={onOpenPoster}
            onConfirmResisted={onConfirmResisted}
            onDelete={onDeleteRequest}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {feedback && (
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'bg-[#E6FAF3] text-[#00A878] border border-[#CDE2D8]'
              : 'bg-[#FFF0EE] text-[#D92D20] border border-[#FFB8B0]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Join by Invite Code */}
      <form
        onSubmit={handleJoin}
        className="rounded-2xl bg-white p-4 border-2 border-[#18181B] shadow-[3px_3px_0_#18181B]"
      >
        <div className="text-xs font-black text-[#00A878] mb-2 flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5" /> 輸入親友邀請碼加入審批群
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            maxLength={8}
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="輸入 8 碼邀請碼（如 SAVE8821）"
            className="flex-1 min-w-0 w-full rounded-xl bg-[#FFF9EB] border-2 border-[#18181B] px-3 py-2 text-sm font-mono uppercase tracking-wider text-[#18181B] focus:outline-none focus:border-[#00A878]"
          />
          <button
            type="submit"
            disabled={busy || joinCode.trim().length < 8}
            className="px-4 py-2 rounded-xl bg-[#00A878] border-2 border-[#18181B] text-white text-xs font-black hover:bg-[#008F66] disabled:opacity-50 shrink-0 whitespace-nowrap cursor-pointer"
          >
            加入
          </button>
        </div>
      </form>

      {/* Create Group Toggle / Form */}
      <div className="rounded-2xl bg-white p-4 border border-[#E7DEC8] shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#18181B]">我的私密審批群</h3>
            <p className="text-[11px] text-[#7D8A84]">
              只有拿到邀請碼的成員才看得到群內消費單
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E6FAF3] text-[#00A878] hover:bg-[#CCF3E6] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> 建立新群組
          </button>
        </div>

        {showCreateForm && (
          <form onSubmit={handleCreate} className="mt-3 pt-3 border-t border-[#F0F1EC] space-y-2.5">
            <input
              type="text"
              maxLength={40}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="群組名稱（例：月光族互助會 / 情侶財務審計部）"
              className="w-full rounded-xl bg-[#FFF9EB] border border-[#E1E4DD] px-3 py-2 text-xs text-[#18181B] focus:outline-none focus:border-[#00A878]"
            />
            <input
              type="text"
              maxLength={160}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="群規簡介（選填，例：超過 NT$500 必須過半數同意）"
              className="w-full rounded-xl bg-[#FFF9EB] border border-[#E1E4DD] px-3 py-2 text-xs text-[#18181B] focus:outline-none focus:border-[#00A878]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-[#7D8A84] cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={busy || !newName.trim()}
                className="px-4 py-1.5 rounded-full bg-[#00A878] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {busy ? '建立中…' : '建立並產生邀請碼'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Group List */}
      {groups.length === 0 ? (
        <div className="rounded-2xl bg-white p-7 text-center border border-[#E7DEC8]">
          <p className="text-sm font-bold text-[#46544E] mb-1">還沒加入任何私密審批群</p>
          <p className="text-xs text-[#85928C]">
            點上方「建立新群組」產生專屬邀請碼，或貼上朋友給你的 8 碼邀請碼！
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {groups.map((g) => (
            <div
              key={g.id}
              onClick={() => setSelectedGroupId(g.id)}
              className="rounded-2xl bg-white p-4 border border-[#E7DEC8] hover:border-[#00A878]/45 transition-all cursor-pointer shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-[15px] font-bold text-[#18181B]">{g.name}</h4>
                  {g.description && (
                    <p className="text-xs text-[#73807A] mt-0.5">{g.description}</p>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#E6FAF3] text-[#00A878] text-[11px] font-bold shrink-0">
                  {g.memberIds.length} 位判官
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleCopyCode(g.inviteCode);
                  }}
                  className="inline-flex items-center gap-1 text-[#5E6D67] hover:text-[#00A878] font-mono font-semibold cursor-pointer"
                >
                  邀請碼 {g.inviteCode}
                  {copiedCode === g.inviteCode ? (
                    <Check className="w-3.5 h-3.5 text-[#00A878]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <span className="text-[#00A878] font-bold">進入法庭 →</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
