# Chrome Web Store 上架完整素材與審核填寫包

本資料夾已完全符合 Google Chrome Web Store **Manifest V3** 規範（標準 `16 / 32 / 48 / 128` PNG 圖示、最小化權限、純本機零追蹤）。

---

## 1. 上傳檔案
直接從網站下載或使用本專案打包好的乾淨壓縮包：
- 檔案位置：`public/downloads/spend-court-pausebuy-extension.zip`
- 上傳入口：[Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)

---

## 2. 商店上架資訊（可直接複製貼上）

- **語言**：中文（繁體）
- **類別**：`購物 (Shopping)` 或 `生產力工具 (Productivity)`
- **擴充功能名稱**：`衝動購物抑制器 · 消費法庭 Spend Court`
- **簡短摘要（132 字內）**：
  > 逛蝦皮、momo、PChome、Amazon 時自動把價格換算成你的「賣命上班工時」，附結帳 5 秒冷靜盾、購物冷凍庫到期通知與一鍵送消費法庭公審！
- **首頁網址**：`https://spend-court.cloud.run/`
- **隱私權政策網址（必填）**：`https://spend-court.cloud.run/privacy`

### 詳細說明（可直接複製）
```text
每次滑蝦皮、momo、PChome 24h、博客來、Amazon 總是腦波弱手滑結帳？
「衝動購物抑制器 · 消費法庭 Spend Court」幫你把冷冰冰的商品標價，直接換算成「你需要賣命上班幾小時／幾天」，讓你一眼看穿這筆消費的真實代價！

✨ 五大防剁手核心功能（完全免費、零廣告、零追蹤）：
1. ⏱️ 全站自動工時換算：支援台幣 NT$、港幣 HK$、美金 US$、日圓 JP¥、人民幣 ¥ 與蝦皮/momo 拆分標籤，可切換「價格旁並排」或「直接把價格替換成工時」。
2. ✋ 結帳 5 秒冷靜盾：在購物網站按下「立即購買 / 去買單 / Checkout」前自動暫停 5 秒，顯示換算上班工時、10 年 7% ETF 複利與毒舌一句話，幫你即時踩煞車。
3. 🧊 購物冷凍庫＋Chrome 到期提醒：猶豫商品先冰 24 小時或 3 天，儲存商品網址，冷靜期一到由瀏覽器發出本機通知提醒你回頭確認。
4. ⚖️ 一鍵送「消費法庭」公審 & 右鍵選單：選不出來？反白任何商品點右鍵，或點工時膠囊一鍵帶入消費法庭給台灣網友投票「准買／駁回」或擲筊問天意！
5. 🛡️ 救回生命戰績＆10 年 ETF 複利：每次忍住不買都累計省下金額、救回工時與 10 年大盤複利試算，成就感爆棚。

🔒 100% 隱私保護：
你的月薪／時薪、冷凍庫與省錢紀錄 100% 僅儲存在你的瀏覽器本機（chrome.storage），絕不上傳至任何外部伺服器。
```

---

## 3. Chrome Web Store 審核「權限理由 (Permission Justifications)」填寫範本

- **Single Purpose Description（單一用途說明）**：
  > Helps users curb impulse online shopping by converting product prices on webpages into equivalent personal work hours, providing an optional 5-second checkout pause, a local cooling-off wishlist with reminders, and one-click handoff to Spend Court.
- **`storage`**：
  > Stores the user's personal wage settings, per-site disable list, cooling-off fridge items, and saved money/hours statistics locally in the browser without uploading personal wage data to any server.
- **`alarms`**：
  > Schedules local countdown timers so the user is reminded when a cooling-off period (24h / 72h) for a saved shopping item expires.
- **`notifications`**：
  > Displays a local browser notification when a user's cooling-off fridge countdown finishes, allowing them to revisit the item or confirm they resisted buying it.
- **`contextMenus`**：
  > Adds a right-click menu option on highlighted text so users can quickly send a product or price to Spend Court for community buy-or-not voting.
- **`activeTab`**：
  > Reads the active tab's hostname only when the user opens the extension popup so they can pause or re-enable price conversion on that specific website.
- **Host Permissions (`content_scripts` on `http://*/*`, `https://*/*`)**：
  > Users shop across hundreds of e-commerce websites worldwide; the content script scans visible price text locally in the browser to render work-hour badges and the optional checkout cooling pause without sending browsing history to any server.
- **Remote Code（遠端程式碼）**：選 **「否，我並未使用遠端託管的程式碼 (No, I am not using remote code)」**。
- **資料使用聲明（Privacy Practices）**：全部不勾選（我們不收集、不傳輸、不販售任何使用者資料）。
