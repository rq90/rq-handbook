'use strict';

const $ = selector => document.querySelector(selector);
const form = $('.search');
const input = form.elements.q;
const results = $('#results');
const browse = $('#browse');
const matches = $('#matches');
const count = $('#result-count');
const clear = $('.clear');
const home = document.body.classList.contains('home');
let indexPromise;
let revision = 0;
let previousScroll = 0;

const aliases = [
  ['garmin', '佳明'], ['coros', '高馳'], ['applewatch', '蘋果錶', '蘋果手錶'],
  ['跑鞋', '鞋子', '鞋款', '球鞋'], ['課表收不到', '沒收到課表', '沒有課表', '課表沒出現', '課表不見', '找不到課表'], ['課表', '訓練計畫', '訓練計劃', 'workout'],
  ['手錶', '腕錶', '傳到錶', '運動錶', '跑錶'], ['上傳', '傳送', '同步', '匯出', '傳到'],
  ['心率', '心跳'], ['心率峰值', '峰值心率', '心跳峰值', '峰值心跳', '最高心跳'], ['紀錄', '記錄'],
  ['白金', 'premium'], ['免費', '基本會員'], ['權益', '權限', '會員比較'],
  ['跑力', 'runlevel'], ['間歇', 'interval'], ['步頻', 'cadence'],
  ['配速', 'pace'], ['分段', 'lap', '圈數'], ['區段', '區間分析', '自選範圍'], ['網頁版', '網頁', 'web'],
  ['手機版', 'app', '手機'], ['進步', '提升'], ['訓練量', '跑量'], ['範本', '模板'], ['疲勞', '疲累'], ['預測', '預估']
];

function normalize(text) {
  return text.normalize('NFKC').toLowerCase().replaceAll('臺', '台')
    .replace(/手表/g, '手錶').replace(/[^\p{L}\p{N}]/gu, '');
}

// Split conversational Chinese only if the literal phrase or aliases find no articles.
const phrases = /(?:如何|怎麼|怎樣|是否|有沒有|我要|我想|在哪裡|為什麼|請問|可以|我的|現在|查詢|查看|看看|適合|判斷|設定|傳到|傳至|到哪|在哪|多少|幾雙|最多|最少|能否|什麼|的|和|了|有|嗎|呢|把|在|到|要|我|是)/u;

function terms(query, conversational = false) {
  const words = query.split(/\s+/).map(normalize);
  const tokens = conversational ? words.flatMap(word => word.split(phrases)).filter(t => t.length > 1) : words;
  return tokens.filter(Boolean).map(word => aliases.find(set => set.includes(word)) || [word]);
}

function loadIndex() {
  if (!indexPromise) {
    indexPromise = fetch('/search.json?v='+document.body.dataset.version).then(async response => {
      if (!response.ok) throw new Error();
      const docs = await response.json();
      return docs.map(doc => ({
        ...doc,
        former: (doc.previousTitles || []).map(normalize),
        fields: [doc.title, doc.keywords, doc.summary, doc.group, doc.text].map(normalize)
      }));
    }).catch(error => {
      indexPromise = null;
      throw error;
    });
  }
  return indexPromise;
}

function rank(index, query, keys) {
  const combined = normalize(query);
  if (!keys.length) return [];
  const weights = [50, 28, 12, 8, 3];
  const found = [];
  for (const doc of index) {
    let score = doc.fields[0] === combined ? 120 : doc.fields[0].includes(combined) ? 60 : 0;
    for (const alternatives of keys) {
      const field = doc.fields.findIndex(value => alternatives.some(term => value.includes(term)));
      if (field !== 0 && alternatives.some(term => term.length > 1 && doc.former.some(title => title.includes(term)))) {
        score += 30;
        continue;
      }
      if (field < 0) { score = 0; break; }
      score += weights[field];
    }
    if (score) found.push({doc, score});
  }
  return found.sort((a, b) => b.score - a.score).map(item => item.doc);
}

function highlighted(text, pattern) {
  const fragment = document.createDocumentFragment();
  for (const [i, part] of text.split(pattern).entries()) {
    if (i % 2) {
      const mark = document.createElement('mark');
      mark.textContent = part;
      fragment.append(mark);
    } else fragment.append(part);
  }
  return fragment;
}

