import type {
  AiTier,
  BlocId,
  CountryMetadata,
  DoctrineId,
  GeoRegion,
  GovType,
  ProvinceId,
  RegionId,
} from './types';

/**
 * Year-2000 country baselines (Milestone M1).
 * Columns:
 * countryId | isoNumeric | nameAr | geoRegion | aiTier | gdpBillions | debtToGdp | inflation | stability | energyBalance | popM | milSpendPct | gov | bloc | doctrine
 *
 * AI Tiers:
 * - Tier 1 (15 major powers): SAU, USA, CHN, RUS, TUR, EGY, IRN, DEU, FRA, GBR, IND, JPN, BRA, ISR, ARE
 * - Tier 2 (40 regional powers)
 * - Tier 3 (remaining 113 countries)
 */
const TABLE = `
SAU|682|السعودية|mena|1|189|87|0.5|76|95|21.5|9.6|auth|gcc|m
USA|840|الولايات المتحدة|americas|1|10250|56|3.4|82|-25|282.2|3.1|dem|west|m
CHN|156|الصين|asia|1|1211|23|0.4|74|-15|1262.6|1.9|auth|china|c
RUS|643|روسيا|europe|1|260|56|20.8|55|90|146.6|3.7|hybrid|cis|c
TUR|792|تركيا|mena|1|274|52|22.0|58|-65|64.1|3.7|dem|west|c
EGY|818|مصر|mena|1|100|75|2.8|70|10|68.8|2.9|auth|arab|c
IRN|364|إيران|mena|1|110|16|14.5|62|80|65.6|3.8|auth|iran|a
DEU|276|ألمانيا|europe|1|1950|59|1.4|84|-64|82.2|1.4|dem|west|b
FRA|250|فرنسا|europe|1|1370|59|1.7|79|-38|60.9|2.1|dem|west|m
GBR|826|المملكة المتحدة|europe|1|1660|37|0.8|83|18|58.9|2.4|dem|west|m
IND|356|الهند|asia|1|470|73|4.0|67|-38|1056.6|2.9|dem|nonaligned|c
JPN|392|اليابان|asia|1|4970|135|-0.7|85|-84|126.8|1.0|dem|west|m
BRA|076|البرازيل|americas|1|655|66|7.0|64|-12|175.8|1.7|dem|nonaligned|b
ISR|376|إسرائيل|mena|1|132|84|1.1|62|-68|6.3|7.4|dem|west|m
ARE|784|الإمارات|mena|1|104|4|1.4|88|85|3.1|6.8|auth|gcc|m
KOR|410|كوريا الجنوبية|asia|2|576|18|2.3|76|-78|47.0|2.5|dem|west|b
PAK|586|باكستان|asia|2|82|81|4.4|50|-34|142.3|4.0|auth|nonaligned|c
IDN|360|إندونيسيا|asia|2|165|88|3.7|54|38|211.5|0.7|dem|nonaligned|b
MEX|484|المكسيك|americas|2|708|41|9.5|65|26|98.9|0.5|dem|west|b
CAN|124|كندا|americas|2|745|80|2.7|86|48|30.7|1.1|dem|west|m
AUS|036|أستراليا|oceania|2|415|19|4.5|87|56|19.0|1.8|dem|west|m
ITA|380|إيطاليا|europe|2|1147|105|2.5|75|-68|56.9|1.9|dem|west|m
ESP|724|إسبانيا|europe|2|598|58|3.4|79|-58|40.6|1.3|dem|west|b
POL|616|بولندا|europe|2|172|37|7.0|72|-38|38.3|1.8|dem|west|c
UKR|804|أوكرانيا|europe|2|32|45|10.5|54|-42|49.2|2.2|hybrid|cis|c
QAT|634|قطر|mena|2|18|54|1.7|84|92|0.6|3.4|auth|gcc|m
IRQ|368|العراق|mena|2|26|115|13.5|45|60|23.6|6.2|auth|arab|c
SYR|760|سوريا|mena|2|19|82|3.5|58|24|16.4|5.5|auth|arab|c
DZA|012|الجزائر|mena|2|55|62|0.4|54|78|31.0|3.5|auth|arab|c
MAR|504|المغرب|mena|2|39|74|1.9|72|-62|28.8|2.4|hybrid|arab|b
NGA|566|نيجيريا|africa|2|69|58|6.9|50|64|122.3|0.8|hybrid|nonaligned|c
ZAF|710|جنوب أفريقيا|africa|2|152|42|5.3|64|22|45.0|1.4|dem|nonaligned|b
ETH|231|إثيوبيا|africa|2|8.2|95|6.2|48|-28|66.2|7.5|auth|nonaligned|c
ARG|032|الأرجنتين|americas|2|284|45|-0.9|54|18|36.9|1.1|dem|nonaligned|b
COL|170|كولومبيا|americas|2|100|36|9.2|52|28|39.6|3.0|dem|west|b
VEN|862|فنزويلا|americas|2|117|31|11.2|56|76|24.2|1.5|hybrid|nonaligned|b
CHL|152|تشيلي|americas|2|78|13|3.8|78|-44|15.3|2.5|dem|west|b
THA|764|تايلاند|asia|2|126|57|1.6|68|-46|63.0|1.5|dem|west|b
VNM|704|فيتنام|asia|2|31|31|-1.7|72|12|79.9|2.2|auth|nonaligned|a
MYS|458|ماليزيا|asia|2|94|35|1.5|74|34|23.2|1.6|hybrid|nonaligned|b
PHL|608|الفلبين|asia|2|84|64|4.0|60|-44|77.9|1.4|dem|west|m
BGD|050|بنغلاديش|asia|2|53|44|2.2|58|-28|127.7|1.4|hybrid|nonaligned|c
KAZ|398|كازاخستان|asia|2|18.3|25|8.5|66|68|14.9|0.8|auth|cis|c
NLD|528|هولندا|europe|2|417|52|2.5|88|8|15.9|1.5|dem|west|m
SWE|752|السويد|europe|2|263|51|0.9|89|4|8.9|2.0|dem|west|b
NOR|578|النرويج|europe|2|171|34|3.1|92|92|4.5|1.7|dem|west|m
GRC|300|اليونان|europe|2|130|104|3.2|76|-58|10.8|3.5|dem|west|b
ROU|642|رومانيا|europe|2|37|22|10.5|62|-24|22.4|2.5|dem|west|c
PRK|408|كوريا الشمالية|asia|2|16|65|8.5|56|-26|22.9|10.5|auth|china|a
TWN|158|تايوان|asia|2|331|27|1.3|79|-82|22.2|2.7|dem|west|m
JOR|400|الأردن|mena|2|8.5|92|0.7|72|-66|5.1|5.2|hybrid|arab|b
LBY|434|ليبيا|mena|2|38|34|-2.9|58|84|5.3|3.2|auth|arab|c
KWT|414|الكويت|mena|2|38|35|1.8|82|94|2.0|7.2|hybrid|gcc|m
OMN|512|عُمان|mena|2|19.5|28|-1.2|84|82|2.3|10.5|auth|gcc|m
YEM|887|اليمن|mena|2|9.6|62|9.0|48|26|18.6|4.9|auth|arab|a
FJI|242|فيجي|oceania|3|1.7|44|1.1|58|-32|0.8|2.1|hybrid|none|b
TZA|834|تنزانيا|africa|3|10.2|72|5.9|66|-22|34.5|1.2|hybrid|nonaligned|c
UZB|860|أوزبكستان|asia|3|13.8|42|10.0|62|16|24.7|1.6|auth|cis|c
PNG|598|بابوا غينيا الجديدة|oceania|3|3.5|62|9.2|54|26|5.5|1.0|dem|none|b
COD|180|الكونغو الديمقراطية|africa|3|19.1|95|19.0|24|-12|48.6|2.4|auth|none|a
SOM|706|الصومال|africa|3|2.1|40|8.0|18|-25|8.7|1.8|auth|arab|a
KEN|404|كينيا|africa|3|12.7|54|7.5|60|-28|30.8|1.3|hybrid|nonaligned|b
SDN|729|السودان|africa|3|12.4|105|8.1|36|28|26.3|3.2|auth|arab|c
TCD|148|تشاد|africa|3|1.4|72|3.8|42|-14|8.3|1.8|auth|none|c
HTI|332|هايتي|americas|3|6.8|44|9.8|36|-30|8.4|0.4|hybrid|none|b
DOM|214|الدومينيكان|americas|3|24.3|22|7.7|68|-44|8.5|0.7|dem|west|b
BHS|044|جزر البهاما|americas|3|8.1|29|1.6|78|-48|0.3|0.6|dem|west|m
TLS|626|تيمور الشرقية|asia|3|0.4|10|6.0|48|18|0.9|1.0|dem|none|b
LSO|426|ليسوتو|africa|3|0.9|86|6.1|56|-30|2.0|2.8|dem|none|b
URY|858|الأوروغواي|americas|3|22.8|39|4.8|80|-22|3.3|1.6|dem|nonaligned|b
BOL|068|بوليفيا|americas|3|8.4|65|4.6|54|18|8.6|1.8|dem|nonaligned|c
PER|604|بيرو|americas|3|51.7|44|3.8|58|-4|26.6|1.7|hybrid|nonaligned|b
PAN|591|بنما|americas|3|12.3|62|1.5|72|-36|3.0|0.4|dem|west|m
CRI|188|كوستاريكا|americas|3|15.0|39|9.0|82|-28|4.0|0.1|dem|west|b
NIC|558|نيكاراغوا|americas|3|5.1|95|8.5|56|-34|5.1|0.7|dem|none|b
HND|340|هندوراس|americas|3|7.2|62|8.8|58|-36|6.6|0.8|dem|west|b
SLV|222|السلفادور|americas|3|11.8|27|2.3|64|-38|5.9|0.9|dem|west|b
GTM|320|غواتيمالا|americas|3|19.3|19|6.0|56|-34|11.6|0.8|dem|west|b
BLZ|084|بليز|americas|3|0.8|62|0.6|70|-30|0.25|1.0|dem|west|b
GUY|328|غيانا|americas|3|0.7|95|6.1|62|-26|0.75|1.2|dem|none|b
SUR|740|سورينام|americas|3|0.9|56|10.5|56|14|0.48|1.0|dem|none|b
ECU|218|الإكوادور|americas|3|18.3|68|10.5|44|38|12.6|1.7|dem|none|b
JAM|388|جامايكا|americas|3|9.0|92|8.2|66|-44|2.6|0.6|dem|west|b
CUB|192|كوبا|americas|3|30.6|84|2.0|54|-44|11.1|3.5|auth|nonaligned|a
ZWE|716|زيمبابوي|africa|3|6.7|75|21.0|38|-24|11.8|3.8|auth|none|c
BWA|072|بوتسوانا|africa|3|5.8|10|8.6|82|-26|1.7|3.4|dem|nonaligned|b
NAM|516|ناميبيا|africa|3|3.9|22|9.3|74|-28|1.8|3.1|dem|nonaligned|b
SEN|686|السنغال|africa|3|6.0|74|0.7|70|-26|9.7|1.4|dem|nonaligned|b
MLI|466|مالي|africa|3|3.0|84|-0.7|62|-28|11.2|1.8|dem|none|c
MRT|478|موريتانيا|africa|3|1.8|98|3.3|56|-18|2.7|2.4|auth|arab|c
BEN|204|بنين|africa|3|3.5|56|4.2|66|-24|7.0|0.8|dem|none|b
NER|562|النيجر|africa|3|2.2|92|2.9|52|-12|11.6|1.1|hybrid|none|c
CMR|120|الكاميرون|africa|3|10.1|92|1.2|58|24|15.1|1.3|auth|none|c
TGO|768|توغو|africa|3|1.5|110|1.9|52|-26|5.0|1.6|auth|none|c
GHA|288|غانا|africa|3|5.0|88|10.0|66|-24|19.7|0.8|dem|nonaligned|b
CIV|384|ساحل العاج|africa|3|10.7|104|2.5|46|6|16.8|1.2|hybrid|none|b
GIN|324|غينيا|africa|3|3.0|118|6.8|50|-22|8.3|1.8|auth|none|c
GNB|624|غينيا بيساو|africa|3|0.4|100|8.6|40|-28|1.2|2.2|hybrid|none|c
LBR|430|ليبيريا|africa|3|0.9|105|5.3|28|-28|2.9|2.5|auth|none|a
SLE|694|سيراليون|africa|3|0.6|105|-0.9|26|-28|4.6|2.8|hybrid|none|a
BFA|854|بوركينا فاسو|africa|3|3.0|62|-0.3|58|-28|11.8|1.3|auth|none|c
CAF|140|أفريقيا الوسطى|africa|3|0.9|95|3.2|40|-26|3.8|1.4|hybrid|none|c
COG|178|الكونغو|africa|3|3.2|100|0.4|46|64|3.1|1.8|auth|none|c
GAB|266|الغابون|africa|3|5.1|78|0.5|64|68|1.3|1.6|auth|none|b
GNQ|226|غينيا الاستوائية|africa|3|1.0|38|4.8|54|72|0.7|1.4|auth|none|b
ZMB|894|زامبيا|africa|3|3.6|98|10.2|60|-18|9.9|1.6|dem|none|b
MWI|454|ملاوي|africa|3|1.7|95|10.2|58|-26|11.2|0.8|dem|none|b
MOZ|508|موزمبيق|africa|3|5.7|88|9.0|60|-14|17.8|1.0|hybrid|none|b
SWZ|748|إسواتيني|africa|3|1.7|22|7.3|62|-24|1.0|1.8|auth|none|b
AGO|024|أنغولا|africa|3|9.1|78|18.0|34|74|16.4|6.4|auth|none|c
BDI|108|بوروندي|africa|3|0.9|95|10.0|32|-26|6.3|5.5|auth|none|a
LBN|422|لبنان|mena|3|17.3|146|-0.4|54|-58|4.3|5.2|hybrid|arab|b
MDG|450|مدغشقر|africa|3|4.6|92|8.5|60|-24|16.2|1.2|dem|none|b
PSE|275|فلسطين|mena|3|4.3|35|2.8|34|-54|3.1|2.5|hybrid|arab|a
GMB|270|غامبيا|africa|3|0.8|95|0.8|60|-30|1.4|0.7|auth|none|b
TUN|788|تونس|mena|3|21.5|61|2.9|72|-18|9.9|1.6|auth|arab|b
VUT|548|فانواتو|oceania|3|0.3|36|2.5|70|-32|0.19|0.4|dem|none|b
KHM|116|كمبوديا|asia|3|3.7|34|-0.8|58|-34|12.1|3.2|hybrid|none|c
LAO|418|لاوس|asia|3|1.7|80|9.5|62|6|5.4|1.2|auth|china|c
MMR|104|ميانمار|asia|3|8.9|74|-0.1|44|18|45.5|2.6|auth|china|c
MNG|496|منغوليا|asia|3|1.1|84|8.0|68|16|2.4|2.1|dem|nonaligned|c
BTN|064|بوتان|asia|3|0.4|52|4.0|82|28|0.59|1.0|hybrid|nonaligned|b
NPL|524|نيبال|asia|3|5.5|64|2.5|50|-26|24.6|0.9|hybrid|nonaligned|c
AFG|004|أفغانستان|asia|3|3.5|25|9.5|22|-24|19.5|4.5|auth|none|a
TJK|762|طاجيكستان|asia|3|0.9|85|10.0|50|-14|6.3|1.2|auth|cis|c
KGZ|417|قيرغيزستان|asia|3|1.4|90|8.5|58|-18|4.9|1.6|hybrid|cis|c
TKM|795|تركمانستان|asia|3|4.9|38|8.0|64|76|4.6|2.8|auth|cis|c
ARM|051|أرمينيا|europe|3|1.9|42|-0.8|60|-42|3.2|3.6|hybrid|cis|c
BLR|112|بيلاروس|europe|3|12.7|14|16.0|62|-38|10.0|1.4|auth|cis|c
AUT|040|النمسا|europe|3|197|66|2.4|89|-46|8.0|0.9|dem|west|b
HUN|348|المجر|europe|3|47|55|7.5|76|-46|10.2|1.6|dem|west|b
MDA|498|مولدوفا|europe|3|1.3|82|9.8|54|-52|4.1|0.4|dem|cis|c
LTU|440|ليتوانيا|europe|3|11.5|24|1.0|76|-48|3.5|1.7|dem|west|b
LVA|428|لاتفيا|europe|3|7.9|12|2.6|75|-44|2.4|0.9|dem|west|b
EST|233|إستونيا|europe|3|5.7|5|4.0|79|-28|1.4|1.4|dem|west|b
BGR|100|بلغاريا|europe|3|13.2|72|7.5|68|-34|8.2|2.5|dem|west|c
ALB|008|ألبانيا|europe|3|3.5|64|0.1|62|-24|3.1|1.2|dem|west|b
HRV|191|كرواتيا|europe|3|21.8|35|4.6|72|-36|4.5|3.0|dem|west|b
CHE|756|سويسرا|europe|3|279|50|1.6|93|-34|7.2|1.1|dem|west|b
LUX|442|لوكسمبورغ|europe|3|21.3|7|3.2|92|-54|0.44|0.6|dem|west|b
BEL|056|بلجيكا|europe|3|237|108|2.5|84|-54|10.3|1.4|dem|west|b
PRT|620|البرتغال|europe|3|118|50|2.9|83|-48|10.3|1.9|dem|west|b
IRL|372|أيرلندا|europe|3|100|36|5.6|86|-48|3.8|0.7|dem|west|b
SLB|090|جزر سليمان|oceania|3|0.4|26|7.1|54|-30|0.43|0.4|dem|none|b
NZL|554|نيوزيلندا|oceania|3|54|31|2.6|89|-14|3.9|1.4|dem|west|m
LKA|144|سريلانكا|asia|3|16.3|97|6.2|52|-42|18.8|4.5|dem|nonaligned|c
DNK|208|الدنمارك|europe|3|164|52|2.9|91|24|5.3|1.5|dem|west|m
ISL|352|آيسلندا|europe|3|9.0|41|5.1|92|24|0.28|0.1|dem|west|m
AZE|031|أذربيجان|asia|3|5.3|22|1.8|64|58|8.1|2.3|auth|cis|c
GEO|268|جورجيا|europe|3|3.1|69|4.1|52|-38|4.4|0.7|hybrid|nonaligned|c
BRN|096|بروناي|asia|3|6.0|2|1.5|84|90|0.33|5.8|auth|nonaligned|m
SVN|705|سلوفينيا|europe|3|20.0|26|8.9|82|-38|2.0|1.2|dem|west|b
FIN|246|فنلندا|europe|3|126|43|3.0|90|-28|5.2|1.3|dem|west|c
SVK|703|سلوفاكيا|europe|3|20.7|50|7.5|74|-44|5.4|1.7|dem|west|c
CZE|203|التشيك|europe|3|61.8|18|3.9|80|-38|10.3|2.0|dem|west|b
ERI|232|إريتريا|africa|3|0.7|95|10.0|38|-28|3.4|9.5|auth|none|c
PRY|600|باراغواي|americas|3|8.9|32|9.0|62|18|5.3|1.2|dem|nonaligned|b
CYP|196|قبرص|europe|3|9.9|55|4.1|80|-54|0.94|2.8|dem|west|b
DJI|262|جيبوتي|africa|3|0.6|58|1.6|58|-38|0.72|4.2|auth|arab|b
UGA|800|أوغندا|africa|3|6.2|62|3.4|56|-22|24.0|2.4|hybrid|nonaligned|c
RWA|646|رواندا|africa|3|2.1|95|3.9|54|-24|8.1|3.5|auth|nonaligned|c
BIH|070|البوسنة والهرسك|europe|3|5.6|34|4.8|56|-22|3.8|3.2|dem|west|c
MKD|807|مقدونيا الشمالية|europe|3|3.8|47|5.8|62|-38|2.0|1.9|dem|west|b
SRB|688|صربيا|europe|3|9.3|92|18.0|44|-28|7.5|4.5|hybrid|none|c
MNE|499|الجبل الأسود|europe|3|1.1|48|8.0|60|-32|0.61|1.8|dem|west|b
XKX|name:Kosovo|كوسوفو|europe|3|1.9|18|6.0|48|-32|1.8|1.2|hybrid|west|b
TTO|780|ترينيداد وتوباغو|americas|3|8.2|36|3.6|72|56|1.3|0.8|dem|west|b
SSD|728|جنوب السودان|africa|3|2.4|40|9.5|26|34|6.8|3.2|auth|none|a
BHR|048|البحرين|mena|3|9.1|29|0.4|70|60|0.67|4.0|auth|gcc|m
`;

