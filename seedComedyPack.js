import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleAuth } from 'google-auth-library';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RATES_TO_TWD = {
  TWD: 1,
  HKD: 4.15,
  CNY: 4.45,
  USD: 32.5,
  JPY: 0.215,
};

function buildComparison(priceTwd) {
  if (priceTwd < 65) {
    const eggs = Math.max(1, Math.round(priceTwd / 13));
    return `約 ${eggs} 顆超商茶葉蛋的身價`;
  }
  if (priceTwd < 300) {
    const boba = Math.max(1, Math.round((priceTwd / 65) * 10) / 10);
    const noodles = Math.max(1, Math.round((priceTwd / 50) * 10) / 10);
    return `約 ${boba} 杯珍奶 · ${noodles} 碗乾麵`;
  }
  if (priceTwd < 3000) {
    const boba = Math.round(priceTwd / 65);
    const bento = Math.round(priceTwd / 120);
    const hours = Math.max(1, Math.round((priceTwd / 190) * 10) / 10);
    return `約 ${boba} 杯珍奶 · ${bento} 個雞腿便當 · ${hours} 小時工時`;
  }
  const boba = Math.round(priceTwd / 65);
  const beefNoodles = Math.round(priceTwd / 180);
  const workDays = Math.max(1, Math.round((priceTwd / 1520) * 10) / 10);
  return `約 ${boba.toLocaleString('zh-TW')} 杯珍奶 · ${beefNoodles.toLocaleString('zh-TW')} 碗牛肉麵 · ${workDays} 天工資`;
}

function toFirestoreValue(val) {
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  return { nullValue: null };
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    fields[k] = toFirestoreValue(v);
  }
  return fields;
}