function showHits(items, keys) {
  count.textContent = items.length ? `找到 ${items.length} 篇文章` : '沒有符合的文章';
  matches.replaceChildren();
  if (!items.length) {
    const p = document.createElement('p');
    p.textContent = '試試較短的關鍵字，例如「間歇」或「課表 Garmin」。';
    const reset = document.createElement('button');
    reset.textContent = '清除搜尋';
    reset.addEventListener('click', () => closeSearch(true));
    matches.append(p, reset, $('#empty-support').content.cloneNode(true));
    return;
  }
  // normalize() only retains letters and digits.
  const tokens = keys.flat().sort((a, b) => b.length - a.length);
  const pattern = new RegExp('(' + tokens.join('|') + ')', 'gi');
  for (const item of items) {
    const link = document.createElement('a');
    link.href = item.url;
    link.dataset.id=String(item.id);
    link.dataset.position=String(matches.childElementCount+1);
    const title = document.createElement('strong');
    title.append(highlighted(item.title, pattern));
    const group = document.createElement('span');
    group.textContent = item.group;
    const excerpt = document.createElement('p');
    const offset = item.text.search(pattern);
    let snippet = item.summary;
    if (offset >= 0 && snippet.search(pattern) < 0) {
      const start = Math.max(0, offset - 24);
      snippet = (start ? '…' : '') + item.text.slice(start, start + 85) + (start + 85 < item.text.length ? '…' : '');
    }
    excerpt.append(highlighted(snippet, pattern));
    link.append(title);
    if (item.title !== item.group) link.append(group);
    link.append(excerpt);
    matches.append(link);
  }
}