/** Iconic HOI4-inspired geopolitical tints for major & regional powers. */
const SIGNATURE_COLORS: Record<string, string> = {
  SAU: '#15803d', // Deep Emerald Green
  USA: '#2563eb', // Strategic Blue
  CHN: '#b91c1c', // Crimson Red
  RUS: '#1f6f54', // Deep Pine/Forest Green
  TUR: '#c2410c', // Anatolian Terracotta
  EGY: '#ca8a04', // Golden Ochre
  IRN: '#0f766e', // Persian Teal
  DEU: '#475569', // Prussian Steel Grey
  FRA: '#1d4ed8', // Royal Blue
  GBR: '#be123c', // Imperial Rose/Red
  IND: '#d97706', // Saffron Amber
  JPN: '#e11d48', // Rising Sun Crimson
  BRA: '#16a34a', // Amazon Green
  ISR: '#38bdf8', // Sky Blue
  ARE: '#059669', // Gulf Jade
  IRQ: '#92400e', // Mesopotamian Bronze
  SYR: '#991b1b', // Levantine Crimson
  JOR: '#a16207', // Desert Sand
  KWT: '#10b981', // Mint Emerald
  OMN: '#b45309', // Copper Amber
  QAT: '#881337', // Maroon
  BHR: '#dc2626', // Flag Red
  YEM: '#7c2d12', // Highland Umber
  PAK: '#166534', // Crescent Green
  CAN: '#dc2626', // Maple Red
  MEX: '#047857', // Aztec Green
  AUS: '#b45309', // Outback Ochre
  ITA: '#15803d', // Mediterranean Green
  ESP: '#eab308', // Iberian Gold
  POL: '#db2777', // Polish Rose
  UKR: '#ca8a04', // Steppe Gold
  KOR: '#0284c7', // Cobalt Blue
  PRK: '#7f1d1d', // Dark Crimson
  IDN: '#be185d', // Archipelago Rose
  DZA: '#15803d', // Maghreb Green
  MAR: '#9f1239', // Atlas Crimson
  LBY: '#0d9488', // Mediterranean Teal
  NGA: '#047857', // Niger Green
  ZAF: '#0f766e', // Cape Teal
  ARG: '#38bdf8', // Rio Blue
  SWE: '#2563eb', // Nordic Blue
  NOR: '#9f1239', // Fjord Crimson
  KAZ: '#0891b2', // Steppe Cyan
  ETH: '#65a30d', // Highland Olive
};

