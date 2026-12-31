/**
 * 외국인 여행자용 "한국 여행 혜택" (일본어·번체, SK 승인 2026-12-07 / 카드 그리드 개편 2026-12-14).
 *
 * [새 딜 추가 필수 규칙 — 상세: docs/deals-rules.md]
 * 1. 공식 발표를 직접 확인한 것만 적는다. 숫자는 출처에 있는 것만, 불확실한 기한·요금은 쓰지 않는다.
 * 2. 카드 이미지(`image`, `public/deals/{id}.jpg`, 720×480 / 3:2):
 *    - 반드시 실제 행사 공식 페이지·공식 보도자료의 이미지를 최우선으로 가져와 저장한다 (`imageSourceType: "official"`).
 *    - 공식 페이지에 쓸 수 있는 이미지가 전혀 없을 때만 AI 생성형 이미지를 대체로 사용하고,
 *      `imageSourceType: "ai-fallback"`과 `imageCredit`에 AI 예시 이미지임을 투명하게 표기한다.
 * 3. 클릭 가능한 실제 공식 행사 페이지 주소(`officialUrl`)를 반드시 채운다(단순 텍스트 주소 금지).
 * 4. 카드 파스텔톤(`tone`)은 인접 카드와 겹치지 않게 10종 팔레트에서 고른다.
 * 5. start/end: KST 날짜(YYYY-MM-DD). end 없음 = 상시(종료 발표 전). checked: 마지막 확인일.
 * 6. 영어판(/en/deals, 2026-12-24 SK "영어도 일어·중국어와 싱크"): 일본 출발 노선처럼 특정 나라 사람만 쓰는 혜택이 아니면
 *    text.en·imageCredit.en도 함께 적는다. 출처 이름이 새로 나오면 SOURCE_NAMES에 중국어·영어 이름을 넣는다.
 */
import { chipPeriod, clampPeriod, lastDay } from "@/lib/period";
import { addDays } from "@/lib/time";

export type DealLocale = "ja" | "zh" | "en";

export type DealImageSourceType = "official" | "ai-fallback";

export const DEAL_TONES = [
  "apricot",
  "sky",
  "sage",
  "rose",
  "periwinkle",
  "butter",
  "lavender",
  "mint",
  "peach",
  "slate",
] as const;

export type DealTone = (typeof DEAL_TONES)[number];

export type DealText = {
  title: string;
  save: string;
  points: string[];
  /** 공유 그림(/og?deal=)용 짧은 글: big=한 줄 핵심(크게), small=기한 등 한 줄 */
  og?: { big: string; small: string };
};

export type Deal = {
  id: string;
  start: string;
  end?: string;
  /** 지역 라벨. 필터 칩은 서울·부산만, 다른 지역은 "전체"에서 보인다 */
  region: "all" | "seoul" | "busan" | "gyeongju" | "andong" | "jeju" | "gangwon";
  /** 카드 배경 파스텔 톤 (인접 카드와 겹치지 않게 배정) */
  tone: DealTone;
  /** 카드 상단 대표 이미지 경로 (`/deals/{id}.jpg`, 3:2 비율 720×480 권장) */
  image: string;
  /** 실제 공식 이미지 여부. 공식 페이지에 이미지가 없을 때만 "ai-fallback" 허용 */
  imageSourceType: DealImageSourceType;
  /** 카드 이미지 우하단 출처 표기 (공식 사진/배너 출처 또는 AI 대체 표기) */
  imageCredit: Partial<Record<DealLocale, string>>;
  /** 실제 행사 내용이 있는 공식 페이지 링크 (언어별 공식 페이지 우선) */
  officialUrl: string | Partial<Record<DealLocale, string>>;
  /** 기간 날씨로 이어 줄 장소 (외국어 장소 페이지 slug) */
  weather?: string;
  /** 날씨 링크가 열 날짜. 기간은 길지만 볼거리가 특정한 날에 있을 때만 적는다 (제야 행사 = 12/31~1/1). 없으면 start~end로 정한다 */
  weatherDays?: [from: string, to: string];
  /** 공유 그림 오른쪽 그림 (src/app/api/og/dealArt.ts) */
  art?: "xmas" | "plane";
  /** 공유 그림 오른쪽 사진의 출처 (사진은 src/app/api/og/dealPhotos.ts, 있으면 art 대신) */
  photoCredit?: string;
  source: { name: string; url: string; date?: string };
  checked: string;
  /** 언어별 글. 없는 언어 페이지엔 안 보임(예: 일본 출발 노선 세일은 ja만) */
  text: Partial<Record<DealLocale, DealText>>;
};

export function resolveOfficialUrl(d: Deal, locale: DealLocale): string {
  if (typeof d.officialUrl === "string") return d.officialUrl;
  // 영어 공식 페이지가 따로 없으면 번체 → 일본어 페이지 순
  return d.officialUrl[locale] ?? (locale === "en" ? d.officialUrl.zh : undefined) ?? d.officialUrl.ja ?? d.officialUrl.zh ?? d.source.url;
}

/** 출처 이름(데이터엔 일본어로 적음)의 중국어·영어 이름 */
const SOURCE_NAMES: Record<string, { zh: string; en: string }> = {
  "VISITKOREA（韓国観光公社）": { zh: "VISITKOREA（韓國觀光公社）", en: "VISITKOREA (Korea Tourism Organization)" },
  "法務部（K-ETA公式サイトのお知らせ）": { zh: "法務部（K-ETA官網公告）", en: "Ministry of Justice (K-ETA official notice)" },
  "LCCjp（エアプサン発表）": { zh: "LCCjp（釜山航空公告）", en: "LCCjp (Air Busan announcement)" },
  "LCCjp（ジンエアー発表）": { zh: "LCCjp（真航空公告）", en: "LCCjp (Jin Air announcement)" },
  "釜山広域市・水営区（広安里Mドローンショー公式）": { zh: "釜山廣域市・水營區（廣安里M無人機秀官方）", en: "Busan City & Suyeong-gu (Gwangalli M Drone Show official)" },
  釜山広域市: { zh: "釜山廣域市", en: "Busan Metropolitan City" },
  "釜山広域市・スペシャルタイムス": { zh: "釜山廣域市・Special Times", en: "Busan City & Special Times" },
  "慶州市 観光サイト": { zh: "慶州市觀光網站", en: "Gyeongju City tourism site" },
  "ソウル市（漢江公園・メディアハブ）": { zh: "首爾市（漢江公園・Media Hub）", en: "Seoul City (Hangang Parks & Media Hub)" },
  ソウル市: { zh: "首爾市", en: "Seoul Metropolitan Government" },
  "スペシャルタイムス（主催：京郷新聞）": { zh: "Special Times（主辦：京鄉新聞）", en: "Special Times (organizer: Kyunghyang Shinmun)" },
  "セブンイレブン（聯合ニュース）": { zh: "7-ELEVEN（韓聯社）", en: "7-Eleven (Yonhap News)" },
  "京郷新聞・聯合ニュース（主催：ソウル中区）": { zh: "京鄉新聞・韓聯社（主辦：首爾中區）", en: "Kyunghyang Shinmun & Yonhap (host: Jung-gu, Seoul)" },
  "国民日報・MTN（華川郡発表）": { zh: "國民日報・MTN（華川郡公布）", en: "Kukmin Ilbo & MTN (Hwacheon County)" },
  "聯合ニュース（ロッテ物産・ソウル松坡区発表）": { zh: "韓聯社（樂天物產・首爾松坡區公布）", en: "Yonhap (Lotte Corporation & Songpa-gu)" },
  "ファイナンシャルニュース・ニュースワイヤー（各社発表）": { zh: "Financial News・Newswire（各業者公布）", en: "Financial News & Newswire (operator announcements)" },
  "ファイナンシャルニュース・ニューシス（釜山市発表）": { zh: "Financial News・Newsis（釜山市公布）", en: "Financial News & Newsis (Busan City)" },
  "ヘラルド経済・亜州経済（太白市発表）": { zh: "Herald經濟・亞洲經濟（太白市公布）", en: "Herald Business & Aju News (Taebaek City)" },
  "京郷新聞・ニューシス（国家遺産庁発表）": { zh: "京鄉新聞・Newsis（國家遺產廳公布）", en: "Kyunghyang Shinmun & Newsis (Korea Heritage Service)" },
  "ウィキツリー・ニュース1（ダイソー発表）": { zh: "Wikitree・News1（大創公布）", en: "Wikitree & News1 (Daiso announcement)" },
  "アジア経済（済州観光公社・西帰浦市発表）": { zh: "亞洲經濟（濟州觀光公社・西歸浦市公布）", en: "Asia Economy (Jeju Tourism Organization & Seogwipo City)" },
  "世界日報（写真：韓国観光公社）": { zh: "世界日報（照片：韓國觀光公社）", en: "Segye Ilbo (photos: Korea Tourism Organization)" },
};

export function sourceName(d: Deal, locale: DealLocale): string {
  return locale === "ja" ? d.source.name : (SOURCE_NAMES[d.source.name]?.[locale] ?? d.source.name);
}