// Resolve ambiguous phrases before falling back to token-based full text matches.
function intent(query) {
  const s = normalize(query).replaceAll('佳明','garmin').replaceAll('記錄','紀錄');
  if (/歡迎信|開通信/.test(s)) {
    if (/退訂|取消收信|不想收|停收|關閉/.test(s)) return ['account','F16','PremiumWelcome'];
    return ['membership','PremiumWelcome','F8','F16'];
  }
  if (!/訂閱|續訂|扣款|退訂|付費|停止服務/.test(s)) {
    if (/刪除帳[號戶]|註銷帳[號戶]|注銷帳[號戶]|取消帳[號戶]|帳[號戶]刪除|刪除rq帳[號戶]/.test(s) && !/第三方|裝置/.test(s)) return ['account','F20','F27'];
    if (/問題回報|客服信箱|聯絡客服|聯繫客服|無法直接寄送信件|回報問題/.test(s)) return ['account','F7'];
    if (/忘記密碼|重設密碼|重置密碼/.test(s)) return ['login','F15'];
    if (/電子郵件通知|email通知/.test(s)) return ['account','F16'];
    if (/變更電子郵件|等待電子郵件驗證|更新密碼或電子郵件|取消變更信箱|重新發送驗證信|更換密碼|修改密碼|改密碼/.test(s)
        || /改|變更|更換|換|更新/.test(s) && /email|信箱|郵件地址/.test(s) && !/通知|收信|發票/.test(s)) return ['account','F19','F15'];
    if (/第三方登入|第三方帳號|社群登入/.test(s)) return ['login','F14','F11'];
    if (/查詢帳號|查帳號|查詢登入信箱|忘記帳號|查登入信箱/.test(s)) return ['account','F11','F14'];
    if (!/群組|跑團|徐國峰|ai/.test(s)) {
      if (/連錯教練|移除授權|教練連線|授權教練|教練授權|移除學員|移除教練|取消教練連結|解除教練/.test(s)
          && !/新增|建立|取得連結/.test(s)) return ['coaching','N111','N109'];
      if (/新增學員|教練後台|教練專區|授權帳號連結|學員連結|連線學員上限/.test(s)) return ['coaching','N109','N111'];
    }
  }
  // 退訂信件和停止續訂是兩個不同的操作。email 也含有字母 ai。
  if (/信件|電子報|電子郵件|郵件通知|收信|email|e-mail/.test(s) &&
      /退訂|取消|關閉|停收|停止|開啟|設定/.test(s) && !/扣款|續訂|自動續|付費/.test(s)) {
    return ['account','F16'];
  }
  if (/群組|跑團/.test(s)) {
    if (/付款紀錄|已經?付費|已經?繳費|繳費後|付款後|訂單/.test(s)) return ['groups','F78'];
    if (/取消申請|等待審核|加入需審核/.test(s)) return ['groups','F79'];
    if (/封面|更換群組圖片/.test(s)) return ['groups','F82'];
    if (/不公開|隱藏群組|展示成員公開紀錄/.test(s)) return ['groups','F84'];
    if (/每月收費|訂閱費用|一次性|月費/.test(s) && !/停止|退訂|取消/.test(s)) return ['groups','F86'];
    if (/停止扣款|停止續扣|停續|取消續扣|訂閱到期日期/.test(s)) return ['groups','F89'];
    if (/可提前查看的天數|群組功能設定|修改群組設定/.test(s)) return ['groups','F90'];
    if (/哪些功能|有哪些功能/.test(s)) return ['groups','F83'];
  }
  if (/訓練營/.test(s) && /報名前|準備什麼/.test(s)) return ['groups','F114'];
  if (/訓練營/.test(s) && /公告|分組/.test(s)) return ['groups','F85'];
  if (/線上課程/.test(s) && /觀看|在哪|怎麼看/.test(s)) return ['groups','F87'];
  if (/分組課表/.test(s) && /複製/.test(s)) return ['groups','F91'];
  if (/公告列表|官方公告|服務公告|產品公告/.test(s)) return ['account','F6'];
  if (/本月熱門文章|最新文章|線上課程活動|實體課程活動/.test(s)) return ['groups','N22'];
  if (/哪裡下載rq|下載rq跑力|下載rqapp|^appstore$|^googleplay$/.test(s)) return ['account','F5'];
  if (/zwift/.test(s)) return ['import','N9'];
  if (/馬拉松世界/.test(s)) return ['import','F49'];
  if (/跑錶品牌|其他手錶怎麼連/.test(s)) return ['import','N10'];
  if (/gpx/.test(s) && /距離|公里|里程/.test(s)) return ['record','F75'];
  if (/不同平台數據|平台數字不同|跨平台差異/.test(s)) return ['record','F74'];
  if (/跑步機/.test(s) && /跑力/.test(s)) return ['level','F77'];
  if (/跑力/.test(s) && /進步/.test(s)) return ['level','F68'];
  if (/跑力/.test(s) && /同樣成績|同成績|成績相同/.test(s)) return ['level','F62'];
  if (/功率體重比|平均功率|看不到跑步功率|功率分析/.test(s) && !/自行車|單車|ftp|騎車/.test(s)) return ['record','F73'];
  if (!/訂閱|續訂|扣款|退訂/.test(s) &&
      (/群組擁有|擁有者退出|群組交接|轉移群組|群組轉移|交接群組|跑團交接|團長交接|退出群組|退出此群組/.test(s) ||
       /新增|取消|指定|移除|設定|更換/.test(s) && /管理者|群組管理員/.test(s) && !/群組設定|排行榜/.test(s))) {
    return ['groups','GroupOwner','F90'];
  }
  if (/群組/.test(s) && /自動傳送|同步課表|課表同步/.test(s) && !/訂閱|續訂|扣款/.test(s)) {
    return ['groups','F88','F112'];
  }
  if (!/群組|跑團|模擬器/.test(s)) {
    if (/百傑|top100|全馬(?:成績)?排行|馬拉松(?:成績)?排行/.test(s)) {
      if (/退出|關閉|隱藏名次/.test(s)) return ['account','F102','Top100'];
      return ['record','Top100','F101','N25'];
    }
    if (/排行榜|跑力排行|跑力排名|上榜/.test(s)) {
      if (/退出|取消|關閉|隱藏|不想|不要|停止/.test(s)) return ['account','F102','N25'];
      if (/加入|參加|條件|沒上榜|不上榜|找不到自己/.test(s)) return ['account','F101','N25'];
      return ['record','N25','F101','F102'];
    }
    if (/賽事倒數|新增倒數|倒數賽事|賽事置頂|置頂賽事|完賽紀錄|新增賽事|賽事鎖定/.test(s)) return ['record','N44'];
  }
  if (/透明浮水印|分享浮水印|pb獎牌|最佳成績獎牌/.test(s)) return ['record','N29','N34'];
  if (/ftp|自行車功率|單車功率|自行車心率/.test(s)) return ['workout','BikeFTP','N62'];
  if (/跑力計算[器機]|等效成績/.test(s)) return ['record','RunCalculator','N51'];
  if (/經期紀錄|生理期紀錄/.test(s)) return ['account','N46','N4'];
  if (/賽[道事]模擬器/.test(s)) return ['record','RaceSimulator'];
  if (/時區|台灣時間|臺灣時間/.test(s)) return ['account','TimeZone'];
  if (!/群組|跑團|跑鞋|教練名稱/.test(s)) {
    if (/頭像框|頭像邊框|頭像外框|大頭照外框/.test(s)) return ['account','N60','N59'];
    if (/頭像|大頭照|個人簡介|個人資訊/.test(s)) return ['account','N59','N60'];
    if (/姓名|公開名稱|暱稱|改名字|顯示名稱/.test(s)) return ['account','F21','N59'];
    if (/腿長|腳掌長/.test(s)) return ['account','N103','N59'];
    if (/生日|出生日期|生理性別|身高|^體重$/.test(s)) return ['account','N4','N59'];
  }
  if (/下載|匯出/.test(s) && /原檔|原始檔|分析數據/.test(s) && !/garmin|coros|高馳|strava/.test(s)) return ['record','N15'];
  const service = s.replaceAll('email','');
  const aiCoach = /徐國峰|ai教練|教練ai|賽事訓練方案|日常訓練方案/.test(service);
  if ((/教練|徐國峰|學員|一對一/.test(service) && /信用卡|換卡|改卡/.test(s)) || /直接付款下期費用/.test(s)) return ['coaching','F31'];
  if (/教練|徐國峰|一對一/.test(service) && /退款|退費|付款紀錄|訂單編號/.test(s)) return ['coaching','F96','F95'];
  if (/學員限定群組|教練回饋留言|教練留言|課表留言|教練回饋在哪/.test(s) || (aiCoach && /提問|發問|留言/.test(s))) return ['coaching','F97'];
  if (/同時.*[兩二2]場|[兩二2]場.*(比賽|賽事)|放棄.*計畫|提前結束.*計畫/.test(s) ||
      (/取消.*(訓練|備賽)計畫/.test(s) && /ai|徐國峰/.test(service) && !/續訂|訂閱|扣款/.test(s))) return ['coaching','F98','F95'];
  if (/恢復試用|第一個月費用扣款處理中/.test(s) ||
      (/取消|停[止掉]|退訂/.test(s) && (/首月免費|免費試用/.test(s) || /^(?:ai|徐國峰)|(?:停止|取消|退訂)ai/.test(service) || aiCoach))) return ['coaching','F95'];
  if (aiCoach && !/取消|續訂|訂閱|扣款|退訂|停續|停訂/.test(s) && /白金|方案|差別|比較/.test(s)) return ['coaching','F94'];
  if (/退訂|停續|停訂|停止扣款/.test(s) ||
      (/取消/.test(s) && /訂閱|續訂|群組|白金|會員|教練|徐國峰|ai|扣款/.test(service))) {
    if (/群組/.test(s)) return ['groups','F89'];
    if (/ai|徐國峰/.test(service)) return ['coaching','F95'];
    if (/教練/.test(s)) return ['coaching','F44'];
    if (/ios|iphone|蘋果|apple|appstore/.test(s)) return ['billing','F39','Billing'];
    if (/android|安卓|googleplay/.test(s)) return ['billing','F42','Billing'];
    return /白金/.test(s) ? ['billing','Billing','F29','F39','F42'] : ['cancel','Cancel','Billing','F95','F44','F89'];
  }
  if (!/群組|教練|跑團|學員|跑友邀請/.test(s)) {
    if (/兌換序號|輸入推薦序號|兌換碼|輸入.*邀請碼|邀請碼.*輸入/.test(s)) return ['membership','F35','N70'];
    if (/邀請朋友|邀請好友|邀請連結|分享.*邀請碼|專屬推薦碼/.test(s)) return ['membership','N70','F35'];
    if (/rq幣|全額折抵|還要刷(?:卡|\d+元)/.test(s)) return ['billing','F34','F43'];
    if (/升級會員|升級白金|單次購買/.test(s) && !/扣款|失敗|沒升級|未升級|恢復|還原/.test(s)) return ['membership','F43','F34'];
    if (/管理訂閱|訂閱管理|更新期限/.test(s)) {
      if (/ios|iphone|蘋果|apple|appstore|更新期限/.test(s)) return ['billing','F38','F39'];
      if (/android|安卓|googleplay/.test(s)) return ['billing','F41','F42'];
      return ['billing','Billing','F38','F41'];
    }
  }
  if (/三聯式|公司統編|統一編號|手機載具|載具條碼|發票設定|公司發票/.test(s)) return ['billing','F33'];
  if (/變更下期方案|更改下期方案|不立即扣款/.test(s)) return ['billing','F28','F30'];
  if (/換卡|更換信用卡|更換卡號/.test(s) && !/教練|學員|群組|apple|google|徐國峰|ai/.test(s)) return ['billing','F30','F28'];
  if (/還原購買|恢復購買|復原購買/.test(s)) {
    if (/google|android|安卓/.test(s)) return ['billing','F41'];
    if (/apple|iphone|ios|蘋果/.test(s)) return ['billing','F40'];
    return /還原/.test(s) ? ['billing','F41','F40'] : ['billing','F40','F41'];
  }
  if (/紀錄權限|隱藏地圖|隱藏路線|跑步隱私|私人紀錄|公開範圍|紀錄隱私|不想公開跑步/.test(s)) return ['account','RecordPrivacy','N29'];
  if (/年度總覽|年度報告|年度跑步報告|年度回顧|年度分析|年度跑量|年跑量|跑步年報|年終回顧/.test(s)) return ['record','N21','N26'];
  if (/心得描述|跑步心得|寫心得|編輯心得|修改心得|活動心得|紀錄心得|心得怎麼寫|^心得$/.test(s)) return ['record','N32',2];
  if (!/匯入|同步|上傳|最佳成績|排行榜/.test(s) &&
      (/篩選紀錄|紀錄篩選|篩選條件|紀錄名稱|搜尋跑步紀錄|按距離找|查以前的跑步|找舊紀錄|查跑步紀錄日期|篩選結果|最短距離|最長距離/.test(s)
       || (/篩選/.test(s) && /英里|公里|距離|日期|時間/.test(s)))) {
    return /英里|公里|距離/.test(s) ? ['record','RecordFilter','DistanceUnit','N26'] : ['record','RecordFilter','N26'];
  }
  if (!/補登|群組|排行榜|月曆/.test(s) && /上個?月的?(跑量|里程|總距離|跑了多少公里)/.test(s)) return ['record','F67','N26',14];
  if (/跑力變化/.test(s) && /42天|90天|180天|日期|多久/.test(s)) return ['level',12,'F67'];
  if (/月跑量|每月里程|本月里程|月份總覽|紀錄總覽|每月統計|當月跑量|月曆找|查當天活動|同一天跑兩次|月(?:的)?各區間持續時間/.test(s) && !/補登|群組|排行榜/.test(s)) return ['record','N26','N21'];
  if (/成績待確認|待確認成績|待處理成績|等待核對/.test(s)) return ['record','BestReview','N34'];
  if (/最佳成績|個人最佳|personalbest|pb/.test(s)) {
    if (/自動更新|自動同步|近一年|365天|關閉同步/.test(s)) return ['record','F24','N34'];
    if (/修改|核對|待確認|沒更新|沒出現|不見|排除|刪除/.test(s)) return ['record','BestReview','N34'];
    if (/新增|補登|手動|輸入/.test(s)) return ['record','BestAdd','N34'];
    if (/同跑力|推估|預估|預測/.test(s)) return ['level',11,'N34'];
    return ['record','N34','BestAdd'];
  }
  if (/補登比賽成績|手動新增比賽成績/.test(s)) return ['record','BestAdd','ManualRun'];
  if (/待上傳|無法自動上傳|紀錄尚未上傳|離線跑步|手機跑步沒同步|手機紀錄補傳/.test(s)
      || (/手機|跑步紀錄/.test(s) && /處理中|離線儲存/.test(s))) return ['record','PendingRun','Missing'];
  if (/恢復秒數|分段顯示設定|最多可選取9個|橫向分段表|分段表單位/.test(s)) {
    return /單位|英里|公里|公制|英制/.test(s) ? ['record',8,'DistanceUnit'] : ['record',8,36];
  }
  if (/目標距離|距離目標|跑步目標|自[訂定]跑步距離|跑步靶心/.test(s) && !/課表|賽事|跑鞋|手錶|garmin|coros|applewatch|訓練計畫|補登/.test(s)) {
    return ['record','N36','DistanceUnit','N35'];
  }
  if (/跑步機|室內跑步|室內跑距離|跑步總距離修正/.test(s) && !/zwift|手錶|applewatch|garmin|coros|補登/.test(s)) return ['record','N37','N35'];
  if (/室外跑步|戶外跑步|gps訊號不良/.test(s) && !/手錶|applewatch|garmin|coros/.test(s)) return ['record','N36','N35'];
  if (/紀錄距離不足|跑步解鎖|長按解鎖|沒有手錶怎麼跑|手機開始跑步/.test(s)) return ['record','N35'];
  if (/手動紀錄|手動跑步紀錄|補登/.test(s) && /刪除|刪掉|重複|填錯/.test(s)) return ['record','ManualRun'];
  if (/補登|補記|手動新增|手動輸入|手動跑步|忘記開錶|忘了開錶|沒開錶|忘了按開始|忘記按開始|跑步摘要/.test(s)
      && /跑步|紀錄|里程|距離|跑量|活動|開錶|按開始/.test(s) && !/最佳|個人紀錄|pb|心率設定/.test(s)) {
    return ['record','ManualRun','F54'];
  }
  if (/修改|更正|修正/.test(s) && /里程|公里數|總距離|英里數/.test(s) && !/跑鞋|跑步機|補登/.test(s)) return ['record','F76','DistanceUnit'];
  if (/距離與配速單位|配速單位|距離單位|英里|英制|公制|切換公里|改成公里/.test(s)) return ['account','DistanceUnit'];
  if (/課表/.test(s) && /略過|跳過/.test(s)) return ['workout','F107','F112'];
  if (/課表/.test(s) && /群組/.test(s)) {
    if (/複製|加入個人|單堂/.test(s)) return ['groups','F91','F88'];
    if (/手錶|同步|傳送|上傳|自動/.test(s)) return ['groups','F88','F112'];
  }
  if (/刪除剩餘課表|剩餘課表數|訓練計[畫劃]使用紀錄|(?:移除|刪除|取消|重複加入)訓練計[畫劃]/.test(s) && !/徐國峰|ai|群組/.test(s)) return ['workout','F111','F108'];
  if (/課表權限|此課表目前無法查看|課表.*(?:無法|不能|不給)(?:查看|複製|編輯|刪除)|(?:無法|不能)(?:查看|複製|編輯|刪除).*課表/.test(s)) return ['workout','F113','F104'];
  if (/複製(?:個人)?課表|課表複製|複製至個人課表|課表.*複製到另一天/.test(s)) return ['workout','F104','F113'];
  if (/(?:尚未擁有|我的|套用|加入)訓練計[畫劃]/.test(s) && !/徐國峰|ai|群組/.test(s)) return ['workout','F108','N42'];
  if (/新增自訂課表/.test(s)) return ['workout','N42',23];
  if (/課表/.test(s) && /garmin|coros|高馳|applewatch|蘋果錶|同步|手錶|跑錶|沒收|沒有|不到/.test(s)) {
    if (/coros|高馳/.test(s)) return ['workout','N68','F112',24];
    if (/applewatch|蘋果錶|蘋果手錶/.test(s)) return ['workout',24,'F112'];
    if (/garmin/.test(s)) return ['workout',39,'F112',24];
    return /沒|未|不到/.test(s) ? ['workout','F112',24,39] : ['workout',24,39,'F112'];
  }
  if (/strava/.test(s) && !/garmin|coros|zwift|馬拉松世界|健康/.test(s)) {
    return /停|解除|刪除|取消|移除|中斷|斷開/.test(s) ? ['record','F51','F48'] : ['record','F48','F51'];
  }
  if (/多個裝置|已有裝置連接|連接更多裝置|重複上傳/.test(s)) return ['record','F45'];
  if (/coros|高馳/.test(s) && /過去|以前|歷史|手動|匯入|舊檔/.test(s)) return ['import','F56'];
  if (/coros|高馳/.test(s) && /連接|連結|紀錄|解除|中斷/.test(s)) return ['record','F50','F56'];
  if (/garmin/.test(s) && /重新連|重新授權|斷開|中斷|移除連結|重新同步|換帳號/.test(s)) return ['record','F53'];
  if (/garmin/.test(s) && /過去|歷史|舊檔|以前/.test(s)) return ['import','F55'];
  if (/garmin/.test(s) && /紀錄|跑完|連接|匯入/.test(s)) {
    return /沒|不見|找不到|漏|未上傳/.test(s) ? ['record','F52','F47','F55'] : ['record','F47','F52','F55'];
  }
  if (/^(garmin|手錶|跑錶)?(沒|沒有|無法)?同步$/.test(s) || s==='garmin') return ['direction','Missing',39,'F47',24];
  if (['applewatch','蘋果錶','蘋果手錶'].includes(s)) return ['health','F46',24,'F57','F59'];
  if (/健康|applehealth|applewatch|蘋果錶|蘋果手錶/.test(s)) {
    if (/停止同步|停止上傳|取消同步|刪除同步|關閉自動上傳|停止健康同步|停止apple健康同步|解除健康連接/.test(s)) return ['health','F58'];
    if (/補傳|重新上傳|重傳|漏傳/.test(s)) return ['health','F57','F46'];
    if (/apple健康|蘋果健康|applehealth/.test(s)) return /停|關閉/.test(s) ? ['health','F58'] : ['health','F46','F57','F58'];
  }
  if (/建立帳號|註冊/.test(s)) return ['join','N3'];
  if (/免費|白金/.test(s) && /權益|比較/.test(s)) return ['membership',1];
  if (/會員期限/.test(s)) return ['membership','F8'];
  if (/手動上傳/.test(s)) return ['upload','F54'];
  if (/即時跑力/.test(s)) return /沒有|不見|為什麼|無法分析|空白|問號|看不到/.test(s) ? ['level','F65',32] : ['level',32,'F65'];
  if (/沒有心率資訊|心率曲線不見|沒有心率資料/.test(s)) return ['record','F72','F65'];
  if (/純配速分析|重新分析|心率異常/.test(s)) return ['record','F60','F65'];
  if (/體能表現散[佈布]圖|查看此數據/.test(s)) return ['level',19,34];
  if (/跑鞋|鞋款/.test(s)) return ['shoes',26];
  if (/跑完|找不到紀錄/.test(s)) return ['record','Missing'];
  return ['other'];
}