const COMEDY_CASES = [
  {
    id: 'seed_chicken_03',
    ownerId: 'seed_user_9527',
    authorAlias: '加班社畜9527',
    title: '半夜兩點的鹹酥雞＋大杯全糖珍奶',
    price: 295,
    currency: 'TWD',
    reason: '今天被老闆改了八版簡報，如果不吃點高熱量垃圾食物我覺得我靈魂會出竅',
    category: 'food',
    durationHours: 6,
    hoursAgo: 1,
    approveCount: 74,
    rejectCount: 12,
    watcherCount: 27,
    aiVerdict: '報復性消費雷達大響！深夜跟加班後做的決定，隔天早上的熱量後悔率高達 87%。',
    aiTone: 'roast',
    featured: true,
    votes: [
      { uid: 'seed_v_07', alias: '深夜放毒官2048', decision: 'approve', comment: '這不是消費，這是緊急心理諮商費用，全票通過！' },
      { uid: 'seed_v_08', alias: '珍奶教主6612', decision: 'approve', comment: '建議改微糖，但甜不辣跟四季豆必須點，准奏' },
      { uid: 'seed_v_09', alias: '體重計發言人', decision: 'reject', comment: '明天早上站上體重計時，你會恨現在點通過的每一個人' },
    ],
  },
  {
    id: 'seed_gym_04',
    ownerId: 'seed_user_0088',
    authorAlias: '自律夢想家0088',
    title: '健身房兩年綁約白金年卡',
    price: 24000,
    currency: 'TWD',
    reason: '業務說今天最後一天優惠！我發誓這次每週去四次，買了就會變自律（上一張半年只去過三次，其中兩次是去洗澡）',
    category: 'big_impulse',
    durationHours: 72,
    hoursAgo: 3,
    approveCount: 4,
    rejectCount: 83,
    watcherCount: 46,
    aiVerdict: '「買了就會變自律」幻覺警報！本庭溫馨提醒：買裝備不等於開始運動。',
    aiTone: 'warning',
    featured: true,
    votes: [
      { uid: 'seed_v_10', alias: '理智線守護神', decision: 'reject', comment: '去三次花兩萬四，洗一次澡八千塊比五星飯店還貴！火速駁回！' },
      { uid: 'seed_v_11', alias: '前健身房股東', decision: 'reject', comment: '先去公園跑滿兩週再來申請，不然你只是在慈善捐款給健身房' },
      { uid: 'seed_v_12', alias: '鐵面御史5120', decision: 'reject', comment: '業務每個月每一天都是「今天最後一天優惠」，冷靜啊兄弟！' },
    ],
  },
  {
    id: 'seed_bag_05',
    ownerId: 'seed_user_1001',
    authorAlias: '極致摳門王1001',
    title: '超商兩元塑膠袋',
    price: 2,
    currency: 'TWD',
    reason: '買了三罐飲料跟便當兩隻手實在拿不下，但花兩塊買袋子心好痛',
    category: 'tiny_absurd',
    durationHours: 6,
    hoursAgo: 2,
    approveCount: 31,
    rejectCount: 42,
    watcherCount: 22,
    aiVerdict: '金額雖小但儀式感不能少！本庭欣賞你連兩塊錢都要開庭的極致自律精神。',
    aiTone: 'absurd',
    featured: false,
    votes: [
      { uid: 'seed_v_13', alias: '省錢特種兵', decision: 'reject', comment: '用下巴夾著走回家！2 塊錢也是錢，本庭駁回！' },
      { uid: 'seed_v_14', alias: '人道關懷判官', decision: 'approve', comment: '便當湯汁翻倒洗衣服不只 2 塊，看在你這麼努力活著的份上准了' },
      { uid: 'seed_v_15', alias: '環保糾察隊', decision: 'reject', comment: '把飲料全部塞進外套口袋裡，結案！' },
    ],
  },
  {
    id: 'seed_cat_toaster_06',
    ownerId: 'seed_user_5521',
    authorAlias: '貓奴重症患者',
    title: '會烤出貓掌印的聯名烤麵包機',
    price: 1680,
    currency: 'TWD',
    reason: '老實說我平常根本不吃吐司，但我看到吐司上會有貓掌印就失去了理智',
    category: 'lifestyle',
    durationHours: 24,
    hoursAgo: 4,
    approveCount: 28,
    rejectCount: 39,
    watcherCount: 18,
    aiVerdict: '案件已受理！購買理由聽起來完全沒道理但又有點可愛，交給廣場理性判官公決。',
    aiTone: 'roast',
    featured: true,
    votes: [
      { uid: 'seed_v_16', alias: '廚房接灰專家', decision: 'reject', comment: '跟我家的鬆餅機、章魚燒機、氣泡水機一樣，用兩次就進儲藏室養老' },
      { uid: 'seed_v_17', alias: '喵星人代表', decision: 'approve', comment: '貓掌印就是剛需！以後為了它開始吃吐司就好，准！' },
      { uid: 'seed_v_18', alias: '理性判官3099', decision: 'reject', comment: '買回來烤三次，平均一片貓掌吐司 560 元，快醒醒' },
    ],
  },
  {
    id: 'seed_snorlax_07',
    ownerId: 'seed_user_7711',
    authorAlias: '三坪套房居民',
    title: '日本限定超巨型卡比獸懶骨頭沙發',
    price: 32800,
    currency: 'JPY',
    reason: '房間其實只剩走道空間，但每次下班都好想整個人埋進卡比獸肚子裡',
    category: 'lifestyle',
    durationHours: 24,
    hoursAgo: 3,
    approveCount: 48,
    rejectCount: 29,
    watcherCount: 31,
    aiVerdict: '經典陷阱偵測！「日本限定」四個字自帶催眠效果，請各位判官順便幫忙量一下房間坪數。',
    aiTone: 'warning',
    featured: true,
    votes: [
      { uid: 'seed_v_19', alias: '廢人養成協會', decision: 'approve', comment: '把床丟掉直接睡卡比獸上就放得下了，這叫空間最佳化！准！' },
      { uid: 'seed_v_20', alias: '房東視角', decision: 'reject', comment: '買回來之後你的門可能連打開都有困難，請先拿捲尺量一下' },
      { uid: 'seed_v_21', alias: '可愛即正義', decision: 'approve', comment: '長大賺錢就是為了買小時候買不起的廢物，批准！' },
    ],
  },
  {
    id: 'seed_keyboard_08',
    ownerId: 'seed_user_4040',
    authorAlias: '鍵帽收藏家404',
    title: '客製化復古麻將音機械鍵盤',
    price: 5490,
    currency: 'TWD',
    reason: '雖然桌上已經有三把鍵盤了，但這把敲起來有麻將音，而且限量特價打 95 折',
    category: 'tech',
    durationHours: 24,
    hoursAgo: 5,
    approveCount: 15,
    rejectCount: 44,
    watcherCount: 16,
    aiVerdict: '經典陷阱偵測！「限量＋特價」＝買了省 0 元、不買現省 100%，請各位判官從嚴審查。',
    aiTone: 'warning',
    featured: false,
    votes: [
      { uid: 'seed_v_22', alias: '辦公室鄰居', decision: 'reject', comment: '買了你在辦公室敲麻將音，同事會直接把你連鍵盤一起丟出去' },
      { uid: 'seed_v_23', alias: '數學老師判官', decision: 'reject', comment: '打 95 折叫做省 275 塊？不買直接省 5,490 塊好嗎！' },
      { uid: 'seed_v_24', alias: '工程師同路人', decision: 'approve', comment: '手只有一雙，但靈魂需要四把鍵盤支撐，通過！' },
    ],
  },
  {
    id: 'seed_iphone_09',
    ownerId: 'seed_user_1700',
    authorAlias: '果粉手很癢',
    title: '最新款旗艦手機 1TB 換機',
    price: 52900,
    currency: 'TWD',
    reason: '手上這支其實完全沒壞、電池健康度還有 89%，但今年新顏色越看越順眼',
    category: 'big_impulse',
    durationHours: 72,
    hoursAgo: 6,
    approveCount: 9,
    rejectCount: 66,
    watcherCount: 29,
    aiVerdict: '高達 NT$52,900 的大額案！建議先冷靜 24 小時，讓陪審團幫你看守荷包。',
    aiTone: 'warning',
    featured: false,
    votes: [
      { uid: 'seed_v_25', alias: '防剁手大隊長', decision: 'reject', comment: '買個 290 元的新色手機殼套上去，瞬間現省 52,610 元！' },
      { uid: 'seed_v_26', alias: '月底吃土預言家', decision: 'reject', comment: '電池還有 89% 換什麼機！本庭判你原地冷靜一年' },
    ],
  },
  {
    id: 'seed_jeans_10',
    ownerId: 'seed_user_6102',
    authorAlias: '衣櫃爆炸女子',
    title: '吸一口氣才拉得起來的設計師牛仔褲',
    price: 980,
    currency: 'HKD',
    reason: '試穿的時候吸一口氣拉鍊拉得起來！我決定買下來當作減肥的動力',
    category: 'fashion',
    durationHours: 24,
    hoursAgo: 4,
    approveCount: 11,
    rejectCount: 57,
    watcherCount: 24,
    aiVerdict: '衣櫃定律警告：總覺得少一件，結果買回家還是天天穿那三套，請諸位判官明察！',
    aiTone: 'roast',
    featured: false,
    votes: [
      { uid: 'seed_v_27', alias: '過來人血淚判官', decision: 'reject', comment: '買小一號當減肥動力＝這條褲子這輩子只會留在吊牌未剪區' },
      { uid: 'seed_v_28', alias: '理性穿搭官', decision: 'reject', comment: '吃飽飯坐下來扣子彈飛可能射傷路人，為了公共安全駁回！' },
    ],
  },
  {
    id: 'seed_blindbox_11',
    ownerId: 'seed_user_7770',
    authorAlias: '非酋賭徒777',
    title: '潮玩盲盒一整端（12 入）拚隱藏款',
    price: 828,
    currency: 'CNY',
    reason: '已經單抽六盒都沒中隱藏款了，感覺下一端一定會出奇蹟，沉沒成本不能浪費',
    category: 'big_impulse',
    durationHours: 24,
    hoursAgo: 2,
    approveCount: 6,
    rejectCount: 61,
    watcherCount: 25,
    aiVerdict: '經典「沉沒成本」陷阱！抽盲盒這件事，越想回本錢包破得越大洞。',
    aiTone: 'warning',
    featured: false,
    votes: [
      { uid: 'seed_v_29', alias: '機率課教授', decision: 'reject', comment: '教科書等級的賭徒謬誤！直接去二手市場單收隱藏款便宜一半' },
      { uid: 'seed_v_30', alias: '醒世判官', decision: 'reject', comment: '端盒完沒中隱藏你只會多出 12 個塑膠小人盯著你吃泡麵' },
    ],
  },
  {
    id: 'seed_pomodoro_12',
    ownerId: 'seed_user_2359',
    authorAlias: '拖延症末期',
    title: '超美番茄鐘 App 終身會員',
    price: 29.99,
    currency: 'USD',
    reason: '覺得免費版介面不夠好看害我都不想專心，買了終身會員我一定每天認真讀書',
    category: 'tech',
    durationHours: 24,
    hoursAgo: 5,
    approveCount: 13,
    rejectCount: 48,
    watcherCount: 14,
    aiVerdict: '「買了就會變自律」幻覺警報！本庭溫馨提醒：付費訂閱不等於專注力提升。',
    aiTone: 'warning',
    featured: false,
    votes: [
      { uid: 'seed_v_31', alias: '清醒判官007', decision: 'reject', comment: '手機內建免費計時器就能用了，不專心是滑手機的問題不是介面醜' },
      { uid: 'seed_v_32', alias: '訂閱制冤大頭', decision: 'reject', comment: '花一千元買個「我好努力」的錯覺，三天後它就會被你移到最後一頁' },
    ],
  },
];

