import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ApprovalGroup,
  ApprovalRequest,
  CurrencyCode,
  GroupInvite,
  RequestCategory,
  UserProfile,
  VoteDecision,
  VoteRecord,
  WatchRecord,
} from '../types';
import {
  buildPriceComparison,
  generateDefaultAlias,
  generateInviteCode,
  generateSassyPreliminaryVerdict, fetchCloudflareAiVerdict,
  toTwd,
} from '../utils/judgeEngine';

export async function ensureUserProfile(uid: string): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const now = Date.now();
    const profile: UserProfile = {
      ownerId: uid,
      alias: generateDefaultAlias(uid),
      totalVotesCast: 0,
      totalApproved: 0,
      totalRejected: 0,
      totalSavedTwd: 0,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(ref, profile);
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
  );
}

export async function updateUserAlias(uid: string, rawAlias: string): Promise<void> {
  const alias = rawAlias.trim().slice(0, 32);
  if (!alias) return;
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, { alias, updatedAt: Date.now() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchPublicRequestsOnce(limitCount = 30): Promise<ApprovalRequest[]> {
  const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(limitCount));
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ApprovalRequest, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'requests');
  }
}

export async function fetchPublicVotesOnce(limitCount = 80): Promise<VoteRecord[]> {
  const q = query(collection(db, 'votes'), orderBy('createdAt', 'desc'), limit(limitCount));
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<VoteRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'votes');
  }
}

export async function fetchVotesForRequest(requestId: string): Promise<VoteRecord[]> {
  const q = query(collection(db, 'votes'), where('requestId', '==', requestId));
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<VoteRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `votes?requestId=${requestId}`);
  }
}

export function subscribePublicRequests(
  onData: (items: ApprovalRequest[]) => void,
  onError?: (err: unknown) => void,
  limitCount = 30
): Unsubscribe {
  const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(limitCount));
  return onSnapshot(
    q,
    (snap) => {
      const list: ApprovalRequest[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ApprovalRequest, 'id'>),
      }));
      onData(list);
    },
    (err) => {
      if (onError) {
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, 'requests');
      }
    }
  );
}

export function subscribePublicVotes(
  onData: (items: VoteRecord[]) => void,
  onError?: (err: unknown) => void,
  limitCount = 80
): Unsubscribe {
  const q = query(collection(db, 'votes'), orderBy('createdAt', 'desc'), limit(limitCount));
  return onSnapshot(
    q,
    (snap) => {
      const list: VoteRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VoteRecord, 'id'>),
      }));
      onData(list);
    },
    (err) => {
      if (onError) {
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, 'votes');
      }
    }
  );
}

export function subscribeUserOwnVotes(
  uid: string,
  onData: (items: VoteRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'votes'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: VoteRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VoteRecord, 'id'>),
      }));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'votes')
  );
}

export function subscribeUserWatches(
  uid: string,
  onData: (items: WatchRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'watches'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: WatchRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WatchRecord, 'id'>),
      }));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'watches')
  );
}

export function subscribeUserGroups(
  uid: string,
  onData: (items: ApprovalGroup[]) => void
): Unsubscribe {
  const q = query(collection(db, 'groups'), where('memberIds', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: ApprovalGroup[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApprovalGroup, 'id'>),
        }))
        .sort((a, b) => b.createdAt - a.createdAt);
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'groups')
  );
}

export function subscribeGroupRequests(
  groupId: string,
  onData: (items: ApprovalRequest[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'groups', groupId, 'requests'),
    orderBy('createdAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ApprovalRequest[] = snap.docs.map((d) => ({
        id: d.id,
        groupId,
        ...(d.data() as Omit<ApprovalRequest, 'id' | 'groupId'>),
      }));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `groups/${groupId}/requests`)
  );
}

export function subscribeGroupVotes(
  groupId: string,
  onData: (items: VoteRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'groups', groupId, 'votes'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: VoteRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VoteRecord, 'id'>),
      }));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `groups/${groupId}/votes`)
  );
}

export interface CreateRequestInput {
  ownerId: string;
  authorAlias: string;
  title: string;
  price: number;
  currency: CurrencyCode;
  reason: string;
  category: RequestCategory;
  durationHours: number;
  groupId?: string;
}

