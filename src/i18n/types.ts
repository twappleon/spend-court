import type { CurrencyCode, RequestCategory, VoteDecision } from '../types';

export type LangCode =
  | 'en'
  | 'zh-TW'
  | 'zh-CN'
  | 'ja'
  | 'ko'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'it'
  | 'ru'
  | 'ar'
  | 'hi'
  | 'th'
  | 'vi'
  | 'id'
  | 'ms'
  | 'tl'
  | 'nl'
  | 'pl'
  | 'tr'
  | 'uk';

export interface LangMeta {
  code: LangCode;
  nativeName: string;
  flag: string;
  dir: 'ltr' | 'rtl';
  bcp47: string;
  defaultCurrency: CurrencyCode;
}

export const SUPPORTED_LANGUAGES: LangMeta[] = [
  { code: 'en', nativeName: 'English', flag: '🇺🇸', dir: 'ltr', bcp47: 'en', defaultCurrency: 'USD' },
  { code: 'zh-TW', nativeName: '繁體中文', flag: '🇹🇼', dir: 'ltr', bcp47: 'zh-Hant-TW', defaultCurrency: 'TWD' },
  { code: 'zh-CN', nativeName: '简体中文', flag: '🇨🇳', dir: 'ltr', bcp47: 'zh-Hans-CN', defaultCurrency: 'CNY' },
  { code: 'ja', nativeName: '日本語', flag: '🇯🇵', dir: 'ltr', bcp47: 'ja', defaultCurrency: 'JPY' },
  { code: 'ko', nativeName: '한국어', flag: '🇰🇷', dir: 'ltr', bcp47: 'ko', defaultCurrency: 'USD' },
  { code: 'es', nativeName: 'Español', flag: '🇪🇸', dir: 'ltr', bcp47: 'es', defaultCurrency: 'USD' },
  { code: 'fr', nativeName: 'Français', flag: '🇫🇷', dir: 'ltr', bcp47: 'fr', defaultCurrency: 'USD' },
  { code: 'de', nativeName: 'Deutsch', flag: '🇩🇪', dir: 'ltr', bcp47: 'de', defaultCurrency: 'USD' },
  { code: 'pt', nativeName: 'Português', flag: '🇧🇷', dir: 'ltr', bcp47: 'pt-BR', defaultCurrency: 'USD' },
  { code: 'it', nativeName: 'Italiano', flag: '🇮🇹', dir: 'ltr', bcp47: 'it', defaultCurrency: 'USD' },
  { code: 'ru', nativeName: 'Русский', flag: '🇷🇺', dir: 'ltr', bcp47: 'ru', defaultCurrency: 'USD' },
  { code: 'ar', nativeName: 'العربية', flag: '🇸🇦', dir: 'rtl', bcp47: 'ar', defaultCurrency: 'USD' },
  { code: 'hi', nativeName: 'हिन्दी', flag: '🇮🇳', dir: 'ltr', bcp47: 'hi', defaultCurrency: 'USD' },
  { code: 'th', nativeName: 'ไทย', flag: '🇹🇭', dir: 'ltr', bcp47: 'th', defaultCurrency: 'USD' },
  { code: 'vi', nativeName: 'Tiếng Việt', flag: '🇻🇳', dir: 'ltr', bcp47: 'vi', defaultCurrency: 'USD' },
  { code: 'id', nativeName: 'Bahasa Indonesia', flag: '🇮🇩', dir: 'ltr', bcp47: 'id', defaultCurrency: 'USD' },
  { code: 'ms', nativeName: 'Bahasa Melayu', flag: '🇲🇾', dir: 'ltr', bcp47: 'ms', defaultCurrency: 'USD' },
  { code: 'tl', nativeName: 'Filipino', flag: '🇵🇭', dir: 'ltr', bcp47: 'fil', defaultCurrency: 'USD' },
  { code: 'nl', nativeName: 'Nederlands', flag: '🇳🇱', dir: 'ltr', bcp47: 'nl', defaultCurrency: 'USD' },
  { code: 'pl', nativeName: 'Polski', flag: '🇵🇱', dir: 'ltr', bcp47: 'pl', defaultCurrency: 'USD' },
  { code: 'tr', nativeName: 'Türkçe', flag: '🇹🇷', dir: 'ltr', bcp47: 'tr', defaultCurrency: 'USD' },
  { code: 'uk', nativeName: 'Українська', flag: '🇺🇦', dir: 'ltr', bcp47: 'uk', defaultCurrency: 'USD' },
];

export interface TranslationDict {
  // Brand & Meta
  docTitle: string;
  brandName: string;
  brandTagline: string;
  tickerBadge: string;
  ticker1: string;
  ticker2: string;
  ticker3: string;