const THREADED_DIALOGUE_V2 = [
  { reqId: 'seed_chicken_03', uid: 'seed_d_07', alias: '原PO本尊9527', decision: 'approve', comment: '謝謝各位判官救命之恩，剛剛多點了一份炸銀絲卷加煉乳！' },
  { reqId: 'seed_chicken_03', uid: 'seed_d_08', alias: '九層塔狂熱者', decision: 'approve', comment: '老闆九層塔跟蒜片記得叫他加爆，這才是加班人的尊嚴！' },

  { reqId: 'seed_gym_04', uid: 'seed_d_09', alias: '原PO本尊0088', decision: 'reject', comment: '可是業務剛剛又傳訊息說簽約送我一條聯名運動毛巾耶…' },
  { reqId: 'seed_gym_04', uid: 'seed_d_10', alias: '理智線守護神', decision: 'reject', comment: '花 24,000 買一條毛巾，這輩子沒看過這麼尊貴的擦汗布！立刻封鎖業務！' },
  { reqId: 'seed_gym_04', uid: 'seed_d_11', alias: '單次入場派', decision: 'reject', comment: '國民運動中心一小時 50 元，兩萬四你可以去 480 次，拜託醒醒！' },

  { reqId: 'seed_bag_05', uid: 'seed_d_12', alias: '原PO本尊1001', decision: 'approve', comment: '慘案回報：我剛剛真的聽樓上用下巴夾便當，現在排骨汁全灑在白襯衫上…' },
  { reqId: 'seed_bag_05', uid: 'seed_d_13', alias: '人道關懷判官', decision: 'approve', comment: '省了 2 元袋子，喜提 150 元乾洗費，這就是過度理性的代價哈哈哈' },
  { reqId: 'seed_bag_05', uid: 'seed_d_14', alias: '省錢特種兵', decision: 'reject', comment: '咳咳…本庭對此深表遺憾，建議把衣服反過來穿再撐一天' },

  { reqId: 'seed_cat_toaster_06', uid: 'seed_d_15', alias: '原PO本尊貓奴', decision: 'approve', comment: '我已經在想像早上被貓掌吐司療癒的畫面了（雖然我通常睡到中午）' },
  { reqId: 'seed_cat_toaster_06', uid: 'seed_d_16', alias: '早午餐糾察隊', decision: 'reject', comment: '睡到中午的人買烤麵包機＝買一尊客廳招財貓擺飾，結案！' },

  { reqId: 'seed_snorlax_07', uid: 'seed_d_17', alias: '原PO本尊套房居民', decision: 'approve', comment: '剛拿捲尺量完，塞進房間後我以後只能從窗戶爬進門了' },
  { reqId: 'seed_snorlax_07', uid: 'seed_d_18', alias: '廢人養成協會', decision: 'approve', comment: '爬窗戶順便練核心，連樓上 24,000 元健身房年卡都省了，雙贏！' },

  { reqId: 'seed_keyboard_08', uid: 'seed_d_19', alias: '原PO本尊404', decision: 'approve', comment: '我發誓這真的是今年最後一把鍵盤（去年的我也是這樣說的）' },
  { reqId: 'seed_keyboard_08', uid: 'seed_d_20', alias: '歷史紀錄調查官', decision: 'reject', comment: '調閱卷宗顯示：原告過去 12 個月已說過四次「最後一把」，駁回！' },

  { reqId: 'seed_iphone_09', uid: 'seed_d_21', alias: '原PO本尊果粉', decision: 'reject', comment: '大家嘴好毒，我默默去網拍下單了一個 290 元新色手機殼…' },
  { reqId: 'seed_iphone_09', uid: 'seed_d_22', alias: '防剁手大隊長', decision: 'approve', comment: '恭喜原告現省 52,610 元！本庭頒發「人間清醒」獎章一枚！' },

  { reqId: 'seed_jeans_10', uid: 'seed_d_23', alias: '原PO本尊女子', decision: 'reject', comment: '店員剛剛還誇我穿起來腿超長，我差點就掏卡了！' },
  { reqId: 'seed_jeans_10', uid: 'seed_d_24', alias: '穿搭心理學家', decision: 'reject', comment: '試衣間的鏡子都有內建拉長 15 公分濾鏡，快逃出那家店！' },

  { reqId: 'seed_blindbox_11', uid: 'seed_d_25', alias: '原PO本尊777', decision: 'reject', comment: '剛剛冷靜查了一下二手網，隱藏款單買真的比端盒便宜一半…差點被割韭菜' },
  { reqId: 'seed_blindbox_11', uid: 'seed_d_26', alias: '機率課教授', decision: 'approve', comment: '孺子可教！本庭終於成功挽救一名非酋同胞！' },

  { reqId: 'seed_pomodoro_12', uid: 'seed_d_27', alias: '原PO本尊拖延症', decision: 'reject', comment: '好吧，我先打開手機內建碼錶唸書 25 分鐘看看' },
  { reqId: 'seed_pomodoro_12', uid: 'seed_d_28', alias: '清醒判官007', decision: 'approve', comment: '如果 25 分鐘內你沒滑開來看這篇有沒有新留言，本庭就誇你一週！' },
];

