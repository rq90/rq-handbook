# RQ 幫助中心

[線上手冊](https://help.runningquotient.com/)整合[新手上路](/content/Start.md)、[常見問題](/content/Faq.md)與[白金會員功能手冊](/content/Premium.md)。網站由 Markdown 產生靜態 HTML。全文搜尋在瀏覽器內執行，不需要會員登入或外部搜尋服務。

## 本機預覽

使用 Node.js 24、npm 與 Chrome。

```sh
npm ci
npm test
npm start
```

開啟 [本機預覽](http://127.0.0.1:4173/)。未安裝 Chrome 時，可用 Playwright 安裝 Chromium，並將環境變數 CHROME_CHANNEL 設為 chromium。AXE_ALL=1 會逐頁執行無障礙掃描，SITE_URL 可改為測試已部署的網站。

品牌、內容與畫面權利歸原權利人所有。
