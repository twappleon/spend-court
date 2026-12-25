import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowUp,
  Bell,
  Clock,
  Download,
  ExternalLink,
  FilePlus2,
  Flame,
  Gavel,
  Home,
  RefreshCw,
  Search,
  ShieldCheck,
  Skull,
  Sparkles,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { playGavelStamp } from './utils/soundEffects';
import {
  auth,
  getStandaloneUrl,
  isEmbeddedPreview,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  castVote,
  confirmResistedPurchase,
  createApprovalRequest,
  createGroup,
  deleteApprovalRequest,
  ensureUserProfile,
  fetchPublicRequestsOnce,
  fetchPublicVotesOnce,
  fetchVotesForRequest,
  joinGroupByInviteCode,
  leaveGroup,
  subscribePublicRequests,
  subscribePublicVotes,
  subscribeUserGroups,
  subscribeUserOwnVotes,
  subscribeUserProfile,
  subscribeUserWatches,
  toggleWatchRequest,
  updateUserAlias,
} from './services/firestoreService';
import {
  dispatchSystemNotification,
  getNotificationPermission,
  isIosDevice,
  isStandalonePwa,
  loadNotificationPrefs,
  requestSystemNotificationPermission,
  saveNotificationPrefs,
  type BeforeInstallPromptEvent,
  type InAppNotification,
  type NotificationPrefs,
} from './services/pwaAndNotificationService';
import type {
  ApprovalGroup,
  ApprovalRequest,
  CurrencyCode,
  RequestCategory,
  UserProfile,
  VoteDecision,
  VoteRecord,
  WatchRecord,
} from './types';
import {
  CATEGORY_LIST,
  CURRENCY_LIST,
  formatMoney,
  fromTwd,
  generateDefaultAlias,
  getJudgeRank,
} from './utils/judgeEngine';
import { RequestCard, isSampleRequest } from './components/RequestCard';
import { BlindReviewModal } from './components/BlindReviewModal';
import { VerdictPosterModal } from './components/VerdictPosterModal';
import { CreateRequestModal } from './components/CreateRequestModal';
import { GroupsView } from './components/GroupsView';
import { ProfileView } from './components/ProfileView';
import { NotificationsModal } from './components/NotificationsModal';
import { InstallPwaModal } from './components/InstallPwaModal';
import { AbsurdArcadeModal } from './components/AbsurdArcadeModal';
import { RequestDetailModal } from './components/RequestDetailModal';
import { WorkTimeInhibitorModal } from './components/WorkTimeInhibitorModal';
import {
  identifyAnalyticsUser,
  trackEvent,
  trackPageView,
} from './services/analyticsService';
import {
  CREATOR_STICKER,
  getLineStickerStoreUrl,
  getOptionalTipJar,
  getSisterSiteUrl,
  trackMonetizeClick,
} from './utils/monetization';
import {
  formatWorkDuration,
  loadFrozenItems,
  loadSavedLifeItems,
  loadWageProfile,
  saveFrozenItems,
  saveSavedLifeItems,
  saveWageProfile,
  type FrozenItem,
  type SavedLifeItem,
  type WageProfile,
} from './services/workTimeService';