const REGION_PALETTES: Record<GeoRegion, string[]> = {
  mena: ['#a16207', '#0f766e', '#9a3412', '#15803d', '#854d0e', '#115e59', '#9f1239'],
  europe: ['#334155', '#1d4ed8', '#6d28d9', '#0f766e', '#be185d', '#4d7c0f', '#0369a1'],
  asia: ['#b45309', '#991b1b', '#047857', '#4338ca', '#c2410c', '#0e7490', '#65a30d'],
  americas: ['#0369a1', '#15803d', '#a16207', '#7e22ce', '#0f766e', '#b45309', '#be123c'],
  africa: ['#65a30d', '#b45309', '#0f766e', '#9a3412', '#4d7c0f', '#0369a1', '#a21caf'],
  oceania: ['#0e7490', '#047857', '#0369a1', '#0f766e'],
};

function pickMapColor(id: string, region: GeoRegion, idx: number): string {
  if (SIGNATURE_COLORS[id]) return SIGNATURE_COLORS[id];
  const palette = REGION_PALETTES[region];
  let h = idx;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

function parseCountries(table: string): CountryMetadata[] {
  return table
    .trim()
    .split('\n')
    .map((line, idx) => {
      const [
        countryId,
        isoNumeric,
        nameAr,
        geoRegion,
        aiTier,
        gdpBillions,
        debtToGdp,
        inflation,
        stability,
        energyBalance,
        populationM,
        milSpendPct,
        gov,
        bloc,
        doctrine,
      ] = line.trim().split('|');
      const regionId = `${countryId}.CORE` as RegionId;
      const provinceId = `${regionId}.P1` as ProvinceId;
      const gr = geoRegion as GeoRegion;
      return {
        countryId,
        regionId,
        provinceId,
        isoNumeric,
        nameAr,
        geoRegion: gr,
        aiTier: Number(aiTier) as AiTier,
        gdpBillions: Number(gdpBillions),
        debtToGdp: Number(debtToGdp),
        inflation: Number(inflation),
        stability: Number(stability),
        energyBalance: Number(energyBalance),
        populationM: Number(populationM),
        milSpendPct: Number(milSpendPct),
        gov: gov as GovType,
        bloc: bloc as BlocId,
        doctrine: doctrine as DoctrineId,
        mapColor: pickMapColor(countryId, gr, idx),
      };
    });
}

export const COUNTRIES: readonly CountryMetadata[] = parseCountries(TABLE);

export const COUNTRY_BY_ID: Readonly<Record<string, CountryMetadata>> = Object.fromEntries(
  COUNTRIES.map((c) => [c.countryId, c]),
);

export const COUNTRY_INDEX_BY_ID: Readonly<Record<string, number>> = Object.fromEntries(
  COUNTRIES.map((c, idx) => [c.countryId, idx]),
);

/** Quick-pick countries featured on the Year-2000 campaign start screen: the nations with a profile of their own, and Palestine. */
export const QUICK_PICK_IDS = ['SAU', 'PSE', 'IRQ', 'EGY', 'TUR', 'IRN', 'ARE', 'USA', 'RUS', 'CHN'] as const;