function preferredResults(index, query, topic, ids) {
  const name = normalize(query);
  if (name === 'rq幫助中心') {
    return [{id:'Home', url:'/', title:'RQ 幫助中心', group:'首頁',
      summary:'從新手上路、常見問題或白金會員功能手冊開始查詢。', text:''}];
  }
  const exact = index.filter(doc => doc.title === query);
  const suggested = ids.map(id => index.find(doc => doc.id === id)).filter(Boolean);
  // Garmin alone can mean either sync direction. Unspecified subscriptions need a channel picker.
  if (topic === 'direction' || ids[0] === 'Billing') return [...exact, ...suggested];
  const literal = index.filter(doc => doc.previousTitles?.includes(query));
  const similar = name ? index.filter(doc => doc.fields[0] === name || doc.former.includes(name)) : [];
  return [...exact, ...literal, ...similar, ...suggested];
}

let lastTerm = '', session;
function confirmedSearch() {
  if (!session || session.sent) return;
  session.sent = true;
  helpStats.send('help_search',{topic:session.topic,result_count:session.total});
}
matches.addEventListener('click',event=>{
  const link=event.target.closest('a[data-id]');
  if (!session || !link || session.selected) return;
  confirmedSearch();
  session.selected=true;
  helpStats.send('help_select',{target_id:link.dataset.id,position:Number(link.dataset.position)});
});


