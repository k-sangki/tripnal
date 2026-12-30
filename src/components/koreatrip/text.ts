import type { ForeignLocale } from "@/lib/i18n";

/** "내 한국 여행" 화면 글 */
export const KT: Record<
  ForeignLocale,
  {
    name: string;
    enter: string;
    cities: string;
    see: (len: string) => string;
    close: string;
    prev: string;
    next: string;
    less: string;
    moreN: string;
    day: string;
    dealsN: (n: number) => string;
    loading: string;
    left: (n: number) => string;
    now: string;
    save: string;
    saved: string;
    change: string;
    daily: string;
    usual: string;
    rain: string;
    snow: string;
    rainDays: string;
    src: string;
    opens: (d: string) => string;
    failed: string;
    reload: string;
    nationwide: string;
    more: (n: number) => string;
    fold: string;
    pack: string;
    send: string;
    line: string;
    share: string;
    copy: string;
    copied: string;
    copyFail: string;
    high: string;
    low: string;
  }
> = {
  ja: {
    name: "わたしの韓国旅行", enter: "日程を入れる", cities: "泊まる都市", see: (x) => `${x}の天気とお得を見る`, close: "閉じる", prev: "前の月", next: "次の月", less: "泊数を減らす", moreN: "泊数を増やす",
    day: "昼", dealsN: (n) => `お得 ${n}件`, loading: "読み込み中…", left: (n) => (n === 0 ? "今日出発" : `あと${n}日`), now: "旅行中", save: "☆ 保存", saved: "★ 保存済み", change: "日程を変える",
    daily: "日ごとの天気", usual: "例年の天気", rain: "雨", snow: "雪", rainDays: "雨の日", src: "韓国気象庁 観測 1991〜2020年の平均", opens: (d) => `${d}から実際の予報`, failed: "予報を読み込めませんでした。", reload: "もう一度読み込む",
    nationwide: "全国で使える", more: (n) => `あと${n}件 ▾`, fold: "閉じる ▴", pack: "服装と持ち物", send: "いっしょに行く人に送る", line: "LINEで送る", share: "共有する", copy: "リンクをコピー", copied: "リンクをコピーしました", copyFail: "コピーできませんでした。アドレスバーのURLをコピーしてください", high: "最高", low: "最低",
  },
  zh: {
    name: "我的韓國旅行", enter: "輸入日期", cities: "住宿城市", see: (x) => `查看${x}的天氣與優惠`, close: "關閉", prev: "上個月", next: "下個月", less: "減少晚數", moreN: "增加晚數",
    day: "白天", dealsN: (n) => `優惠 ${n}項`, loading: "載入中…", left: (n) => (n === 0 ? "今天出發" : `還有${n}天`), now: "旅行中", save: "☆ 儲存", saved: "★ 已儲存", change: "更改日期",
    daily: "每日天氣", usual: "往年天氣", rain: "雨", snow: "雪", rainDays: "下雨天", src: "韓國氣象廳觀測 1991〜2020年平均", opens: (d) => `${d}起為實際預報`, failed: "無法載入預報。", reload: "重新載入",
    nationwide: "全國適用", more: (n) => `還有${n}項 ▾`, fold: "收合 ▴", pack: "穿搭與行李", send: "傳給同行的人", line: "用LINE傳送", share: "分享", copy: "複製連結", copied: "已複製連結", copyFail: "無法複製，請直接複製網址列的網址", high: "最高", low: "最低",
  },
  en: {
    name: "My Korea trip", enter: "Add dates", cities: "Where you're staying", see: (x) => `See weather & deals for ${x}`, close: "Close", prev: "Previous month", next: "Next month", less: "Fewer nights", moreN: "More nights",
    day: "Highs", dealsN: (n) => `${n} deal${n === 1 ? "" : "s"}`, loading: "Loading…", left: (n) => (n === 0 ? "Leaving today" : `${n} day${n === 1 ? "" : "s"} to go`), now: "On the trip", save: "☆ Save", saved: "★ Saved", change: "Change dates",
    daily: "Day by day", usual: "Average weather", rain: "Rain", snow: "Snow", rainDays: "Rainy days", src: "Korea Meteorological Administration, 1991–2020 averages", opens: (d) => `actual forecast from ${d}`, failed: "Couldn't load the forecast.", reload: "Try again",
    nationwide: "Anywhere in Korea", more: (n) => `${n} more ▾`, fold: "Show less ▴", pack: "What to wear and pack", send: "Send to your travel buddy", line: "Send on LINE", share: "Share", copy: "Copy link", copied: "Link copied", copyFail: "Couldn't copy. Please copy the address bar", high: "High", low: "Low",
  },
};
