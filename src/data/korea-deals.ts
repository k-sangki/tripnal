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
 */
export type DealLocale = "ja" | "zh";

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
  return d.officialUrl[locale] ?? d.officialUrl.ja ?? d.officialUrl.zh ?? d.source.url;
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
    imageCredit: { ja: "公式写真：韓国訪問委員会", zh: "官方照片：韓國訪問委員會" },
    officialUrl: {
      ja: "https://jp.koreagrandsale.co.kr/",
      zh: "https://tw.koreagrandsale.co.kr/",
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
    imageCredit: { ja: "AIイメージ（公式画像なし）", zh: "AI 示意圖（無官方圖片）" },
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
    imageCredit: { ja: "写真：釜山水営区（広安里Mドローンショー）", zh: "照片：釜山水營區（廣安里M無人機秀）" },
    officialUrl: {
      ja: "https://www.gwangallimdrone.co.kr/notice-en/gwangalli-m-dronexlaser-show-dec-31-thu-new-years-countdown-special-show",
      zh: "https://www.gwangallimdrone.co.kr/notice-en/gwangalli-m-dronexlaser-show-dec-31-thu-new-years-countdown-special-show",
    },
    weather: "gwangalli-beach",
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
    imageCredit: { ja: "写真：韓国観光公社", zh: "照片：韓國觀光公社" },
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
    imageCredit: { ja: "写真：韓国観光公社", zh: "照片：韓國觀光公社" },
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
    imageCredit: { ja: "公式写真：慶州市", zh: "官方照片：慶州市" },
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
    imageCredit: { ja: "公式写真：ソウル市", zh: "官方照片：首爾市" },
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
    imageCredit: { ja: "公式画像：ソウル市", zh: "官方圖片：首爾市" },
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
    imageCredit: { ja: "公式ポスター：ソウル市", zh: "官方海報：首爾市" },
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
    imageCredit: { ja: "公式写真：ソウル市", zh: "官方照片：首爾市" },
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
    imageCredit: { ja: "写真：韓国観光公社", zh: "照片：韓國觀光公社" },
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
    imageCredit: { ja: "写真：セブンイレブン", zh: "照片：7-ELEVEN" },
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
    imageCredit: { ja: "写真：ニューシス", zh: "照片：Newsis" },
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
    imageCredit: { ja: "写真：ソウル市", zh: "照片：首爾市" },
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
    imageCredit: { ja: "写真：韓国観光公社", zh: "照片：韓國觀光公社" },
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
    },
  },
  {
    id: "climate-card-short-term",
    start: "2024-07-01",
    region: "seoul",
    tone: "mint",
    image: "/deals/climate-card-short-term.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式写真：ソウル市", zh: "官方照片：首爾市" },
    officialUrl: {
      ja: "https://japanese.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=140663",
      zh: "https://big5chinese.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=140663",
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
    },
  },
  {
    id: "k-tour-pass-busan",
    start: "2026-10-01",
    region: "busan",
    tone: "peach",
    image: "/deals/k-tour-pass-busan.jpg",
    imageSourceType: "official",
    imageCredit: { ja: "公式バナー：韓国観光公社", zh: "官方橫幅：韓國觀光公社" },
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
        points: [
          "一日型：前往釜山的城際交通6折。KORAIL型（2～5天）：購買KORAIL PASS享折扣",
          "兩種都可在釜山35處收費景點中免費參觀1處，約50家合作店家享優惠",
          "在Klook、HopnHop的App或網站購買（限外國旅客）。交通卡可在仁川、金浦、金海機場及首爾站、釜山站的自助機免費領取",
          "目前為試辦，結束日期請以官方公告為準",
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
    imageCredit: { ja: "AIイメージ（公式画像なし）", zh: "AI 示意圖（無官方圖片）" },
    officialUrl: "https://www.mcst.go.kr/english/policy/pressView.jsp?pSeq=644",
    source: { name: "MCST", url: "https://www.mcst.go.kr/english/policy/pressView.jsp?pSeq=644" },
    checked: "2026-12-07",
    text: {
      ja: { title: "高速・市外バス 外国人割引", save: "予約時5,000ウォン割引（6/15〜7/14）", points: [] },
      zh: { title: "高速・市外巴士 外國旅客折扣", save: "訂票時折抵5,000韓元（6/15～7/14）", points: [] },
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