async function search(updateUrl = true) {
  const id = ++revision;
  const query = input.value.trim();
  clear.hidden = !input.value;
  if (query !== lastTerm) {
    session=null;
    lastTerm=query;
  }
  if (!query) {
    browse.hidden = false;
    const restore = !results.hidden;
    results.hidden = true;
    if (restore) window.scrollTo(0, previousScroll);
    return;
  }
  if (results.hidden) previousScroll = window.scrollY;
  results.hidden = false;
  browse.hidden = true;
  matches.replaceChildren();
  count.textContent = '搜尋中…';
  if (updateUrl) window.scrollTo(0, 0);
  try {
    const index = await loadIndex();
    if (id !== revision) return;
    let keys = terms(query);
    let items = rank(index, query, keys);
    if (!items.length) {
      keys = terms(query, true);
      items = rank(index, query, keys);
    }
    const [topic,...ids]=intent(query);
    const priority=preferredResults(index, query, topic, ids);
    items=[...new Set([...priority,...items])];
    session ||= {topic,total:items.length};
    showHits(items, keys);
    if (topic==='direction') count.textContent='你想同步什麼？';
  } catch {
    if (id !== revision) return;
    helpStats.send('help_search_error',{error_type:'index'});
    count.textContent = '無法載入搜尋資料';
    const retry = document.createElement('button');
    retry.textContent = '重新搜尋';
    retry.addEventListener('click', () => search());
    const catalog=document.createElement('a');
    catalog.href='/#directory';
    catalog.textContent='直接瀏覽全部主題';
    catalog.addEventListener('click',()=>closeSearch(false));
    matches.replaceChildren(retry,catalog);
  }
}