const RETIRED_SCREENSHOT_DOCS = [
  'requests/seed_noodles_01',
  'requests/seed_switch_02',
  'votes/seed_noodles_01_seed_v_01',
  'votes/seed_noodles_01_seed_v_02',
  'votes/seed_noodles_01_seed_v_03',
  'votes/seed_noodles_01_seed_d_01',
  'votes/seed_noodles_01_seed_d_02',
  'votes/seed_noodles_01_seed_d_03',
  'votes/seed_switch_02_seed_v_04',
  'votes/seed_switch_02_seed_v_05',
  'votes/seed_switch_02_seed_v_06',
  'votes/seed_switch_02_seed_d_04',
  'votes/seed_switch_02_seed_d_05',
  'votes/seed_switch_02_seed_d_06',
];

const PLOT_TWIST_CASES_V3 = [
  {
    id: 'seed_twist_catbox_13',
    ownerId: 'seed_user_twist_01',
    authorAlias: '超前部署貓奴',
    title: '全自動智能豪華貓砂盆（頂規版）',
    price: 18800,
    currency: 'TWD',
    reason: '我研究了整整一個月評測、除臭又防夾超神！唯一的小問題是——其實我還沒養貓，但我覺得先買回家就會有流浪貓自動來敲門',
    category: 'big_impulse',
    durationHours: 72,
    hoursAgo: 0.4,
    approveCount: 14,
    rejectCount: 92,
    watcherCount: 51,
    aiVerdict: '神反轉警報！連貓都還在流浪你就先幫牠買好豪宅廁所？這叫「賽博吸貓玄學」吧！',
    aiTone: 'absurd',
    featured: true,
    votes: [
      { uid: 'seed_t_01', alias: '精神科路過判官', decision: 'reject', comment: '建議順便買個貓耳朵自己先用，才不會浪費一萬八！火速駁回！' },
      { uid: 'seed_t_02', alias: '原PO本尊超前部署', decision: 'approve', comment: '補充報告：我剛剛又順手把十包豆腐貓砂加進購物車了，儀式感不能輸…' },
      { uid: 'seed_t_03', alias: '理智線急救員', decision: 'reject', comment: '人家是先買房再娶妻，你是先買馬桶等貓自己投胎進門？！' },
    ],
  },
  {
    id: 'seed_twist_water_14',
    ownerId: 'seed_user_twist_02',
    authorAlias: '沙發馬鈴薯王',
    title: '外送一瓶超商礦泉水（運費另計）',
    price: 35,
    currency: 'TWD',
    reason: '我人就在自己家裡，但從客廳沙發走到廚房飲水機要走整整 12 步，決定叫外送比較省腳力（外送費 49 元＋平台費 12 元另計）',
    category: 'tiny_absurd',
    durationHours: 6,
    hoursAgo: 0.3,
    approveCount: 38,
    rejectCount: 64,
    watcherCount: 43,
    aiVerdict: '極致荒唐名場面！水 35 元、運費 61 元，你是花錢請外送員幫你跨過客廳嗎？！',
    aiTone: 'absurd',
    featured: true,
    votes: [
      { uid: 'seed_t_04', alias: '物理老師判官', decision: 'reject', comment: '開門走到玄關拿外送不是也要走 10 步嗎？！你的幾何學是不是體育老師教的！' },
      { uid: 'seed_t_05', alias: '原PO本尊馬鈴薯', decision: 'approve', comment: '外送員剛送到時關切問我是不是腳扭到，我太社死只好假裝一拐一拐去開門…' },
      { uid: 'seed_t_06', alias: '懶人協會會長', decision: 'approve', comment: '這個演技值 61 元運費！為了維護人類懶惰極限，本庭准奏！' },
    ],
  },
  {
    id: 'seed_twist_dashcam_15',
    ownerId: 'seed_user_twist_03',
    authorAlias: '秋名山單車手',
    title: '4K 雙鏡頭夜視旗艦行車記錄器',
    price: 8800,
    currency: 'TWD',
    reason: '防手震＋星光夜視畫質超頂！雖然我沒有汽車、沒有機車、也沒有駕照，但我打算綁在安全帽上騎 YouBike 拍出電影感',
    category: 'tech',
    durationHours: 24,
    hoursAgo: 0.6,
    approveCount: 29,
    rejectCount: 55,
    watcherCount: 37,
    aiVerdict: '反轉太突然！沒車沒駕照還買頂規行車記錄器，YouBike 微笑單車表示壓力很大！',
    aiTone: 'absurd',
    featured: true,
    votes: [
      { uid: 'seed_t_07', alias: 'YouBike站長', decision: 'reject', comment: '租車半小時 10 元，你頭上頂著 8,800 元，小偷只會偷你的安全帽！' },
      { uid: 'seed_t_08', alias: '原PO本尊單車手', decision: 'approve', comment: '大家不懂啦，騎在河濱自行車道拍 4K 慢動作追阿伯超帥的好嗎！' },
      { uid: 'seed_t_09', alias: '電影導演判官', decision: 'approve', comment: '等你拍出《玩命關頭：大稻埕甩尾》，本庭先預購兩張票！' },
    ],
  },
  {
    id: 'seed_twist_coffee_16',
    ownerId: 'seed_user_twist_04',
    authorAlias: '偽文青生活家',
    title: '職人手沖咖啡全套組（磨豆機＋溫控壺）',
    price: 14500,
    currency: 'TWD',
    reason: '我想成為每天早上七點手沖咖啡的優雅大人（小聲補充：其實我喝咖啡會心悸、平常只喝奶茶，但這組擺在桌上拍照真的超好看）',
    category: 'lifestyle',
    durationHours: 24,
    hoursAgo: 0.8,
    approveCount: 9,
    rejectCount: 77,
    watcherCount: 33,
    aiVerdict: '驚天反轉！喝咖啡會心悸還花一萬四買手沖器具，你買的是「IG 限動優雅道具組」吧！',
    aiTone: 'roast',
    featured: true,
    votes: [
      { uid: 'seed_t_10', alias: '咖啡師判官', decision: 'reject', comment: '花一萬四買設備專門手沖白開水跟立頓奶茶？本庭氣到差點把手沖壺摔了！' },
      { uid: 'seed_t_11', alias: '原PO本尊偽文青', decision: 'reject', comment: '可是我已經想好限動文案了：「早安，與自己獨處的靜謐時光☕️」…' },
      { uid: 'seed_t_12', alias: '省錢導演', decision: 'reject', comment: '去咖啡廳花 120 元借背景拍 50 張照片可以發一年，直接現省 14,380 元！' },
    ],
  },
  {
    id: 'seed_twist_godzilla_17',
    ownerId: 'seed_user_twist_05',
    authorAlias: '求生欲為零男友',
    title: '限量絕版發光哥吉拉巨型模型',
    price: 6500,
    currency: 'TWD',
    reason: '我已經想好跟女友說這是特地幫她買的「療癒小夜燈」治她怕黑，唯一破綻是她根本不怕黑，而且她超討厭恐龍',
    category: 'big_impulse',
    durationHours: 24,
    hoursAgo: 1.2,
    approveCount: 44,
    rejectCount: 41,
    watcherCount: 48,
    aiVerdict: '高危家庭倫理案件！買下去不只錢包歸零，你今晚的床位也會一起歸零！',
    aiTone: 'warning',
    featured: false,
    votes: [
      { uid: 'seed_t_13', alias: '家庭和平調解官', decision: 'reject', comment: '這不是小夜燈，這是「單身申請書」！為了你的人身安全強烈駁回！' },
      { uid: 'seed_t_14', alias: '看熱鬧不嫌事大', decision: 'approve', comment: '准買！拜託一定要買，我們全體陪審團想圍觀你睡陽台的後續！' },
      { uid: 'seed_t_15', alias: '原PO本尊男友', decision: 'approve', comment: '如果我明天沒回來更新，請大家幫我上香，哥吉拉我已經下單了…' },
    ],
  },
  {
    id: 'seed_twist_camping_18',
    ownerId: 'seed_user_twist_06',
    authorAlias: '冷氣房探險家',
    title: '日本極輕量鈦金屬露營鍋具組',
    price: 4200,
    currency: 'TWD',
    reason: '全套才 120 克超專業！老實說我這輩子沒露營過、看到蚊子會尖叫，但我打算在 22 度冷氣房裡用它煮 25 元維力炸醬麵',
    category: 'lifestyle',
    durationHours: 24,
    hoursAgo: 1.5,
    approveCount: 23,
    rejectCount: 52,
    watcherCount: 28,
    aiVerdict: '超荒唐反差萌！花四千二買極輕量登山裝備，只為了把泡麵從廚房端到書桌少提 300 克！',
    aiTone: 'roast',
    featured: false,
    votes: [
      { uid: 'seed_t_16', alias: '百岳山友判官', decision: 'reject', comment: '人家為了爬玉山減重 100 克，你是為了在家端泡麵減重？！駁回！' },
      { uid: 'seed_t_17', alias: '原PO本尊探險家', decision: 'approve', comment: '可是用鈦金屬鍋吃泡麵，感覺自己好像剛征服完富士山耶！' },
      { uid: 'seed_t_18', alias: '泡麵鑑賞家', decision: 'approve', comment: '只要你願意戴頭燈在客廳帳篷裡吃，本庭就批准這場荒唐演出！' },
    ],
  },
];

