/**
 * 외국어 검색창에서 이름으로 찾는 한국 관광지 (2026-12-29 SK).
 * 페이지는 만들지 않는다. 좌표도 저장하지 않는다 (카카오 검색 결과는 저장 금지) —
 * 이름이 맞으면 한글 검색어로 카카오에서 그때그때 찾고, 화면엔 "景福宮（경복궁）"처럼 두 이름을 같이 보인다.
 *
 * 한 줄: 한글 | 영어 | 일본어 | 중국어(번체) | 지역 | 카카오 검색어(한글 이름과 다를 때만)
 * 이름이 여럿이면 "/"로 나눈다. 맨 앞이 화면에 보이는 이름, 나머지는 검색에만 쓴다 (읽기·줄임말).
 * 간체·일본 신자체는 foldName이 모아 주므로 따로 적지 않는다.
 */
export type SpotRegion =
  | "seoul" | "gyeonggi" | "incheon" | "gangwon" | "busan" | "daegu" | "ulsan" | "gyeongbuk" | "gyeongnam"
  | "gwangju" | "jeonbuk" | "jeonnam" | "daejeon" | "chungnam" | "chungbuk" | "jeju";

/** ko: 카카오 주소가 시작하는 말 (검색 결과가 엉뚱한 지역이면 버린다) */
export const SPOT_REGIONS: Record<SpotRegion, { ko: string[]; en: string; ja: string; zh: string }> = {
  seoul: { ko: ["서울"], en: "Seoul, South Korea", ja: "韓国・ソウル", zh: "韓國・首爾" },
  gyeonggi: { ko: ["경기"], en: "Gyeonggi-do, South Korea", ja: "韓国・京畿道", zh: "韓國・京畿道" },
  incheon: { ko: ["인천"], en: "Incheon, South Korea", ja: "韓国・仁川", zh: "韓國・仁川" },
  gangwon: { ko: ["강원"], en: "Gangwon-do, South Korea", ja: "韓国・江原道", zh: "韓國・江原道" },
  busan: { ko: ["부산"], en: "Busan, South Korea", ja: "韓国・釜山", zh: "韓國・釜山" },
  daegu: { ko: ["대구"], en: "Daegu, South Korea", ja: "韓国・大邱", zh: "韓國・大邱" },
  ulsan: { ko: ["울산"], en: "Ulsan, South Korea", ja: "韓国・蔚山", zh: "韓國・蔚山" },
  gyeongbuk: { ko: ["경북", "경상북도"], en: "Gyeongsangbuk-do, South Korea", ja: "韓国・慶尚北道", zh: "韓國・慶尚北道" },
  gyeongnam: { ko: ["경남", "경상남도"], en: "Gyeongsangnam-do, South Korea", ja: "韓国・慶尚南道", zh: "韓國・慶尚南道" },
  gwangju: { ko: ["광주", "전남광주"], en: "Gwangju, South Korea", ja: "韓国・光州", zh: "韓國・光州" },
  jeonbuk: { ko: ["전북"], en: "Jeonbuk, South Korea", ja: "韓国・全北", zh: "韓國・全北" },
  jeonnam: { ko: ["전남", "전라남도"], en: "Jeollanam-do, South Korea", ja: "韓国・全羅南道", zh: "韓國・全羅南道" },
  daejeon: { ko: ["대전"], en: "Daejeon, South Korea", ja: "韓国・大田", zh: "韓國・大田" },
  chungnam: { ko: ["충남", "충청남도"], en: "Chungcheongnam-do, South Korea", ja: "韓国・忠清南道", zh: "韓國・忠清南道" },
  chungbuk: { ko: ["충북", "충청북도"], en: "Chungcheongbuk-do, South Korea", ja: "韓国・忠清北道", zh: "韓國・忠清北道" },
  jeju: { ko: ["제주"], en: "Jeju Island, South Korea", ja: "韓国・済州島", zh: "韓國・濟州島" },
};