function closeSearch(refocus) {
  input.value = '';
  search();
  if (refocus) input.focus();
  else if (input === document.activeElement) input.blur();
  else {
    browse.tabIndex = -1;
    browse.focus({preventScroll:true});
  }
}

form.hidden = false;
input.addEventListener('input', event => { if (!event.isComposing) search(); });
input.addEventListener('compositionend', () => search());
clear.addEventListener('click', () => closeSearch(true));
$('.result-header button').addEventListener('click', () => closeSearch(false));
$('header a[href="#directory"]')?.addEventListener('click', () => closeSearch(false));
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!input.value.trim()) return input.focus();
  await search();
  confirmedSearch();
  const top = matches.querySelector('a,button');
  top?.focus();
});

document.addEventListener('keydown', event => {
  if (event.isComposing || $('dialog').open) return;
  if (event.key === 'Escape' && (!results.hidden || event.target === input)) {
    event.preventDefault();
    closeSearch(false);
  } else if ((event.key === '/' && event.target !== input && !event.ctrlKey && !event.metaKey && !event.altKey)
      || event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    input.focus();
    input.select();
  } else if (!results.hidden && (event.target === input || matches.contains(event.target))
      && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    const list = [input, ...matches.querySelectorAll('a,button')];
    const next = list.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
    if (list[next]) {
      event.preventDefault();
      list[next].focus();
    }
  }
});