export const DEALS: Deal[] = [
  {
    id: "korea-grand-sale-2027",
    photoCredit: "写真：韓国訪問委員会",
    start: "2026-12-23",
    end: "2027-02-13",
    region: "all",
    tone: "apricot",
    image: "/deals/korea-grand-sale-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：韓国訪問委員会", zh: "官方照片：韓國訪問委員會", en: "Official photo: Visit Korea Committee" },
    officialUrl: {
      ja: "https://jp.koreagrandsale.co.kr/",
      zh: "https://tw.koreagrandsale.co.kr/",
      en: "https://en.koreagrandsale.co.kr/",
    },
    weather: "seoul",
    source: { name: "VISITKOREA（韓国観光公社）", url: "https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=61248", date: "2026-12-21" },
    checked: "2026-12-22",
    text: {
      ja: {
        title: "コリアグランドセール 2027",
        save: "航空・ホテル・買い物・体験の割引がまとめて出る冬のセール",
        og: { big: "明洞の特典センター 12/23〜", small: "毎日11〜20時・入場無料　クーポンブック・レシート特典" },
        points: [
          "期間：2026/12/23〜2027/2/13（53日間）",
          "対象：韓国を訪れる外国人旅行者",
          "明洞ウェルカムセンター：ヌーンスクエア1階ロビー（明洞キル14）、毎日11〜20時、入場無料",
          "センターでは限定クーポンブック・記念品、近くのお店のレシートで参加できる特典、ラッキードローを用意",
          "今回のテーマは「韓国グルメ」。江原・慶南などには移動式ウェルカムセンターも回る予定（日程は地域ごと）",
          "航空・旅行サイト・人気ブランドの割引は企画ごとに期間が違うので、公式サイトで確認を",
        ],
      },
      zh: {
        title: "韓國購物觀光節（Korea Grand Sale）2027",
        save: "機票、住宿、購物、體驗優惠一次推出的冬季活動",
        og: { big: "明洞優惠中心 12/23起", small: "每天11～20點・免費入場　優惠券手冊・收據回饋" },
        points: [
          "期間：2026/12/23～2027/2/13（共53天）",
          "對象：訪韓外國旅客",
          "明洞歡迎中心：Noon Square 1樓大廳（明洞街14），每天11～20點，免費入場",
          "中心提供限定優惠券手冊與紀念品、憑附近店家收據參加的回饋活動、幸運抽獎",
          "本屆主題是「韓國美食」。江原、慶南等地也會有移動式歡迎中心（各地日期不同）",
          "機票、旅遊網站、人氣品牌折扣各有不同期間，請以官網為準",
        ],
      },
      en: {
        title: "Korea Grand Sale 2027",
        save: "Winter sale with discounts on flights, hotels, shopping and experiences",
        og: { big: "Myeong-dong benefit center from 12/23", small: "11:00–20:00 daily · free entry · coupon book & receipt rewards" },
        points: [
          "Dates: Dec 23, 2026 – Feb 13, 2027 (53 days)",
          "For: foreign travelers visiting Korea",
          "Myeong-dong Welcome Center: Noon Square 1F lobby (14 Myeongdong-gil), 11:00–20:00 daily, free entry",
          "Limited coupon books, souvenirs, rewards for receipts from nearby shops, and a lucky draw at the center",
          "This year's theme is Korean food. Pop-up welcome centers will also tour Gangwon, Gyeongnam and other regions (dates vary)",
          "Airline, travel site and brand discounts each run on their own dates, so check the official site",
        ],
      },
    },
  },
  {
    id: "busan-welcome-center-2027",
    photoCredit: "画像：釜山市",
    art: "plane",
    start: "2026-12-23",
    end: "2027-02-13",
    region: "busan",
    tone: "mint",
    image: "/deals/busan-welcome-center-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式画像：釜山市（コリアグランドセール）", zh: "官方圖片：釜山市（韓國購物觀光節）", en: "Official image: Busan City (Korea Grand Sale)" },
    officialUrl: "https://www.koreatimes.co.kr/lifestyle/people-events/20261224/busan-rolls-out-welcome-center-to-draw-winter-tourists-during-korea-grand-sale",
    weather: "busan",
    source: { name: "ファイナンシャルニュース・ニューシス（釜山市発表）", url: "https://www.fnnews.com/news/202612240938090539", date: "2026-12-24" },
    checked: "2026-12-28",
    text: {
      ja: {
        title: "釜山ウェルカムセンター（南浦）",
        save: "南浦・光復路に外国人向けセンター。12/28〜31は西面にも臨時ブース",
        og: { big: "旅行案内と記念品・特典", small: "南浦・光復路　12/28〜31は西面にも臨時ブース" },
        points: [
          "コリアグランドセール（〜2027/2/13）のウェルカムセンターが、ソウル以外で初めて釜山・中区の光復路（クァンボンノ）噴水広場に。最寄りは南浦（ナンポ）駅",
          "多言語の観光案内と観光マップ。体験イベントに参加すると、釜山のキャラクター「ブギ」のぬいぐるみなどの記念品",
          "12/28〜31は西面（ソミョン）地下街・中央モール2番出口近くに移動式ブース（多言語案内・AIの観光おすすめ）",
          "〜1/11：NAVERプレイス「コリアグランドセール企画展」で釜山のお店3か所を保存して見せると、Visit Busan Pass BIG3券を先着100名に",
          "1/12〜2/13：企画展から予約して来店し2万ウォン以上払うと4,000ウォン引き（参加は飲食店など150か所あまり）",
          "運営時間は発表されていません。光復路の冬の光ツリー祭り（〜1/31）と一緒に寄るのがおすすめです",
        ],
      },
      zh: {
        title: "釜山歡迎中心（南浦）",
        save: "南浦・光復路設有外國旅客中心，12/28～31西面也有臨時攤位",
        og: { big: "旅遊諮詢與紀念品・優惠", small: "南浦・光復路　12/28～31西面也有臨時攤位" },
        points: [
          "韓國購物觀光節（到2027/2/13）的歡迎中心首次在首爾以外開設，位於釜山中區光復路噴水廣場，最近的是南浦站",
          "提供多語觀光諮詢和地圖，參加體驗活動可拿到釜山吉祥物「Boogi」玩偶等紀念品",
          "12/28～31在西面地下街中央購物中心2號出口附近有移動式攤位（多語諮詢・AI觀光推薦）",
          "到1/11：在NAVER Place「韓國購物觀光節企劃展」收藏3家釜山店家並出示，先到的100人可拿Visit Busan Pass BIG3券",
          "1/12～2/13：透過企劃展預約並到店消費滿2萬韓元，現折4,000韓元（約150家餐廳等參加）",
          "營業時間未公布。可以和光復路冬季光之樹節（到1/31）一起逛",
        ],
      },
      en: {
        title: "Busan Welcome Center (Nampo)",
        save: "A visitor center on Gwangbok-ro in Nampo, plus a pop-up in Seomyeon Dec 28–31",
        og: { big: "Travel help, souvenirs & perks", small: "Gwangbok-ro, Nampo · pop-up in Seomyeon Dec 28–31" },
        points: [
          "The Korea Grand Sale (through Feb 13, 2027) opened its first welcome center outside Seoul at Gwangbok-ro Fountain Square in Jung-gu, Busan, near Nampo Station",
          "Multilingual tourist info and maps. Join a hands-on event to get souvenirs such as a plush of Busan's character Boogi",
          "Dec 28–31: pop-up booth near Exit 2 of the Seomyeon Underground Shopping Center Central Mall (multilingual help, AI travel tips)",
          "Until Jan 11: save 3 Busan places in the Korea Grand Sale campaign on Naver Place and show staff to get a Visit Busan Pass BIG3 (first 100 people)",
          "Jan 12 – Feb 13: book through the campaign and spend ₩20,000+ to get ₩4,000 off (150+ restaurants and shops)",
          "Hours haven't been announced. Pair it with the Gwangbok-ro Winter Light Tree Festival (until Jan 31)",
        ],
      },
    },
  },
  {
    id: "oliveyoung-grand-sale-2027",
    photoCredit: "写真：CJオリーブヤング",
    start: "2026-12-23",
    end: "2027-02-13",
    region: "all",
    tone: "lavender",
    image: "/deals/oliveyoung-grand-sale-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：CJオリーブヤング", zh: "照片：CJ Olive Young" },
    officialUrl: {
      ja: "https://jp.koreagrandsale.co.kr/",
      zh: "https://tw.koreagrandsale.co.kr/",
    },
    weather: "seoul",
    source: { name: "イートゥデイ・ファイナンシャルニュース（コリアグランドセール開幕）", url: "https://www.etoday.co.kr/news/view/2664557", date: "2026-12-23" },
    checked: "2026-12-25",
    text: {
      ja: {
        title: "オリーブヤング 割引クーポン",
        save: "外国人旅行者向け5%割引クーポン（最大2万ウォン）、今回は全国の店舗で",
        og: { big: "オリーブヤング 5%オフ", small: "〜2/13　最大2万ウォン引き　今回は全国の店舗で使える" },
        points: [
          "期間：2026/12/23〜2027/2/13（コリアグランドセール期間中）",
          "内容：一定額以上の買い物で5%オフ、割引は最大2万ウォン。最低購入額は報道で1万ウォン・10万ウォンと分かれているので、クーポンの表示を確認",
          "クーポンは明洞のウェルカムセンター（ヌーンスクエア1階、毎日11〜20時）などで配布。数に限りあり（約3万5千枚）",
          "去年はソウル・釜山の457店だけでしたが、今回は全国の店舗で使えます",
          "免税（税金還付）と一緒に使えるかは店頭でご確認を",
        ],
      },
      zh: {
        title: "Olive Young 95折（韓國購物觀光節）",
        save: "外國旅客專屬95折優惠券（最多折2萬韓元），這次全國門市都能用",
        og: { big: "Olive Young 95折", small: "到2/13　最多折2萬韓元　這次全國門市都能用" },
        points: [
          "期間：2026/12/23～2027/2/13（韓國購物觀光節期間）",
          "內容：消費滿一定金額打95折，最多折2萬韓元。最低消費金額報導有1萬、10萬韓元兩種說法，請以優惠券上的說明為準",
          "優惠券在明洞歡迎中心（Noon Square 1樓，每天11～20點）等地發放，數量有限（約3萬5千張）",
          "去年只限首爾、釜山457家門市，這次全國門市都能使用",
          "能否和退稅一起使用，請在店內確認",
        ],
      },
    },
  },
  {
    id: "seoul-city-hall-sky-deck-2027",
    photoCredit: "写真：ソウル市",
    start: "2026-12-11",
    end: "2027-02-09",
    region: "seoul",
    tone: "sky",
    image: "/deals/seoul-city-hall-sky-deck-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：ソウル市", zh: "官方照片：首爾市", en: "Official photo: Seoul Metropolitan Government" },
    officialUrl: "https://mediahub.seoul.go.kr/archives/2020376",
    weather: "seoul",
    source: { name: "ソウル市", url: "https://mediahub.seoul.go.kr/archives/2020376", date: "2026-12-18" },
    checked: "2027-01-01",
    text: {
      ja: {
        title: "ソウル市庁 空の展望台（無料）",
        save: "徳寿宮と光化門を見下ろす夜景スポット、予約なし・無料",
        og: { big: "市庁の展望台 夜景が無料", small: "〜2/9 毎日夜まで開放　予約不要" },
        points: [
          "期間：2026/12/11〜2027/2/9、毎日夜まで開放。ソウル市庁 本館西側の8・9階、入場無料・予約不要",
          "時間：月〜木 7:30〜21:00、金・土 9:00〜22:00、日 10:00〜21:00",
          "1階の「하늘광장（空の広場）」専用エレベーターで9階へ。カフェの横から展望台に入ります",
          "ガラス越しに徳寿宮・光化門・世宗大路が一望できます。夕焼けの時間から夜景に変わるころがおすすめ",
          "降りたらソウル広場のスケートリンクや、夜11時まで照明がともる市庁舎・ソウル図書館も。地下鉄1・2号線 市庁駅からすぐ",
        ],
      },
      zh: {
        title: "首爾市廳 天空展望台（免費）",
        save: "俯瞰德壽宮、光化門的夜景景點，免預約、免費",
        og: { big: "市廳展望台 免費看夜景", small: "到2/9 每天開到晚上　免預約" },
        points: [
          "期間：2026/12/11～2027/2/9，每天開到晚上。首爾市廳本館西側8、9樓，免費、免預約",
          "時間：週一～四 7:30～21:00，週五、六 9:00～22:00，週日 10:00～21:00",
          "從1樓「하늘광장（天空廣場）」專用電梯上9樓，從咖啡廳旁邊進入展望台",
          "隔著玻璃可以一覽德壽宮、光化門和世宗大路，推薦夕陽轉成夜景的時段",
          "下樓後還能逛首爾廣場溜冰場，以及亮燈到晚上11點的市廳和首爾圖書館。地鐵1、2號線市廳站就到",
        ],
      },
      en: {
        title: "Seoul City Hall Sky Deck (free)",
        save: "A free night-view spot over Deoksugung and Gwanghwamun, no booking needed",
        og: { big: "Free night views at City Hall", small: "Until 2/9 · open late daily · no booking" },
        points: [
          "Dates: Dec 11, 2026 – Feb 9, 2027, open into the evening every day. Floors 8–9, west side of the Seoul City Hall main building. Free, no booking",
          "Hours: Mon–Thu 7:30–21:00, Fri–Sat 9:00–22:00, Sun 10:00–21:00",
          "Take the dedicated '하늘광장' (Sky Plaza) elevator on the 1st floor to the 9th floor; the deck entrance is next to the café",
          "Floor-to-ceiling windows look over Deoksugung, Gwanghwamun and Sejong-daero. Go around sunset to watch the city light up",
          "Afterwards, try the Seoul Plaza skating rink, or see City Hall and Seoul Library lit until 23:00. Right by City Hall Station (Lines 1 & 2)",
        ],
      },
    },
  },
  {
    id: "taebaek-snow-festival-2027",
    photoCredit: "画像：太白市",
    start: "2027-01-30",
    end: "2027-02-09",
    region: "gangwon",
    tone: "sage",
    image: "/deals/taebaek-snow-festival-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式ポスター：太白市・太白市文化財団", zh: "官方海報：太白市・太白市文化財團", en: "Official poster: Taebaek City & Taebaek Cultural Foundation" },
    officialUrl: "https://biz.heraldcorp.com/article/10979831",
    weather: "high1",
    source: { name: "ヘラルド経済・亜州経済（太白市発表）", url: "https://biz.heraldcorp.com/article/10979830", date: "2026-12-24" },
    checked: "2027-01-01",
    text: {
      ja: {
        title: "太白山 雪祭り 2027（江原）",
        save: "大きな雪像とソリ・ワカサギ釣り。旧正月の連休も開催",
        og: { big: "太白山の雪祭り 1/30〜", small: "2/9まで　雪像・ソリ・ワカサギ釣り" },
        points: [
          "期間：2027/1/30（土）〜2/9（火）の11日間、江原道・太白（テベク）山国立公園一帯。第34回",
          "目玉は大型の雪像展示。ソリやワカサギ釣りなど、家族で楽しめる体験も",
          "旧正月（ソルラル）の連休と重なるので、連休に韓国へ行く方の候補にも",
          "1/22〜30は全国の大学生による雪像コンテスト（タンゴル探訪支援センター駐車場）。1/30 9:00からは雪花登山大会",
          "天気は近くのハイワンリゾートを表示。1月末〜2月初めは一年でいちばん寒い時期で、山あいはかなり冷えます。近くなったら予報を確認して防寒を",
          "入場料・交通の詳細は公式発表（韓国語）を確認してください",
        ],
      },
      zh: {
        title: "太白山雪祭 2027（江原）",
        save: "大型雪雕、雪橇和冰釣西太公魚，春節連假也有開",
        og: { big: "太白山雪祭 1/30起", small: "到2/9　雪雕、雪橇、冰釣" },
        points: [
          "期間：2027/1/30（六）～2/9（二）共11天，江原道太白山國家公園一帶，第34屆",
          "主打大型雪雕展，還有雪橇、冰釣西太公魚等適合全家的體驗",
          "和韓國春節（설날）連假重疊，連假去韓國的朋友可以列入候選",
          "1/22～30有全國大學生雪雕比賽（堂谷探訪支援中心停車場），1/30 9:00起雪花登山大會",
          "天氣顯示附近的High1度假村。1月底～2月初是一年最冷的時候，山區非常冷，出發前請確認預報做好保暖",
          "門票、交通細節請確認官方公告（韓文）",
        ],
      },
      en: {
        title: "Taebaeksan Snow Festival 2027 (Gangwon)",
        save: "Giant snow sculptures, sledding and smelt ice fishing, over the Lunar New Year holiday",
        og: { big: "Taebaeksan Snow Festival from 1/30", small: "Until 2/9 · snow sculptures, sleds, ice fishing" },
        points: [
          "Dates: Sat Jan 30 – Tue Feb 9, 2027 (11 days) around Taebaeksan National Park, Taebaek, Gangwon. The 34th edition",
          "The highlight is a large snow sculpture exhibition, plus family activities like sledding and smelt ice fishing",
          "It overlaps the Lunar New Year (Seollal) holiday, worth a look if you'll be in Korea then",
          "Jan 22–30: a national university snow sculpture contest (Dangol visitor center parking lot). Jan 30 from 9:00: a snow-flower hiking event",
          "Weather shown is for nearby High1 Resort. Late January to early February is the coldest time of year in the mountains, so check the forecast closer to the date",
          "Check admission and transport details in the official announcement (Korean)",
        ],
      },
    },
  },
  {
    id: "palace-online-ticket-2027",
    photoCredit: "写真：韓国観光公社",
    start: "2027-01-01",
    region: "seoul",
    tone: "rose",
    image: "/deals/palace-online-ticket-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：韓国観光公社", zh: "官方照片：韓國觀光公社", en: "Official photo: Korea Tourism Organization" },
    officialUrl: "https://ticket.khs.go.kr/",
    weather: "seoul",
    source: { name: "京郷新聞・ニューシス（国家遺産庁発表）", url: "https://www.khan.co.kr/article/202612281024001", date: "2026-12-28" },
    checked: "2026-12-31",
    text: {
      ja: {
        title: "古宮チケットのネット予約 1/1〜",
        save: "景福宮などのチケットを日付指定で事前購入、QRコードでそのまま入場",
        og: { big: "古宮はQRで入場 1/1〜", small: "景福宮など　日付指定でネット予約　日本語対応" },
        points: [
          "2027/1/1から、景福宮・徳寿宮・昌慶宮など古宮と朝鮮王陵のチケットを専用サイト ticket.khs.go.kr で日付を選んで予約できます",
          "予約したモバイルチケットのQRコードで、窓口に並ばず入場できます。これまでネット予約は昌徳宮の後苑特別観覧だけでした",
          "案内は日本語・中国語・英語に加え、アラビア語・フランス語・ロシア語・スペイン語の7言語",
          "窓口や券売機では現金・クレジットカードのほか、NAVER Pay・カカオペイも使えます",
          "観覧料の値上げは見送り。景福宮・昌徳宮は今のところ大人3,000ウォンのまま（値上げ幅・時期は未定）",
          "景福宮は火曜休み。1/1のソウルは朝マイナス12℃前後の予報なので、石畳の広い宮殿は防寒をしっかり",
        ],
      },
      zh: {
        title: "古宮門票網路預約 1/1起",
        save: "景福宮等門票可指定日期事先購買，用QR碼直接入場",
        og: { big: "古宮用QR碼入場 1/1起", small: "景福宮等　指定日期網路預約　支援中文" },
        points: [
          "2027/1/1起，景福宮、德壽宮、昌慶宮等古宮與朝鮮王陵門票，可在專用網站 ticket.khs.go.kr 選日期預約",
          "用預約的手機門票QR碼入場，不用在售票處排隊。過去只有昌德宮後苑特別參觀能線上預約",
          "介面支援中文、日文、英文，加上阿拉伯文、法文、俄文、西班牙文共7種語言",
          "售票處和售票機除了現金、信用卡，也能用NAVER Pay、Kakao Pay",
          "門票漲價暫緩，景福宮、昌德宮目前成人仍是3,000韓元（漲幅與時間未定）",
          "景福宮週二休館。1/1首爾早上預報約零下12℃，寬廣的石板宮殿請做好保暖",
        ],
      },
      en: {
        title: "Online palace tickets from 1/1",
        save: "Book Gyeongbokgung and other palace tickets by date and walk in with a QR code",
        og: { big: "Palace entry by QR from 1/1", small: "Gyeongbokgung & more · book by date online · multilingual" },
        points: [
          "From Jan 1, 2027, tickets for palaces such as Gyeongbokgung, Deoksugung and Changgyeonggung, and the Joseon royal tombs, can be booked by date at ticket.khs.go.kr",
          "Show the QR code on your mobile ticket to enter without queuing at the booth. Until now only the Changdeokgung Secret Garden tour was bookable online",
          "The site covers English, Japanese and Chinese, plus Arabic, French, Russian and Spanish: 7 languages",
          "Booths and machines take cash and credit cards, and now NAVER Pay and Kakao Pay too",
          "The planned fee increase is on hold. Gyeongbokgung and Changdeokgung stay at ₩3,000 for adults for now (timing and amount undecided)",
          "Gyeongbokgung is closed on Tuesdays. Seoul is forecast around -12°C on the morning of Jan 1, so dress warmly for the wide stone courtyards",
        ],
      },
    },
  },
  {
    id: "daiso-sheep-series-2027",
    photoCredit: "写真：ダイソー",
    start: "2026-12-28",
    region: "all",
    tone: "butter",
    image: "/deals/daiso-sheep-series-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：ダイソー（アソン・ダイソー）", zh: "官方照片：大創（Asung Daiso）", en: "Official photo: Daiso (Asung Daiso)" },
    officialUrl: "https://www.daisomall.co.kr/",
    weather: "seoul",
    source: { name: "ウィキツリー・ニュース1（ダイソー発表）", url: "https://www.wikitree.co.kr/articles/1186931", date: "2026-12-28" },
    checked: "2026-12-31",
    text: {
      ja: {
        title: "韓国ダイソー 新年の羊シリーズ",
        save: "2027年の干支「羊」の開運グッズ約40種、1,000〜5,000ウォン",
        og: { big: "羊グッズ 1,000ウォン〜", small: "2027年の干支　開運カード・ステッカーなど約40種" },
        points: [
          "韓国ダイソーが2027年の干支「赤い羊」にちなんだ「新年の羊シリーズ」約40種を12/28に発売。価格は1,000〜5,000ウォン",
          "開運カード30枚セット・開運ステッカー各1,000ウォン、羊のぬいぐるみモニターかけ2,000ウォン、羊の磁石人形3,000ウォン",
          "羊の形のルームシューズ・お守り柄のバスマット・低反発クッションは各5,000ウォン。キーホルダーやポーチは1,000ウォンから",
          "入荷日は店舗によって違います。ダイソーモールで商品名を検索し「매장 상품 찾기（店舗在庫検索）」で在庫を確認できます",
          "ルームシューズは250mmまで。足が大きい方はサイズに気をつけて",
        ],
      },
      zh: {
        title: "韓國大創 新年綿羊系列",
        save: "2027年生肖「羊」開運小物約40種，1,000～5,000韓元",
        og: { big: "大創綿羊小物 1,000韓元起", small: "2027年生肖　開運卡、貼紙等約40種" },
        points: [
          "韓國大創以2027年生肖「紅羊」推出「新年綿羊系列」約40種，12/28上市，價格1,000～5,000韓元",
          "開運卡30張組、開運貼紙各1,000韓元，綿羊玩偶螢幕掛飾2,000韓元，綿羊磁鐵玩偶3,000韓元",
          "綿羊造型室內拖鞋、護身符圖案腳踏墊、記憶棉坐墊各5,000韓元，鑰匙圈和小包1,000韓元起",
          "各店到貨日不同，可在大創商城搜尋商品名，用「매장 상품 찾기（門市庫存查詢）」確認庫存",
          "室內拖鞋最大到250mm，腳比較大的朋友請注意尺寸",
        ],
      },
      en: {
        title: "Daiso Korea New Year Sheep Series",
        save: "About 40 lucky goods for 2027, the Year of the Sheep, ₩1,000–5,000",
        og: { big: "Daiso sheep goods from ₩1,000", small: "Year of the Sheep 2027 · lucky cards, stickers & ~40 items" },
        points: [
          "Daiso Korea launched about 40 'New Year Sheep' items for 2027, the Year of the Red Sheep, on Dec 28. Prices ₩1,000–5,000",
          "Lucky-habit cards (30) and stickers ₩1,000 each, a sheep plush monitor hanger ₩2,000, a magnetic sheep doll ₩3,000",
          "Sheep slippers, a lucky-charm bath mat and a memory-foam cushion are ₩5,000 each. Keyrings and pouches from ₩1,000",
          "Arrival dates vary by store. Search the item on Daiso Mall and use '매장 상품 찾기' (store stock search) to check stock",
          "The slippers fit up to 250 mm, so check the size if you have larger feet",
        ],
      },
    },
  },
  {
    id: "seogwipo-penguin-swim-2027",
    photoCredit: "写真：済州観光公社",
    start: "2026-12-30",
    end: "2027-01-01",
    region: "jeju",
    tone: "peach",
    image: "/deals/seogwipo-penguin-swim-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：済州観光公社", zh: "官方照片：濟州觀光公社", en: "Official photo: Jeju Tourism Organization" },
    officialUrl: "https://view.asiae.co.kr/en/article/2026122510053178064",
    weather: "jungmun-beach",
    weatherDays: ["2026-12-31", "2027-01-01"],
    source: { name: "アジア経済（済州観光公社・西帰浦市発表）", url: "https://view.asiae.co.kr/article/2026122510053178064", date: "2026-12-25" },
    checked: "2026-12-30",
    text: {
      ja: {
        title: "西帰浦ペンギン水泳大会（済州）",
        save: "元日の冬の海に飛び込む名物大会。見物は無料",
        og: { big: "元日の海に飛び込む 見物無料", small: "1/1（金）中文・穡達ビーチ　入水12:40〜" },
        points: [
          "日時：2027/1/1（金）9:30〜13:30、済州・西帰浦（ソギポ）の中文穡達（チュンムン・セクタル）ビーチ。第28回",
          "海に入るのは12:40〜13:30。事前申し込みは締め切り済みで、当日枠は空きや欠席が出たときだけ",
          "付帯イベントは参加・見物とも無料。中文観光団地のホテルからも近いので、元日の散歩がてら立ち寄れます",
          "1/1は雪まじりで風が強い予報。海辺はかなり冷えるので、見物も防寒をしっかり",
          "屋外行事は天候で変更になることがあります。お出かけ前に最新情報の確認を",
        ],
      },
      zh: {
        title: "西歸浦冬季海洋企鵝游泳大賽（濟州）",
        save: "元旦跳進冬天大海的人氣活動，免費觀賞",
        og: { big: "元旦跳進冬季大海 免費看", small: "1/1（五）中文穡達海灘　12:40下水" },
        points: [
          "時間：2027/1/1（五）9:30～13:30，濟州西歸浦中文穡達海灘，第28屆",
          "下水時間12:40～13:30。事先報名已截止，現場名額只在有空位或缺席時開放",
          "周邊活動參加、觀賞都免費。離中文觀光園區的飯店很近，元旦散步時可以順路去看",
          "1/1預報雨雪夾雜、風很大，海邊非常冷，觀賞也請做好保暖",
          "戶外活動可能因天氣變更，出門前請確認最新消息",
        ],
      },
      en: {
        title: "Seogwipo Winter Sea Penguin Swim (Jeju)",
        save: "A New Year's Day plunge into the winter sea. Free to watch",
        og: { big: "New Year's sea plunge, free to watch", small: "Fri 1/1 · Jungmun Saekdal Beach · swim from 12:40" },
        points: [
          "When: Fri Jan 1, 2027, 9:30–13:30 at Jungmun Saekdal Beach, Seogwipo, Jeju. The 28th edition",
          "Swimming is 12:40–13:30. Advance registration is closed; on-site spots open only for vacancies and no-shows",
          "Side events are free to join or watch. It's close to the Jungmun resort hotels, an easy New Year's walk",
          "Jan 1 is forecast to be windy with sleet or snow. The beach gets very cold, so dress warmly even to watch",
          "Outdoor events can change with the weather. Check the latest news before you go",
        ],
      },
    },
  },
  {
    id: "busan-citizens-bell-2027",
    photoCredit: "画像：釜山広域市",
    start: "2026-12-30",
    end: "2026-12-31",
    region: "busan",
    tone: "periwinkle",
    image: "/deals/busan-citizens-bell-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式画像：釜山広域市・釜山祝祭組織委員会", zh: "官方圖片：釜山廣域市・釜山慶典組織委員會", en: "Official image: Busan City & Busan Festival Organization" },
    officialUrl: "https://festivalbusan.com/busanbell/",
    weather: "busan",
    weatherDays: ["2026-12-31", "2027-01-01"],
    source: { name: "釜山広域市", url: "https://www.busan.go.kr/eng/bsevents/1766347", date: "2026-12-23" },
    checked: "2026-12-30",
    text: {
      ja: {
        title: "釜山 市民の鐘 2027（龍頭山）",
        save: "南浦の龍頭山公園で年越しの鐘と花火、観覧無料",
        og: { big: "龍頭山公園で年越しの鐘", small: "12/31（木）23:00〜　0時に鐘と花火　無料" },
        points: [
          "日時：2026/12/31（木）23:00〜2027/1/1 0:30、釜山・中区の龍頭山（ヨンドゥサン）公園。主催は釜山市、観覧無料",
          "20:00から年越しコンサート、2027年の干支「羊」のフォトゾーンや体験ブースも",
          "23:55〜0:17に新年カウントダウン、鐘つき、市長のあいさつ、花火",
          "行き方：地下鉄1号線 南浦駅7番出口から歩いて約10分、右手のエスカレーターで公園へ",
          "人が多いと公園の入口が規制されることがあります。早めに着くと安心です",
          "夜の公園は冷えます。元日の朝は氷点下の予報なので、帰り道まで防寒を",
        ],
      },
      zh: {
        title: "釜山市民之鐘 跨年 2027（龍頭山公園）",
        save: "在南浦龍頭山公園聽跨年鐘聲、看煙火，免費觀賞",
        og: { big: "龍頭山公園跨年敲鐘", small: "12/31（四）23:00起　0點敲鐘和煙火　免費" },
        points: [
          "時間：2026/12/31（四）23:00～2027/1/1 0:30，釜山中區龍頭山公園，釜山市主辦，免費觀賞",
          "20:00起有跨年音樂會，還有2027年生肖「羊」拍照區和體驗攤位",
          "23:55～0:17新年倒數、敲鐘、市長致詞和煙火",
          "交通：地鐵1號線南浦站7號出口步行約10分鐘，從右手邊的手扶梯上公園",
          "人多時公園入口可能管制，早點到比較安心",
          "公園晚上很冷，元旦早上預報零度以下，回程也要做好保暖",
        ],
      },
      en: {
        title: "Busan Citizens' Bell New Year 2027 (Yongdusan Park)",
        save: "New Year's bell and fireworks at Yongdusan Park in Nampo, free",
        og: { big: "New Year's bell at Yongdusan Park", small: "Thu 12/31 from 23:00 · bell & fireworks at midnight · free" },
        points: [
          "When: Thu Dec 31, 2026, 23:00 – Jan 1, 2027, 0:30 at Yongdusan Park, Jung-gu, Busan. Hosted by Busan City, free",
          "Year-end concert from 20:00, plus Year of the Sheep photo zones and activity booths",
          "23:55–0:17: New Year countdown, bell-tolling, the mayor's address and fireworks",
          "Getting there: Nampo Station (Line 1) exit 7, about a 10-minute walk, then the escalator on your right up to the park",
          "Park entrances may be closed off if it gets crowded, so arrive early",
          "The park is cold at night and New Year's morning is forecast below freezing, so stay bundled up on the way home",
        ],
      },
    },
  },
  {
    id: "seoul-light-gwanghwamun-2027",
    photoCredit: "画像：ソウル市",
    art: "xmas",
    start: "2026-12-11",
    end: "2027-01-10",
    region: "seoul",
    tone: "sky",
    image: "/deals/seoul-light-gwanghwamun-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式画像：ソウル市", zh: "官方圖片：首爾市", en: "Official image: Seoul Metropolitan Government" },
    officialUrl: "https://mediahub.seoul.go.kr/archives/2020235",
    weather: "seoul",
    source: { name: "ソウル市", url: "https://mediahub.seoul.go.kr/archives/2020235", date: "2026-12-03" },
    checked: "2026-12-29",
    text: {
      ja: {
        title: "ソウルライト光化門 2026",
        save: "光化門の門と屋根に映すメディアアート、観覧無料",
        og: { big: "光化門のメディアアート 無料", small: "毎晩18時から30分ごと　〜1/3" },
        points: [
          "期間：2026/12/11〜2027/1/10、光化門と光化門広場一帯。観覧無料",
          "光化門のメディアファサード（作品6点）は1/3まで。毎日18:00から30分ごとに1日10回、最終回は22:30",
          "世宗大王像の北側から光化門まで、長さ30mの光のトンネルなど4つの光のオブジェ。2027年の干支「羊」のフォトゾーンも",
          "地下鉄光化門駅9番出口のヘチマダンでは、QRコードで新年の願いを大型画面に映せます",
          "12/31は広場北側の野外ステージで22:45〜翌0:30に新年カウントダウン。0時のあとはQWERのステージ",
          "屋外なので夜はかなり冷えます。会場には寒さをしのぐシェルターがあります",
        ],
      },
      zh: {
        title: "首爾之光 光化門 2026",
        save: "投影在光化門城門與屋頂的媒體藝術，免費觀賞",
        og: { big: "光化門媒體藝術 免費", small: "每晚18點起每30分鐘一場　到1/3" },
        points: [
          "期間：2026/12/11～2027/1/10，光化門與光化門廣場一帶，免費觀賞",
          "光化門媒體立面（6件作品）到1/3。每天18:00起每30分鐘一場，一天10場，最後一場22:30",
          "從世宗大王像北側到光化門，有30m長的光之隧道等4座燈光裝置，還有2027年生肖「羊」的拍照區",
          "地鐵光化門站9號出口的獬豸廣場，可用QR碼把新年願望投到大螢幕上",
          "12/31在廣場北側戶外舞台22:45～隔天0:30舉行跨年倒數，0點後由QWER帶來新年第一場演出",
          "戶外晚上很冷，現場設有禦寒休息區",
        ],
      },
      en: {
        title: "Seoul Light Gwanghwamun 2026",
        save: "Free media art projected onto the gate and roof of Gwanghwamun",
        og: { big: "Free media art at Gwanghwamun", small: "Every 30 min from 18:00 · until 1/3" },
        points: [
          "Dates: Dec 11, 2026 – Jan 10, 2027, around Gwanghwamun Gate and Gwanghwamun Square. Free",
          "The media facade (6 works) runs until Jan 3: every 30 minutes from 18:00, 10 shows a day, last show at 22:30",
          "Four light installations from the King Sejong statue to the gate, including a 30 m light tunnel and a photo zone for 2027, the Year of the Sheep",
          "At Haechi Madang by Gwanghwamun Station exit 9, you can put your New Year wish on a big screen with a QR code",
          "On Dec 31, a New Year countdown runs 22:45–0:30 on the outdoor stage at the north end of the square, with QWER performing after midnight",
          "It's outdoors and cold at night. There's a warming shelter on site",
        ],
      },
    },
  },
  {
    id: "pyeongchang-trout-festival-2027",
    photoCredit: "写真：韓国観光公社",
    art: "xmas",
    start: "2027-01-01",
    end: "2027-01-31",
    region: "gangwon",
    tone: "sage",
    image: "/deals/pyeongchang-trout-festival-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：韓国観光公社", zh: "官方照片：韓國觀光公社", en: "Official photo: Korea Tourism Organization" },
    officialUrl: "https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=97309",
    weather: "yongpyong",
    source: { name: "世界日報（写真：韓国観光公社）", url: "https://www.segye.com/newsView/20261128503335", date: "2026-11-28" },
    checked: "2026-12-29",
    text: {
      ja: {
        title: "平昌マス祭り 2027（江原）",
        save: "元日から1か月、凍った川でマスの氷上釣りと手づかみ",
        og: { big: "凍った川でマス釣り 1/1〜", small: "平昌・珍富　1/31まで　未就学児は無料" },
        points: [
          "期間：2027/1/1〜1/31、江原道・平昌（ピョンチャン）郡珍富（チンブ）面の五台川一帯。9:00〜17:00（最終日は14:00まで）",
          "氷上釣り・室内釣り・マスの手づかみ・遊具は当日現地でチケット購入。テント釣りだけオンライン予約制です",
          "釣ったマスは1人2匹まで持ち帰れます。会場で刺身や塩焼きにしてもらえる食堂エリアも",
          "保護者と一緒なら未就学児は無料。釣り道具は持参するか会場で購入を",
          "天気は近くの龍平（ヨンピョン）リゾートを表示。山あいで朝はマイナス15℃前後まで冷えることがあります",
          "2027年の料金は公式サイト（韓国語）で確認を",
        ],
      },
      zh: {
        title: "平昌鱒魚節 2027（江原）",
        save: "元旦起一整個月，在結冰的河上冰釣鱒魚、徒手抓魚",
        og: { big: "結冰河上釣鱒魚 1/1起", small: "平昌珍富　到1/31　學齡前兒童免費" },
        points: [
          "期間：2027/1/1～1/31，江原道平昌郡珍富面五台川一帶，9:00～17:00（最後一天到14:00）",
          "冰釣、室內釣、徒手抓鱒魚和遊樂設施都在現場買票，只有帳篷釣魚要線上預約",
          "釣到的鱒魚每人可帶走2條，會場也有幫忙做生魚片、烤魚的美食區",
          "學齡前兒童有家長陪同免費。釣具可自備或在會場購買",
          "天氣顯示附近的龍平度假村。山區早上可能冷到零下15℃左右",
          "2027年費用請到官網（韓文）確認",
        ],
      },
      en: {
        title: "Pyeongchang Trout Festival 2027 (Gangwon)",
        save: "A month of ice fishing and bare-hand trout catching from New Year's Day",
        og: { big: "Trout ice fishing from 1/1", small: "Jinbu, Pyeongchang · until 1/31 · free for preschoolers" },
        points: [
          "Dates: Jan 1–31, 2027, along the Odaecheon Stream in Jinbu-myeon, Pyeongchang, Gangwon. 9:00–17:00 (until 14:00 on the last day)",
          "Ice fishing, indoor fishing, bare-hand catching and rides are ticketed on site. Only tent fishing needs an online booking",
          "You can take home up to 2 trout per person. The food area can prepare your catch as sashimi or grilled fish",
          "Preschoolers are free with a guardian. Bring your own gear or buy it on site",
          "Weather shown is for nearby Yongpyong Resort. Mountain mornings can drop to around -15°C",
          "Check 2027 fees on the official site (Korean)",
        ],
      },
    },
  },
  {
    id: "bosingak-bell-2027",
    photoCredit: "画像：ソウル市",
    art: "xmas",
    start: "2026-12-28",
    end: "2026-12-31",
    region: "seoul",
    tone: "butter",
    image: "/deals/bosingak-bell-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式画像：ソウル市", zh: "官方圖片：首爾市", en: "Official image: Seoul Metropolitan Government" },
    officialUrl: "https://www.seoul.go.kr/story/bell/pc.html",
    weather: "seoul",
    weatherDays: ["2026-12-31", "2027-01-01"],
    source: { name: "ソウル市", url: "https://www.seoul.go.kr/story/bell/pc.html", date: "2026-12-27" },
    checked: "2026-12-28",
    text: {
      ja: {
        title: "普信閣 除夜の鐘 2027",
        save: "大晦日の鐘つきと終電延長。地下鉄1〜9号線は深夜2時まで",
        og: { big: "除夜の鐘と終電延長", small: "12/31 23:15〜　地下鉄1〜9号線は深夜2時まで" },
        points: [
          "12/31（木）23:15〜1/1 0:25、鍾路（チョンノ）の普信閣（ポシンガク）一帯。公演、カウントダウン、33回の鐘つき",
          "地下鉄は1〜9号線（ソウル交通公社区間）・牛耳新設線・新林線の終電を、いつもの深夜1時から2時まで延長（計99本を追加）",
          "1号線の鍾閣（チョンガク）駅は31日23時から通過（止まりません）。鍾路3街・市庁・光化門などの駅を使って",
          "31日18時〜1日7時は鍾路・清渓川路・郵征局路が車両通行止め。周辺の市内バスは迂回し、近くを通る44路線は深夜2時ごろまで運行",
          "主要駅の終電時間は「ttatta（또타）」アプリやTOPISで確認できます",
          "会場周辺には寒さをしのぐ休憩所兼医療ブースが6か所。とても混むので、待ち合わせ場所は事前に決めておくと安心です",
        ],
      },
      zh: {
        title: "普信閣 除夕敲鐘 2027",
        save: "跨年敲鐘與末班車延長，地鐵1～9號線到凌晨2點",
        og: { big: "除夕敲鐘與末班車延長", small: "12/31 23:15起　地鐵1～9號線到凌晨2點" },
        points: [
          "12/31（四）23:15～1/1 0:25，鍾路普信閣一帶，有表演、倒數和33響敲鐘",
          "地鐵1～9號線（首爾交通公社區間）、牛耳新設線、新林線的末班車從平常的凌晨1點延長到2點（共加開99班）",
          "1號線鐘閣站31日23點起不停靠，請改用鍾路3街、市廳、光化門等站",
          "31日18點～1日7點鍾路、清溪川路、郵征局路車輛管制，周邊公車改道，經過附近的44條路線營運到凌晨2點左右",
          "主要車站的末班車時間可在「또타（ttatta）」App或TOPIS確認",
          "會場周邊有6處禦寒休息兼醫療站。人潮很多，建議事先約好會合地點",
        ],
      },
      en: {
        title: "Bosingak New Year's Bell 2027",
        save: "The New Year's Eve bell ringing, with subway Lines 1–9 running until 2 a.m.",
        og: { big: "NYE bell & late trains", small: "Dec 31 from 23:15 · subway Lines 1–9 until 2 a.m." },
        points: [
          "Dec 31 (Thu) 23:15 – Jan 1 0:25 around Bosingak in Jongno: performances, the countdown and 33 bell strikes",
          "Last trains on Lines 1–9 (Seoul Metro sections), the Ui-Sinseol Line and the Sillim Line run until 2 a.m. instead of 1 a.m. (99 extra runs)",
          "Line 1 trains skip Jonggak Station from 23:00 on Dec 31. Use Jongno 3-ga, Gwanghwamun or other nearby stations",
          "Jongno, Cheonggyecheon-ro and Ujeongguk-ro are closed to cars from 18:00 Dec 31 to 7:00 Jan 1. Buses detour, and 44 routes nearby run until about 2 a.m.",
          "Check last-train times at major stations in the Ttatta app or on TOPIS",
          "Six warming and first-aid booths around the site. It gets very crowded, so pick a meeting spot in advance",
        ],
      },
    },
  },
  {
    id: "lotte-world-tower-countdown-2027",
    photoCredit: "画像：ソウル松坡区",
    art: "xmas",
    start: "2026-12-27",
    end: "2026-12-31",
    region: "seoul",
    tone: "rose",
    image: "/deals/lotte-world-tower-countdown-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：ロッテ物産", zh: "官方照片：樂天物產", en: "Official photo: Lotte Corporation" },
    officialUrl: "https://view.asiae.co.kr/en/article/2026122309302499578",
    weather: "seoul",
    weatherDays: ["2026-12-31", "2027-01-01"],
    source: { name: "聯合ニュース（ロッテ物産・ソウル松坡区発表）", url: "https://www.koreancenter.or.kr/news/articleView.html?idxno=1458705", date: "2026-12-24" },
    checked: "2026-12-27",
    text: {
      ja: {
        title: "ロッテワールドタワー 年越し花火",
        save: "蚕室で花火2万8千発の年越し。地下鉄2・8号線は深夜2時まで延長",
        og: { big: "花火2万8千発で年越し", small: "12/31 23:54〜約16分　蚕室ロッテワールドタワー" },
        points: [
          "12/31（木）23:54から約16分、ロッテワールドタワーで花火2万8千発とレーザー・メディアアートのカウントダウン",
          "タワー前の石村湖（ソクチョンホ）東湖の水辺ステージでは、23:30から松坡区の年越しイベント（オペラ・ミュージカル曲の公演）",
          "見られない方はロッテワールドモールのYouTubeチャンネルで生中継",
          "地下鉄2号線・8号線は翌2時まで延長運行（松坡区発表）",
          "最大3万3千人以上が集まる見込み。蚕室駅は混むので、早めに着いて帰りは少し時間をずらすのがおすすめです",
          "夜の湖畔は冷えます。手袋・カイロがあると安心",
        ],
      },
      zh: {
        title: "樂天世界塔 跨年煙火",
        save: "在蠶室看2萬8千發煙火跨年，地鐵2・8號線延長到凌晨2點",
        og: { big: "2萬8千發煙火跨年", small: "12/31 23:54起約16分鐘　蠶室樂天世界塔" },
        points: [
          "12/31（四）23:54起約16分鐘，樂天世界塔有2萬8千發煙火與雷射・媒體藝術倒數",
          "塔前石村湖東湖水邊舞台23:30起有松坡區跨年活動（歌劇・音樂劇歌曲演出）",
          "到不了現場的話，樂天世界購物城YouTube頻道有直播",
          "地鐵2號線・8號線延長運行到凌晨2點（松坡區公布）",
          "預計最多3萬3千人以上，蠶室站人潮多，建議早點到、回程稍微錯開時間",
          "湖邊晚上很冷，帶手套和暖暖包比較安心",
        ],
      },
      en: {
        title: "Lotte World Tower NYE Fireworks",
        save: "28,000 fireworks over Jamsil, with subway Lines 2 and 8 running until 2 a.m.",
        og: { big: "28,000 fireworks for New Year", small: "Dec 31 from 23:54 · about 16 min · Lotte World Tower, Jamsil" },
        points: [
          "Dec 31 (Thu) from 23:54 for about 16 minutes: 28,000 fireworks plus lasers and media art at Lotte World Tower",
          "Songpa-gu's countdown event starts at 23:30 on the Seokchon Lake east lake stage (opera and musical songs)",
          "Live on the Lotte World Mall YouTube channel if you can't make it",
          "Subway Lines 2 and 8 run until 2 a.m. (Songpa-gu)",
          "Over 33,000 people expected. Jamsil Station gets packed, so arrive early and leave a little later",
          "It's cold by the lake at night. Bring gloves and hand warmers",
        ],
      },
    },
  },
  {
    id: "myeongdong-countdown-2027",
    photoCredit: "画像：ソウル中区・ロッテ百貨店",
    art: "xmas",
    start: "2026-12-26",
    end: "2026-12-31",
    region: "seoul",
    tone: "periwinkle",
    image: "/deals/myeongdong-countdown-2027.jpg",
    imageSourceType: "official",
    imageCredit: {
      ja: "公式ポスター：ソウル中区・ロッテ百貨店",
      zh: "官方海報：首爾中區・樂天百貨",
      en: "Official poster: Jung-gu, Seoul & Lotte Department Store",
    },
    officialUrl: "https://view.asiae.co.kr/en/article/2026122313165406205",
    weather: "seoul",
    weatherDays: ["2026-12-31", "2027-01-01"],
    source: { name: "京郷新聞・聯合ニュース（主催：ソウル中区）", url: "https://khan.co.kr/article/202612231351001", date: "2026-12-23" },
    checked: "2026-12-26",
    text: {
      ja: {
        title: "明洞カウントダウン 2027",
        save: "大晦日の明洞でK-POPライブと0時の花火。12/26からは屋台も",
        og: { big: "明洞で年越し K-POPと花火", small: "12/31 21:30〜　0時から約3分の花火・レーザー" },
        points: [
          "12/31（木）、ロッテ百貨店本店前の明洞通り（ヌーンスクエア前の野外ステージ）。主催はソウル中区",
          "21:30 明洞聖堂から野外ステージまでパレード、23:00からステージ。STAYC、KISS OF LIFE、SF9、イ・スンギなどが出演（KBS生中継）",
          "0時前に大型スクリーン「ロッテタウンライト」でカウントダウン映像。0時から約3分、花火とレーザー・照明ショー",
          "12/26〜31は「カウントダウンウィーク」。乙支路入口駅7番出口前のロッテ広場にフードスクエア（たい焼き・おでんなど）",
          "同じ時間に蚕室のロッテワールドタワーでもカウントダウンがあります",
          "当日はかなり混み合います。帰りの電車は早めに確認を",
        ],
      },
      zh: {
        title: "明洞跨年倒數 2027",
        save: "跨年夜在明洞看K-POP表演和0點煙火，12/26起還有小吃市集",
        og: { big: "明洞跨年 K-POP與煙火", small: "12/31 21:30起　0點起約3分鐘煙火・雷射" },
        points: [
          "12/31（四），樂天百貨本店前的明洞街（Noon Square前戶外舞台），主辦：首爾中區",
          "21:30從明洞聖堂到戶外舞台的遊行，23:00起舞台表演。STAYC、KISS OF LIFE、SF9、李昇基等演出（KBS現場直播）",
          "0點前在大型螢幕「Lotte Town Light」播放倒數影像，0點起約3分鐘煙火與雷射・燈光秀",
          "12/26～31是「倒數週」，乙支路入口站7號出口前樂天廣場有美食廣場（鯛魚燒、魚板等）",
          "同一時間蠶室樂天世界塔也有跨年倒數",
          "當天人潮非常多，回程的地鐵時間請提早確認",
        ],
      },
      en: {
        title: "Myeongdong Countdown 2027",
        save: "K-pop live and midnight fireworks in Myeongdong on New Year's Eve, plus food stalls from Dec 26",
        og: { big: "Myeongdong NYE: K-pop & fireworks", small: "Dec 31 from 21:30 · about 3 min of fireworks at midnight" },
        points: [
          "Dec 31 (Thu) on Myeongdong Street in front of Lotte Department Store's main store (outdoor stage by Noon Square). Hosted by Jung-gu, Seoul",
          "Parade from Myeongdong Cathedral at 21:30, stage from 23:00 with STAYC, KISS OF LIFE, SF9, Lee Seung-gi and more (live on KBS)",
          "Countdown video on the giant Lotte Town Light screen, then about 3 minutes of fireworks and a laser show from midnight",
          "Countdown Week Dec 26–31: food square at Lotte Plaza by Euljiro 1-ga Station exit 7 (fish-shaped bread, fish cakes and more)",
          "Lotte World Tower in Jamsil holds its own countdown at the same time",
          "Expect big crowds. Check your train home in advance",
        ],
      },
    },
  },
  {
    id: "hwacheon-ice-festival-2027",
    photoCredit: "写真：韓国観光公社",
    art: "xmas",
    start: "2027-01-09",
    end: "2027-01-31",
    region: "gangwon",
    tone: "sky",
    image: "/deals/hwacheon-ice-festival-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：韓国観光公社", zh: "官方照片：韓國觀光公社", en: "Official photo: Korea Tourism Organization" },
    officialUrl: "https://www.narafestival.com/",
    weather: "chuncheon",
    source: { name: "国民日報・MTN（華川郡発表）", url: "https://www.kukinews.com/article/view/kuk202612220082", date: "2026-12-22" },
    checked: "2026-12-26",
    text: {
      ja: {
        title: "華川ヤマメ祭り 2027（江原）",
        save: "凍った川で氷上釣り。入場料の一部が地元商品券で戻ってきます",
        og: { big: "凍った川で氷上釣り 1/9〜", small: "入場25,000ウォン　15,000ウォン分は商品券に" },
        points: [
          "期間：2027/1/9（土）〜1/31（日）の23日間、江原道・華川（ファチョン）の華川川と華川邑一帯",
          "氷上釣りの入場料は25,000ウォン。15,000ウォン分の華川愛商品券（日によっては農産物引換券）がもらえるので、実質は約1万ウォン",
          "12/26から室内氷彫刻広場（西華山多目的広場）もオープン。景福宮・香遠亭などを氷で再現",
          "CNNが「冬の7不思議」に選んだ祭り。ヤマメの手づかみ体験などもあります",
          "天気は近くの春川（チュンチョン）を表示。内陸なので朝晩はソウルよりかなり冷えます。防寒は万全に",
          "料金・予約の詳細は公式サイト（韓国語）で確認を",
        ],
      },
      zh: {
        title: "華川山鱒魚節 2027（江原）",
        save: "在結冰的河上冰釣，入場費有一部分會以當地商品券退還",
        og: { big: "結冰河上冰釣 1/9起", small: "冰釣25,000韓元　其中15,000韓元以商品券退還" },
        points: [
          "期間：2027/1/9（六）～1/31（日）共23天，江原道華川的華川川與華川邑一帶",
          "冰釣入場費25,000韓元，會拿到15,000韓元的華川愛商品券（部分日子是農產品兌換券），實際約1萬韓元",
          "12/26起室內冰雕廣場（西華山多目的廣場）也開放，用冰重現景福宮香遠亭等建築",
          "曾被CNN選為「冬季七大奇景」的慶典，還有徒手抓山鱒魚等體驗",
          "天氣顯示附近的春川。內陸早晚比首爾冷很多，請做好保暖",
          "費用與預約細節請到官網（韓文）確認",
        ],
      },
      en: {
        title: "Hwacheon Sancheoneo Ice Festival 2027 (Gangwon)",
        save: "Ice fishing on a frozen river, with part of the fee returned as local vouchers",
        og: { big: "Ice fishing on a frozen river from 1/9", small: "Ice fishing ₩25,000 · ₩15,000 back in local vouchers" },
        points: [
          "Dates: Jan 9 (Sat) – Jan 31 (Sun), 2027, 23 days on the Hwacheon Stream and around Hwacheon-eup, Gangwon",
          "Ice fishing costs ₩25,000, and you get a ₩15,000 Hwacheon gift voucher (a farm produce voucher on some days), so it's about ₩10,000 in effect",
          "The indoor ice sculpture plaza (Seohwasan multipurpose plaza) opened Dec 26, with ice replicas of buildings such as Hyangwonjeong at Gyeongbokgung",
          "CNN once named it one of the 7 wonders of winter. Bare-hand trout catching and more",
          "Weather shown is for nearby Chuncheon. Inland mornings are much colder than Seoul, so dress warmly",
          "Check fees and booking on the official site (Korean)",
        ],
      },
    },
  },
  {
    id: "busan-new-year-sunrise-2027",
    photoCredit: "写真：海雲台ブルーラインパーク",
    art: "xmas",
    start: "2027-01-01",
    end: "2027-01-01",
    region: "busan",
    tone: "peach",
    image: "/deals/busan-new-year-sunrise-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：海雲台ブルーラインパーク", zh: "官方照片：海雲台藍線公園", en: "Official photo: Haeundae Blueline Park" },
    officialUrl: { ja: "https://www.bluelinepark.com/eng/", zh: "https://www.bluelinepark.com/chn/", en: "https://www.bluelinepark.com/eng/" },
    weather: "haeundae-beach",
    source: { name: "ファイナンシャルニュース・ニュースワイヤー（各社発表）", url: "https://www.fnnews.com/news/202612211016556436", date: "2026-12-21" },
    checked: "2026-12-27",
    text: {
      ja: {
        title: "釜山の初日の出 2027",
        save: "海雲台の海辺列車は日の出スポットで停車。松島ケーブルカーは6:30から",
        og: { big: "元日の日の出を列車の中から", small: "1/1 7:20発　海雲台の海辺列車が日の出スポットで停車" },
        points: [
          "2027年1月1日（金）の釜山の日の出は7:32ごろ（韓国天文研究院）",
          "海雲台ブルーラインパーク「日の出特別列車」：7:20に尾浦（ミポ）駅と松亭（ソンジョン）駅から出発。途中の日の出スポットで停車し、暖かい車内から見られます",
          "スカイカプセルも早朝運行：尾浦・青沙浦（チョンサポ）駅で7:00〜7:30に最初の便。元日の乗客にはカイロのプレゼント",
          "松島海上ケーブルカー：いつもより2時間半早い6:30に発券開始。カイロ300個と山頂展望台の温かい飲み物（なくなり次第終了）",
          "料金・予約はそれぞれの公式サイトで。元日は混むので早めの予約がおすすめです",
          "海辺の夜明けは風が冷たいので、帽子と手袋を",
        ],
      },
      zh: {
        title: "釜山元旦日出 2027",
        save: "海雲台海邊列車在日出景點停車，松島纜車6:30起",
        og: { big: "在列車裡看元旦日出", small: "1/1 7:20發車　海雲台海邊列車在日出景點停車" },
        points: [
          "2027年1月1日（五）釜山日出約7:32（韓國天文研究院）",
          "海雲台藍線公園「日出特別列車」：7:20從尾浦站和松亭站出發，途中在日出景點停車，可以在溫暖的車廂裡看日出",
          "天空膠囊列車也提早運行：尾浦、青沙浦站7:00～7:30第一班，元旦乘客送暖暖包",
          "松島海上纜車：比平常早2個半小時，6:30開始售票，送暖暖包300個和山頂展望台熱飲（送完為止）",
          "費用與預約請看各官網。元旦人多，建議提早預約",
          "海邊清晨風很冷，帶帽子和手套",
        ],
      },
      en: {
        title: "Busan New Year sunrise 2027",
        save: "Haeundae's beach train stops at sunrise spots, and Songdo cable car opens at 6:30",
        og: { big: "Watch the first sunrise from a train", small: "Jan 1, 7:20 departures · Haeundae beach train stops at sunrise spots" },
        points: [
          "Sunrise in Busan on Jan 1, 2027 (Fri) is around 7:32 (Korea Astronomy and Space Science Institute)",
          "Haeundae Blueline Park sunrise special train: departs Mipo and Songjeong stations at 7:20 and stops at sunrise spots so you can watch from the warm train",
          "Sky Capsule runs early too: first rides 7:00–7:30 at Mipo and Cheongsapo. Hand warmers for riders on New Year's Day",
          "Songdo Marine Cable Car: tickets from 6:30, 2.5 hours earlier than usual. 300 hand warmers and warm drinks at the summit deck while they last",
          "Check fares and booking on each official site. Book early, as New Year's Day is busy",
          "The seaside dawn is windy and cold, so bring a hat and gloves",
        ],
      },
    },
  },
  {
    id: "k-eta-exemption-2027",
    art: "plane",
    start: "2026-11-23",
    end: "2027-12-31",
    region: "all",
    tone: "mint",
    image: "/deals/k-eta-exemption-2027.jpg",
    imageSourceType: "ai-fallback",
    imageCredit: { ja: "AIイメージ（公式画像なし）", zh: "AI 示意圖（無官方圖片）", en: "AI image (no official image)" },
    officialUrl: "https://www.k-eta.go.kr/portal/apply/index.do",
    weather: "seoul",
    source: { name: "法務部（K-ETA公式サイトのお知らせ）", url: "https://www.k-eta.go.kr/portal/apply/index.do", date: "2026-11-23" },
    checked: "2026-12-20",
    text: {
      ja: {
        title: "K-ETA免除、2027年末まで延長",
        save: "日本・台湾からの短期旅行はK-ETAの申請不要（2027/12/31まで）",
        og: { big: "K-ETA不要 2027年末まで", small: "日本・台湾など22の国・地域　入国カードはオンラインで無料" },
        points: [
          "韓国法務部が、K-ETA（電子渡航認証）の一時免除を2027/1/1〜12/31まで1年延長（2026/11/23発表）",
          "対象は日本・台湾・香港・マカオ・アメリカなど22の国・地域。観光などの短期入国なら申請しなくて大丈夫です",
          "K-ETAなしで入国する場合は入国カードが必要。公式サイト e-arrivalcard.go.kr なら無料で、到着の3日前から出せます",
          "入国カードには最初の宿泊先の住所が必要です。予約確認メールを手元に",
          "手数料を取る似たサイトにご注意を。公式は k-eta.go.kr と e-arrivalcard.go.kr です",
        ],
      },
      zh: {
        title: "K-ETA免申請延長到2027年底",
        save: "台灣・日本短期旅遊不用申請K-ETA（到2027/12/31）",
        og: { big: "K-ETA免申請 到2027年底", small: "台灣・日本等22個國家地區　入境卡可免費線上填寫" },
        points: [
          "韓國法務部宣布K-ETA（電子旅行許可）暫時免申請延長1年，適用2027/1/1～12/31（2026/11/23公告）",
          "對象為台灣・日本・香港・澳門・美國等22個國家和地區，觀光等短期入境不必申請",
          "沒有K-ETA入境時需要填入境卡，官方網站 e-arrivalcard.go.kr 免費，抵達前3天起可線上提交",
          "入境卡要填第一晚住宿地址，先把訂房確認信準備好",
          "小心收手續費的仿冒網站，官方是 k-eta.go.kr 和 e-arrivalcard.go.kr",
        ],
      },
      en: {
        title: "K-ETA exemption extended to end of 2027",
        save: "Short trips from 22 countries and regions, including the US, Japan and Taiwan, need no K-ETA (until Dec 31, 2027)",
        og: { big: "No K-ETA needed until end of 2027", small: "22 countries & regions incl. US, Japan, Taiwan · free online arrival card" },
        points: [
          "Korea's Ministry of Justice extended the temporary K-ETA (electronic travel authorization) exemption for one more year, Jan 1 – Dec 31, 2027 (announced Nov 23, 2026)",
          "Covers 22 countries and regions including Japan, Taiwan, Hong Kong, Macau and the United States. No application needed for short stays such as tourism",
          "Entering without K-ETA means you need an arrival card. The official site e-arrivalcard.go.kr is free and opens 3 days before arrival",
          "The arrival card asks for the address of your first night's stay, so keep your booking email handy",
          "Watch out for look-alike sites that charge fees. The official ones are k-eta.go.kr and e-arrivalcard.go.kr",
        ],
      },
    },
  },
  {
    id: "airbusan-grand-sale",
    art: "plane",
    start: "2026-12-03",
    end: "2027-01-31",
    region: "busan",
    tone: "sky",
    image: "/deals/airbusan-grand-sale.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式バナー：エアプサン" },
    officialUrl: {
      ja: "https://jp.airbusan.com/content/common/flynjoy/event/event/20261203_jp",
    },
    weather: "busan",
    source: { name: "LCCjp（エアプサン発表）", url: "https://dsk.ne.jp/news/airbusan_sale_20261203.html" },
    checked: "2026-12-08",
    text: {
      ja: {
        title: "エアプサン コリアグランドセール",
        og: { big: "福岡－釜山 片道2,000円〜", small: "日本－釜山・ソウル線（税・燃油別）　販売は1/31まで" },
        save: "日本－釜山・ソウル線が片道2,000円から（税・燃油別）",
        points: [
          "販売：2026/12/3〜2027/1/31　搭乗：〜2027/3/26",
          "福岡－釜山 2,000円〜、高松－釜山 2,500円〜",
          "大阪(関西)・札幌・静岡・松山・長崎－釜山 3,000円〜、東京(成田)－釜山 4,000円〜、鹿児島－釜山 5,000円〜",
          "東京(成田)・大阪(関西)・福岡－ソウル(仁川) 3,000円〜",
          "価格は最安の目安。条件はエアプサン公式サイトで確認",
        ],
      },
    },
  },
  {
    id: "jinair-grand-sale",
    art: "plane",
    start: "2026-12-01",
    end: "2027-02-13",
    region: "all",
    tone: "sage",
    image: "/deals/jinair-grand-sale.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式バナー：ジンエアー" },
    officialUrl: {
      ja: "https://www.jinair.com/promotion/eventView?evntSeq=15714",
    },
    weather: "seoul",
    source: { name: "LCCjp（ジンエアー発表）", url: "https://dsk.ne.jp/news/jinair_koreagrandsale_202612.html" },
    checked: "2026-12-08",
    text: {
      ja: {
        title: "ジンエアー コリアグランドセール",
        og: { big: "事前手荷物5kg追加 50%オフ", small: "日本－ソウル・釜山の往復、12/23〜2/13搭乗（数量限定）" },
        save: "事前手荷物5kg追加が50%オフ＋韓国で使えるクーポン",
        points: [
          "期間：2026/12/1〜2027/2/13",
          "手荷物クーポン：日本－ソウル・釜山線を往復で、2026/12/23〜2027/2/13に搭乗する人が対象。片道1区間に1回、数量限定でなくなり次第終了",
          "航空券を買った人に、交通・宿泊・グルメ・体験のショッピングクーポン",
          "条件はジンエアー公式サイトで確認",
        ],
      },
    },
  },
  {
    id: "gwangalli-drone-countdown-2026",
    photoCredit: "写真：釜山水営区",
    art: "xmas",
    start: "2026-12-23",
    end: "2026-12-31",
    region: "busan",
    tone: "rose",
    image: "/deals/gwangalli-drone-countdown-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：釜山水営区（広安里Mドローンショー）", zh: "照片：釜山水營區（廣安里M無人機秀）", en: "Photo: Suyeong-gu, Busan (Gwangalli M Drone Show)" },
    officialUrl: {
      ja: "https://www.gwangallimdrone.co.kr/notice-en/gwangalli-m-dronexlaser-show-dec-31-thu-new-years-countdown-special-show",
      zh: "https://www.gwangallimdrone.co.kr/notice-en/gwangalli-m-dronexlaser-show-dec-31-thu-new-years-countdown-special-show",
      en: "https://www.gwangallimdrone.co.kr/notice-en/gwangalli-m-dronexlaser-show-dec-31-thu-new-years-countdown-special-show",
    },
    weather: "gwangalli-beach",
    weatherDays: ["2026-12-31", "2027-01-01"],
    source: { name: "釜山広域市・水営区（広安里Mドローンショー公式）", url: "https://www.busan.go.kr/eng/bsnews01/1766064", date: "2026-12-03" },
    checked: "2026-12-23",
    text: {
      ja: {
        title: "広安里ドローンショー 年越し",
        save: "釜山・広安里ビーチのドローンショー、観覧無料",
        og: { big: "広安里ドローン 年越しショー", small: "12/31(木) 23:50　約3,000機　観覧無料" },
        points: [
          "12/31（木）23:50から1回だけ、2027年カウントダウン特別公演。約3,000機のドローンとレーザー（観覧無料、主催：水営区）",
          "ふだんは毎週土曜19:00・21:00（10〜2月）、約12分。年内最後の土曜は12/26",
          "場所：広安里ビーチ（広安大橋の前）。地下鉄2号線 広安駅・金蓮山駅から歩いて10分ほど",
          "雨や強い風の日は、前日や当日に中止・延期になることがあります。31日夜はビーチ前の交差点で交通規制、YouTube「水営区TV」で生中継も",
          "夜の砂浜は海風でかなり冷えるので、手袋・帽子・カイロがあると安心",
        ],
      },
      zh: {
        title: "廣安里無人機秀 跨年倒數",
        save: "釜山廣安里海灘無人機秀，免費觀賞",
        og: { big: "廣安里無人機 跨年秀", small: "12/31(四) 23:50　約3,000架　免費觀賞" },
        points: [
          "12/31（四）23:50只演一場，2027跨年倒數特別秀，約3,000架無人機加雷射（免費，主辦：水營區）",
          "平時每週六19:00、21:00（10～2月），約12分鐘。今年最後一個週六是12/26",
          "地點：廣安里海灘（廣安大橋前），地鐵2號線廣安站、金蓮山站步行約10分鐘",
          "下雨或強風時，可能前一天或當天取消、延期。31日晚上海灘前路口有交通管制，YouTube「水營區TV」也會直播",
          "晚上的沙灘海風很冷，帶手套、帽子和暖暖包比較安心",
        ],
      },
      en: {
        title: "Gwangalli Drone Show New Year's Countdown",
        save: "Free drone show over Gwangalli Beach in Busan",
        og: { big: "Gwangalli drone countdown show", small: "Dec 31 (Thu) 23:50 · about 3,000 drones · free" },
        points: [
          "One show only, from 23:50 on Dec 31 (Thu): a 2027 countdown special with about 3,000 drones and lasers (free, hosted by Suyeong-gu)",
          "Regular shows run every Saturday at 19:00 and 21:00 (Oct–Feb), about 12 minutes each. The last Saturday of the year is Dec 26",
          "Where: Gwangalli Beach, in front of Gwangan Bridge. About a 10-minute walk from Gwangan or Geumnyeonsan Station (Line 2)",
          "Rain or strong wind can cancel or postpone the show the day before or on the day. Roads near the beach close on the night of the 31st, and the show streams live on the Suyeong-gu TV YouTube channel",
          "The beach gets very cold at night with the sea wind, so bring gloves, a hat and hand warmers",
        ],
      },
    },
  },
  {
    id: "christmas-village-busan-2026",
    photoCredit: "写真：韓国観光公社",
    art: "xmas",
    start: "2026-11-26",
    end: "2026-12-25",
    region: "busan",
    tone: "peach",
    image: "/deals/christmas-village-busan-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：韓国観光公社", zh: "照片：韓國觀光公社", en: "Photo: Korea Tourism Organization" },
    officialUrl: "https://www.busan.go.kr/eng/bsnews01/1766202",
    weather: "haeundae-beach",
    source: { name: "釜山広域市", url: "https://www.busan.go.kr/eng/bsnews01/1766202", date: "2026-12-04" },
    checked: "2026-12-19",
    text: {
      ja: {
        title: "クリスマスビレッジ釜山",
        save: "映画の殿堂の広場がクリスマスの村に。入場5,900ウォンから",
        og: { big: "釜山のクリスマス村 〜12/25", small: "映画の殿堂（センタムシティ）　入場5,900ウォンから" },
        points: [
          "期間：2026/11/26〜12/25。会場は釜山・センタムシティの「映画の殿堂」屋外広場",
          "大きなツリーと鐘の塔、人工の雪、サンタのパレード、聖歌隊、フリーマーケットなど",
          "時間：木・金 16:00〜22:00、土・日 11:00〜22:00。12/21〜25は毎日 11:00〜22:00（それ以外の月〜水は休み）",
          "入場（オンライン）：平日・週末昼 5,900ウォン、週末夜 7,900ウォン、12/24・25は14,900ウォン。36か月未満は不要",
          "屋外なので夜は海からの風で冷えます。暖かい上着を",
        ],
      },
      zh: {
        title: "Christmas Village Busan（釜山聖誕村）",
        save: "電影殿堂廣場變身聖誕村，門票5,900韓元起",
        og: { big: "釜山聖誕村 到12/25", small: "電影殿堂（Centum City）　門票5,900韓元起" },
        points: [
          "期間：2026/11/26～12/25，地點在釜山Centum City「電影殿堂」戶外廣場",
          "大型聖誕樹與鐘塔、人工降雪、聖誕老人遊行、合唱團、跳蚤市場等",
          "時間：週四・五 16:00～22:00，週六・日 11:00～22:00；12/21～25每天11:00～22:00（其他週一～三休息）",
          "門票（線上）：平日・週末白天5,900韓元，週末晚上7,900韓元，12/24・25為14,900韓元；未滿36個月免票",
          "戶外晚上海風很冷，記得穿暖和的外套",
        ],
      },
      en: {
        title: "Christmas Village Busan",
        save: "The Busan Cinema Center plaza turns into a Christmas village, entry from 5,900 won",
        og: { big: "Busan Christmas village until 12/25", small: "Busan Cinema Center (Centum City) · entry from 5,900 won" },
        points: [
          "Dates: Nov 26 – Dec 25, 2026, at the outdoor plaza of the Busan Cinema Center in Centum City",
          "A giant tree and bell tower, artificial snow, a Santa parade, choirs and a flea market",
          "Hours: Thu–Fri 16:00–22:00, Sat–Sun 11:00–22:00. Daily 11:00–22:00 from Dec 21 to 25 (closed Mon–Wed otherwise)",
          "Tickets (online): 5,900 won weekdays and weekend daytime, 7,900 won weekend evenings, 14,900 won on Dec 24–25. Free under 36 months",
          "It's outdoors and the sea wind gets cold at night. Bring a warm jacket",
        ],
      },
    },
  },
  {
    id: "haeundae-light-2026",
    photoCredit: "写真：韓国観光公社",
    art: "xmas",
    start: "2026-11-28",
    end: "2027-01-10",
    region: "busan",
    tone: "lavender",
    image: "/deals/haeundae-light-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：韓国観光公社", zh: "照片：韓國觀光公社", en: "Photo: Korea Tourism Organization" },
    officialUrl: { ja: "https://www.busan.go.kr/jpn/bsevents/1762649", zh: "https://www.busan.go.kr/zhs/bsevents/1762655" },
    weather: "haeundae-beach",
    source: { name: "釜山広域市・スペシャルタイムス", url: "https://www.specialtimes.co.kr/news/articleView.html?idxno=488467", date: "2026-11-21" },
    checked: "2026-12-16",
    text: {
      ja: {
        title: "海雲台光祭り（ヘウンデ）",
        save: "海雲台ビーチのイルミネーション、観覧無料",
        og: { big: "海雲台光祭り 観覧無料", small: "〜1/10　毎日18:00〜23:00　ビーチと海雲台スクエア" },
        points: [
          "期間：2026/11/28〜2027/1/10、毎日18:00〜23:00（観覧無料、主催：海雲台区）",
          "場所：海雲台ビーチと海雲台スクエア（九南路）一帯。地下鉄2号線 海雲台駅から歩いてすぐ",
          "テーマは「DEEP DIVE」。30mの光のトンネル、クジラや潜水艦のオブジェ、雪を降らせるクリスマスツリーの森",
          "週末は光るブレスレットづくりなどの体験も",
          "砂浜は海風がとても冷たいので、帽子と手袋があると安心",
        ],
      },
      zh: {
        title: "海雲臺燈光節",
        save: "海雲臺海灘的燈飾，免費參觀",
        og: { big: "海雲臺燈光節 免費參觀", small: "到1/10　每天18:00～23:00　海灘與海雲臺廣場" },
        points: [
          "期間：2026/11/28～2027/1/10，每天18:00～23:00（免費，主辦：海雲臺區）",
          "地點：海雲臺海灘與海雲臺廣場（九南路）一帶，地鐵2號線海雲臺站步行可到",
          "主題「DEEP DIVE」：30公尺光之隧道、鯨魚和潛水艇造型、會下雪的聖誕樹森林",
          "週末還有夜光手環等手作體驗",
          "沙灘上海風很冷，帶帽子和手套比較安心",
        ],
      },
      en: {
        title: "Haeundae Lighting Festival",
        save: "Free light displays along Haeundae Beach",
        og: { big: "Haeundae Lighting Festival · free", small: "Until 1/10 · 18:00–23:00 daily · beach & Haeundae Square" },
        points: [
          "Dates: Nov 28, 2026 – Jan 10, 2027, 18:00–23:00 daily (free, hosted by Haeundae-gu)",
          "Where: Haeundae Beach and Haeundae Square (Gunam-ro). A short walk from Haeundae Station (Line 2)",
          "Theme: DEEP DIVE. A 30 m light tunnel, whale and submarine sculptures, and a forest of Christmas trees with falling snow",
          "Hands-on activities such as making glowing bracelets on weekends",
          "The sea wind on the beach is bitterly cold, so a hat and gloves help",
        ],
      },
    },
  },
  {
    id: "seongsan-sunrise-2027",
    photoCredit: "写真：城山日出祭り",
    art: "xmas",
    start: "2026-12-31",
    end: "2027-01-01",
    region: "jeju",
    tone: "sky",
    image: "/deals/seongsan-sunrise-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：城山日出祭り公式サイト", zh: "照片：城山日出節官方網站" },
    officialUrl: { ja: "https://www.sunrisefestival.kr/program", zh: "https://www.sunrisefestival.kr/program" },
    weather: "seongsanpo",
    source: { name: "城山日出祭り公式サイト・ヘッドライン済州", url: "https://www.headlinejeju.co.kr/news/articleView.html?idxno=604215", date: "2026-12-22" },
    checked: "2026-12-24",
    text: {
      ja: {
        title: "城山日出祭り（済州）",
        save: "世界遺産・城山日出峰で年越し。0時の花火と元日のトック無料",
        og: { big: "城山日出峰で年越し 花火", small: "12/31〜1/1　0時に花火・レーザー　元日朝のトック無料" },
        points: [
          "期間：2026/12/31（木）〜2027/1/1（金）、済州・城山日出峰一帯（主催：西帰浦市）",
          "31日は昼から公演が続き、23:40からカウントダウン。1/1 0:00〜0:07に新年の花火とレーザーショー",
          "1/1 8:00〜9:30は新年のトック（お雑煮）を誰でも無料でふるまい",
          "元日6:10からの日の出登山は事前申込の600人だけ（韓国語サイトで受付）。申込がなくても麓で日の出は見られます",
          "31日18時から会場周辺は車両通行止め。シャトルバスは31日16時〜1日1:30、広峙其（クァンチギ）海岸駐車場から",
          "海辺の夜明けは風が冷たいので、帽子・手袋・カイロがあると安心",
        ],
      },
      zh: {
        title: "城山日出節（濟州）",
        save: "在世界遺產城山日出峰跨年，0點煙火、元旦免費年糕湯",
        og: { big: "城山日出峰跨年 煙火", small: "12/31～1/1　0點煙火・雷射　元旦早上免費年糕湯" },
        points: [
          "期間：2026/12/31（四）～2027/1/1（五），濟州城山日出峰一帶（主辦：西歸浦市）",
          "31日從中午起有表演，23:40開始倒數。1/1 0:00～0:07新年煙火與雷射秀",
          "1/1 8:00～9:30免費提供新年年糕湯，任何人都可以",
          "元旦6:10的看日出登山只限事前報名的600人（韓文網站）。沒報名也能在山下看日出",
          "31日18點起會場周邊車輛管制。接駁車31日16點～1日1:30，從廣峙其海邊停車場出發",
          "海邊清晨風很冷，帶帽子、手套和暖暖包比較安心",
        ],
      },
    },
  },
  {
    id: "gyeongju-new-year-2027",
    photoCredit: "写真：慶州市",
    start: "2026-12-31",
    end: "2027-01-01",
    region: "gyeongju",
    tone: "butter",
    image: "/deals/gyeongju-new-year-2027.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：慶州市", zh: "官方照片：慶州市", en: "Official photo: Gyeongju City" },
    officialUrl: "https://www.gyeongju.go.kr/tour/page.do?mnu_uid=4933",
    weather: "gyeongju",
    source: { name: "慶州市 観光サイト", url: "https://www.gyeongju.go.kr/tour/page.do?mnu_uid=4933", date: "2026-12-15" },
    checked: "2026-12-16",
    text: {
      ja: {
        title: "慶州で年越し：除夜の鐘と初日の出",
        save: "新羅大鐘の除夜の鐘と、文武大王陵の初日の出祭り",
        og: { big: "慶州で除夜の鐘と初日の出", small: "12/31 23:30 新羅大鐘　1/1 6:00 文武大王陵" },
        points: [
          "新羅大鐘 除夜の鐘：12/31 23:30から（新羅大鐘 鐘閣、慶州市 太宗路767）",
          "文武大王 海龍 日の出祭り：2027/1/1 6:00から予定（文武大王陵一帯、海の中の王陵から昇る初日の出）",
          "初日の出は雲しだい。前の日に慶州の天気（雲・風）を確認しておくと安心",
          "海辺の夜明けはかなり冷えます。カイロと厚手の上着を",
        ],
      },
      zh: {
        title: "在慶州跨年：除夕鐘聲與新年日出",
        save: "新羅大鐘除夕敲鐘，文武大王陵新年日出慶典",
        og: { big: "慶州跨年 敲鐘與日出", small: "12/31 23:30 新羅大鐘　1/1 6:00 文武大王陵" },
        points: [
          "新羅大鐘除夕敲鐘：12/31 23:30起（新羅大鐘鐘閣，慶州市太宗路767）",
          "文武大王海龍日出慶典：預計2027/1/1 6:00起（文武大王陵一帶，看太陽從海中王陵升起）",
          "能不能看到日出要看雲量，前一天先查好慶州的天氣（雲・風）比較安心",
          "海邊清晨非常冷，記得帶暖暖包和厚外套",
        ],
      },
      en: {
        title: "New Year in Gyeongju: bell ringing and first sunrise",
        save: "New Year's Eve bell ringing at the Silla Great Bell and a first-sunrise festival at King Munmu's Tomb",
        og: { big: "Gyeongju bell ringing & first sunrise", small: "12/31 23:30 Silla Great Bell · 1/1 6:00 King Munmu's Tomb" },
        points: [
          "Silla Great Bell New Year's Eve ringing: from 23:30 on Dec 31 (Silla Great Bell pavilion, 767 Taejong-ro, Gyeongju)",
          "King Munmu Haeryong Sunrise Festival: planned from 6:00 on Jan 1, 2027 (around King Munmu's Underwater Tomb, where the sun rises behind the tomb in the sea)",
          "Seeing the sunrise depends on clouds. Check Gyeongju's cloud and wind forecast the day before",
          "Dawn by the sea is very cold. Bring hand warmers and a thick coat",
        ],
      },
    },
  },
  {
    id: "hangang-winter-2026",
    photoCredit: "写真：ソウル市",
    art: "xmas",
    start: "2026-12-24",
    end: "2026-12-31",
    region: "seoul",
    tone: "periwinkle",
    image: "/deals/hangang-winter-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：ソウル市", zh: "官方照片：首爾市", en: "Official photo: Seoul Metropolitan Government" },
    officialUrl: "https://hangang.seoul.go.kr/www/eventMng/detail.do?evntSn=495&mid=538",
    weather: "seoul",
    source: { name: "ソウル市（漢江公園・メディアハブ）", url: "https://mediahub.seoul.go.kr/archives/2020252", date: "2026-12-04" },
    checked: "2026-12-21",
    text: {
      ja: {
        title: "漢江クリスマスマーケット＆サウナ",
        save: "トゥクソム漢江公園でクリスマスマーケット（入場自由）と川辺のサウナ",
        og: { big: "漢江のクリスマス市 入場自由", small: "12/24〜27 13〜21時　トゥクソム漢江公園（7号線 紫陽駅）" },
        points: [
          "ロマンチック漢江クリスマスマーケット：12/24〜27、13:00〜21:00、入場自由（買い物・屋台は各自）",
          "場所：トゥクソム漢江公園の「自壁蟲（チャボルレ）」と清潭大橋の下。地下鉄7号線 紫陽（チャヤン）駅から直結",
          "漢江ナイトサウナ：12/24〜31、毎日16:00〜22:00、1日6回・各回最大70人。サウナ6棟と休憩所",
          "サウナは公式サイト winta.co.kr で12/30まで事前予約、空きがあれば当日現地でも。サウナ用の服は各自で",
          "川沿いは夜とても冷えます。12/26ごろから強い寒波の予報なので、防寒をしっかり",
        ],
      },
      zh: {
        title: "漢江聖誕市集和夜間桑拿",
        save: "纛島漢江公園的聖誕市集（自由入場）和河邊桑拿",
        og: { big: "漢江聖誕市集 自由入場", small: "12/24～27 13～21點　纛島漢江公園（7號線紫陽站）" },
        points: [
          "浪漫漢江聖誕市集：12/24～27，13:00～21:00，自由入場（購物・餐車另計）",
          "地點：纛島漢江公園「尺蠖（자벌레）」展望館和清潭大橋下，地鐵7號線紫陽站直通",
          "漢江夜間桑拿：12/24～31，每天16:00～22:00，一天6場、每場最多70人，有6間桑拿和休息區",
          "桑拿在官網 winta.co.kr 預約到12/30，有空位也可現場報名。桑拿穿的衣服要自備",
          "河邊晚上很冷，12/26前後預報有強烈寒流，記得做好保暖",
        ],
      },
      en: {
        title: "Hangang Christmas Market & Night Sauna",
        save: "Christmas market (free entry) and riverside saunas at Ttukseom Hangang Park",
        og: { big: "Hangang Christmas market · free entry", small: "12/24–27 13:00–21:00 · Ttukseom Hangang Park (Line 7 Jayang Stn.)" },
        points: [
          "Romantic Hangang Christmas Market: Dec 24–27, 13:00–21:00, free entry (shopping and food stalls at your own cost)",
          "Where: the \"Jabeolle\" building at Ttukseom Hangang Park and under Cheongdam Bridge. Directly connected to Jayang Station (Line 7)",
          "Hangang Night Sauna: Dec 24–31, 16:00–22:00 daily, 6 sessions a day with up to 70 people each. Six sauna cabins and a lounge",
          "Book the sauna by Dec 30 on the official site winta.co.kr, or walk in on the day if spots remain. Bring your own sauna clothes",
          "The riverside is freezing at night, and a strong cold wave is forecast from around Dec 26. Dress warmly",
        ],
      },
    },
  },
  {
    id: "seoul-light-ddp-2026",
    photoCredit: "画像：ソウル市",
    art: "xmas",
    start: "2026-12-17",
    end: "2026-12-31",
    region: "seoul",
    tone: "rose",
    image: "/deals/seoul-light-ddp-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式画像：ソウル市", zh: "官方圖片：首爾市", en: "Official image: Seoul Metropolitan Government" },
    officialUrl: "https://mediahub.seoul.go.kr/archives/2020369",
    weather: "seoul",
    source: { name: "ソウル市", url: "https://mediahub.seoul.go.kr/archives/2020369", date: "2026-12-15" },
    checked: "2026-12-18",
    text: {
      ja: {
        title: "ソウルライトDDP 冬（東大門）",
        save: "DDPの外壁いっぱいのメディアアート、観覧無料",
        og: { big: "DDPのメディアアート 無料", small: "〜12/31　毎晩18時から　東大門デザインプラザ" },
        points: [
          "期間：2026/12/17〜12/31。東大門デザインプラザ（DDP）の正面と「オウルリム広場」一帯、観覧無料",
          "時間：日〜木 18:00〜22:00、金・土と12/24・25は23:00まで。12/31は23:00〜翌1:00に年越しカウントダウン",
          "テーマは「K-アイコニック・ライト」。ヘチ、カカオフレンズなどのキャラクター映像も",
          "12/24・25は追加映像、12/31は花火とライブの予定",
          "屋外なので夜はかなり冷えます。会場には寒さをしのぐ休憩所（寒波シェルター）もあります",
        ],
      },
      zh: {
        title: "首爾之光DDP 冬季（東大門）",
        save: "DDP外牆整面的媒體藝術，免費觀賞",
        og: { big: "DDP媒體藝術 免費觀賞", small: "到12/31　每晚18點起　東大門設計廣場" },
        points: [
          "期間：2026/12/17～12/31，東大門設計廣場（DDP）正面與「Oullim廣場」一帶，免費觀賞",
          "時間：週日～週四 18:00～22:00，週五・六與12/24・25到23:00；12/31 23:00～隔天1:00跨年倒數",
          "主題「K-Iconic Light」，有獬豸、Kakao Friends等角色影像",
          "12/24・25加映特別影像，12/31預計有煙火和現場演出",
          "戶外晚上很冷，現場設有禦寒休息區",
        ],
      },
      en: {
        title: "Seoul Light DDP Winter (Dongdaemun)",
        save: "Free media art projected across the DDP facade",
        og: { big: "Free media art at DDP", small: "Until 12/31 · from 18:00 nightly · Dongdaemun Design Plaza" },
        points: [
          "Dates: Dec 17–31, 2026, on the front of Dongdaemun Design Plaza (DDP) and around Eoullim Plaza, free",
          "Hours: Sun–Thu 18:00–22:00; Fri–Sat and Dec 24–25 until 23:00. New Year's countdown 23:00–1:00 on Dec 31",
          "Theme: K-Iconic Light, including character videos featuring Haechi and Kakao Friends",
          "Extra videos on Dec 24–25, and fireworks and live music planned on Dec 31",
          "It's outdoors and cold at night. There's a warming shelter on site",
        ],
      },
    },
  },
  {
    id: "seoul-plaza-skating-2026",
    photoCredit: "画像：ソウル市",
    start: "2026-12-18",
    end: "2027-02-09",
    region: "seoul",
    tone: "sky",
    image: "/deals/seoul-plaza-skating-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式ポスター：ソウル市", zh: "官方海報：首爾市", en: "Official poster: Seoul Metropolitan Government" },
    officialUrl: "https://mediahub.seoul.go.kr/archives/2020215",
    weather: "seoul",
    source: { name: "ソウル市", url: "https://mediahub.seoul.go.kr/archives/2020215", date: "2026-12-01" },
    checked: "2026-12-17",
    text: {
      ja: {
        title: "ソウル広場スケート場 12/18開場",
        save: "スケート靴・ヘルメット込みで1時間1,000ウォン、オープン初日12/18は無料",
        og: { big: "1時間 1,000ウォン", small: "12/18〜2/9　靴・ヘルメット込み　初日は無料" },
        points: [
          "期間：2026/12/18〜2027/2/9。ソウル市庁前のソウル広場（地下鉄 市庁駅5番出口）",
          "料金：1人1時間1,000ウォン（スケート靴・ヘルメット・ひざ当てのレンタル込み）。オープン初日の12/18は無料",
          "時間：日〜木 10:00〜21:30、金・土 10:00〜翌0:30、12/24・12/31 は翌1:00まで",
          "1回600人（ネット予約300人・当日券300人）。ネット予約はNAVER予約で毎週月曜10時に翌週分",
          "雨・大雪・強風の日や、PM2.5の警報が出た日は営業を中止します。行く前に天気の確認を",
        ],
      },
      zh: {
        title: "首爾廣場溜冰場 12/18開幕",
        save: "含溜冰鞋・安全帽租借1小時1,000韓元，12/18開幕當天免費",
        og: { big: "1小時 1,000韓元", small: "12/18～2/9　含鞋與安全帽　開幕日免費" },
        points: [
          "期間：2026/12/18～2027/2/9，首爾市廳前的首爾廣場（地鐵市廳站5號出口）",
          "費用：每人1小時1,000韓元（含溜冰鞋・安全帽・護膝租借），12/18開幕當天免費",
          "時間：週日～週四 10:00～21:30，週五・六 10:00～隔天0:30，12/24・12/31 到隔天1:00",
          "每場600人（網路預約300人・現場300人），網路預約在NAVER預約，每週一10點開放下週場次",
          "下雨・大雪・強風，或發布PM2.5警報時暫停營業，出門前先看天氣",
        ],
      },
      en: {
        title: "Seoul Plaza Ice Rink opens Dec 18",
        save: "1,000 won per hour including skates and helmet, free on opening day Dec 18",
        og: { big: "1,000 won per hour", small: "12/18–2/9 · skates & helmet included · free on opening day" },
        points: [
          "Dates: Dec 18, 2026 – Feb 9, 2027, at Seoul Plaza in front of City Hall (City Hall Station Exit 5)",
          "Price: 1,000 won per person per hour, including skates, helmet and knee pads. Free on opening day, Dec 18",
          "Hours: Sun–Thu 10:00–21:30, Fri–Sat 10:00–0:30, and until 1:00 on Dec 24 and Dec 31",
          "600 people per session (300 online bookings, 300 walk-in tickets). Online booking opens on NAVER Booking every Monday at 10:00 for the following week",
          "Closed on days with rain, heavy snow, strong wind or a PM2.5 alert. Check the weather before you go",
        ],
      },
    },
  },
  {
    id: "seoul-walking-tour",
    photoCredit: "写真：ソウル市",
    start: "2026-01-01",
    region: "seoul",
    tone: "mint",
    image: "/deals/seoul-walking-tour.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：ソウル市", zh: "官方照片：首爾市", en: "Official photo: Seoul Metropolitan Government" },
    officialUrl: { ja: "https://japanese.visitseoul.net/walking-tour", zh: "https://chinese.visitseoul.net/walking-tour" },
    weather: "seoul",
    source: { name: "ソウル市", url: "https://mediahub.seoul.go.kr/archives/2017175", date: "2026-02-20" },
    checked: "2026-12-15",
    text: {
      ja: {
        title: "ソウル市の無料ガイドツアー",
        save: "解説は無料。翌月分の予約は毎月15日から",
        og: { big: "日本語ガイドの街歩き 無料", small: "翌月分の予約は毎月15日から　Visit Seoulで申し込み" },
        points: [
          "ソウル市の「ソウル徒歩解説観光」。宮殿・韓屋村・城郭道など40以上のコース、所要は約2時間",
          "言語：日本語・中国語・英語など（コースにより異なる）",
          "予約：Visit Seoul（公式サイト）で、翌月分は毎月15日から。1回最大10人（景福宮・昌徳宮・昌慶宮は20人）",
          "2人以上で催行。1人だけの予約だと開催されません",
          "解説は無料、宮殿の入場料・交通費は自己負担。大雪の日は中止になることも",
        ],
      },
      zh: {
        title: "首爾市免費導覽（有中文）",
        save: "導覽免費，下個月的場次每月15日開放預約",
        og: { big: "中文導覽散步 免費", small: "下個月場次每月15日開放預約　在Visit Seoul申請" },
        points: [
          "首爾市「首爾徒步解說觀光」：宮殿・韓屋村・城郭步道等40多條路線，約2小時",
          "語言：中文・日文・英文等（依路線不同）",
          "預約：在Visit Seoul官網，下個月的場次每月15日開放。每場最多10人（景福宮・昌德宮・昌慶宮20人）",
          "2人以上才會成行，只有1人預約時不舉行",
          "導覽免費，宮殿門票・交通費自付。下大雪時可能取消",
        ],
      },
      en: {
        title: "Free Seoul walking tours with a guide",
        save: "Guiding is free. Bookings for next month open on the 15th",
        og: { big: "Free guided walking tours in English", small: "Next month's tours open on the 15th · apply on Visit Seoul" },
        points: [
          "Seoul's official walking tour program: more than 40 routes covering palaces, hanok villages and the city wall, about 2 hours each",
          "Languages: English, Japanese, Chinese and more (depends on the route)",
          "Booking: on Visit Seoul (official site), next month's slots open on the 15th. Up to 10 people per tour (20 for Gyeongbokgung, Changdeokgung and Changgyeonggung)",
          "Tours need at least 2 people. A booking with just one person won't run",
          "Guiding is free; palace admission and transport are at your own cost. Tours may be canceled on heavy snow days",
        ],
      },
    },
  },
  {
    id: "cheonggyecheon-light-2026",
    photoCredit: "写真：韓国観光公社",
    art: "xmas",
    start: "2026-12-11",
    end: "2026-12-31",
    region: "seoul",
    tone: "peach",
    image: "/deals/cheonggyecheon-light-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：韓国観光公社", zh: "照片：韓國觀光公社", en: "Photo: Korea Tourism Organization" },
    officialUrl: "https://www.khan.co.kr/en/article/202612101132027",
    weather: "seoul",
    source: { name: "スペシャルタイムス（主催：京郷新聞）", url: "https://www.specialtimes.co.kr/news/articleView.html?idxno=494352", date: "2026-12-05" },
    checked: "2026-12-15",
    text: {
      ja: {
        title: "清渓川の光（チョンゲチョン）",
        save: "清渓広場のイルミネーション、入場無料",
        og: { big: "清渓川の光 入場無料", small: "12/31まで　毎日18:00〜22:00　光化門から歩いてすぐ" },
        points: [
          "期間：2026/12/11〜12/31、毎日18:00〜22:00（入場無料）",
          "場所：清渓広場一帯（地下鉄5号線 光化門駅・1号線 市庁駅から徒歩圏）",
          "大きなツリー、光のオブジェ、フォトスポット。子ども（身長120cm以下）はミニ列車に無料で乗れます",
          "光化門のサンタ村（〜1/10）とあわせて歩けます",
          "川沿いは夜に冷えるので、手袋とマフラーがあると安心",
        ],
      },
      zh: {
        title: "清溪川之光",
        save: "清溪廣場的燈飾，免費參觀",
        og: { big: "清溪川之光 免費參觀", small: "到12/31　每天18:00～22:00　光化門走路就到" },
        points: [
          "期間：2026/12/11～12/31，每天18:00～22:00（免費）",
          "地點：清溪廣場一帶（地鐵5號線光化門站・1號線市廳站步行可到）",
          "大型聖誕樹、燈光裝置、拍照區。身高120公分以下的兒童可免費搭小火車",
          "可以和光化門的聖誕老人村（～1/10）一起逛",
          "河邊晚上很冷，帶手套和圍巾比較安心",
        ],
      },
      en: {
        title: "Cheonggyecheon Lights",
        save: "Free light displays at Cheonggye Plaza",
        og: { big: "Cheonggyecheon Lights · free", small: "Until 12/31 · 18:00–22:00 daily · short walk from Gwanghwamun" },
        points: [
          "Dates: Dec 11–31, 2026, 18:00–22:00 daily (free)",
          "Where: around Cheonggye Plaza (walking distance from Gwanghwamun Station on Line 5 and City Hall Station on Line 1)",
          "A big tree, light sculptures and photo spots. Kids up to 120 cm tall ride a mini train for free",
          "Easy to combine with the Gwanghwamun Santa Village (until Jan 10)",
          "It gets cold along the stream at night, so gloves and a scarf help",
        ],
      },
    },
  },
  {
    id: "seven-eleven-kitty-xmas-2026",
    photoCredit: "写真：セブンイレブン",
    art: "xmas",
    start: "2026-12-09",
    end: "2026-12-25",
    region: "all",
    tone: "rose",
    image: "/deals/seven-eleven-kitty-xmas-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：セブンイレブン", zh: "照片：7-ELEVEN", en: "Photo: 7-Eleven" },
    officialUrl: "https://www.7-eleven.co.kr/",
    weather: "seoul",
    source: { name: "セブンイレブン（聯合ニュース）", url: "https://supple.kr/news/cmxfeviljcheqdgw09e59ql6l", date: "2026-12-09" },
    checked: "2026-12-14",
    text: {
      ja: {
        title: "セブンイレブンのキティ・クリスマス",
        save: "キティのケーキが全国の店舗に、クリスマスグッズ4種も",
        og: { big: "キティのケーキ 全国販売中", small: "12/9〜 全国の店舗　手帳の再入荷は12/23" },
        points: [
          "ハローキティ ハートティラミス（小さめのケーキ2種）：予約分2万個が完売し、12/9から全国の店舗で販売",
          "クリスマスグッズ4種：キティのリース、ツリー型クッション、サンタ・雪だるま姿のぬいぐるみキーホルダー",
          "ハローキティ手帳：1週間で6万個完売、2回目の入荷は12/23予定",
          "価格・在庫は店舗ごとに違うので、見つけたら早めに",
        ],
      },
      zh: {
        title: "7-ELEVEN Kitty聖誕系列",
        save: "Kitty蛋糕全國門市販售，還有聖誕周邊4款",
        og: { big: "Kitty蛋糕 全國販售中", small: "12/9起全國門市　手帳12/23再到貨" },
        points: [
          "Hello Kitty愛心提拉米蘇（小份量蛋糕2款）：預購2萬個完售，12/9起全國門市現場販售",
          "聖誕周邊4款：Kitty花圈、聖誕樹抱枕、聖誕老人・雪人造型玩偶吊飾",
          "Hello Kitty手帳：一週賣出6萬本，第二批預計12/23到貨",
          "價格和庫存依門市不同，看到就早點下手",
        ],
      },
      en: {
        title: "7-Eleven Hello Kitty Christmas",
        save: "Hello Kitty cakes at stores nationwide, plus 4 Christmas goods",
        og: { big: "Hello Kitty cakes on sale nationwide", small: "From 12/9 at stores nationwide · planner restock on 12/23" },
        points: [
          "Hello Kitty Heart Tiramisu (two small cakes): 20,000 pre-orders sold out, now on sale at stores nationwide from Dec 9",
          "Four Christmas goods: a Kitty wreath, a tree-shaped cushion, and Santa and snowman plush keychains",
          "Hello Kitty planner: 60,000 sold out in a week, second restock planned for Dec 23",
          "Prices and stock vary by store, so grab one when you see it",
        ],
      },
    },
  },
  {
    id: "subway-tag-off-penalty",
    photoCredit: "写真：ニューシス",
    start: "2026-03-07",
    region: "seoul",
    tone: "periwinkle",
    image: "/deals/subway-tag-off-penalty.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：ニューシス", zh: "照片：Newsis", en: "Photo: Newsis" },
    officialUrl: "https://mediahub.seoul.go.kr/archives/2017343",
    weather: "seoul",
    source: { name: "ソウル市", url: "https://mediahub.seoul.go.kr/archives/2017343", date: "2026-03-05" },
    checked: "2026-12-14",
    text: {
      ja: {
        title: "ソウルの地下鉄、降りる時のタッチを忘れずに",
        save: "降車タッチを忘れると、次に乗る時に基本運賃が追加",
        og: { big: "降りる時もピッ！忘れると1,550ウォン追加", small: "首都圏の地下鉄　交通カード（T-money等）が対象" },
        points: [
          "2026/3/7から：地下鉄だけを使って降りる時にカードをタッチしないと、次の乗車時に基本運賃が追加",
          "追加額：大人1,550ウォン、青少年900ウォン、子ども550ウォン",
          "対象：T-moneyなどの交通カード（前払い・後払い）。定期券・1回券は対象外",
          "範囲：ソウルを含む首都圏の地下鉄全体",
        ],
      },
      zh: {
        title: "首爾地鐵，下車也要記得刷卡",
        save: "下車忘了刷卡，下次搭車會多扣基本車資",
        og: { big: "下車也要嗶！忘了多扣1,550韓元", small: "首都圈地鐵　交通卡（T-money等）適用" },
        points: [
          "2026/3/7起：只搭地鐵、下車時沒刷卡，下次搭車會自動多扣基本車資",
          "多扣金額：成人1,550韓元、青少年900韓元、兒童550韓元",
          "適用：T-money等交通卡（預付・後付）。定期票・單程票除外",
          "範圍：包含首爾在內的首都圈地鐵全線",
        ],
      },
      en: {
        title: "Seoul subway: don't forget to tap out",
        save: "Forget to tap your card when you exit and the base fare is added on your next ride",
        og: { big: "Tap out too! Forget and pay 1,550 won extra", small: "Seoul-area subway · transit cards like T-money" },
        points: [
          "From Mar 7, 2026: if you ride only the subway and don't tap your card when exiting, the base fare is added on your next ride",
          "Extra charge: 1,550 won for adults, 900 won for teens, 550 won for children",
          "Applies to transit cards such as T-money (prepaid and postpaid). Not commuter passes or single-journey tickets",
          "Covers the whole Seoul metropolitan subway network",
        ],
      },
    },
  },
  {
    id: "gwanghwamun-market-2026",
    photoCredit: "写真：ソウル市",
    art: "xmas",
    start: "2026-12-11",
    end: "2027-01-10",
    region: "seoul",
    tone: "butter",
    image: "/deals/gwanghwamun-market-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：ソウル市", zh: "照片：首爾市", en: "Photo: Seoul Metropolitan Government" },
    officialUrl: {
      ja: "https://japanese.visitseoul.net/events/2026GwanghwamunMarket/JPP0rc1ic",
      zh: "https://tchinese.visitseoul.net/events/2026GwanghwamunMarket/TCP0rc1ic",
    },
    weather: "seoul",
    source: { name: "ソウル市", url: "https://news.seoul.go.kr/culture/?p=535603", date: "2026-12-08" },
    checked: "2026-12-09",
    text: {
      ja: {
        title: "光化門マーケット「時が止まったサンタ村」",
        save: "光化門広場のクリスマスマーケット、入場無料",
        og: { big: "光化門のサンタ村 入場無料", small: "12/11〜1/10　17:30〜22:00（金・土は22:30まで）　屋外" },
        points: [
          "期間：2026/12/11〜2027/1/10",
          "時間：日〜木 17:30〜22:00、金・土 17:30〜22:30",
          "場所：光化門広場南側〜世宗路公園一帯（地下鉄5号線 光化門駅すぐ）",
          "クリスマス雑貨・屋台グルメの販売。入場無料（主催：ソウル観光財団）",
          "すべて屋外。夜に行くなら気温と風を先にチェック",
        ],
      },
      zh: {
        title: "光化門市集「時間停止的聖誕老人村」",
        save: "光化門廣場的聖誕市集，免費入場",
        og: { big: "光化門聖誕老人村 免費入場", small: "12/11～1/10　17:30～22:00（週五・六到22:30）　戶外" },
        points: [
          "期間：2026/12/11～2027/1/10",
          "時間：週日～週四 17:30～22:00，週五・六 17:30～22:30",
          "地點：光化門廣場南側～世宗路公園一帶（地鐵5號線光化門站旁）",
          "販售聖誕小物與小吃。免費入場（主辦：首爾觀光財團）",
          "全部在戶外，晚上去之前先看氣溫和風",
        ],
      },
      en: {
        title: "Gwanghwamun Market \"Santa Village Where Time Stopped\"",
        save: "Free Christmas market at Gwanghwamun Square",
        og: { big: "Gwanghwamun Santa Village · free", small: "12/11–1/10 · 17:30–22:00 (Fri–Sat until 22:30) · outdoors" },
        points: [
          "Dates: Dec 11, 2026 – Jan 10, 2027",
          "Hours: Sun–Thu 17:30–22:00, Fri–Sat 17:30–22:30",
          "Where: south end of Gwanghwamun Square to Sejong-ro Park (right by Gwanghwamun Station, Line 5)",
          "Christmas goods and street food stalls. Free entry (hosted by Seoul Tourism Organization)",
          "Everything is outdoors. If you go at night, check the temperature and wind first",
        ],
      },
    },
  },
  {
    id: "gwangbok-tree-2026",
    photoCredit: "写真：韓国観光公社",
    art: "xmas",
    start: "2026-12-04",
    end: "2027-01-31",
    region: "busan",
    tone: "lavender",
    image: "/deals/gwangbok-tree-2026.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "写真：韓国観光公社", zh: "照片：韓國觀光公社", en: "Photo: Korea Tourism Organization" },
    officialUrl: {
      ja: "https://www.visitbusan.net/index.do?menuCd=DOM_000000401005001000&uc_seq=449&lang_cd=ja",
      zh: "https://www.visitbusan.net/index.do?menuCd=DOM_000000601005001000&uc_seq=449&lang_cd=cnb",
    },
    weather: "busan",
    source: { name: "釜山広域市", url: "https://www.busan.go.kr/eng/ai-translated-press-releases/1766549", date: "2026-12-08" },
    checked: "2026-12-10",
    text: {
      ja: {
        title: "釜山・光復路 冬のツリー祭り",
        save: "南浦洞のイルミネーション通り、入場無料",
        og: { big: "光り輝く通り 入場無料", small: "〜1/31　17:30〜22:30　12/12(土)夜はパレード" },
        points: [
          "期間：2026/12/4〜2027/1/31、17:30〜22:30（入場無料、主催：釜山中区）",
          "場所：光復路・光復中央路一帯（地下鉄1号線 南浦駅すぐ）",
          "12/12(土) 15:00〜21:00 ストリートフェスタ。20:00〜21:00 人工雪のパレード（光復路〜南浦駅7番出口）",
          "12/24・25 サンタが光復路を散歩",
          "すべて屋外。夜に行くなら気温と風を先にチェック",
        ],
      },
      zh: {
        title: "釜山・光復路冬季聖誕樹慶典",
        save: "南浦洞的燈飾街，免費入場",
        og: { big: "整條街的燈飾 免費入場", small: "～1/31　17:30～22:30　12/12(六)晚上有遊行" },
        points: [
          "期間：2026/12/4～2027/1/31，17:30～22:30（免費，主辦：釜山中區）",
          "地點：光復路・光復中央路一帶（地鐵1號線南浦站旁）",
          "12/12(六) 15:00～21:00 街頭慶典，20:00～21:00 人工雪遊行（光復路～南浦站7號出口）",
          "12/24・25 聖誕老人在光復路散步",
          "全部在戶外，晚上去之前先看氣溫和風",
        ],
      },
      en: {
        title: "Busan Gwangbok-ro Winter Tree Festival",
        save: "Free light-filled streets in Nampo-dong",
        og: { big: "Streets full of lights · free", small: "Until 1/31 · 17:30–22:30 · parade on the night of 12/12 (Sat)" },
        points: [
          "Dates: Dec 4, 2026 – Jan 31, 2027, 17:30–22:30 (free, hosted by Jung-gu, Busan)",
          "Where: around Gwangbok-ro and Gwangbok Jungang-ro (right by Nampo Station, Line 1)",
          "Dec 12 (Sat) 15:00–21:00 street festa, with an artificial-snow parade 20:00–21:00 (Gwangbok-ro to Nampo Station Exit 7)",
          "Santa strolls along Gwangbok-ro on Dec 24–25",
          "Everything is outdoors. If you go at night, check the temperature and wind first",
        ],
      },
    },
  },
  {
    id: "climate-card-short-term",
    start: "2024-07-01",
    region: "seoul",
    tone: "mint",
    image: "/deals/climate-card-short-term.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：ソウル市", zh: "官方照片：首爾市", en: "Official photo: Seoul Metropolitan Government" },
    officialUrl: {
      ja: "https://japanese.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=140663",
      zh: "https://big5chinese.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=140663",
      en: "https://english.visitkorea.or.kr/svc/contents/infoBscView.do?vcontsId=140663",
    },
    weather: "seoul",
    source: { name: "VISITKOREA", url: "https://english.visitkorea.or.kr/svc/contents/infoBscView.do?vcontsId=140663" },
    checked: "2026-12-07",
    text: {
      ja: {
        title: "気候同行カード 旅行者用短期券（ソウル）",
        save: "ソウルの地下鉄・バスが乗り放題、1日5,000ウォンから",
        points: [
          "1日 5,000／2日 8,000／3日 10,000／5日 15,000／7日 20,000ウォン（カード代 3,000ウォン別）",
          "新盆唐線・GTXは対象外。ソウル市外の駅で降りると追加料金",
          "チャージした瞬間から使用開始、期間の途中で変更・再チャージはできない",
          "⚠ 購入・チャージは現金か韓国で発行されたカードのみ。観光案内所・駅の窓口・一部コンビニで購入",
        ],
      },
      zh: {
        title: "氣候同行卡 觀光客短期券（首爾）",
        save: "首爾地鐵、公車無限搭乘，1天5,000韓元起",
        points: [
          "1天 5,000／2天 8,000／3天 10,000／5天 15,000／7天 20,000韓元（卡片另付3,000韓元）",
          "新盆唐線、GTX不適用；在首爾市外車站下車需補票",
          "儲值後立即開始計算，期間內不能更改或再次儲值",
          "⚠ 購買與儲值只能用現金或韓國發行的卡片。可在觀光服務中心、車站窗口及部分便利商店購買",
        ],
      },
      en: {
        title: "Climate Card short-term pass for visitors (Seoul)",
        save: "Unlimited Seoul subway and bus rides from 5,000 won a day",
        points: [
          "1 day 5,000 / 2 days 8,000 / 3 days 10,000 / 5 days 15,000 / 7 days 20,000 won (card costs 3,000 won extra)",
          "Not valid on the Shinbundang Line or GTX. Exiting at stations outside Seoul costs extra",
          "The pass starts the moment you charge it, and you can't change or recharge it mid-period",
          "⚠ Buy and charge with cash or a Korean-issued card only. Sold at tourist information centers, station counters and some convenience stores",
        ],
      },
    },
  },
  {
    id: "k-tour-pass-busan",
    art: "plane",
    start: "2026-10-01",
    region: "busan",
    tone: "peach",
    image: "/deals/k-tour-pass-busan.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式バナー：韓国観光公社", zh: "官方橫幅：韓國觀光公社", en: "Official banner: Korea Tourism Organization" },
    officialUrl: {
      ja: "https://japanese.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=1593470",
      zh: "https://big5chinese.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=1593470",
    },
    weather: "busan",
    source: { name: "Korea.net", url: "https://www.korea.net/NewsFocus/FoodTravel/view?articleId=300427", date: "2026-10-01" },
    checked: "2026-12-07",
    text: {
      ja: {
        title: "K-Tour Pass（釜山）",
        save: "15,000ウォンで釜山行き長距離交通40%オフ＋観光地1か所無料",
        og: { big: "釜山行き交通 40%オフ", small: "K-Tour Pass 15,000ウォン　観光地1か所無料つき" },
        points: [
          "1日型：釜山へ行く都市間交通が40%オフ。KORAIL型（2〜5日）：KORAILパスの購入割引",
          "どちらも釜山の有料観光地35か所から1か所無料、提携約50店で割引",
          "Klook・HopnHopのアプリ・サイトで購入（外国人のみ）。交通カードは仁川・金浦・金海空港、ソウル駅・釜山駅のキオスクで無料発行",
          "試行事業のため、終了日は公式発表を確認",
        ],
      },
      zh: {
        title: "K-Tour Pass（釜山）",
        save: "15,000韓元：前往釜山的城際交通6折＋1處景點免費",
        og: { big: "前往釜山交通 6折", small: "K-Tour Pass 15,000韓元　含1處景點免費" },
        points: [
          "一日型：前往釜山的城際交通6折。KORAIL型（2～5天）：購買KORAIL PASS享折扣",
          "兩種都可在釜山35處收費景點中免費參觀1處，約50家合作店家享優惠",
          "在Klook、HopnHop的App或網站購買（限外國旅客）。交通卡可在仁川、金浦、金海機場及首爾站、釜山站的自助機免費領取",
          "目前為試辦，結束日期請以官方公告為準",
        ],
      },
      en: {
        title: "K-Tour Pass (Busan)",
        save: "15,000 won for 40% off intercity transport to Busan plus one free attraction",
        points: [
          "1-day type: 40% off intercity transport to Busan. KORAIL type (2–5 days): a discount on the KORAIL Pass",
          "Both include one free entry from 35 paid attractions in Busan and discounts at about 50 partner shops",
          "Buy on the Klook or HopnHop app or website (foreigners only). Transit cards are issued free at kiosks in Incheon, Gimpo and Gimhae airports and at Seoul and Busan stations",
          "It's a pilot program, so check official announcements for the end date",
        ],
      },
    },
  },
  {
    id: "bus-discount-2026-summer",
    start: "2026-06-15",
    end: "2026-07-14",
    region: "all",
    tone: "slate",
    image: "/deals/bus-discount-2026-summer.jpg",
    imageSourceType: "ai-fallback",
    imageCredit: { ja: "AIイメージ（公式画像なし）", zh: "AI 示意圖（無官方圖片）", en: "AI image (no official image)" },
    officialUrl: "https://www.mcst.go.kr/english/policy/pressView.jsp?pSeq=644",
    source: { name: "MCST", url: "https://www.mcst.go.kr/english/policy/pressView.jsp?pSeq=644" },
    checked: "2026-12-07",
    text: {
      ja: { title: "高速・市外バス 外国人割引", save: "予約時5,000ウォン割引（6/15〜7/14）", points: [] },
      zh: { title: "高速・市外巴士 外國旅客折扣", save: "訂票時折抵5,000韓元（6/15～7/14）", points: [] },
      en: { title: "Express & intercity bus discount for foreigners", save: "5,000 won off when booking (Jun 15 – Jul 14)", points: [] },
    },
  },
];