export async function seedComedyPackIfNeeded() {
  try {
    const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    const projectId = cfg.projectId;
    const dbId = cfg.firestoreDatabaseId;
    const docBase = `projects/${projectId}/databases/${dbId}/documents`;
    const apiBase = `https://firestore.googleapis.com/v1/${docBase}`;

    const auth = new GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/datastore'],
    });
    const client = await auth.getClient();
    const tokenRes = await client.getAccessToken();
    const accessToken = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
    if (!accessToken) {
      throw new Error('Could not obtain Google ADC access token');
    }

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Goog-User-Project': projectId,
    };

    const now = Date.now();
    const writes = [];

    // Cleanup retired screenshot-similar seed docs if still present
    const checkRetired = await fetch(`${apiBase}/requests/seed_switch_02`, { headers });
    const checkRetired2 = await fetch(`${apiBase}/requests/seed_noodles_01`, { headers });
    if (checkRetired.ok || checkRetired2.ok) {
      for (const rel of RETIRED_SCREENSHOT_DOCS) {
        writes.push({ delete: `${docBase}/${rel}` });
      }
    }

    const pushCases = (cases) => {
      for (const item of cases) {
        const rate = RATES_TO_TWD[item.currency] ?? 1;
        const priceTwd = Math.round(item.price * rate * 100) / 100;
        const createdAt = Math.round(now - item.hoursAgo * 3600 * 1000);
        const expiresAt = createdAt + item.durationHours * 3600 * 1000;

        writes.push({
          update: {
            name: `${docBase}/requests/${item.id}`,
            fields: toFirestoreFields({
              ownerId: item.ownerId,
              authorAlias: item.authorAlias,
              title: item.title,
              price: item.price,
              currency: item.currency,
              priceTwd,
              reason: item.reason,
              category: item.category,
              durationHours: item.durationHours,
              expiresAt,
              createdAt,
              approveCount: item.approveCount,
              rejectCount: item.rejectCount,
              watcherCount: item.watcherCount,
              aiVerdict: item.aiVerdict,
              aiTone: item.aiTone,
              priceComparison: buildComparison(priceTwd),
              resisted: false,
              featured: item.featured,
            }),
          },
        });

        item.votes.forEach((v, idx) => {
          const voteId = `${item.id}_${v.uid}`;
          writes.push({
            update: {
              name: `${docBase}/votes/${voteId}`,
              fields: toFirestoreFields({
                requestId: item.id,
                ownerId: v.uid,
                voterAlias: v.alias,
                decision: v.decision,
                comment: v.comment,
                createdAt: createdAt + (idx + 1) * 4 * 60 * 1000,
              }),
            },
          });
        });
      }
    };

    // V1 original base comedy cases check
    const checkV1 = await fetch(`${apiBase}/requests/seed_chicken_03`, { headers });
    if (!checkV1.ok) {
      pushCases(COMEDY_CASES);
    }

    // V2 threaded OP-reply & banter dialogue check
    const checkV2 = await fetch(`${apiBase}/votes/seed_chicken_03_seed_d_07`, { headers });
    if (!checkV2.ok) {
      THREADED_DIALOGUE_V2.forEach((d, idx) => {
        const voteId = `${d.reqId}_${d.uid}`;
        writes.push({
          update: {
            name: `${docBase}/votes/${voteId}`,
            fields: toFirestoreFields({
              requestId: d.reqId,
              ownerId: d.uid,
              voterAlias: d.alias,
              decision: d.decision,
              comment: d.comment,
              createdAt: now - (35 - idx) * 60 * 1000,
            }),
          },
        });
      });
    }

    // V3 Plot-Twist & Absurdity Special Pack check
    const checkV3 = await fetch(`${apiBase}/requests/seed_twist_catbox_13`, { headers });
    if (!checkV3.ok) {
      pushCases(PLOT_TWIST_CASES_V3);
    }

    if (writes.length === 0) {
      console.log('Comedy pack clean & up-to-date.');
      return { seeded: false, reason: 'already_seeded' };
    }

    const commitRes = await fetch(`${apiBase}:commit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ writes }),
    });

    if (!commitRes.ok) {
      const errText = await commitRes.text();
      throw new Error(`Firestore commit failed (${commitRes.status}): ${errText}`);
    }

    console.log(`Committed ${writes.length} comedy pack operations into ${dbId}!`);
    return { seeded: true, writes: writes.length };
  } catch (err) {
    console.error('Comedy pack seed error:', err instanceof Error ? err.message : err);
    return { seeded: false, error: err instanceof Error ? err.message : String(err) };
  }
}