input.value = helpStats.initial.slice(0, input.maxLength);
search(false);

function followHeadings(selector, linkSelector) {
  const headings = Array.from(document.querySelectorAll(selector));
  const links = Array.from(document.querySelectorAll(linkSelector));
  if (!headings.length || !links.length) return;
  let active;
  function update() {
    if (browse.hidden) return;
    const position = $('header').offsetHeight + 60;
    const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    const current = atEnd ? headings[headings.length - 1]
      : headings.filter(h => h.getBoundingClientRect().top <= position).pop() || (home ? headings[0] : null);
    if (current === active) return;
    active = current;
    for (const link of links) {
      if (current && decodeURIComponent(link.hash.slice(1)) === current.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', update, {passive: true});
  window.addEventListener('resize', update);
  update();
}

followHeadings('.catalog section', '.categories a');
followHeadings('.prose h2[id],.prose h3[id]', '.toc a');

if (!home) {
  const share = $('.share');
  share.hidden = false;
  let timer;
  share.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $('.feedback').textContent = '已複製連結';
      clearTimeout(timer);
      timer = setTimeout(() => { $('.feedback').textContent = ''; }, 2000);
    } catch {
      window.prompt('請複製以下連結', location.href);
    }
  });
  for (const heading of document.querySelectorAll('.prose h2[id],.prose h3[id]')) {
    if (heading.querySelector('a')) continue;
    const anchor = document.createElement('a');
    anchor.className = 'anchor';
    anchor.href = '#' + encodeURIComponent(heading.id);
    anchor.setAttribute('aria-label', '連結到' + heading.textContent);
    anchor.append(share.querySelector('svg').cloneNode(true));
    heading.append(anchor);
  }
  const overlay = $('dialog');
  let image;
  for (const source of document.querySelectorAll('.prose img')) {
    if (source.closest('a,button')) continue;
    const opener = document.createElement('button');
    opener.type = 'button';
    opener.className = 'zoom';
    opener.setAttribute('aria-label', '放大圖片 ' + source.alt);
    const view = source.closest('.detail-view') || source;
    view.replaceWith(opener);
    opener.append(view);
    opener.addEventListener('click', () => {
      if (image) image.remove();
      image = view.cloneNode(true);
      const preview = image.querySelector('img') || image;
      preview.loading = 'eager';
      preview.removeAttribute('width');
      preview.removeAttribute('height');
      image.addEventListener('click', () => image.classList.toggle('full'));
      overlay.querySelector('p').before(image);
      overlay.querySelector('p').textContent = source.alt;
      overlay.showModal();
    });
  }
  overlay.addEventListener('close', () => { if (!overlay.open) image?.remove(); });
  overlay.addEventListener('keydown', event => {
    if (event.key === '+' || event.key === '=') image.classList.add('full');
    if (event.key === '-') image.classList.remove('full');
  });
  overlay.querySelector('button').addEventListener('click', () => overlay.close());
  overlay.addEventListener('click', event => { if (event.target === overlay) overlay.close(); });
}