export async function createApprovalRequest(input: CreateRequestInput): Promise<string> {
  const now = Date.now();
  const title = input.title.trim().slice(0, 80);
  const reason = input.reason.trim().slice(0, 400);
  const price = Math.round(input.price * 100) / 100;
  const priceTwd = toTwd(price, input.currency);
  const priceComparison = buildPriceComparison(priceTwd).slice(0, 120);
  const { aiVerdict: templateAiVerdict, aiTone } = generateSassyPreliminaryVerdict(
    title,
    priceTwd,
    reason,
    input.category
  );
  const cfAiVerdict = await fetchCloudflareAiVerdict(title, priceTwd, reason);
  const aiVerdict = cfAiVerdict ?? templateAiVerdict;

  const payload = {
    ownerId: input.ownerId,
    authorAlias: input.authorAlias.trim().slice(0, 32) || generateDefaultAlias(input.ownerId),
    title,
    price,
    currency: input.currency,
    priceTwd,
    reason,
    category: input.category,
    durationHours: input.durationHours,
    expiresAt: now + input.durationHours * 3600 * 1000,
    createdAt: now,
    approveCount: 0,
    rejectCount: 0,
    watcherCount: 0,
    aiVerdict: aiVerdict.slice(0, 240),
    aiTone,
    priceComparison,
    resisted: false,
    featured: false,
  };

  const colPath = input.groupId ? `groups/${input.groupId}/requests` : 'requests';
  const ref = input.groupId
    ? doc(collection(db, 'groups', input.groupId, 'requests'))
    : doc(collection(db, 'requests'));

  try {
    await setDoc(ref, payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colPath}/${ref.id}`);
  }
}

export async function castVote(params: {
  requestId: string;
  uid: string;
  voterAlias: string;
  decision: VoteDecision;
  comment: string;
  groupId?: string;
}): Promise<void> {
  const { requestId, uid, voterAlias, decision, groupId } = params;
  const comment = params.comment.trim().slice(0, 160);
  const voteId = `${requestId}_${uid}`;
  const now = Date.now();

  const voteRef = groupId
    ? doc(db, 'groups', groupId, 'votes', voteId)
    : doc(db, 'votes', voteId);
  const reqRef = groupId
    ? doc(db, 'groups', groupId, 'requests', requestId)
    : doc(db, 'requests', requestId);
  const userRef = doc(db, 'users', uid);

  const batch = writeBatch(db);
  batch.set(voteRef, {
    requestId,
    ownerId: uid,
    voterAlias: voterAlias.trim().slice(0, 32) || generateDefaultAlias(uid),
    decision,
    comment,
    createdAt: now,
  });

  if (decision === 'approve') {
    batch.update(reqRef, { approveCount: increment(1) });
    batch.update(userRef, {
      totalVotesCast: increment(1),
      totalApproved: increment(1),
      updatedAt: now,
    });
  } else {
    batch.update(reqRef, { rejectCount: increment(1) });
    batch.update(userRef, {
      totalVotesCast: increment(1),
      totalRejected: increment(1),
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      groupId ? `groups/${groupId}/votes/${voteId}` : `votes/${voteId}`
    );
  }
}

export async function toggleWatchRequest(params: {
  requestId: string;
  uid: string;
  currentlyWatching: boolean;
}): Promise<void> {
  const { requestId, uid, currentlyWatching } = params;
  const watchId = `${requestId}_${uid}`;
  const watchRef = doc(db, 'watches', watchId);
  const reqRef = doc(db, 'requests', requestId);
  const batch = writeBatch(db);

  if (currentlyWatching) {
    batch.delete(watchRef);
    batch.update(reqRef, { watcherCount: increment(-1) });
  } else {
    batch.set(watchRef, {
      requestId,
      ownerId: uid,
      createdAt: Date.now(),
    });
    batch.update(reqRef, { watcherCount: increment(1) });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `watches/${watchId}`);
  }
}

export async function confirmResistedPurchase(params: {
  request: ApprovalRequest;
  uid: string;
}): Promise<void> {
  const { request, uid } = params;
  const reqRef = request.groupId
    ? doc(db, 'groups', request.groupId, 'requests', request.id)
    : doc(db, 'requests', request.id);
  const userRef = doc(db, 'users', uid);
  const now = Date.now();

  const batch = writeBatch(db);
  batch.update(reqRef, { resisted: true });
  batch.update(userRef, {
    totalSavedTwd: increment(Math.round(request.priceTwd)),
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, reqRef.path);
  }
}

export async function deleteApprovalRequest(requestId: string, groupId?: string): Promise<void> {
  const ref = groupId
    ? doc(db, 'groups', groupId, 'requests', requestId)
    : doc(db, 'requests', requestId);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, ref.path);
  }
}

export async function createGroup(params: {
  uid: string;
  name: string;
  description: string;
}): Promise<{ groupId: string; inviteCode: string }> {
  const now = Date.now();
  const name = params.name.trim().slice(0, 40);
  const description = params.description.trim().slice(0, 160);
  const inviteCode = generateInviteCode();
  const groupRef = doc(collection(db, 'groups'));
  const inviteRef = doc(db, 'groupInvites', inviteCode);

  const batch = writeBatch(db);
  batch.set(groupRef, {
    ownerId: params.uid,
    name,
    description,
    inviteCode,
    lastJoinProof: '',
    memberIds: [params.uid],
    createdAt: now,
  });
  batch.set(inviteRef, {
    groupId: groupRef.id,
    groupName: name,
    ownerId: params.uid,
    createdAt: now,
  });

  try {
    await batch.commit();
    return { groupId: groupRef.id, inviteCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupRef.id}`);
  }
}

export async function joinGroupByInviteCode(
  uid: string,
  rawCode: string
): Promise<{ groupId: string; groupName: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(code)) {
    throw new Error('邀請碼格式為 8 碼英數字，請確認後再試。');
  }

  const inviteRef = doc(db, 'groupInvites', code);
  let inviteSnap;
  try {
    inviteSnap = await getDoc(inviteRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `groupInvites/${code}`);
  }

  if (!inviteSnap.exists()) {
    throw new Error('找不到這個邀請碼，請向群主確認是否輸入正確。');
  }

  const invite = inviteSnap.data() as GroupInvite;
  const groupRef = doc(db, 'groups', invite.groupId);

  try {
    await updateDoc(groupRef, {
      memberIds: arrayUnion(uid),
      lastJoinProof: `${uid}:${code}`,
    });
    return { groupId: invite.groupId, groupName: invite.groupName };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${invite.groupId}`);
  }
}

export async function leaveGroup(uid: string, groupId: string): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  try {
    await updateDoc(groupRef, {
      memberIds: arrayRemove(uid),
      lastJoinProof: '',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}`);
  }
}