const RAW = `
경복궁|Gyeongbokgung Palace|景福宮/キョンボックン|景福宮|seoul
창덕궁|Changdeokgung Palace|昌徳宮/チャンドックン|昌德宮|seoul
창경궁|Changgyeonggung Palace|昌慶宮/チャンギョングン|昌慶宮|seoul
덕수궁|Deoksugung Palace|徳寿宮/トクスグン|德壽宮|seoul
경희궁|Gyeonghuigung Palace|慶熙宮/キョンヒグン|慶熙宮|seoul
종묘|Jongmyo Shrine|宗廟/チョンミョ|宗廟|seoul
광화문|Gwanghwamun Gate|光化門/クァンファムン|光化門|seoul
광화문광장|Gwanghwamun Square|光化門広場|光化門廣場|seoul
청와대|Blue House/Cheong Wa Dae/Cheongwadae|青瓦台/チョンワデ|青瓦台|seoul
북촌한옥마을|Bukchon Hanok Village|北村韓屋村/プクチョン|北村韓屋村|seoul
익선동|Ikseon-dong|益善洞/イクソンドン|益善洞|seoul|익선동 한옥거리
인사동|Insadong|仁寺洞/インサドン|仁寺洞|seoul|인사동 쌈지길
삼청동|Samcheong-dong|三清洞/サムチョンドン|三清洞|seoul|삼청동문화거리
명동|Myeongdong|明洞/ミョンドン|明洞|seoul|명동거리
명동성당|Myeongdong Cathedral|明洞聖堂|明洞聖堂/明洞大教堂|seoul
남대문시장|Namdaemun Market|南大門市場/ナムデムンシジャン|南大門市場|seoul
숭례문|Sungnyemun Gate/Namdaemun Gate|崇礼門/南大門/ナムデムン|崇禮門/南大門|seoul
흥인지문|Heunginjimun Gate/Dongdaemun Gate|東大門/興仁之門/トンデムン|東大門/興仁之門|seoul
동대문디자인플라자|Dongdaemun Design Plaza/DDP|東大門デザインプラザ/DDP|東大門設計廣場/DDP|seoul
광장시장|Gwangjang Market|広蔵市場/クァンジャンシジャン|廣藏市場|seoul
통인시장|Tongin Market|通仁市場/トンインシジャン|通仁市場|seoul
망원시장|Mangwon Market|望遠市場/マンウォンシジャン|望遠市場|seoul
청계천|Cheonggyecheon Stream|清渓川/チョンゲチョン|清溪川|seoul|청계광장
남산서울타워|N Seoul Tower/Namsan Tower/Seoul Tower|Nソウルタワー/南山タワー/ソウルタワー/ナムサンタワー|N首爾塔/南山塔/首爾塔/南山首爾塔|seoul|남산서울타워
남산골한옥마을|Namsangol Hanok Village|南山コル韓屋村/ナムサンゴル|南山谷韓屋村|seoul
홍대|Hongdae|弘大/ホンデ/弘大入口|弘大/弘大商圈|seoul|홍대걷고싶은거리
연남동|Yeonnam-dong|延南洞/ヨンナムドン|延南洞|seoul|연남동 경의선숲길
신촌|Sinchon|新村/シンチョン|新村|seoul|신촌역 2호선
이태원|Itaewon|梨泰院/イテウォン|梨泰院|seoul|이태원역
한남동|Hannam-dong|漢南洞/ハンナムドン|漢南洞|seoul|한남동 카페거리
성수동|Seongsu-dong|聖水洞/ソンスドン/聖水/ソンス|聖水洞/聖水|seoul|성수동카페거리
서울숲|Seoul Forest|ソウルの森/ソウルスプ|首爾林/首爾森林|seoul
강남|Gangnam|江南/カンナム|江南|seoul|강남역 2호선
가로수길|Garosu-gil|カロスキル/新沙洞カロスキル|林蔭道/新沙洞林蔭道|seoul|신사동 가로수길
압구정|Apgujeong|狎鴎亭/アックジョン|狎鷗亭|seoul|압구정로데오거리
청담동|Cheongdam-dong|清潭洞/チョンダムドン|清潭洞|seoul|청담동명품거리
코엑스|COEX|COEX/コエックス|COEX|seoul
별마당도서관|Starfield Library|ピョルマダン図書館|星空圖書館/星田圖書館|seoul
봉은사|Bongeunsa Temple|奉恩寺/ポンウンサ|奉恩寺|seoul
롯데월드|Lotte World|ロッテワールド|樂天世界|seoul|롯데월드 어드벤처
롯데월드타워|Lotte World Tower/Seoul Sky|ロッテワールドタワー/ソウルスカイ|樂天世界塔|seoul
석촌호수|Seokchon Lake|石村湖/ソクチョン湖|石村湖|seoul
잠실|Jamsil|蚕室/チャムシル|蠶室|seoul|잠실역
잠실종합운동장|Jamsil Sports Complex|蚕室総合運動場|蠶室綜合運動場|seoul
올림픽공원|Olympic Park|オリンピック公園|奧林匹克公園|seoul
KSPO DOME|KSPO DOME/Olympic Gymnastics Arena|KSPO DOME/オリンピック体操競技場|KSPO DOME/奧林匹克體操競技場|seoul|올림픽공원 KSPO DOME
고척스카이돔|Gocheok Sky Dome|高尺スカイドーム/コチョクスカイドーム|高尺天空巨蛋|seoul
여의도한강공원|Yeouido Hangang Park|汝矣島漢江公園/ヨイド漢江公園|汝矣島漢江公園|seoul
더현대 서울|The Hyundai Seoul|ザ・現代ソウル/ザ・ヒョンデソウル|現代百貨首爾/The Hyundai Seoul|seoul
반포한강공원|Banpo Hangang Park|盤浦漢江公園/パンポ漢江公園|盤浦漢江公園|seoul
뚝섬한강공원|Ttukseom Hangang Park|トゥクソム漢江公園|纛島漢江公園|seoul
노량진수산시장|Noryangjin Fish Market|鷺梁津水産市場/ノリャンジン水産市場|鷺梁津水產市場|seoul
국립중앙박물관|National Museum of Korea|国立中央博物館|國立中央博物館|seoul
전쟁기념관|War Memorial of Korea|戦争記念館|戰爭紀念館|seoul
용산|Yongsan|龍山/ヨンサン|龍山|seoul|용산역 1호선
서울역|Seoul Station|ソウル駅|首爾站/首爾車站|seoul
낙산공원|Naksan Park|駱山公園/ナクサン公園|駱山公園|seoul
이화벽화마을|Ihwa Mural Village|梨花洞壁画村|梨花洞壁畫村|seoul
대학로|Daehangno|大学路/テハンノ|大學路|seoul|마로니에공원
이화여자대학교|Ewha Womans University|梨花女子大学/梨大/イデ|梨花女子大學/梨大|seoul|이화여대
하늘공원|Haneul Park|ハヌル公園|天空公園|seoul
어린이대공원|Children's Grand Park|子供大公園/こども大公園/オリニ大公園|兒童大公園|seoul|서울어린이대공원
조계사|Jogyesa Temple|曹渓寺/チョゲサ|曹溪寺|seoul
은평한옥마을|Eunpyeong Hanok Village|恩平韓屋村/ウンピョン韓屋村|恩平韓屋村|seoul
인왕산|Inwangsan|仁王山/イナンサン|仁王山|seoul
관악산|Gwanaksan|冠岳山/クァナクサン|冠岳山|seoul
도봉산|Dobongsan|道峰山/トボンサン|道峰山|seoul
김포공항|Gimpo Airport/Gimpo International Airport|金浦空港/キンポ空港/金浦国際空港|金浦機場/金浦國際機場|seoul|김포국제공항
인천공항|Incheon Airport/Incheon International Airport|仁川空港/インチョン空港/仁川国際空港|仁川機場/仁川國際機場|incheon|인천국제공항 제1여객터미널
송도 센트럴파크|Songdo Central Park|松島セントラルパーク/ソンドセントラルパーク|松島中央公園|incheon
인천 차이나타운|Incheon Chinatown|仁川チャイナタウン|仁川中華街|incheon
월미도|Wolmido|月尾島/ウォルミド|月尾島|incheon
을왕리해수욕장|Eurwangni Beach|乙旺里海水浴場/ウルワンニ|乙旺里海水浴場|incheon
강화도|Ganghwado|江華島/カンファド|江華島|incheon|강화군청
한국민속촌|Korean Folk Village|韓国民俗村|韓國民俗村|gyeonggi
수원화성|Suwon Hwaseong Fortress/Hwaseong Fortress|水原華城/スウォンファソン|水原華城|gyeonggi
헤이리예술마을|Heyri Art Village|ヘイリ芸術村|Heyri藝術村|gyeonggi
도라전망대|Dora Observatory|都羅展望台/トラ展望台|都羅展望台/都羅瞭望台|gyeonggi
광명동굴|Gwangmyeong Cave|光明洞窟|光明洞窟|gyeonggi
아침고요수목원|The Garden of Morning Calm/Garden of Morning Calm|アチムゴヨ樹木園/朝の静けさ樹木園|晨靜樹木園|gyeonggi
쁘띠프랑스|Petite France|プチフランス|小法國村|gyeonggi
가평|Gapyeong|加平/カピョン|加平|gyeonggi|가평군청
남한산성|Namhansanseong Fortress|南漢山城/ナマンサンソン|南漢山城|gyeonggi|남한산성도립공원
두물머리|Dumulmeori|トゥムルモリ|兩水頭|gyeonggi
킨텍스|KINTEX|KINTEX/キンテックス|KINTEX|gyeonggi|킨텍스 제1전시장
고양종합운동장|Goyang Stadium/Goyang Sports Complex|高陽総合運動場/コヤン総合運動場|高陽綜合運動場|gyeonggi
서울대공원|Seoul Grand Park|ソウル大公園|首爾大公園|gyeonggi
서울랜드|Seoul Land|ソウルランド|首爾樂園|gyeonggi
일산호수공원|Ilsan Lake Park|一山湖水公園/イルサン湖水公園|一山湖水公園|gyeonggi
레고랜드|LEGOLAND Korea|レゴランド・コリア/レゴランド|韓國樂高樂園/樂高樂園|gangwon|레고랜드코리아리조트
평창|Pyeongchang|平昌/ピョンチャン|平昌|gangwon|평창군청
알펜시아|Alpensia Resort|アルペンシアリゾート|Alpensia度假村/阿爾卑西亞度假村|gangwon|알펜시아리조트
하이원리조트|High1 Resort|ハイワンリゾート|High1度假村|gangwon|하이원리조트
비발디파크|Vivaldi Park|ビバルディパーク|Vivaldi Park/維瓦爾第公園|gangwon|소노벨 비발디파크
엘리시안 강촌|Elysian Gangchon|エリシアン江村|伊利希安江村/Elysian江村|gangwon
대관령양떼목장|Daegwallyeong Sheep Farm|大関嶺羊牧場|大關嶺羊群牧場|gangwon
경포해변|Gyeongpo Beach|鏡浦海水浴場/キョンポ/鏡浦台|鏡浦海水浴場/鏡浦台|gangwon|경포해수욕장
안목해변|Anmok Beach/Gangneung Coffee Street|安木海岸/江陵コーヒー通り|安木海邊/江陵咖啡街|gangwon|안목해변
주문진|Jumunjin|注文津/チュムンジン|注文津|gangwon|주문진항
정동진|Jeongdongjin|正東津/チョンドンジン|正東津|gangwon|정동진해변
속초해수욕장|Sokcho Beach|束草海水浴場|束草海水浴場|gangwon
낙산사|Naksansa Temple|洛山寺/ナクサンサ|洛山寺|gangwon
오대산|Odaesan|五台山/オデサン|五台山|gangwon|오대산국립공원
월정사|Woljeongsa Temple|月精寺/ウォルジョンサ|月精寺|gangwon
화천|Hwacheon|華川/ファチョン|華川|gangwon|화천군청
철원|Cheorwon|鉄原/チョロン|鐵原|gangwon|철원군청
뮤지엄산|Museum SAN|ミュージアムSAN|SAN美術館/Museum SAN|gangwon
소금산출렁다리|Sogeumsan Suspension Bridge|小金山吊り橋|小金山吊橋|gangwon
정선|Jeongseon|旌善/チョンソン|旌善|gangwon|정선군청
감천문화마을|Gamcheon Culture Village|甘川文化村/カムチョン文化村|甘川文化村|busan
자갈치시장|Jagalchi Market|チャガルチ市場|札嘎其市場|busan
국제시장|Gukje Market|国際市場/クッチェシジャン|國際市場|busan
BIFF광장|BIFF Square|BIFF広場|BIFF廣場|busan
남포동|Nampo-dong|南浦洞/ナンポドン|南浦洞|busan|남포역
용두산공원|Yongdusan Park/Busan Tower|龍頭山公園/釜山タワー/ヨンドゥサン公園|龍頭山公園/釜山塔|busan
태종대|Taejongdae|太宗台/テジョンデ|太宗台|busan
해동용궁사|Haedong Yonggungsa Temple|海東龍宮寺/ヘドンヨングンサ|海東龍宮寺|busan
송도해상케이블카|Songdo Marine Cable Car/Busan Air Cruise|松島海上ケーブルカー|松島海上纜車|busan|부산에어크루즈
송정해수욕장|Songjeong Beach|松亭海水浴場/ソンジョン|松亭海水浴場|busan
해운대블루라인파크|Haeundae Blueline Park|海雲台ブルーラインパーク/海雲台スカイカプセル/海雲台海辺列車|海雲台藍線公園/海雲台天空膠囊列車/海雲台海岸列車|busan
부산엑스더스카이|BUSAN X the SKY|BUSAN X the SKY/釜山エックスザスカイ|BUSAN X the SKY/釜山X the SKY|busan
롯데월드 부산|Lotte World Adventure Busan|ロッテワールドアドベンチャー釜山|釜山樂天世界|busan|롯데월드 어드벤처 부산
서면|Seomyeon|西面/ソミョン|西面|busan|서면역
전포카페거리|Jeonpo Cafe Street|田浦カフェ通り/チョンポカフェ通り|田浦咖啡街|busan
범어사|Beomeosa Temple|梵魚寺/ポモサ|梵魚寺|busan
오륙도|Oryukdo|五六島/オリュクト|五六島|busan|오륙도 스카이워크
흰여울문화마을|Huinnyeoul Culture Village|ヒンヨウル文化村|白險灘文化村/白淺灘文化村|busan
김해공항|Gimhae Airport/Gimhae International Airport|金海空港/キメ空港/金海国際空港|金海機場/金海國際機場|busan|김해국제공항
부산역|Busan Station|釜山駅|釜山站/釜山車站|busan
벡스코|BEXCO|BEXCO/ベクスコ|BEXCO|busan
다대포해수욕장|Dadaepo Beach|多大浦海水浴場/タデポ|多大浦海水浴場|busan
동백섬|Dongbaekseom Island|冬柏島/トンベク島|冬柏島|busan
동성로|Dongseong-ro|東城路/トンソンノ|東城路|daegu|동성로관광특구
서문시장|Seomun Market|西門市場/ソムンシジャン|西門市場|daegu
이월드|E-World|Eワールド|E-World|daegu
김광석길|Kim Gwangseok-gil|キム・グァンソク通り|金光石街/金光石路|daegu|김광석다시그리기길
팔공산|Palgongsan|八公山/パルゴンサン|八公山|daegu|팔공산케이블카
울산|Ulsan|蔚山/ウルサン|蔚山|ulsan|울산광역시청
간절곶|Ganjeolgot Cape|艮絶串/カンジョルゴッ|艮絕串|ulsan
태화강국가정원|Taehwagang National Garden|太和江国家庭園/テファガン|太和江國家庭園|ulsan
불국사|Bulguksa Temple|仏国寺/プルグクサ|佛國寺|gyeongbuk
석굴암|Seokguram Grotto|石窟庵/ソックラム|石窟庵|gyeongbuk
첨성대|Cheomseongdae Observatory|瞻星台/チョムソンデ|瞻星台|gyeongbuk
동궁과 월지|Donggung Palace and Wolji Pond/Anapji Pond|東宮と月池/雁鴨池/アナプチ|東宮與月池/雁鴨池|gyeongbuk
대릉원|Daereungwon Tomb Complex|大陵苑/テルンウォン|大陵苑|gyeongbuk
황리단길|Hwangnidan-gil|皇理団通り/ファンリダンギル|皇理團路|gyeongbuk
안동하회마을|Andong Hahoe Folk Village/Hahoe Village|安東河回村/河回村/ハフェマウル|安東河回村/河回村|gyeongbuk|하회마을
호미곶|Homigot|虎尾串/ホミゴッ|虎尾串|gyeongbuk|호미곶해맞이광장
부석사|Buseoksa Temple|浮石寺/プソクサ|浮石寺|gyeongbuk|영주 부석사
울릉도|Ulleungdo Island|鬱陵島/ウルルンド|鬱陵島|gyeongbuk|울릉군청
진해|Jinhae|鎮海/チネ|鎮海|gyeongnam|진해 여좌천
해인사|Haeinsa Temple|海印寺/ヘインサ|海印寺|gyeongnam|합천 해인사
통도사|Tongdosa Temple|通度寺/トンドサ|通度寺|gyeongnam|양산 통도사
외도 보타니아|Oedo Botania|外島ボタニア/ウェド|外島植物園/外島|gyeongnam
남해 독일마을|Namhae German Village|南海ドイツ村|南海德國村|gyeongnam
진주성|Jinjuseong Fortress|晋州城/チンジュ城|晉州城|gyeongnam
광주|Gwangju|光州/クァンジュ|光州|gwangju|광주광역시청
무등산|Mudeungsan|無等山/ムドゥンサン|無等山|gwangju|무등산국립공원
여수 해상케이블카|Yeosu Cable Car|麗水海上ケーブルカー|麗水海上纜車|jeonnam|여수해상케이블카
순천만습지|Suncheon Bay Wetland|順天湾湿地/スンチョン湾|順天灣濕地|jeonnam
순천만국가정원|Suncheonman Bay National Garden|順天湾国家庭園|順天灣國家庭園|jeonnam
목포|Mokpo|木浦/モッポ|木浦|jeonnam|목포역
내장산|Naejangsan|内蔵山/ネジャンサン|內藏山|jeonbuk|내장산국립공원
마이산|Maisan|馬耳山/マイサン|馬耳山|jeonbuk|마이산도립공원
군산|Gunsan|群山/クンサン|群山|jeonbuk|군산시청
무주 덕유산리조트|Muju Deogyusan Resort|茂朱徳裕山リゾート/茂朱リゾート|茂朱德裕山度假村/茂朱滑雪場|jeonbuk|무주덕유산리조트
대전|Daejeon|大田/テジョン|大田|daejeon|대전광역시청
성심당|Sungsimdang|聖心堂/ソンシムダン|聖心堂|daejeon|성심당 본점
공주 공산성|Gongsanseong Fortress/Gongju|公山城/公州/コンジュ|公山城/公州|chungnam|공산성
부여|Buyeo|扶余/プヨ|扶餘|chungnam|부여군청
대천해수욕장|Daecheon Beach|大川海水浴場/テチョン海水浴場|大川海水浴場|chungnam
태안|Taean|泰安/テアン|泰安|chungnam|태안군청
꽃지해수욕장|Kkotji Beach|コッチ海水浴場/花地海水浴場|花地海水浴場/花池海水浴場|chungnam
속리산|Songnisan|俗離山/ソンニサン|俗離山|chungbuk|속리산국립공원
청남대|Cheongnamdae|青南台/チョンナムデ|青南台|chungbuk
청주공항|Cheongju Airport/Cheongju International Airport|清州空港/チョンジュ空港/清州国際空港|清州機場/清州國際機場|chungbuk|청주국제공항
제주공항|Jeju Airport/Jeju International Airport|済州空港/チェジュ空港/済州国際空港|濟州機場/濟州國際機場|jeju|제주국제공항
섭지코지|Seopjikoji|ソプチコジ|涉地可支/涉地岬|jeju
만장굴|Manjanggul Cave|万丈窟/マンジャングル|萬丈窟|jeju
천지연폭포|Cheonjiyeon Waterfall|天地淵瀑布/天地淵滝/チョンジヨン|天地淵瀑布|jeju
정방폭포|Jeongbang Waterfall|正房瀑布/正房滝/チョンバン|正房瀑布|jeju
천제연폭포|Cheonjeyeon Waterfall|天帝淵瀑布/天帝淵滝|天帝淵瀑布|jeju
주상절리대|Jusangjeolli Cliff|柱状節理帯/大浦海岸柱状節理/チュサンジョルリ|柱狀節理帶/大浦海岸柱狀節理帶|jeju|대포주상절리
중문관광단지|Jungmun Tourist Complex|中文観光団地/チュンムン|中文觀光園區/中文旅遊園區|jeju|중문관광단지
서귀포|Seogwipo|西帰浦/ソギポ|西歸浦|jeju|서귀포매일올레시장
동문시장|Dongmun Market|東門市場/トンムンシジャン|東門市場|jeju|제주동문시장
용두암|Yongduam Rock|龍頭岩/ヨンドゥアム|龍頭岩|jeju
오설록 티뮤지엄|Osulloc Tea Museum|オソルロクティーミュージアム/オソルロク|O'sulloc綠茶博物館/雪綠茶博物館|jeju
월정리해변|Woljeongni Beach/Woljeongri Beach|月汀里海水浴場/ウォルジョンリ|月汀里海邊|jeju|월정리해수욕장
산굼부리|Sangumburi Crater|サングンブリ|山君不離|jeju
비자림|Bijarim Forest|榧子林/ピジャリム|榧子林|jeju
카멜리아힐|Camellia Hill|カメリアヒル|山茶花之丘|jeju
제주신화월드|Jeju Shinhwa World|済州神話ワールド|濟州神話世界|jeju
새별오름|Saebyeol Oreum|セビョルオルム|曉星岳|jeju
`;

export interface Spot {
  ko: string;
  /** 언어별 이름 (맨 앞이 보이는 이름) */
  en: string[];
  ja: string[];
  zh: string[];
  region: SpotRegion;
  /** 카카오에 넣을 한글 검색어 */
  query: string;
}

export const SPOTS: Spot[] = RAW.trim()
  .split("\n")
  .map((line) => {
    const [ko, en, ja, zh, region, query] = line.split("|");
    return { ko, en: en.split("/"), ja: ja.split("/"), zh: zh.split("/"), region: region as SpotRegion, query: query ?? ko };
  });