  // Navigation & Actions
  navPlaza: string;
  navGroups: string;
  navProfile: string;
  navTop: string;
  navPostShort: string;
  installAppShort: string;
  signIn: string;
  signOut: string;
  close: string;
  cancel: string;
  confirm: string;
  save: string;
  copy: string;
  copied: string;
  delete: string;
  openArrow: string;
  loading: string;
  retry: string;

  // Hero Feature Tiles & Work-Time Banner
  tileSpeedBadge: string;
  tileSpeedTitle: string;
  tileSpeedDesc: string;
  tileArcadeBadge: string;
  tileArcadeTitle: string;
  tileArcadeDesc: string;
  workTimeBannerTitle: string;
  workTimeBannerBadge: string;
  workTimeBannerDescDefault: string;
  workTimeBannerDescConfigured: string;
  workTimeBannerDescSaved: string;

  // Search & Filters
  searchPlaceholder: string;
  filterHot: string;
  filterTwist: string;
  filterAll: string;
  filterFeatured: string;
  categories: Record<RequestCategory, string>;
  currencyLabels: Record<CurrencyCode, string>;

  // Sidebar & LIVE Stats
  sidebarCourtTitle: string;
  sidebarCourtDesc: string;
  submitRequestBtn: string;
  openWorkTimeBtn: string;
  openArcadeBtn: string;
  liveStatsTitle: string;
  liveActiveCases: string;
  liveTotalVotes: string;
  liveRejectRate: string;
  liveTotalAmount: string;
  liveSampleNote: string;
  unitCases: string;
  unitVotes: string;
  notifCardTitle: string;
  notifCardEnabled: string;
  notifCardDisabled: string;
  notifManageBtn: string;
  notifEnableBtn: string;
  pwaInstallBtn: string;

  // Request Card & Detail Modal
  sampleBadge: string;
  sampleTrialLabel: string;
  twistBadge: string;
  featuredBadge: string;
  reasonTag: string;
  roastInitial: string;
  roastExtra: string;
  roastMoreBtn: string;
  workHoursLabel: string;
  calcWorkHoursCta: string;
  watchBtn: string;
  watchingBtn: string;
  posterBtn: string;
  detailModalTitle: string;
  copyCaseLink: string;
  copiedLink: string;
  approveBtn: string;
  rejectBtn: string;
  votedApproved: string;
  votedRejected: string;
  caseClosed: string;
  openPosterLink: string;
  writeRemarkTitle: string;
  remarkPlaceholder: string;
  submitVoteBtn: string;
  submittingVoteBtn: string;
  votesSummary: string;
  approveShort: string;
  rejectShort: string;
  multiJudgeNote: string;
  reactions: { lol: string; real: string; calm: string; fire: string };
  moonBlockBtn: string;
  dialogueTitle: string;
  noRemarksYet: string;
  opTag: string;
  tapForDetailHint: string;
  resistedBtn: string;
  resistedDone: string;

  // Monetization & Verdict Split
  approvedCompareTitle: string;
  affiliateDisclosure: string;
  rejectedCompoundTitle: string;
  rejectedRegretBtn: string;
  rejectedWorkTimeBtn: string;
  merchants: {
    shopee: string;
    momo: string;
    pchome: string;
    biggo: string;
    google: string;
    amazon: string;
  };
  sisterSiteTitle: string;
  sisterSiteDesc: string;
  creatorSupportTitle: string;
  creatorSupportDesc: string;
  creatorSavedTitle: string;
  creatorSavedBody: string;
  creatorStoreBtn: string;
  creatorPreviewBtn: string;
  profileEarnedTitle: string;
  profileEarnedDesc: string;
  profileStickerBtn: string;

  // Verdict & Judge Engine
  verdictPending: string;
  verdictTie: string;
  verdictApproved: string;
  verdictRejected: string;
  stampPending: string;
  stampTie: string;
  stampApproved: string;
  stampRejected: string;
  presetRemarks: Record<VoteDecision, string[]>;
  judgeRanks: [string, string, string, string, string];
  aliasPrefix: string;
  timeJustNow: string;
  timeMinsAgo: string;
  timeHoursAgo: string;
  timeDaysAgo: string;
  remExpired: string;
  remMins: string;
  remHours: string;
  remDays: string;
  priceCompFree: string;
  priceCompSmall: string;
  priceCompMid: string;
  priceCompLarge: string;