type MainTab = 'plaza' | 'groups' | 'profile';
type FeedFilter = 'all' | 'hot' | 'twist' | 'featured' | RequestCategory;

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [publicRequests, setPublicRequests] = useState<ApprovalRequest[]>([]);
  const [publicVotes, setPublicVotes] = useState<VoteRecord[]>([]);
  const [myOwnVotes, setMyOwnVotes] = useState<VoteRecord[]>([]);
  const [extraVotesByReq, setExtraVotesByReq] = useState<Record<string, VoteRecord[]>>({});
  const [requestLimit, setRequestLimit] = useState(30);
  const [watches, setWatches] = useState<WatchRecord[]>([]);
  const [groups, setGroups] = useState<ApprovalGroup[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>('plaza');
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('hot');
  const [searchQuery, setSearchQuery] = useState('');
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>('TWD');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForGroupId, setCreateForGroupId] = useState<string | undefined>(undefined);
  const [createInitialPrice, setCreateInitialPrice] = useState<number | undefined>(undefined);
  const [createInitialTitle, setCreateInitialTitle] = useState<string | undefined>(undefined);
  const [createInitialReason, setCreateInitialReason] = useState<string | undefined>(undefined);
  const [createInitialCurrency, setCreateInitialCurrency] = useState<CurrencyCode | undefined>(undefined);
  const [showBlindReview, setShowBlindReview] = useState(false);
  const [showAbsurdArcade, setShowAbsurdArcade] = useState(false);
  const [showWorkTimeModal, setShowWorkTimeModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [detailRequestId, setDetailRequestId] = useState<string | null>(null);
  const [posterTarget, setPosterTarget] = useState<{
    request: ApprovalRequest;
    topRemark?: string;
  } | null>(null);

  const [wageProfile, setWageProfile] = useState<WageProfile>(() => loadWageProfile());
  const [frozenItems, setFrozenItems] = useState<FrozenItem[]>(() => loadFrozenItems());
  const [savedLifeItems, setSavedLifeItems] = useState<SavedLifeItem[]>(() => loadSavedLifeItems());

  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState<boolean>(() => isStandalonePwa());
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => getNotificationPermission()
  );
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);

  const seenVoteIdsRef = useRef<Set<string> | null>(null);
  const seenGroupIdsRef = useRef<Set<string> | null>(null);
  const loadedExtraRemarksRef = useRef<Set<string>>(new Set());
  const realtimeReceivedRef = useRef(false);

  const [toast, setToast] = useState<string | null>(null);
  const [authBanner, setAuthBanner] = useState<{
    message: string;
    showExternalLink?: boolean;
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  };

  const openCreateModalWith = (opts?: {
    groupId?: string;
    price?: number;
    title?: string;
    reason?: string;
    currency?: CurrencyCode;
  }) => {
    setCreateForGroupId(opts?.groupId);
    setCreateInitialPrice(opts?.price);
    setCreateInitialTitle(opts?.title);
    setCreateInitialReason(opts?.reason);
    setCreateInitialCurrency(opts?.currency);
    setShowCreateModal(true);
  };

  const openPublicDetail = useCallback((req: ApprovalRequest) => {
    setDetailRequestId(req.id);
    const url = new URL(window.location.href);
    url.searchParams.set('case', req.id);
    window.history.replaceState({}, '', url.toString());
    trackEvent('view_case_detail', {
      case_id: req.id,
      category: req.category,
      is_sample: isSampleRequest(req),
      price_twd: Math.round(req.priceTwd),
    });
  }, []);

  const closeDetail = useCallback(() => {
    setDetailRequestId(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('case')) {
      url.searchParams.delete('case');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, []);

  // Dynamic SEO document title & Firebase Analytics page_view per active tab
  useEffect(() => {
    const tabTitles: Record<MainTab, string> = {
      plaza: '消費法庭 Spend Court — 買不買，開庭公審！',
      groups: '私密親友審批群 — 消費法庭 Spend Court',
      profile: '我的判官檔案與守護戰績 — 消費法庭 Spend Court',
    };
    document.title = tabTitles[activeTab];
    trackPageView(tabTitles[activeTab], `/${activeTab === 'plaza' ? '' : activeTab}`);
  }, [activeTab]);

  // Handle PWA & Chrome Extension deep links (?action=create&title=&price=&currency=, ?action=blind, ?action=worktime, ?case=<id>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const caseId = params.get('case');
    if (action === 'create') {
      const qTitle = params.get('title')?.trim().slice(0, 80) || undefined;
      const qReason = params.get('reason')?.trim().slice(0, 400) || undefined;
      const qPriceRaw = Number(params.get('price'));
      const qPrice = Number.isFinite(qPriceRaw) && qPriceRaw > 0 ? qPriceRaw : undefined;
      const qCurrRaw = params.get('currency')?.toUpperCase();
      const validCurrs: CurrencyCode[] = ['TWD', 'HKD', 'CNY', 'USD', 'JPY'];
      const qCurr = validCurrs.includes(qCurrRaw as CurrencyCode)
        ? (qCurrRaw as CurrencyCode)
        : undefined;
      setCreateForGroupId(undefined);
      setCreateInitialTitle(qTitle);
      setCreateInitialPrice(qPrice);
      setCreateInitialCurrency(qCurr);
      setCreateInitialReason(qReason);
      setShowCreateModal(true);
    } else if (action === 'blind') {
      setShowBlindReview(true);
    } else if (action === 'worktime') {
      setShowWorkTimeModal(true);
    }
    if (caseId) {
      setDetailRequestId(caseId);
    }
    if (action) {
      for (const k of ['action', 'title', 'price', 'currency', 'reason']) {
        params.delete(k);
      }
      const qs = params.toString();
      window.history.replaceState({}, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }
  }, []);

  // Capture PWA beforeinstallprompt & appinstalled events
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsInstalledPwa(true);
      showToast('🎉 已成功安裝「消費法庭」到桌面！');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // Manual / fallback one-shot fetch (only invoked on timeout or user retry — never doubles normal reads)
  const refreshPlazaOnce = useCallback(async () => {
    try {
      setFeedError(null);
      const directPromise = Promise.all([
        fetchPublicRequestsOnce(requestLimit),
        fetchPublicVotesOnce(45),
      ]);
      const timeoutPromise = new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error('Direct Firestore timeout')), 2500)
      );
      const [reqs, votes] = await Promise.race([directPromise, timeoutPromise]);
      if (reqs.length > 0) {
        realtimeReceivedRef.current = true;
        setPublicRequests(reqs);
        setPublicVotes(votes);
        setLoadingFeed(false);
        return;
      }
    } catch (err) {
      console.warn('Direct Firestore fallback failed, trying same-origin snapshot:', err);
    }

    try {
      const resp = await fetch('/api/plaza-snapshot');
      if (resp.ok) {
        const data = (await resp.json()) as {
          requests?: ApprovalRequest[];
          votes?: VoteRecord[];
        };
        if (Array.isArray(data.requests) && data.requests.length > 0) {
          setPublicRequests(data.requests);
          setPublicVotes(Array.isArray(data.votes) ? data.votes : []);
          setFeedError(null);
          setLoadingFeed(false);
          return;
        }
      }
    } catch (snapErr) {
      console.error('Same-origin plaza snapshot fallback failed:', snapErr);
    }

    setFeedError('廣場資料連線較慢，請點下方按鈕重新整理。');
    setLoadingFeed(false);
  }, [requestLimit]);

  // Pure real-time delta listeners (paired with IndexedDB persistentLocalCache -> 0 reads for unchanged docs)
  useEffect(() => {
    realtimeReceivedRef.current = false;

    const unsubReqs = subscribePublicRequests(
      (items) => {
        if (items.length > 0) {
          realtimeReceivedRef.current = true;
          setPublicRequests(items);
          setFeedError(null);
          setLoadingFeed(false);
        }
      },
      (err) => {
        console.warn('Realtime requests listener error:', err);
        void refreshPlazaOnce();
      },
      requestLimit
    );

    const unsubVotes = subscribePublicVotes(
      (items) => {
        if (items.length > 0) {
          setPublicVotes(items);
        }
      },
      (err) => console.warn('Realtime votes listener error:', err),
      45
    );

    // Safety fallback ONLY if onSnapshot hasn't delivered real data within 2.5s (protects cold iOS PWA & restricted networks)
    const fallbackTimer = window.setTimeout(() => {
      if (!realtimeReceivedRef.current) {
        void refreshPlazaOnce();
      }
    }, 2500);

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubReqs();
      unsubVotes();
    };
  }, [requestLimit, refreshPlazaOnce]);

  // Auth-gated private subscriptions (strictly scoped to signed-in user)
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubWatches: (() => void) | null = null;
    let unsubGroups: (() => void) | null = null;
    let unsubMyVotes: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      unsubProfile?.();
      unsubWatches?.();
      unsubGroups?.();
      unsubMyVotes?.();
      unsubProfile = null;
      unsubWatches = null;
      unsubGroups = null;
      unsubMyVotes = null;

      setUser(u);
      identifyAnalyticsUser(u?.uid ?? null);
      seenGroupIdsRef.current = null;
      if (!u) {
        setProfile(null);
        setWatches([]);
        setGroups([]);
        setMyOwnVotes([]);
        return;
      }

      setAuthBanner(null);
      void ensureUserProfile(u.uid).catch((err) => {
        console.error(err);
      });
      unsubProfile = subscribeUserProfile(u.uid, setProfile);
      unsubWatches = subscribeUserWatches(u.uid, setWatches);
      unsubGroups = subscribeUserGroups(u.uid, setGroups);
      unsubMyVotes = subscribeUserOwnVotes(u.uid, setMyOwnVotes);
    });

    return () => {
      unsubAuth();
      unsubProfile?.();
      unsubWatches?.();
      unsubGroups?.();
      unsubMyVotes?.();
    };
  }, []);

  const watchedIds = useMemo(
    () => new Set<string>(watches.map((w) => w.requestId)),
    [watches]
  );

  // Realtime push notification dispatcher for new votes on my requests & watched requests
  useEffect(() => {
    if (publicVotes.length === 0) return;
    if (seenVoteIdsRef.current === null) {
      seenVoteIdsRef.current = new Set(publicVotes.map((v) => v.id));
      return;
    }

    const reqById = new Map(publicRequests.map((r) => [r.id, r]));
    const newEvents: InAppNotification[] = [];

    for (const v of publicVotes) {
      if (seenVoteIdsRef.current.has(v.id)) continue;
      seenVoteIdsRef.current.add(v.id);

      if (!user || v.ownerId === user.uid) continue;
      const req = reqById.get(v.requestId);
      if (!req) continue;

      const decisionLabel = v.decision === 'approve' ? '通過（准買）' : '駁回（冷靜）';
      const remarkText = v.comment ? `：「${v.comment}」` : '！';

      if (req.ownerId === user.uid && notifPrefs.onMyRequestVote) {
        const title = `⚖️ 你的「${req.title}」收到新判決！`;
        const body = `${v.voterAlias} 投下 ${decisionLabel}${remarkText}`;
        newEvents.push({
          id: `vote-${v.id}`,
          title,
          body,
          kind: 'vote',
          createdAt: v.createdAt,
          read: false,
          requestId: req.id,
        });
        if (notifPrefs.enabled) {
          void dispatchSystemNotification({ title, body, tag: `wj-vote-${v.id}` });
        }
      } else if (watchedIds.has(req.id) && notifPrefs.onWatchedUpdate) {
        const title = `👀 圍觀案件「${req.title}」有新進度`;
        const body = `${v.voterAlias} 投下 ${decisionLabel}${remarkText}`;
        newEvents.push({
          id: `watch-${v.id}`,
          title,
          body,
          kind: 'watch',
          createdAt: v.createdAt,
          read: false,
          requestId: req.id,
        });
        if (notifPrefs.enabled) {
          void dispatchSystemNotification({ title, body, tag: `wj-watch-${v.id}` });
        }
      }
    }

    if (newEvents.length > 0) {
      setNotifications((prev) => [...newEvents, ...prev].slice(0, 40));
    }
  }, [publicVotes, publicRequests, user, watchedIds, notifPrefs]);

  // Realtime notification for private groups
  useEffect(() => {
    if (!user) return;
    if (seenGroupIdsRef.current === null) {
      seenGroupIdsRef.current = new Set(groups.map((g) => g.id));
      return;
    }
    for (const g of groups) {
      if (!seenGroupIdsRef.current.has(g.id)) {
        seenGroupIdsRef.current.add(g.id);
        if (notifPrefs.onGroupActivity) {
          const title = `👥 已加入私密審批群「${g.name}」`;
          const body = `邀請碼 ${g.inviteCode}，現在可以跟親友互相把關荷包了！`;
          setNotifications((prev) =>
            [
              {
                id: `group-${g.id}-${Date.now()}`,
                title,
                body,
                kind: 'group' as const,
                createdAt: Date.now(),
                read: false,
              },
              ...prev,
            ].slice(0, 40)
          );
        }
      }
    }
  }, [groups, user, notifPrefs.onGroupActivity]);

  // Reuse in-memory profile to avoid redundant getDoc() on every vote/watch/create
  const requireSignedInUser = async (): Promise<User | null> => {
    if (auth.currentUser) {
      if (!profile) {
        await ensureUserProfile(auth.currentUser.uid);
      }
      return auth.currentUser;
    }
    const res = await signInWithGoogle();
    if (!res.ok || !res.user) {
      setAuthBanner({
        message: res.errorMessage ?? '請先使用 Google 登入後再進行表態或發單。',
        showExternalLink: res.needsExternalBrowser || isEmbeddedPreview(),
      });
      return null;
    }
    await ensureUserProfile(res.user.uid);
    showToast('登入成功！歡迎入座消費法庭陪審席');
    return res.user;
  };

  // Lazy per-card remarks fetch (runs at most once per expanded card)
  const handleExpandRemarks = useCallback((requestId: string) => {
    if (loadedExtraRemarksRef.current.has(requestId)) return;
    loadedExtraRemarksRef.current.add(requestId);
    void fetchVotesForRequest(requestId)
      .then((list) => {
        setExtraVotesByReq((prev) => ({ ...prev, [requestId]: list }));
      })
      .catch(() => {
        loadedExtraRemarksRef.current.delete(requestId);
      });
  }, []);

  // Deduplicated merged votes (latest 80 global + signed-in user's own votes + any lazily expanded cards)
  const allMergedVotes = useMemo(() => {
    const byId = new Map<string, VoteRecord>();
    for (const v of publicVotes) byId.set(v.id, v);
    for (const v of myOwnVotes) byId.set(v.id, v);
    for (const list of Object.values(extraVotesByReq)) {
      for (const v of list) byId.set(v.id, v);
    }
    return Array.from(byId.values());
  }, [publicVotes, myOwnVotes, extraVotesByReq]);

  const votesByReq = useMemo(() => {
    const map = new Map<string, VoteRecord[]>();
    for (const v of allMergedVotes) {
      const list = map.get(v.requestId) ?? [];
      list.push(v);
      map.set(v.requestId, list);
    }
    return map;
  }, [allMergedVotes]);

  const myPublicVotesByReq = useMemo(() => {
    const map = new Map<string, VoteRecord>();
    if (!user) return map;
    for (const v of allMergedVotes) {
      if (v.ownerId === user.uid) map.set(v.requestId, v);
    }
    return map;
  }, [allMergedVotes, user]);

  const myVotedPublicIds = useMemo(
    () => new Set<string>(myPublicVotesByReq.keys()),
    [myPublicVotesByReq]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = publicRequests.filter((r) => {
      if (q) {
        const hay = `${r.title} ${r.reason} ${r.authorAlias}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (feedFilter === 'twist') return r.id.startsWith('seed_twist_');
      if (feedFilter === 'featured') return r.featured;
      if (feedFilter !== 'all' && feedFilter !== 'hot') {
        return r.category === feedFilter;
      }
      return true;
    });

    if (feedFilter === 'hot') {
      list = [...list].sort((a, b) => {
        const scoreA = a.approveCount + a.rejectCount + a.watcherCount * 2;
        const scoreB = b.approveCount + b.rejectCount + b.watcherCount * 2;
        return scoreB - scoreA || b.createdAt - a.createdAt;
      });
    }
    return list;
  }, [publicRequests, searchQuery, feedFilter]);

  // LIVE Plaza Stats strictly count REAL user submissions (excluding pre-filled samples!)
  const realPlazaStats = useMemo(() => {
    const now = Date.now();
    let activeCount = 0;
    let totalApprove = 0;
    let totalReject = 0;
    let totalAmountTwd = 0;
    let sampleCount = 0;

    for (const r of publicRequests) {
      if (isSampleRequest(r)) {
        sampleCount++;
        continue;
      }
      if (r.expiresAt > now) activeCount++;
      totalApprove += r.approveCount;
      totalReject += r.rejectCount;
      totalAmountTwd += r.priceTwd;
    }
    const totalVotes = totalApprove + totalReject;
    const rejectRate = totalVotes === 0 ? 0 : Math.round((totalReject / totalVotes) * 100);
    return { activeCount, totalVotes, rejectRate, totalAmountTwd, sampleCount };
  }, [publicRequests]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleVote = async (
    request: ApprovalRequest,
    decision: VoteDecision,
    comment: string
  ) => {
    const signedIn = await requireSignedInUser();
    if (!signedIn) return;
    const alias = profile?.alias || generateDefaultAlias(signedIn.uid);
    await castVote({
      requestId: request.id,
      uid: signedIn.uid,
      voterAlias: alias,
      decision,
      comment,
      groupId: request.groupId,
    });
    playGavelStamp();
    trackEvent('cast_vote', {
      decision,
      has_comment: Boolean(comment.trim()),
      is_sample: isSampleRequest(request),
      is_group: Boolean(request.groupId),
    });
    showToast(decision === 'approve' ? '⚖️ 已蓋章：准予購買！' : '⚖️ 已蓋章：駁回！幫對方守住荷包');
  };

  const handleToggleWatch = async (request: ApprovalRequest) => {
    const signedIn = await requireSignedInUser();
    if (!signedIn) return;
    const currentlyWatching = watchedIds.has(request.id);
    await toggleWatchRequest({
      requestId: request.id,
      uid: signedIn.uid,
      currentlyWatching,
    });
    showToast(currentlyWatching ? '已取消圍觀' : '👀 已加入圍觀吃瓜清單！');
  };

  const handleCreateRequest = async (data: {
    title: string;
    price: number;
    currency: CurrencyCode;
    reason: string;
    category: RequestCategory;
    durationHours: number;
    groupId?: string;
  }) => {
    const signedIn = await requireSignedInUser();
    if (!signedIn) throw new Error('需要完成 Google 登入才能提交審批單。');
    const alias = profile?.alias || generateDefaultAlias(signedIn.uid);
    await createApprovalRequest({
      ownerId: signedIn.uid,
      authorAlias: alias,
      ...data,
    });
    trackEvent('create_request', {
      category: data.category,
      currency: data.currency,
      price: Math.round(data.price),
      duration_hours: data.durationHours,
      is_group: Boolean(data.groupId),
    });
    showToast(data.groupId ? '📝 已發送到私密群組！' : '📝 審批單已上廣場，坐等陪審團開審！');
  };

  const handleConfirmResisted = async (request: ApprovalRequest) => {
    const signedIn = await requireSignedInUser();
    if (!signedIn) return;
    await confirmResistedPurchase({ request, uid: signedIn.uid });
    showToast('🛡️ 太強了！成功守住錢包，已計入省錢戰績！');
  };

  const handleDeleteRequest = async (request: ApprovalRequest) => {
    const signedIn = await requireSignedInUser();
    if (!signedIn) return;
    await deleteApprovalRequest(request.id, request.groupId);
    showToast('已撤回該筆審批單');
  };

  const handleRequestNotifPermission = async () => {
    const perm = await requestSystemNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      const updated = { ...notifPrefs, enabled: true };
      setNotifPrefs(updated);
      saveNotificationPrefs(updated);
      showToast('🔔 系統推送通知已開啟！');
    } else if (perm === 'denied') {
      showToast('瀏覽器已拒絕通知權限，可於網站設定重新開啟');
    }
  };

  const handleTriggerNativeInstall = async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredInstallPrompt(null);
      setShowInstallModal(false);
    }
  };

  const showInstallCta = !isInstalledPwa && (Boolean(deferredInstallPrompt) || isIosDevice());
  const rank = profile ? getJudgeRank(profile.totalVotesCast) : null;

  const activeDetailRequest = useMemo(() => {
    if (!detailRequestId) return null;
    return publicRequests.find((r) => r.id === detailRequestId) ?? null;
  }, [detailRequestId, publicRequests]);

  return (
    <div className="min-h-dvh pb-28 lg:pb-12 overflow-x-clip">
      {/* Top Sticky Neo-Taipei Pop Header */}
      <header className="sticky top-0 z-30 bg-[#FFFBF2]/95 backdrop-blur-md border-b-2 border-[#18181B] pt-safe">
        <div className="max-w-[1040px] mx-auto px-3.5 sm:px-5 h-15 flex items-center justify-between gap-2">
          {/* Left: Notification Bell + Brand */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowNotifications(true)}
              aria-label="開啟通知信箱與推送設定"
              className="relative w-9 h-9 rounded-xl bg-white border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] hover:bg-[#FFD43B] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              title="通知信箱與推送設定"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 ? (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF4D3D] border border-[#18181B] text-white text-[10px] font-black flex items-center justify-center tabular-nums">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              ) : notifPermission !== 'granted' ? (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#FF4D3D]" />
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('plaza');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2 cursor-pointer min-w-0"
            >
              <img
                src="/icons/icon.svg"
                alt="消費法庭 Logo"
                className="w-9 h-9 rounded-xl border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] shrink-0"
              />
              <div className="text-left leading-tight min-w-0">
                <div className="flex items-center gap-1">
                  <h1 className="text-[16px] font-black text-[#18181B] tracking-tight truncate">
                    消費法庭
                  </h1>
                  <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#FFD43B] border border-[#18181B] text-[9px] font-black text-[#18181B]">
                    TW
                  </span>
                </div>
                <div className="text-[10px] text-[#52525B] font-bold truncate">
                  spend-court.cloud.run
                </div>
              </div>
            </button>
          </div>

          {/* Center: Desktop Primary Navigation Tabs */}
          <nav
            aria-label="主導覽"
            className="hidden lg:flex items-center gap-1.5 bg-white p-1 rounded-2xl border-2 border-[#18181B] shadow-[2px_2px_0_#18181B]"
          >
            {[
              { id: 'plaza' as const, label: '廣場開庭', icon: Home },
              { id: 'groups' as const, label: '親友私密群', icon: Users },
              { id: 'profile' as const, label: '我的檔案', icon: UserIcon },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-[#18181B] text-[#FFD43B]'
                      : 'text-[#3F3F46] hover:bg-[#FFF8D6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: PWA Install + Multi-currency + Auth */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {showInstallCta && (
              <button
                type="button"
                onClick={() => setShowInstallModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFD43B] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] text-[11px] font-black cursor-pointer"
                title="安裝消費法庭 App"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">裝 App</span>
              </button>
            )}

            <select
              aria-label="顯示幣別"
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
              className="rounded-xl bg-white border-2 border-[#18181B] px-2 py-1 text-xs font-black text-[#18181B] focus:outline-none cursor-pointer"
            >
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol}
                </option>
              ))}
            </select>

            {user && profile ? (
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#E6FAF3] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-xs font-black text-[#18181B] cursor-pointer max-w-[110px] sm:max-w-[140px]"
              >
                <span>{rank?.badge}</span>
                <span className="truncate">{rank?.title}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void requireSignedInUser()}
                className="px-3.5 py-1.5 rounded-xl bg-[#18181B] text-[#FFD43B] border-2 border-[#18181B] shadow-[2px_2px_0_#00A878] text-xs font-black hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                登入
              </button>
            )}
          </div>
        </div>

        {/* Taiwan Night-Market Ticker Strip */}
        <div className="bg-[#18181B] text-[#FFD43B] text-[11px] font-black py-1.5 px-3 overflow-hidden">
          <div className="max-w-[1040px] mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap">
            <span className="px-1.5 py-0.5 rounded bg-[#FF4D3D] text-white text-[10px] shrink-0">
              開庭快報
            </span>
            <span>🤯 有人還沒養貓先買 NT$18,800 自動貓砂盆</span>
            <span className="opacity-40">｜</span>
            <span>🙏 點卡片「擲筊問天意」拚 8% 立筊神蹟</span>
            <span className="opacity-40">｜</span>
            <span>💀 荒唐活動廳上線：測你的乞丐超人指數</span>
          </div>
        </div>
      </header>

      {/* Main Responsive Layout */}
      <div className="max-w-[1040px] mx-auto px-3.5 sm:px-5 pt-4 lg:pt-6 lg:flex lg:items-start lg:gap-6">
        {/* Primary Content Column */}
        <main className="flex-1 min-w-0 max-w-[640px] mx-auto lg:mx-0 w-full">
          {authBanner && (
            <div
              role="alert"
              className="mb-3 rounded-2xl bg-[#FFF8D6] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-3.5 text-xs text-[#18181B] flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold leading-relaxed">{authBanner.message}</span>
                <button
                  type="button"
                  onClick={() => setAuthBanner(null)}
                  className="text-[#71717A] hover:text-[#18181B] shrink-0 font-black cursor-pointer"
                >
                  關閉
                </button>
              </div>
              {authBanner.showExternalLink && (
                <a
                  href={getStandaloneUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] text-[#FFD43B] font-black self-start"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open in Browser to Sign In
                </a>
              )}
            </div>
          )}

          {activeTab === 'plaza' && (
            <div className="space-y-3.5">
              {/* Two-Column Tactile Taiwanese Gen-Z Feature Tiles */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setShowBlindReview(true)}
                  className="rounded-2xl bg-[#FFD43B] border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none p-3.5 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#18181B] text-[#FFD43B] flex items-center justify-center">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-[#18181B] text-[10px] font-black text-[#18181B]">
                      滑卡審案
                    </span>
                  </div>
                  <div className="text-[15px] font-black text-[#18181B] flex items-center gap-1">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#18181B] text-[#FFD43B] text-[11px] shrink-0">
                      ⚡
                    </span>
                    <span>極速盲審</span>
                  </div>
                  <div className="text-[11px] font-bold text-[#451A03] mt-0.5 line-clamp-1">
                    左滑冷靜 · 右滑准買
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAbsurdArcade(true)}
                  className="rounded-2xl bg-[#FF4D3D] border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none p-3.5 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#18181B] text-[#FF4D3D] flex items-center justify-center">
                      <Skull className="w-4 h-4" />
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFD43B] border border-[#18181B] text-[10px] font-black text-[#18181B]">
                      NEW 活動
                    </span>
                  </div>
                  <div className="text-[15px] font-black text-white">💀 荒唐活動廳</div>
                  <div className="text-[11px] font-bold text-[#FFF0EE] mt-0.5 line-clamp-1">
                    乞丐超人指數 · 命運轉盤
                  </div>
                </button>
              </div>

              {/* PauseBuy-Style Work-Time Inhibitor Banner */}
              <button
                type="button"
                onClick={() => setShowWorkTimeModal(true)}
                className="w-full rounded-2xl bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none px-3.5 py-3 text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#FFD43B] border-2 border-[#18181B] text-[#18181B] flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 stroke-[2.5]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white flex items-center gap-1.5 flex-wrap">
                      <span>⏱️ 衝動購物抑制器 · 生命工時機</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#18181B] text-[#FFD43B] text-[9px] font-black">
                        附 Chrome 外掛
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-[#E6FAF3] truncate mt-0.5">
                      {savedLifeItems.length > 0
                        ? `已救回 ${formatWorkDuration(
                            savedLifeItems.reduce((acc, s) => acc + s.workMinutes, 0),
                            wageProfile.hoursPerDay
                          ).compact} 生命 · 冷凍庫 ${frozenItems.length} 件`
                        : wageProfile.configured
                        ? `已套用你的真實薪資到全站卡片 · 冷凍庫 ${frozenItems.length} 件`
                        : '設你的月薪／時薪，把價格換算成賣命上班時數＋冷凍庫冷靜'}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white border-2 border-[#18181B] text-[#18181B] text-[11px] font-black shrink-0 whitespace-nowrap">
                  開啟 →
                </span>
              </button>

              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#18181B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋審批單、荒唐理由、關鍵字…"
                  className="w-full rounded-2xl bg-white border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] pl-10 pr-4 py-2.5 text-sm font-medium text-[#18181B] placeholder:text-[#71717A] focus:outline-none"
                />
              </div>

              {/* Channel Chips with Right-Edge Scroll Fade Hint */}
              <div className="relative">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pr-8">
                  {[
                    { id: 'hot' as const, label: '🔥 熱門' },
                    { id: 'twist' as const, label: '🤯 神反轉特輯' },
                    { id: 'all' as const, label: '🆕 全部最新' },
                    { id: 'featured' as const, label: '✨ 精選' },
                    ...CATEGORY_LIST.map((c) => ({ id: c.id, label: `${c.emoji} ${c.label}` })),
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFeedFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-black shrink-0 border-2 border-[#18181B] transition-all cursor-pointer ${
                        feedFilter === tab.id
                          ? 'bg-[#18181B] text-[#FFD43B] shadow-[2px_2px_0_#00A878]'
                          : 'bg-white text-[#18181B] hover:bg-[#FFF8D6]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#FFFBF2] via-[#FFFBF2]/75 to-transparent"
                />
              </div>

              {/* Feed Error Recovery Banner (prevents iOS PWA blank hangs) */}
              {feedError && (
                <div className="rounded-2xl bg-[#FFF0EE] border-2 border-[#18181B] p-4 flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#C81E1E]">{feedError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setLoadingFeed(true);
                      void refreshPlazaOnce();
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#18181B] text-[#FFD43B] text-xs font-black inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> 重新整理
                  </button>
                </div>
              )}

              {/* Plaza Cards Feed */}
              {loadingFeed ? (
                <div className="space-y-3.5">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="rounded-3xl bg-white p-5 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] animate-pulse space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-[#F4EBD0]" />
                        <div className="h-4 w-32 rounded bg-[#F4EBD0]" />
                      </div>
                      <div className="h-24 rounded-2xl bg-[#FFF9EB]" />
                      <div className="grid grid-cols-2 gap-3">
                        <div className="h-10 rounded-2xl bg-[#CCF3E6]" />
                        <div className="h-10 rounded-2xl bg-[#FFD9D4]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 sm:p-10 text-center border-2 border-[#18181B] shadow-[4px_4px_0_#18181B]">
                  <div className="text-3xl mb-2">⚖️</div>
                  <p className="text-sm font-black text-[#18181B] mb-1">
                    這個頻道目前還沒有審批單
                  </p>
                  <p className="text-xs font-medium text-[#71717A] mb-5">
                    搶頭香發一張想買的東西，讓大家幫你開庭公審！
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openCreateModalWith()}
                      className="px-5 py-2.5 rounded-full bg-[#00A878] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-white text-xs font-black cursor-pointer"
                    >
                      提交第一張審批單
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoadingFeed(true);
                        void refreshPlazaOnce();
                      }}
                      className="px-4 py-2.5 rounded-full bg-[#FFD43B] border-2 border-[#18181B] text-[#18181B] text-xs font-black cursor-pointer inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> 重新整理廣場
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredRequests.map((req) => (
                    <RequestCard
                      key={req.id}
                      request={req}
                      displayCurrency={displayCurrency}
                      wageProfile={wageProfile}
                      votes={votesByReq.get(req.id) ?? []}
                      userVote={myPublicVotesByReq.get(req.id)}
                      isWatching={watchedIds.has(req.id)}
                      isOwner={user?.uid === req.ownerId}
                      onOpenDetail={openPublicDetail}
                      onVote={handleVote}
                      onToggleWatch={handleToggleWatch}
                      onOpenPoster={(r, topRemark) => setPosterTarget({ request: r, topRemark })}
                      onConfirmResisted={handleConfirmResisted}
                      onDelete={handleDeleteRequest}
                    />
                  ))}
                  {publicRequests.length >= requestLimit && (
                    <button
                      type="button"
                      onClick={() => setRequestLimit((n) => n + 30)}
                      className="w-full py-3 rounded-2xl bg-white hover:bg-[#FFF8D6] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] text-xs font-black text-[#18181B] cursor-pointer"
                    >
                      載入更多歷史案件（目前顯示前 {requestLimit} 筆）
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'groups' && (
            <GroupsView
              uid={user?.uid ?? null}
              groups={groups}
              displayCurrency={displayCurrency}
              onRequireSignIn={async () => Boolean(await requireSignedInUser())}
              onCreateGroup={async (name, desc) => {
                const signedIn = await requireSignedInUser();
                if (!signedIn) throw new Error('請先登入 Google 帳號。');
                await createGroup({ uid: signedIn.uid, name, description: desc });
              }}
              onJoinGroup={async (code) => {
                const signedIn = await requireSignedInUser();
                if (!signedIn) throw new Error('請先登入 Google 帳號。');
                await joinGroupByInviteCode(signedIn.uid, code);
              }}
              onLeaveGroup={async (gid) => {
                const signedIn = await requireSignedInUser();
                if (!signedIn) return;
                await leaveGroup(signedIn.uid, gid);
                showToast('已退出私密群組');
              }}
              onOpenCreateForGroup={(gid) => {
                setCreateForGroupId(gid);
                setCreateInitialPrice(undefined);
                setShowCreateModal(true);
              }}
              onVote={handleVote}
              onOpenPoster={(r, topRemark) => setPosterTarget({ request: r, topRemark })}
              onConfirmResisted={handleConfirmResisted}
              onDeleteRequest={handleDeleteRequest}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              uid={user?.uid ?? null}
              profile={profile}
              displayCurrency={displayCurrency}
              allRequests={publicRequests}
              allVotes={allMergedVotes}
              watchedIds={watchedIds}
              onSignIn={async () => Boolean(await requireSignedInUser())}
              onSignOut={async () => {
                await signOutUser();
                showToast('已登出帳號');
              }}
              onUpdateAlias={async (alias) => {
                if (!user) return;
                await updateUserAlias(user.uid, alias);
                showToast('已更新匿名暱稱！');
              }}
              onVote={handleVote}
              onToggleWatch={handleToggleWatch}
              onOpenDetail={openPublicDetail}
              onOpenPoster={(r, topRemark) => setPosterTarget({ request: r, topRemark })}
              onConfirmResisted={handleConfirmResisted}
              onDeleteRequest={handleDeleteRequest}
            />
          )}

          {/* Semantic Visible About & FAQ Footer (aligns visible page copy 100% with FAQPage / HowTo JSON-LD) */}
          <footer
            aria-label="關於消費法庭與常見問題"
            className="mt-8 rounded-3xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-sm font-black text-[#18181B]">
                  ⚖️ 關於「消費法庭 Spend Court」
                </h2>
                <p className="text-[11px] font-medium text-[#52525B] mt-0.5 leading-relaxed">
                  專為台灣與華語族群打造的免費防衝動消費陪審團。下單前開庭公審、換算珍奶與工時、立體動畫擲筊問天意或測月底乞丐超人指數，幽默幫你守住荷包。
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#EFE6D2] border-t border-[#EFE6D2] pt-1">
              {[
                {
                  q: '消費法庭 Spend Court 怎麼玩？',
                  a: '點右下角「開庭」填寫想買的商品、金額與理由，選擇 1～72 小時冷靜期送往廣場或親友群，讓理性陪審團投票決定「准買」或「駁回」，並附上判官一言與毒舌初審幫你冷靜。',
                },
                {
                  q: '需要付費或下載 App 嗎？支援哪些幣別？',
                  a: '完全免費、免進商店下載！支援 NT$、HK$、¥、US$、JP¥ 五種幣別即時切換與珍奶／牛肉麵／工時物價換算，也支援 iPhone Safari「加入主畫面」與 Android Chrome 安裝成 PWA 獨立 App。',
                },
                {
                  q: '可以不公開給陌生人，只讓另一半或朋友投票嗎？',
                  a: '可以！切換到「群組」建立私密審批群即可產生專屬 8 碼邀請碼，只有受邀成員看得到群內消費單並互相把關預算。',
                },
                {
                  q: '「擲筊問天意」和「乞丐超人指數」怎麼玩？',
                  a: '點開任何案件詳情即可體驗立體動畫擲筊（聖筊、笑筊、陰筊與 8% 百年立筊神蹟）；點首頁「荒唐活動廳」輸入戶頭餘額與發薪日倒數，即可秒算月底生存等級與旋轉神反轉命運轉盤。',
                },
              ].map((item) => (
                <details key={item.q} className="group py-2">
                  <summary className="list-none flex items-center justify-between gap-2 cursor-pointer text-xs font-black text-[#18181B]">
                    <span>{item.q}</span>
                    <span className="text-[#71717A] text-[10px] shrink-0 group-open:rotate-180 transition-transform">
                      ▼
                    </span>
                  </summary>
                  <p className="mt-1.5 text-[11px] font-medium text-[#52525B] leading-relaxed">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>

            {/* Sister Site + Organic Creator Sticker Support (zero hard-sell, centralized in monetization.ts) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={getSisterSiteUrl('footer_card')}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('click_sister_site', { target: 'regretradar' })}
                className="block rounded-2xl bg-[#FFF8D6] hover:bg-[#FFD43B]/60 border-2 border-[#18181B] px-3.5 py-2.5 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#18181B]">
                      🏝️ 姐妹免費社群：避雷島
                    </div>
                    <p className="text-[11px] font-medium text-[#451A03] mt-0.5 leading-snug">
                      看真人消費、轉職、租房 7～90 天結局與後悔指數 →
                    </p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[#18181B] shrink-0 mt-0.5" />
                </div>
              </a>

              <a
                href={getLineStickerStoreUrl('footer_card')}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackMonetizeClick('footer_card', 'line_sticker_bobo')}
                className="block rounded-2xl bg-[#E6FAF3] hover:bg-[#CCF3E6] border-2 border-[#18181B] px-3.5 py-2.5 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#18181B]">
                      🐸 喜歡這個免費小工具？
                    </div>
                    <p className="text-[11px] font-medium text-[#006B4C] mt-0.5 leading-snug">
                      免打賞！順手逛同作者「{CREATOR_STICKER.name}」LINE 貼圖支持我們 →
                    </p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[#18181B] shrink-0 mt-0.5" />
                </div>
              </a>
            </div>
            {(() => {
              const tipJar = getOptionalTipJar('footer_note');
              if (!tipJar) return null;
              return (
                <div className="text-center text-[11px] font-bold text-[#52525B]">
                  <span>或自願贊助伺服器咖啡費：</span>
                  <a
                    href={tipJar.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackMonetizeClick('footer_note', 'tip_jar')}
                    className="ml-1 text-[#008F66] underline hover:text-[#18181B]"
                  >
                    🧋 {tipJar.label} →
                  </a>
                </div>
              );
            })()}

            <div className="pt-2 border-t border-dashed border-[#E5DAC2] flex items-center justify-between flex-wrap gap-2 text-[10px] font-bold text-[#71717A]">
              <span>© 消費法庭 Spend Court · spend-court.cloud.run</span>
              <div className="flex items-center gap-3 flex-wrap">
                <a href="/guide/impulse-shopping" className="hover:text-[#18181B] underline">
                  防衝動指南
                </a>
                <a href="/privacy" className="hover:text-[#18181B] underline">
                  隱私權政策
                </a>
                <a href="/llms.txt" className="hover:text-[#18181B] underline">
                  AI 摘要 (llms.txt)
                </a>
                <a href="/sitemap.xml" className="hover:text-[#18181B] underline">
                  網站地圖
                </a>
              </div>
            </div>
          </footer>
        </main>

        {/* Desktop Right Sticky Sidebar (Neo-Taipei Pop Cards) */}
        <aside
          aria-label="快速操作與即時看板"
          className="hidden lg:flex flex-col gap-4 w-[320px] shrink-0 sticky top-24"
        >
          {/* Quick Courtroom Actions */}
          <div className="rounded-3xl bg-white p-5 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] space-y-3">
            <div className="flex items-center gap-2 text-sm font-black text-[#18181B]">
              <Gavel className="w-4 h-4 text-[#00A878]" />
              <span>馬上開庭公審</span>
            </div>
            <p className="text-xs font-medium text-[#52525B] leading-relaxed">
              手癢想下單？先把商品與荒唐理由丟上來，讓陪審團決定要不要把你打醒！
            </p>
            <button
              type="button"
              onClick={() => openCreateModalWith()}
              className="w-full py-3 rounded-2xl bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-white text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              提交購買審批單
            </button>
            <button
              type="button"
              onClick={() => setShowWorkTimeModal(true)}
              className="w-full py-2.5 rounded-2xl bg-[#18181B] hover:opacity-95 border-2 border-[#18181B] shadow-[2px_2px_0_#00A878] text-[#FFD43B] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              生命工時抑制器 / Chrome 外掛
            </button>
            <button
              type="button"
              onClick={() => setShowAbsurdArcade(true)}
              className="w-full py-2.5 rounded-2xl bg-[#FFD43B] hover:bg-[#F5C423] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flame className="w-4 h-4 text-[#FF4D3D]" />
              進入荒唐活動廳
            </button>
          </div>

          {/* Real-User-Only LIVE Dashboard (excludes sample cases!) */}
          <div className="rounded-3xl bg-white p-5 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#18181B] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#00A878]" />
                真實開庭戰況
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#2563EB] text-white border border-[#18181B]">
                LIVE
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#FFFBF2] border border-[#E7DEC8] p-3">
                <div className="text-[10px] font-bold text-[#71717A]">真實進行中</div>
                <div className="text-lg font-black text-[#18181B] tabular-nums mt-0.5">
                  {realPlazaStats.activeCount} 件
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFFBF2] border border-[#E7DEC8] p-3">
                <div className="text-[10px] font-bold text-[#71717A]">真實投票數</div>
                <div className="text-lg font-black text-[#00A878] tabular-nums mt-0.5">
                  {realPlazaStats.totalVotes} 票
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFFBF2] border border-[#E7DEC8] p-3">
                <div className="text-[10px] font-bold text-[#71717A]">真實勸退率</div>
                <div className="text-lg font-black text-[#FF4D3D] tabular-nums mt-0.5">
                  {realPlazaStats.rejectRate}%
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFFBF2] border border-[#E7DEC8] p-3">
                <div className="text-[10px] font-bold text-[#71717A]">真實送審總額</div>
                <div className="text-sm font-black text-[#18181B] tabular-nums mt-1 truncate">
                  {formatMoney(
                    fromTwd(realPlazaStats.totalAmountTwd, displayCurrency),
                    displayCurrency
                  )}
                </div>
              </div>
            </div>
            {realPlazaStats.sampleCount > 0 && (
              <p className="text-[10px] font-semibold text-[#71717A]">
                ※ 廣場另有 {realPlazaStats.sampleCount} 筆標註「範例」的趣味題庫供試玩，不計入上方真實統計。
              </p>
            )}
          </div>

          {/* Push Notifications & PWA Card */}
          <div className="rounded-3xl bg-white p-5 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] space-y-3">
            <div className="text-xs font-black text-[#18181B] flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#FF4D3D]" />
              通知推送與安裝 App
            </div>
            <p className="text-[11px] font-medium text-[#52525B] leading-relaxed">
              {notifPermission === 'granted'
                ? '系統推送已開啟！收到新判決或圍觀動態時將即時彈出提醒。'
                : '開啟推送通知，第一時間收到陌生判官對你審批單的裁決與神吐槽。'}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowNotifications(true)}
                className="w-full py-2 rounded-xl bg-[#E6FAF3] hover:bg-[#CCF3E6] border-2 border-[#18181B] text-[#18181B] text-xs font-black cursor-pointer"
              >
                {notifPermission === 'granted' ? '管理通知偏好' : '開啟系統推送通知'}
              </button>
              {!isInstalledPwa && (
                <button
                  type="button"
                  onClick={() => setShowInstallModal(true)}
                  className="w-full py-2 rounded-xl bg-white hover:bg-[#FFF8D6] border-2 border-[#18181B] text-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  安裝成 PWA 獨立應用
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Floating Pop Pill Bottom Dock + Bold Yellow Create Button */}
      <div className="lg:hidden fixed bottom-3 inset-x-3 mb-safe z-30 pointer-events-none">
        <div className="max-w-[520px] mx-auto flex items-center gap-2 pointer-events-auto">
          <nav
            aria-label="行動版底部導覽"
            className="flex-1 bg-white/95 backdrop-blur-md border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] rounded-full h-14 px-2 grid grid-cols-4 items-center"
          >
            <button
              type="button"
              onClick={() => setActiveTab('plaza')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black cursor-pointer min-h-[44px] rounded-full ${
                activeTab === 'plaza' ? 'text-[#00A878]' : 'text-[#71717A]'
              }`}
            >
              <Home className="w-4.5 h-4.5" />
              <span>廣場</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('groups')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black cursor-pointer min-h-[44px] rounded-full ${
                activeTab === 'groups' ? 'text-[#00A878]' : 'text-[#71717A]'
              }`}
            >
              <Users className="w-4.5 h-4.5" />
              <span>群組</span>
            </button>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-black text-[#18181B] cursor-pointer min-h-[44px]"
            >
              <span className="w-6 h-6 rounded-full bg-[#18181B] text-[#FFD43B] flex items-center justify-center">
                <ArrowUp className="w-3.5 h-3.5" />
              </span>
              <span>回頂部</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black cursor-pointer min-h-[44px] rounded-full ${
                activeTab === 'profile' ? 'text-[#00A878]' : 'text-[#71717A]'
              }`}
            >
              <UserIcon className="w-4.5 h-4.5" />
              <span>我的</span>
            </button>
          </nav>

          {/* Bold Tactile Create FAB integrated beside the Pill Dock */}
          <button
            type="button"
            onClick={() => openCreateModalWith()}
            className="w-14 h-14 rounded-full bg-[#FFD43B] hover:bg-[#F5C423] border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-[#18181B] flex flex-col items-center justify-center shrink-0 cursor-pointer"
            title="提交購買審批單"
            aria-label="提交購買審批單"
          >
            <FilePlus2 className="w-5 h-5 stroke-[2.5]" />
            <span className="text-[9px] font-black leading-none mt-0.5">開庭</span>
          </button>
        </div>
      </div>

      {/* Modals */}
      {showCreateModal && (
        <CreateRequestModal
          defaultCurrency={displayCurrency}
          wageProfile={wageProfile}
          groups={groups}
          initialGroupId={createForGroupId}
          initialPrice={createInitialPrice}
          initialTitle={createInitialTitle}
          initialReason={createInitialReason}
          initialCurrency={createInitialCurrency}
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateRequest}
        />
      )}

      {showBlindReview && (
        <BlindReviewModal
          requests={publicRequests}
          votedRequestIds={myVotedPublicIds}
          displayCurrency={displayCurrency}
          onClose={() => setShowBlindReview(false)}
          onVote={handleVote}
        />
      )}

      {showAbsurdArcade && (
        <AbsurdArcadeModal
          onClose={() => setShowAbsurdArcade(false)}
          onOpenCreateWithAmount={(price) => openCreateModalWith({ price })}
        />
      )}

      {showWorkTimeModal && (
        <WorkTimeInhibitorModal
          wage={wageProfile}
          frozenItems={frozenItems}
          savedItems={savedLifeItems}
          defaultCurrency={displayCurrency}
          onUpdateWage={(next) => {
            setWageProfile(next);
            saveWageProfile(next);
          }}
          onAddFrozen={(item) => {
            setFrozenItems((prev) => {
              const next = [item, ...prev];
              saveFrozenItems(next);
              return next;
            });
          }}
          onRemoveFrozen={(id) => {
            setFrozenItems((prev) => {
              const next = prev.filter((x) => x.id !== id);
              saveFrozenItems(next);
              return next;
            });
          }}
          onSkipAndSave={(item, fromFrozenId) => {
            if (fromFrozenId) {
              setFrozenItems((prev) => {
                const next = prev.filter((x) => x.id !== fromFrozenId);
                saveFrozenItems(next);
                return next;
              });
            }
            setSavedLifeItems((prev) => {
              const next = [item, ...prev];
              saveSavedLifeItems(next);
              return next;
            });
          }}
          onRemoveSaved={(id) => {
            setSavedLifeItems((prev) => {
              const next = prev.filter((x) => x.id !== id);
              saveSavedLifeItems(next);
              return next;
            });
          }}
          onSendToCourt={(payload) => openCreateModalWith(payload)}
          onClose={() => setShowWorkTimeModal(false)}
        />
      )}

      {activeDetailRequest && (
        <RequestDetailModal
          request={activeDetailRequest}
          displayCurrency={displayCurrency}
          wageProfile={wageProfile}
          votes={votesByReq.get(activeDetailRequest.id) ?? []}
          userVote={myPublicVotesByReq.get(activeDetailRequest.id)}
          isWatching={watchedIds.has(activeDetailRequest.id)}
          isOwner={user?.uid === activeDetailRequest.ownerId}
          onClose={closeDetail}
          onOpenWorkTime={() => setShowWorkTimeModal(true)}
          onVote={handleVote}
          onToggleWatch={handleToggleWatch}
          onOpenPoster={(r, topRemark) => setPosterTarget({ request: r, topRemark })}
          onConfirmResisted={handleConfirmResisted}
          onDelete={handleDeleteRequest}
          onEnsureAllRemarks={handleExpandRemarks}
        />
      )}

      {posterTarget && (
        <VerdictPosterModal
          request={posterTarget.request}
          topRemark={posterTarget.topRemark}
          onClose={() => setPosterTarget(null)}
        />
      )}

      {showNotifications && (
        <NotificationsModal
          permission={notifPermission}
          prefs={notifPrefs}
          notifications={notifications}
          onClose={() => setShowNotifications(false)}
          onRequestPermission={handleRequestNotifPermission}
          onUpdatePrefs={(next) => {
            setNotifPrefs(next);
            saveNotificationPrefs(next);
          }}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onOpenInstallGuide={() => {
            setShowNotifications(false);
            setShowInstallModal(true);
          }}
        />
      )}

      {showInstallModal && (
        <InstallPwaModal
          canPromptInstall={Boolean(deferredInstallPrompt)}
          onTriggerNativeInstall={handleTriggerNativeInstall}
          onClose={() => setShowInstallModal(false)}
        />
      )}

      {/* Toast (above modals) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-[#18181B] border-2 border-[#FFD43B] text-[#FFD43B] text-xs font-black shadow-lg max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
