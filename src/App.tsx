import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  getStandaloneUrl,
  isEmbeddedPreview,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { playGavelStamp } from './utils/soundEffects';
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
  CURRENCY_LIST,
  formatMoney,
  fromTwd,
  generateDefaultAlias,
  getCategoryList,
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
import { SUPPORTED_LANGUAGES, useI18n, type LangCode } from './i18n';
import { getLocalizedSampleBundle } from './i18n/sampleCases';

type MainTab = 'plaza' | 'groups' | 'profile';
type FeedFilter = 'all' | 'hot' | 'twist' | 'featured' | RequestCategory;

export const App: React.FC = () => {
  const { lang, meta, dict, setLang, t } = useI18n();

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [publicRequests, setPublicRequests] = useState<ApprovalRequest[]>([]);
  const [publicVotes, setPublicVotes] = useState<VoteRecord[]>([]);
  const [myOwnVotes, setMyOwnVotes] = useState<VoteRecord[]>([]);
  const [extraVotesByReq, setExtraVotesByReq] = useState<Record<string, VoteRecord[]>>({});
  const [localSampleVotes, setLocalSampleVotes] = useState<Record<string, VoteRecord>>({});
  const [requestLimit, setRequestLimit] = useState(30);
  const [watches, setWatches] = useState<WatchRecord[]>([]);
  const [groups, setGroups] = useState<ApprovalGroup[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>('plaza');
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('hot');
  const [searchQuery, setSearchQuery] = useState('');
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(() => meta.defaultCurrency);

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

  const handleLanguageChange = (nextLang: LangCode) => {
    setLang(nextLang);
    const nextMeta = SUPPORTED_LANGUAGES.find((l) => l.code === nextLang);
    if (nextMeta) {
      setDisplayCurrency(nextMeta.defaultCurrency);
    }
    trackEvent('change_language', { language: nextLang });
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

  useEffect(() => {
    const tabTitles: Record<MainTab, string> = {
      plaza: dict.docTitle,
      groups: `${t('navGroups')} — ${t('brandName')}`,
      profile: `${t('navProfile')} — ${t('brandName')}`,
    };
    document.title = tabTitles[activeTab];
    trackPageView(tabTitles[activeTab], `/${activeTab === 'plaza' ? '' : activeTab}`);
  }, [activeTab, dict.docTitle, t]);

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

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsInstalledPwa(true);
      showToast(`🎉 ${t('pwaInstallBtn')}`);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [t]);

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

    setFeedError(t('emptyFeedDesc'));
    setLoadingFeed(false);
  }, [requestLimit, t]);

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

  // Realtime push notification dispatcher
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

      const decisionLabel = v.decision === 'approve' ? t('stampApproved') : t('stampRejected');
      const remarkText = v.comment ? `: “${v.comment}”` : '!';

      if (req.ownerId === user.uid && notifPrefs.onMyRequestVote) {
        const title = `⚖️ ${req.title}`;
        const body = `${v.voterAlias} → ${decisionLabel}${remarkText}`;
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
        const title = `👀 ${req.title}`;
        const body = `${v.voterAlias} → ${decisionLabel}${remarkText}`;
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
  }, [publicVotes, publicRequests, user, watchedIds, notifPrefs, t]);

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
          setNotifications((prev) =>
            [
              {
                id: `group-${g.id}-${Date.now()}`,
                title: `👥 ${g.name}`,
                body: `🔑 ${g.inviteCode}`,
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
        message: res.errorMessage ?? t('toastSignInRequired'),
        showExternalLink: res.needsExternalBrowser || isEmbeddedPreview(),
      });
      return null;
    }
    await ensureUserProfile(res.user.uid);
    showToast(`✅ ${t('signIn')}`);
    return res.user;
  };

  const handleExpandRemarks = useCallback((requestId: string) => {
    if (requestId.startsWith('seed_i18n_')) return;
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

  // Language-isolated Plaza feed: ZERO Chinese sample leakage into non-zh-TW locales!
  const localizedSamples = useMemo(() => getLocalizedSampleBundle(lang), [lang]);

  const effectiveRequests = useMemo(() => {
    if (lang === 'zh-TW') return publicRequests;
    // Keep non-sample real user cases, replace zh-TW Firestore seeds with this language's native sample cases
    const realOnly = publicRequests.filter((r) => !isSampleRequest(r));
    const adjustedSamples = localizedSamples.requests.map((s) => {
      const localV = localSampleVotes[s.id];
      if (!localV) return s;
      return {
        ...s,
        approveCount: s.approveCount + (localV.decision === 'approve' ? 1 : 0),
        rejectCount: s.rejectCount + (localV.decision === 'reject' ? 1 : 0),
      };
    });
    return [...realOnly, ...adjustedSamples];
  }, [lang, publicRequests, localizedSamples.requests, localSampleVotes]);

  const allMergedVotes = useMemo(() => {
    const byId = new Map<string, VoteRecord>();
    for (const v of publicVotes) byId.set(v.id, v);
    for (const v of myOwnVotes) byId.set(v.id, v);
    for (const list of Object.values(extraVotesByReq)) {
      for (const v of list) byId.set(v.id, v);
    }
    for (const v of localizedSamples.votes) byId.set(v.id, v);
    for (const v of Object.values(localSampleVotes)) byId.set(v.id, v);
    return Array.from(byId.values());
  }, [publicVotes, myOwnVotes, extraVotesByReq, localizedSamples.votes, localSampleVotes]);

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
    for (const [reqId, v] of Object.entries(localSampleVotes)) {
      map.set(reqId, v);
    }
    if (user) {
      for (const v of allMergedVotes) {
        if (v.ownerId === user.uid) map.set(v.requestId, v);
      }
    }
    return map;
  }, [allMergedVotes, user, localSampleVotes]);

  const myVotedPublicIds = useMemo(
    () => new Set<string>(myPublicVotesByReq.keys()),
    [myPublicVotesByReq]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = effectiveRequests.filter((r) => {
      if (q) {
        const hay = `${r.title} ${r.reason} ${r.authorAlias}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (feedFilter === 'twist') return r.id.startsWith('seed_twist_') || r.id.endsWith('_catbox');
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
  }, [effectiveRequests, searchQuery, feedFilter]);

  const realPlazaStats = useMemo(() => {
    const now = Date.now();
    let activeCount = 0;
    let totalApprove = 0;
    let totalReject = 0;
    let totalAmountTwd = 0;
    let sampleCount = 0;

    for (const r of effectiveRequests) {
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
  }, [effectiveRequests]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleVote = async (
    request: ApprovalRequest,
    decision: VoteDecision,
    comment: string
  ) => {
    // Allow immediate interactive voting on localized sample cases without requiring Firestore write
    if (request.id.startsWith('seed_i18n_')) {
      const voterAlias = profile?.alias || generateDefaultAlias(user?.uid || 'guest', lang);
      const localVote: VoteRecord = {
        id: `local_${request.id}_${Date.now()}`,
        requestId: request.id,
        ownerId: user?.uid || 'local_guest',
        voterAlias,
        decision,
        comment: comment.trim(),
        createdAt: Date.now(),
      };
      setLocalSampleVotes((prev) => ({ ...prev, [request.id]: localVote }));
      playGavelStamp();
      trackEvent('cast_vote', { decision, is_sample: true, lang });
      showToast(t('toastSampleVoteNote'));
      return;
    }

    const signedIn = await requireSignedInUser();
    if (!signedIn) return;
    const alias = profile?.alias || generateDefaultAlias(signedIn.uid, lang);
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
    showToast(`⚖️ ${t('toastVoteSuccess')}`);
  };

  const handleToggleWatch = async (request: ApprovalRequest) => {
    if (request.id.startsWith('seed_i18n_')) {
      showToast(`👀 ${t('watchingBtn')}`);
      return;
    }
    const signedIn = await requireSignedInUser();
    if (!signedIn) return;
    const currentlyWatching = watchedIds.has(request.id);
    await toggleWatchRequest({
      requestId: request.id,
      uid: signedIn.uid,
      currentlyWatching,
    });
    showToast(currentlyWatching ? t('watchBtn') : `👀 ${t('watchingBtn')}`);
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
    if (!signedIn) throw new Error(t('toastSignInRequired'));
    const alias = profile?.alias || generateDefaultAlias(signedIn.uid, lang);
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
    showToast(`📝 ${t('toastCreateSuccess')}`);
  };

  const handleConfirmResisted = async (request: ApprovalRequest) => {
    const signedIn = await requireSignedInUser();
    if (!signedIn) return;
    await confirmResistedPurchase({ request, uid: signedIn.uid });
    showToast(`🛡️ ${t('resistedDone')}`);
  };

  const handleDeleteRequest = async (request: ApprovalRequest) => {
    const signedIn = await requireSignedInUser();
    if (!signedIn) return;
    await deleteApprovalRequest(request.id, request.groupId);
    showToast(`🗑️ ${t('delete')}`);
  };

  const handleRequestNotifPermission = async () => {
    const perm = await requestSystemNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      const updated = { ...notifPrefs, enabled: true };
      setNotifPrefs(updated);
      saveNotificationPrefs(updated);
      showToast(`🔔 ${t('notifCardEnabled')}`);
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
  const rank = profile ? getJudgeRank(profile.totalVotesCast, lang) : null;
  const categoryList = useMemo(() => getCategoryList(lang), [lang]);

  const activeDetailRequest = useMemo(() => {
    if (!detailRequestId) return null;
    return effectiveRequests.find((r) => r.id === detailRequestId) ?? null;
  }, [detailRequestId, effectiveRequests]);

  const savedWorkTotalStr = formatWorkDuration(
    savedLifeItems.reduce((acc, s) => acc + s.workMinutes, 0),
    wageProfile.hoursPerDay,
    lang
  ).compact;

  const tipJarFooter = getOptionalTipJar('footer_note');

  return (
    <div className="min-h-dvh pb-28 lg:pb-12 overflow-x-clip">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#FFFBF2]/95 backdrop-blur-md border-b-2 border-[#18181B] pt-safe">
        <div className="max-w-[1040px] mx-auto px-3 sm:px-5 h-15 flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Notification Bell + Brand */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowNotifications(true)}
              aria-label={t('notifModalTitle')}
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] hover:bg-[#FFD43B] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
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
              className="flex items-center gap-1.5 sm:gap-2 cursor-pointer min-w-0"
            >
              <img
                src="/icons/icon.svg"
                alt={t('brandName')}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] shrink-0"
              />
              <div className="text-left leading-tight min-w-0">
                <div className="flex items-center gap-1">
                  <h1 className="text-[14px] sm:text-[16px] font-black text-[#18181B] tracking-tight truncate">
                    {t('brandName')}
                  </h1>
                </div>
                <div className="text-[9px] sm:text-[10px] text-[#52525B] font-bold truncate">
                  spend-court.cloud.run
                </div>
              </div>
            </button>
          </div>

          {/* Center: Desktop Nav */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-1.5 bg-white p-1 rounded-2xl border-2 border-[#18181B] shadow-[2px_2px_0_#18181B]"
          >
            {[
              { id: 'plaza' as const, label: t('navPlaza'), icon: Home },
              { id: 'groups' as const, label: t('navGroups'), icon: Users },
              { id: 'profile' as const, label: t('navProfile'), icon: UserIcon },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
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

          {/* Right: 22-Language Picker + Currency + Auth */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {showInstallCta && (
              <button
                type="button"
                onClick={() => setShowInstallModal(true)}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#FFD43B] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] text-[11px] font-black cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('installAppShort')}</span>
              </button>
            )}

            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => handleLanguageChange(e.target.value as LangCode)}
              className="rounded-xl bg-white border-2 border-[#18181B] px-1.5 py-1 text-[11px] font-black text-[#18181B] focus:outline-none cursor-pointer max-w-[92px] sm:max-w-[118px]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.flag} {l.nativeName}
                </option>
              ))}
            </select>

            <select
              aria-label="Currency"
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
              className="rounded-xl bg-white border-2 border-[#18181B] px-1.5 py-1 text-[11px] font-black text-[#18181B] focus:outline-none cursor-pointer"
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
                className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#E6FAF3] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[11px] font-black text-[#18181B] cursor-pointer max-w-[95px] sm:max-w-[130px]"
              >
                <span>{rank?.badge}</span>
                <span className="truncate">{rank?.title}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void requireSignedInUser()}
                className="px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-[#18181B] text-[#FFD43B] border-2 border-[#18181B] shadow-[2px_2px_0_#00A878] text-[11px] sm:text-xs font-black hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                {t('signIn')}
              </button>
            )}
          </div>
        </div>

        {/* Live Ticker Strip */}
        <div className="bg-[#18181B] text-[#FFD43B] text-[11px] font-black py-1.5 px-3 overflow-hidden">
          <div className="max-w-[1040px] mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap">
            <span className="px-1.5 py-0.5 rounded bg-[#FF4D3D] text-white text-[10px] shrink-0">
              {t('tickerBadge')}
            </span>
            <span>{t('ticker1')}</span>
            <span className="opacity-40">｜</span>
            <span>{t('ticker2')}</span>
            <span className="opacity-40">｜</span>
            <span>{t('ticker3')}</span>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="max-w-[1040px] mx-auto px-3.5 sm:px-5 pt-4 lg:pt-6 lg:flex lg:items-start lg:gap-6">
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
                  {t('close')}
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
                  {t('signIn')}
                </a>
              )}
            </div>
          )}

          {activeTab === 'plaza' && (
            <div className="space-y-3.5">
              {/* Feature Tiles */}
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
                      {t('tileSpeedBadge')}
                    </span>
                  </div>
                  <div className="text-[15px] font-black text-[#18181B] flex items-center gap-1">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#18181B] text-[#FFD43B] text-[11px] shrink-0">
                      ⚡
                    </span>
                    <span className="truncate">{t('tileSpeedTitle')}</span>
                  </div>
                  <div className="text-[11px] font-bold text-[#451A03] mt-0.5 line-clamp-1">
                    {t('tileSpeedDesc')}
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
                      {t('tileArcadeBadge')}
                    </span>
                  </div>
                  <div className="text-[15px] font-black text-white truncate">{t('tileArcadeTitle')}</div>
                  <div className="text-[11px] font-bold text-[#FFF0EE] mt-0.5 line-clamp-1">
                    {t('tileArcadeDesc')}
                  </div>
                </button>
              </div>

              {/* Work-Time Inhibitor Banner */}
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
                      <span>{t('workTimeBannerTitle')}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#18181B] text-[#FFD43B] text-[9px] font-black">
                        {t('workTimeBannerBadge')}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-[#E6FAF3] truncate mt-0.5">
                      {savedLifeItems.length > 0
                        ? t('workTimeBannerDescSaved', {
                            time: savedWorkTotalStr,
                            frozen: frozenItems.length,
                          })
                        : wageProfile.configured
                        ? t('workTimeBannerDescConfigured', { frozen: frozenItems.length })
                        : t('workTimeBannerDescDefault')}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white border-2 border-[#18181B] text-[#18181B] text-[11px] font-black shrink-0 whitespace-nowrap">
                  {t('openArrow')}
                </span>
              </button>

              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#18181B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  className="w-full rounded-2xl bg-white border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] pl-10 pr-4 py-2.5 text-sm font-medium text-[#18181B] placeholder:text-[#71717A] focus:outline-none"
                />
              </div>

              {/* Channel Chips */}
              <div className="relative">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pr-8">
                  {[
                    { id: 'hot' as const, label: t('filterHot') },
                    { id: 'twist' as const, label: t('filterTwist') },
                    { id: 'all' as const, label: t('filterAll') },
                    { id: 'featured' as const, label: t('filterFeatured') },
                    ...categoryList.map((c) => ({ id: c.id, label: `${c.emoji} ${c.label}` })),
                  ].map((tabItem) => (
                    <button
                      key={tabItem.id}
                      type="button"
                      onClick={() => setFeedFilter(tabItem.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-black shrink-0 border-2 border-[#18181B] transition-all cursor-pointer ${
                        feedFilter === tabItem.id
                          ? 'bg-[#18181B] text-[#FFD43B] shadow-[2px_2px_0_#00A878]'
                          : 'bg-white text-[#18181B] hover:bg-[#FFF8D6]'
                      }`}
                    >
                      {tabItem.label}
                    </button>
                  ))}
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#FFFBF2] via-[#FFFBF2]/75 to-transparent"
                />
              </div>

              {feedError && lang === 'zh-TW' && (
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
                    <RefreshCw className="w-3.5 h-3.5" /> {t('retry')}
                  </button>
                </div>
              )}

              {/* Plaza Cards Feed */}
              {loadingFeed && lang === 'zh-TW' ? (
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
                  <p className="text-sm font-black text-[#18181B] mb-1">{t('emptyFeedTitle')}</p>
                  <p className="text-xs font-medium text-[#71717A] mb-5">{t('emptyFeedDesc')}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openCreateModalWith()}
                      className="px-5 py-2.5 rounded-full bg-[#00A878] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-white text-xs font-black cursor-pointer"
                    >
                      {t('submitRequestBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFeedFilter('hot');
                        setSearchQuery('');
                      }}
                      className="px-4 py-2.5 rounded-full bg-[#FFD43B] border-2 border-[#18181B] text-[#18181B] text-xs font-black cursor-pointer inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> {t('retry')}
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
                  {publicRequests.length >= requestLimit && lang === 'zh-TW' && (
                    <button
                      type="button"
                      onClick={() => setRequestLimit((n) => n + 30)}
                      className="w-full py-3 rounded-2xl bg-white hover:bg-[#FFF8D6] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] text-xs font-black text-[#18181B] cursor-pointer"
                    >
                      +30 ({requestLimit})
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
                if (!signedIn) throw new Error(t('toastSignInRequired'));
                await createGroup({ uid: signedIn.uid, name, description: desc });
              }}
              onJoinGroup={async (code) => {
                const signedIn = await requireSignedInUser();
                if (!signedIn) throw new Error(t('toastSignInRequired'));
                await joinGroupByInviteCode(signedIn.uid, code);
              }}
              onLeaveGroup={async (gid) => {
                const signedIn = await requireSignedInUser();
                if (!signedIn) return;
                await leaveGroup(signedIn.uid, gid);
                showToast(`✅ ${t('signOut')}`);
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
              allRequests={effectiveRequests}
              allVotes={allMergedVotes}
              watchedIds={watchedIds}
              onSignIn={async () => Boolean(await requireSignedInUser())}
              onSignOut={async () => {
                await signOutUser();
                showToast(`✅ ${t('signOut')}`);
              }}
              onUpdateAlias={async (alias) => {
                if (!user) return;
                await updateUserAlias(user.uid, alias);
                showToast(`✅ ${t('save')}`);
              }}
              onVote={handleVote}
              onToggleWatch={handleToggleWatch}
              onOpenDetail={openPublicDetail}
              onOpenPoster={(r, topRemark) => setPosterTarget({ request: r, topRemark })}
              onConfirmResisted={handleConfirmResisted}
              onDeleteRequest={handleDeleteRequest}
            />
          )}

          {/* Localized About, FAQ, Sister Site & Organic Support Footer */}
          <footer className="mt-8 rounded-3xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-sm font-black text-[#18181B]">⚖️ {t('footerGuideTitle')}</h2>
              <p className="text-[11px] font-medium text-[#52525B] mt-0.5 leading-relaxed">
                {t('sidebarCourtDesc')}
              </p>
            </div>

            <div className="divide-y divide-[#EFE6D2] border-t border-[#EFE6D2] pt-1">
              {dict.faqItems.map((item) => (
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

            <a
              href="https://chrome.google.com/webstore/detail/aogfcfmkpieccfmfcpcegmbcnjahokoi"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('click_chrome_extension', { target: 'chrome_web_store' })}
              className="block rounded-2xl bg-[#E8F0FE] hover:bg-[#D2E3FC] border-2 border-[#18181B] px-3.5 py-2.5 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#18181B]">
                    {lang === 'zh-TW'
                      ? '🧊 免費 Chrome 擴充：衝動購物抑制器'
                      : '🧊 Free Chrome Extension: Impulse Shopping Inhibitor'}
                  </div>
                  <p className="text-[11px] font-medium text-[#174EA6] mt-0.5 leading-snug">
                    {lang === 'zh-TW'
                      ? '結帳前先跳 5 秒冷靜盾、把價格換算成工時，還能一鍵送消費法庭開庭。免費安裝 →'
                      : 'A 5-second cooling shield at checkout, prices converted to work hours, one click to send it to Spend Court. Install free →'}
                  </p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#18181B] shrink-0 mt-0.5" />
              </div>
            </a>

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
                    <div className="text-xs font-black text-[#18181B]">{t('sisterSiteTitle')}</div>
                    <p className="text-[11px] font-medium text-[#451A03] mt-0.5 leading-snug">
                      {t('sisterSiteDesc')}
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
                    <div className="text-xs font-black text-[#18181B]">{t('creatorSupportTitle')}</div>
                    <p className="text-[11px] font-medium text-[#006B4C] mt-0.5 leading-snug">
                      {t('creatorSupportDesc')}
                    </p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[#18181B] shrink-0 mt-0.5" />
                </div>
              </a>
            </div>

            {tipJarFooter && (
              <div className="text-center text-[11px] font-bold text-[#52525B]">
                <a
                  href={tipJarFooter.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackMonetizeClick('footer_note', 'tip_jar')}
                  className="text-[#008F66] underline hover:text-[#18181B]"
                >
                  🧋 {tipJarFooter.label} →
                </a>
              </div>
            )}

            <div className="pt-2 border-t border-dashed border-[#E5DAC2] flex items-center justify-between flex-wrap gap-2 text-[10px] font-bold text-[#71717A]">
              <span>© {t('brandName')} · spend-court.cloud.run</span>
              <div className="flex items-center gap-3 flex-wrap">
                <a href="/guide/impulse-shopping" className="hover:text-[#18181B] underline">
                  {t('footerGuideLink')}
                </a>
                <a href="/privacy" className="hover:text-[#18181B] underline">
                  {t('footerPrivacyLink')}
                </a>
                <a href="/llms.txt" className="hover:text-[#18181B] underline">
                  {t('footerLlmsLink')}
                </a>
                <a href="/sitemap.xml" className="hover:text-[#18181B] underline">
                  {t('footerSitemapLink')}
                </a>
              </div>
            </div>
          </footer>
        </main>

        {/* Desktop Right Sticky Sidebar */}
        <aside className="hidden lg:flex flex-col gap-4 w-[320px] shrink-0 sticky top-24">
          <div className="rounded-3xl bg-white p-5 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] space-y-3">
            <div className="flex items-center gap-2 text-sm font-black text-[#18181B]">
              <Gavel className="w-4 h-4 text-[#00A878]" />
              <span>{t('sidebarCourtTitle')}</span>
            </div>
            <p className="text-xs font-medium text-[#52525B] leading-relaxed">
              {t('sidebarCourtDesc')}
            </p>
            <button
              type="button"
              onClick={() => openCreateModalWith()}
              className="w-full py-3 rounded-2xl bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] text-white text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              {t('submitRequestBtn')}
            </button>
            <button
              type="button"
              onClick={() => setShowWorkTimeModal(true)}
              className="w-full py-2.5 rounded-2xl bg-[#18181B] hover:opacity-95 border-2 border-[#18181B] shadow-[2px_2px_0_#00A878] text-[#FFD43B] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              {t('openWorkTimeBtn')}
            </button>
            <button
              type="button"
              onClick={() => setShowAbsurdArcade(true)}
              className="w-full py-2.5 rounded-2xl bg-[#FFD43B] hover:bg-[#F5C423] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flame className="w-4 h-4 text-[#FF4D3D]" />
              {t('openArcadeBtn')}
            </button>
          </div>

          <div className="rounded-3xl bg-white p-5 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#18181B] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#00A878]" />
                {t('liveStatsTitle')}
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#2563EB] text-white border border-[#18181B]">
                LIVE
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#FFFBF2] border border-[#E7DEC8] p-3">
                <div className="text-[10px] font-bold text-[#71717A]">{t('liveActiveCases')}</div>
                <div className="text-lg font-black text-[#18181B] tabular-nums mt-0.5">
                  {realPlazaStats.activeCount} {t('unitCases')}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFFBF2] border border-[#E7DEC8] p-3">
                <div className="text-[10px] font-bold text-[#71717A]">{t('liveTotalVotes')}</div>
                <div className="text-lg font-black text-[#00A878] tabular-nums mt-0.5">
                  {realPlazaStats.totalVotes} {t('unitVotes')}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFFBF2] border border-[#E7DEC8] p-3">
                <div className="text-[10px] font-bold text-[#71717A]">{t('liveRejectRate')}</div>
                <div className="text-lg font-black text-[#FF4D3D] tabular-nums mt-0.5">
                  {realPlazaStats.rejectRate}%
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFFBF2] border border-[#E7DEC8] p-3">
                <div className="text-[10px] font-bold text-[#71717A]">{t('liveTotalAmount')}</div>
                <div className="text-sm font-black text-[#18181B] tabular-nums mt-1 truncate">
                  {formatMoney(
                    fromTwd(realPlazaStats.totalAmountTwd, displayCurrency),
                    displayCurrency,
                    lang
                  )}
                </div>
              </div>
            </div>
            {realPlazaStats.sampleCount > 0 && (
              <p className="text-[10px] font-semibold text-[#71717A]">
                {t('liveSampleNote', { count: realPlazaStats.sampleCount })}
              </p>
            )}
          </div>

          <div className="rounded-3xl bg-white p-5 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] space-y-3">
            <div className="text-xs font-black text-[#18181B] flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#FF4D3D]" />
              {t('notifCardTitle')}
            </div>
            <p className="text-[11px] font-medium text-[#52525B] leading-relaxed">
              {notifPermission === 'granted' ? t('notifCardEnabled') : t('notifCardDisabled')}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowNotifications(true)}
                className="w-full py-2 rounded-xl bg-[#E6FAF3] hover:bg-[#CCF3E6] border-2 border-[#18181B] text-[#18181B] text-xs font-black cursor-pointer"
              >
                {notifPermission === 'granted' ? t('notifManageBtn') : t('notifEnableBtn')}
              </button>
              {!isInstalledPwa && (
                <button
                  type="button"
                  onClick={() => setShowInstallModal(true)}
                  className="w-full py-2 rounded-xl bg-white hover:bg-[#FFF8D6] border-2 border-[#18181B] text-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('pwaInstallBtn')}
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Floating Bottom Dock */}
      <div className="lg:hidden fixed bottom-3 inset-x-3 mb-safe z-30 pointer-events-none">
        <div className="max-w-[520px] mx-auto flex items-center gap-2 pointer-events-auto">
          <nav className="flex-1 bg-white/95 backdrop-blur-md border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] rounded-full h-14 px-2 grid grid-cols-4 items-center">
            <button
              type="button"
              onClick={() => setActiveTab('plaza')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black cursor-pointer min-h-[44px] rounded-full ${
                activeTab === 'plaza' ? 'text-[#00A878]' : 'text-[#71717A]'
              }`}
            >
              <Home className="w-4.5 h-4.5" />
              <span className="truncate max-w-[60px]">{t('navPlaza')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('groups')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black cursor-pointer min-h-[44px] rounded-full ${
                activeTab === 'groups' ? 'text-[#00A878]' : 'text-[#71717A]'
              }`}
            >
              <Users className="w-4.5 h-4.5" />
              <span className="truncate max-w-[60px]">{t('navGroups')}</span>
            </button>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-black text-[#18181B] cursor-pointer min-h-[44px]"
            >
              <span className="w-6 h-6 rounded-full bg-[#18181B] text-[#FFD43B] flex items-center justify-center">
                <ArrowUp className="w-3.5 h-3.5" />
              </span>
              <span className="truncate max-w-[60px]">{t('navTop')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black cursor-pointer min-h-[44px] rounded-full ${
                activeTab === 'profile' ? 'text-[#00A878]' : 'text-[#71717A]'
              }`}
            >
              <UserIcon className="w-4.5 h-4.5" />
              <span className="truncate max-w-[60px]">{t('navProfile')}</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => openCreateModalWith()}
            className="w-14 h-14 rounded-full bg-[#FFD43B] hover:bg-[#F5C423] border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-[#18181B] flex flex-col items-center justify-center shrink-0 cursor-pointer"
            title={t('submitRequestBtn')}
            aria-label={t('submitRequestBtn')}
          >
            <FilePlus2 className="w-5 h-5 stroke-[2.5]" />
            <span className="text-[9px] font-black leading-none mt-0.5 truncate max-w-[46px]">
              {t('navPostShort')}
            </span>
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
          requests={effectiveRequests}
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