export type DealStatus = "soon" | "live" | "ended";

/** today: KST YYYY-MM-DD */
export function dealStatus(d: Deal, today: string): DealStatus {
  if (d.end && d.end < today) return "ended";
  if (d.start > today) return "soon";
  return "live";
}

/**
 * 혜택 카드의 날씨 링크가 열 기간 (2026-12-29 SK). 없으면 null = 날씨 화면 기본 기간(주말).
 * - 사흘까지인 행사(해맞이·제야)는 그 날들 그대로
 * - 긴 행사는 주말이 기간 안이면 기본 그대로, 아직 안 시작했거나 주말 전에 끝나면 남은 기간의 처음 이틀
 * - 16일 예보 밖이면 null
 */
export function dealWeatherPeriod(d: Deal, today: string): { from: string; to: string } | null {
  const [start, end] = d.weatherDays ?? [d.start, d.end ?? "9999-12-31"];
  if (start > lastDay(today) || end < today) return null;
  const { from, to } = clampPeriod(start, end, today);
  if (daysBetween(from, to) <= 2) return { from, to };
  const w = chipPeriod("weekend", today);
  return w.from >= from && w.to <= to ? null : { from, to: addDays(from, 1) };
}

/** 두 KST 날짜 사이 날 수 */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function kstToday(now = Date.now()): string {
  return new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
}

/** 곧 시작(30일 안)하거나 진행 중인 혜택 수와 가장 가까운 "곧 시작" 혜택 */
export function dealsSummary(today: string, locale?: DealLocale): { active: number; next?: { deal: Deal; days: number } } {
  let active = 0;
  let next: { deal: Deal; days: number } | undefined;
  for (const d of DEALS) {
    if (locale && !d.text[locale]) continue;
    const s = dealStatus(d, today);
    if (s === "ended") continue;
    if (s === "soon") {
      const days = daysBetween(today, d.start);
      if (days > 30) continue;
      if (!next || days < next.days) next = { deal: d, days };
    }
    active++;
  }
  return { active, next };
}
