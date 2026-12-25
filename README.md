# ⚖️ 消費法庭 Spend Court

> **買不買，開庭公審！** 專為台灣與華語年輕族群打造的免費防衝動消費社群陪審團網頁 App（PWA）。  
> 🌐 **立即體驗**：[https://spend-court.cloud.run](https://spend-court.cloud.run)

[![Live App](https://img.shields.io/badge/Live-spend--court.cloud.run-00A878?style=for-the-badge)](https://spend-court.cloud.run)
[![PWA Ready](https://img.shields.io/badge/PWA-iOS%20%26%20Android-FFD43B?style=for-the-badge)](#)
[![AI Discovery](https://img.shields.io/badge/GEO%2FAEO-llms.txt%20Ready-2563EB?style=for-the-badge)](https://spend-court.cloud.run/llms.txt)

---

## 🎯 這是什麼？

深夜滑網拍手癢、看到「限量特價」腦波弱、每次買完都變積灰擺飾？  
把想買的商品、金額與購買理由丟上 **「消費法庭 Spend Court」**，讓陌生人理性陪審團或私密親友群在 **1～72 小時冷靜期** 內投票決定「准予購買」或「冷靜駁回」，用幽默吐槽與物價換算幫你守住荷包！

## ✨ 核心特色

- **🏛️ 公開廣場限時開庭**：多幣別即時切換（`NT$`、`HK$`、`¥`、`US$`、`JP¥`）、單擊開庭抽屜與可分享單案連結（`/?case=<id>`）。
- **🧋 珍奶／牛肉麵／工時物價換算＋毒舌初審**：自動把抽象價格換算成茶葉蛋、珍奶、雞腿便當與工作時數，並附帶多段「再嘴一句」毒舌補刀。
- **🙏 立體動畫擲筊問天意**：內建木筊物理拋擲動畫、無版權原聲木筊／寺鐘音效、紅印章結果（聖筊／笑筊／陰筊）與 **8% 百年「立筊」神蹟彩蛋**。
- **💀 荒唐活動廳（滅火遊樂場）**：
  - **月底吃土模擬器（乞丐超人指數）**：輸入欲購金額、戶頭餘額與距離發薪日天數，秒算每日剩餘伙食費與月底生存等級。
  - **神反轉命運轉盤**：8 格 SVG 動畫轉盤，隨機給出意想不到的滅火指令。
- **⚡ 極速盲審滑卡模式**：左滑冷靜駁回、右滑准予購買，像滑交友軟體一樣快速審案。
- **🔒 私密親友審批群**：產生專屬 8 碼邀請碼，讓情侶、室友與省錢搭子私下互審預算。
- **📜 蓋章判決書海報**：Canvas 即時匯出高解析度復古判決書 PNG，一鍵分享到 Threads、IG、LINE。
- **📱 完整 PWA 行動體驗**：支援 iOS Safari「加入主畫面」與 Android Chrome 一鍵安裝、防誤觸雙指縮放與開庭推播通知。
- **🔍 全方位 SEO ＋ AI 搜尋優化（GEO／AEO）**：伺服器端語意預渲染（SSR HTML）、動態多頁 `/sitemap.xml`、單案動態 OG／`DiscussionForumPosting`、`/llms.txt` & `/llms-full.txt` 與 IndexNow 自動推播索引。

## 🛠️ 本地開發與建置

```bash
# 安裝依賴
bun install

# 啟動開發伺服器
bun run dev

# 型別檢查與建置正式版
bun run build

# 啟動正式伺服器（Express + SSR Meta/HTML 注入）
npm start
```

## 📄 AI 與搜尋引擎索引資源

- **AI 知識摘要檔**：[`https://spend-court.cloud.run/llms.txt`](https://spend-court.cloud.run/llms.txt)
- **完整 AI 知識庫**：[`https://spend-court.cloud.run/llms-full.txt`](https://spend-court.cloud.run/llms-full.txt)
- **動態網站地圖**：[`https://spend-court.cloud.run/sitemap.xml`](https://spend-court.cloud.run/sitemap.xml)