  // Work-Time Inhibitor Modal
  wtTitle: string;
  wtSubtitle: string;
  wtTabCalc: string;
  wtTabFridge: string;
  wtTabSaved: string;
  wtTabExt: string;
  wtWageTitle: string;
  wtWageEdit: string;
  wtWageDone: string;
  wtModeMonthly: string;
  wtModeDaily: string;
  wtModeHourly: string;
  wtHoursPerDay: string;
  wtDaysPerMonth: string;
  wtSaveWageBtn: string;
  wtItemPlaceholder: string;
  wtPricePlaceholder: string;
  wtResultLead: string;
  wtMonthBurn: string;
  wtSkipSaveBtn: string;
  wtFreeze24h: string;
  wtFreeze72h: string;
  wtFreeze168h: string;
  wtFreezeBtn: string;
  wtEscalateBtn: string;
  wtFridgeTip: string;
  wtFridgeEmptyTitle: string;
  wtFridgeEmptyDesc: string;
  wtFridgeReady: string;
  wtFridgeCountdown: string;
  wtFridgeResistedBtn: string;
  wtFridgeCourtBtn: string;
  wtSavedMoneyLabel: string;
  wtSavedTimeLabel: string;
  wtCompoundTitle: string;
  wtCompoundSampleNote: string;
  wtCompoundYears: string;
  wtRate3: string;
  wtRate7: string;
  wtCompoundResult: string;
  wtCompoundProfit: string;
  wtSavedEmptyTitle: string;
  wtSavedEmptyDesc: string;
  wtSavedRowMeta: string;
  wtExtTitle: string;
  wtExtDesc: string;
  wtExtFeat1: string;
  wtExtFeat2: string;
  wtExtFeat3: string;
  wtExtFeat4: string;
  wtExtPreviewLabel: string;
  wtExtStoreBtn: string;
  wtExtDownloadBtn: string;
  wtExtStorePendingNote: string;
  wtExtPrivacyLink: string;
  wtDurationDays: string;
  wtDurationHours: string;
  wtDurationMins: string;
  wtRoastExtreme: string;
  wtRoastHigh: string;
  wtRoastDays: string;
  wtRoastHours: string;
  wtRoastSmall: string;

  // Create Request Modal
  createTitle: string;
  createSubtitle: string;
  createTargetPublic: string;
  createItemLabel: string;
  createItemPlaceholder: string;
  createPriceLabel: string;
  createPricePlaceholder: string;
  createCategoryLabel: string;
  createDurationLabel: string;
  createReasonLabel: string;
  createReasonPlaceholder: string;
  createSubmitBtn: string;
  createSubmittingBtn: string;

  // Blind Review, Moon Blocks, Absurd Arcade, Poster
  blindTitle: string;
  blindSubtitle: string;
  blindEmptyTitle: string;
  blindEmptyDesc: string;
  blindReject: string;
  blindApprove: string;
  blindSkip: string;
  moonTitle: string;
  moonSubtitle: string;
  moonTossBtn: string;
  moonTossing: string;
  moonFollowApprove: string;
  moonFollowReject: string;
  moonTossAgain: string;
  moonLiTitle: string;
  moonShengTitle: string;
  moonXiaoTitle: string;
  moonYinTitle: string;
  moonLiMsg: string;
  moonShengMsg: string;
  moonXiaoMsg: string;
  moonYinMsg: string;
  arcadeTitle: string;
  arcadeSubtitle: string;
  arcadeTabBroke: string;
  arcadeTabWheel: string;
  arcadeBrokeBalance: string;
  arcadeBrokeDays: string;
  arcadeBrokeResult: string;
  arcadeWheelSpinBtn: string;
  arcadeWheelSpinning: string;
  arcadeWheelSendCourt: string;
  posterTitle: string;
  posterCaseNo: string;
  posterApplicant: string;
  posterItemLabel: string;
  posterDownloadPng: string;
  posterCopyText: string;

  // Groups, Profile, Notifications, Install PWA, Footer FAQ
  groupsTitle: string;
  groupsSubtitle: string;
  groupsSignInPrompt: string;
  groupsCreateBtn: string;
  groupsJoinBtn: string;
  groupsNamePlaceholder: string;
  groupsCodePlaceholder: string;
  groupsEmpty: string;
  profileLicenseTitle: string;
  profileLicenseDesc: string;
  profileSignInBtn: string;
  profileSavedLabel: string;
  profileRejectedLabel: string;
  profileApprovedLabel: string;
  profileTabMine: string;
  profileTabJudged: string;
  profileTabWatched: string;
  profileEmpty: string;
  notifModalTitle: string;
  pwaModalTitle: string;
  emptyFeedTitle: string;
  emptyFeedDesc: string;
  footerGuideTitle: string;
  footerFaqTitle: string;
  footerGuideLink: string;
  footerPrivacyLink: string;
  footerLlmsLink: string;
  footerSitemapLink: string;
  faqItems: Array<{ q: string; a: string }>;
  toastSignInRequired: string;
  toastVoteSuccess: string;
  toastCreateSuccess: string;
  toastSampleVoteNote: string;
}
