import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, KeyRound, LogOut, Plus, Users } from 'lucide-react';
import type {
  ApprovalGroup,
  ApprovalRequest,
  CurrencyCode,
  VoteDecision,
  VoteRecord,
} from '../types';
import { subscribeGroupRequests, subscribeGroupVotes } from '../services/firestoreService';
import { RequestCard } from './RequestCard';
import { RequestDetailModal } from './RequestDetailModal';
import { useI18n } from '../i18n';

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
  const { t } = useI18n();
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
      setFeedback({ type: 'ok', text: `✅ ${t('groupsCreateBtn')}` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error' });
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
      setFeedback({ type: 'ok', text: `✅ ${t('groupsJoinBtn')}` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error' });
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
        <h3 className="text-lg font-black text-[#18181B] mb-1.5">{t('groupsTitle')}</h3>
        <p className="text-xs text-[#6E7C76] leading-relaxed mb-5">{t('groupsSignInPrompt')}</p>
        <button
          type="button"
          onClick={() => void onRequireSignIn()}
          className="px-6 py-2.5 rounded-full bg-[#00A878] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-white text-sm font-black hover:bg-[#008F66] cursor-pointer"
        >
          {t('profileSignInBtn')}
        </button>
      </div>
    );
  }

  if (activeGroup) {
    const votesByReq = new Map<string, VoteRecord[]>();
    const myVotesByReq = new Map<string, VoteRecord>();
    for (const v of groupVotes) {
      const list = votesByReq.get(v.requestId) ?? [];
      list.push(v);
      votesByReq.set(v.requestId, list);
      if (v.ownerId === uid) myVotesByReq.set(v.requestId, v);
    }
    const activeDetailReq = selectedDetailReqId
      ? groupRequests.find((r) => r.id === selectedDetailReqId) ?? null
      : null;

    return (
      <div className="space-y-3.5">
        <div className="rounded-3xl bg-white p-4 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedGroupId(null)}
              className="inline-flex items-center gap-1 text-xs font-black text-[#18181B] hover:text-[#00A878] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> {t('groupsTitle')}
            </button>
            <button
              type="button"
              onClick={async () => {
                await onLeaveGroup(activeGroup.id);
                setSelectedGroupId(null);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF4D3D] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> {t('signOut')}
            </button>
          </div>

          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <h3 className="text-lg font-black text-[#18181B] truncate">{activeGroup.name}</h3>
              {activeGroup.description && (
                <p className="text-xs text-[#71717A] mt-0.5">{activeGroup.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleCopyCode(activeGroup.inviteCode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFF8D6] border-2 border-[#18181B] text-xs font-black text-[#18181B] cursor-pointer shrink-0"
            >
              {copiedCode === activeGroup.inviteCode ? (
                <Check className="w-3.5 h-3.5 text-[#00A878]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{activeGroup.inviteCode}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenCreateForGroup(activeGroup.id)}
            className="w-full py-2.5 rounded-2xl bg-[#00A878] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {t('submitRequestBtn')}
          </button>
        </div>

        {groupRequests.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center border-2 border-[#18181B] text-xs font-bold text-[#71717A]">
            {t('emptyFeedDesc')}
          </div>
        ) : (
          <div className="space-y-3">
            {groupRequests.map((req) => (
              <RequestCard
                key={req.id}
                request={req}
                displayCurrency={displayCurrency}
                votes={votesByReq.get(req.id) ?? []}
                userVote={myVotesByReq.get(req.id)}
                isWatching={false}
                isOwner={req.ownerId === uid}
                isPrivateGroup
                onOpenDetail={(r) => setSelectedDetailReqId(r.id)}
                onVote={onVote}
                onOpenPoster={onOpenPoster}
                onConfirmResisted={onConfirmResisted}
                onDelete={onDeleteRequest}
              />
            ))}
          </div>
        )}

        {activeDetailReq && (
          <RequestDetailModal
            request={activeDetailReq}
            displayCurrency={displayCurrency}
            votes={votesByReq.get(activeDetailReq.id) ?? []}
            userVote={myVotesByReq.get(activeDetailReq.id)}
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
      <div className="rounded-3xl bg-white p-4 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-black text-[#18181B] truncate">{t('groupsTitle')}</h2>
            <p className="text-[11px] font-medium text-[#71717A]">{t('groupsSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="px-3 py-1.5 rounded-full bg-[#FFD43B] border-2 border-[#18181B] text-xs font-black text-[#18181B] inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> {t('groupsCreateBtn')}
          </button>
        </div>

        {feedback && (
          <div
            className={`rounded-xl px-3 py-2 text-xs font-bold border-2 border-[#18181B] ${
              feedback.type === 'ok' ? 'bg-[#E6FAF3] text-[#006B4C]' : 'bg-[#FFF0EE] text-[#C81E1E]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {showCreateForm && (
          <form onSubmit={handleCreate} className="rounded-2xl bg-[#FFFBF2] border-2 border-[#18181B] p-3 space-y-2">
            <input
              type="text"
              maxLength={40}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('groupsNamePlaceholder')}
              className="w-full min-w-0 rounded-xl bg-white border-2 border-[#18181B] px-3 py-2 text-xs font-bold"
            />
            <button
              type="submit"
              disabled={busy || !newName.trim()}
              className="w-full py-2 rounded-xl bg-[#00A878] text-white border-2 border-[#18181B] text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {t('groupsCreateBtn')}
            </button>
          </form>
        )}

        <form onSubmit={handleJoin} className="flex items-center gap-2 min-w-0">
          <div className="relative flex-1 min-w-0">
            <KeyRound className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              maxLength={8}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder={t('groupsCodePlaceholder')}
              className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] pl-8 pr-3 py-2 text-xs font-black uppercase tracking-widest"
            />
          </div>
          <button
            type="submit"
            disabled={busy || joinCode.trim().length < 6}
            className="px-3.5 py-2 rounded-xl bg-[#18181B] text-[#FFD43B] border-2 border-[#18181B] text-xs font-black shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {t('groupsJoinBtn')}
          </button>
        </form>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center border-2 border-[#18181B] text-xs font-bold text-[#71717A]">
          {t('groupsEmpty')}
        </div>
      ) : (
        <div className="space-y-2.5">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGroupId(g.id)}
              className="w-full text-left rounded-2xl bg-white hover:bg-[#FFF8D6] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 flex items-center justify-between gap-2 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-sm font-black text-[#18181B] truncate">{g.name}</div>
                <div className="text-[11px] font-bold text-[#71717A] mt-0.5">
                  🔑 {g.inviteCode} · {g.memberIds.length}
                </div>
              </div>
              <span className="text-xs font-black text-[#00A878] shrink-0">{t('openArrow')}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
