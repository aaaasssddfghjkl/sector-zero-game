// Cloudflare Workers Asia-Pacific Edge Accelerator & Low-Latency Game Hub for 《星蚀回响：断层协议》
// Terminates WebSocket rooms/pong directly inside APAC Edge Durable Objects (eliminating trans-Pacific Render hops)
// and caches static GLB/JS/CSS assets at APAC edge PoPs while keeping API/HTML/version fresh!
import { DurableObject } from 'cloudflare:workers';
import '../js/sensitive_word.js'; // 副作用匯入：掛載 globalThis.GameSensitiveWord
const GameSensitiveWord = globalThis.GameSensitiveWord || null;

const ORIGIN = 'https://sector-zero-game.onrender.com';
const MAP_SQUAD_COUNTS = { cargo_bay: 3, frost_harbor: 4, red_reactor: 4, sand_citadel: 5, void_citadel: 5, ice_station: 4, solar_forge: 4, eclipse_island: 16, collection_hall: 1 };
Object.setPrototypeOf(MAP_SQUAD_COUNTS, null); // 防 "constructor"/"__proto__" 地圖名繞過白名單
// 撤離四階難度白名單（需與 server/server.js、js/data.js 保持一致）
const EXTRACT_DIFFS = new Set(['stable', 'surge', 'overdrive', 'eclipse']);
function normExtractDiff(v) { return EXTRACT_DIFFS.has(v) ? v : 'stable'; }

function safeText(val, maxLen, fallback = '') {
  if (val == null) return fallback;
  const s = (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') ? String(val) : '';
  const cleaned = s.replace(/[<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

const WORKER_BAD_HAN_SOURCE = "(?:周.*永.*明|月巴|月半|越巴|粤巴|岳巴|阅巴|月吧|月爸|月霸|越半|粤半|岳半|阅半|月伴|月扮|米田共|春虫虫|土立土及|[肥胖猪豬婊贱賤蠢笨垃圾粪糞妓奸醜丑]|[飞飛费費腓淝][猪豬竹珠株宅]|[庞龐旁螃][子仔猪豬竹逼比]|[傻沙砂纱鲨啥煞厦][逼比笔币哔壁屄批雕屌叼吊鸟Bｂ2]|[脑腦恼惱][残殘蚕蠶惨慘瘫癱痰]|老[残殘瘫癱]|智[障账杖]|治障|滞障|弱[智质制至滞]|若[智质至滞]|白[痴癡吃]|[废廢肺沸][物务雾柴豺伍]|垃[圾级基鸡雞]|拉[圾级基鸡雞]|腊[鸡雞基]|辣[鸡雞基]|[贱賤剑劍建健见見][人货貨逼比婢]|[婊表标標裱][子仔姐]|畜[生牲]|初生|处生|[杂雜砸][种種肿]|[狗苟][屎使死逼比日杂崽腿]|[去趣趋蛆][死四]|死[妈媽全家爹娘鬼狗猪豬胖肥蠢]|[四思私司][妈媽]|全家[死四]|户口本|骨灰盒|[草艹操肏糙曹槽][你尼泥拟][妈媽马馬麻玛瑪]|[尼你泥拟][玛瑪妈媽麻马馬][的逼比哔批死]|操你|干你|日你|[妈媽][的逼比哔批]|[麻马馬]勒[戈个][壁逼比]|麻[痹痺批逼比]|[王忘亡]八|[滚滾棍][蛋淡粗]|娘炮|矮子|瘸子|秃驴|外[挂掛瓜]|歪[挂掛]|作[弊币]|坐弊|开[挂掛])";
const WORKER_PINYIN_BAD_SOURCE = "(?:zhou.*yong.*ming|yueba|yueban|feizhu|feizhai|feipo|feilao|feizai|feigou|feibi|pangzi|pangzhu|pangbi|sifei|sipang|chunzhu|benzhu|zhutou|zhunao|choubi|choubaguai|shabi|sabi|dasabi|dashabi|shadiao|sadiao|shadia|shaluan|caonima|chaonima|nimabi|limabi|nimasile|limasi|siquanjia|quanjiasi|simama|naocan|laocan|naozang|naotan|ruozhi|ruozi|zhizhang|zizang|zizhang|feiwu|laji|naji|goushi|gousi|goubi|gouzazhong|zazhong|zaizong|zazong|chusheng|cuseng|chusen|biaozi|jianren|jianreng|jianhuo|jianbi|chunhuo|baichi|biantai|wangbadan|wangbadang|gunnima|gundan|gundang|waigua|zuobi|zhuobi|kaigua|malegobi|malegebi|tulu|nubiao|nmsl|wdnmd|mlgb|cnmd|qnmd|rnmb|fuck|fck|shit|bitch|asshole|bastard|dickhead|pussy|cunt|whore|slut|nigger|faggot|retard|fatso|fatty)";
const WORKER_BAD_HAN_RE = new RegExp(WORKER_BAD_HAN_SOURCE, 'i');
const WORKER_PINYIN_BAD_RE = new RegExp(WORKER_PINYIN_BAD_SOURCE);
const WORKER_BAD_HAN_GLOBAL = new RegExp(WORKER_BAD_HAN_SOURCE, 'gi');
const WORKER_PINYIN_GLOBAL = new RegExp(WORKER_PINYIN_BAD_SOURCE, 'gi');

// BEGIN AUTO-GENERATED PHONETIC FILTER
const WORKER_PHONETIC_BLOCKED = (() => {
  const TRAD_STR = "個億兒劍區唄嗎嘔壓壘姦媽屍層幹廈戔戰敵斷曉榦機櫻滷滾澤無爾獵瑪眞穩箇糞純級維緋總纔聖腦華萬蝕蟲袞裝製護豬貝賊賤輔迴這達還鉅銀錶鐵隻韆響頭飛馬騎鷹鹵龍";
  const SIMP_STR = "个亿儿剑区呗吗呕压垒奸妈尸层干厦戋战敌断晓干机樱卤滚泽无尔猎玛真稳个粪纯级维绯总才圣脑华万蚀虫衮装制护猪贝贼贱辅回这达还巨银表铁只千响头飞马骑鹰卤龙";
  var FUZZY_SYLS = ["sa","bi","diao","niao","gou","luan","nao","can","lao","tan","zi","zang","ruo","bai","ci","fei","wu","cai","la","ji","na","reng","za","sui","jian","huo","biao","sao","nu","cu","seng","nie","qing","sou","zong","si","niang","qu","zao","ma","li","die","quan","jia","hu","kou","beng","gu","hui","he","cao","ni","de","ri","gan","ta","lei","ge","wang","ba","dan","gun","wai","gua","kai","zuo","zu","zai","po","pang","cun","tou","cou","guai","pao","ai","que","tu","lu","yue","ban","bei","mi","tian","gong","cong","zou","yong","ming","le","ne","a","ya","wa","o","wo","ha","hei","heng","da","ju","zeng","hao","tai","zei","te","zui","xiao","di","er"];
  var HAN_FUZZY_PRIMARY = "        ¬   ´    éé   ÄÄ   ö Ä          Þ Úý Ã´    ¨ âãÜ Ý ã Éą     ±      «±·Í ú  æ Íê              Í  Ä´ ÌąÄ Í ¦«    ¡µ×  ã  « ×¦   úÚ ĆÄÄĎ¾    Í ± Ä¸  ý ý ý´èÛ Ą   ¨ă         Á   Ý   ¶¶´´Û ¿¶ú    éÜ¬   ¶ö     «ÄØ¬      ¶ ×Ú    Ó ¡    ¶ Ó  Ã Ā±¹Ì   ¶Û č Ã   £ ±    ´ì±´     Ý  Ã ºÑ       ý        ã¯ ½ ÐÔÔ ñ  ÷¿Æ¯ÏÄÌ  Ä Ć   Ýã Æ¢Ç¯ čãâ    Ò¢     â¥  Ô Æøþ     ÑÒ© Ú ® ùÌ  ´ăº Ë  ¯ Ä ¿  «   ¯  É Äóã   ï Ď   ¯ õ÷  ç Ä ïØ Ć   ²   ±   ĆâéÁïą  ¿   Č    ¾     ±    ã Éø        É         č é«  É Ä¹  ºąČ ¹»¾° ý ò  ¢Í «        ÃÚ òô    ª         ×  ¸   «  Ãą Ô âĀ     «Ï±ą ²¹ä «¡Á      ÃçÌ´   ­      Ā   ¿ čâ  ò    é  ¹ ·¯ ¢«Ã ´   ²  Ć èèò·      Â«     É½  È   ć      ¾ òČø ª    Ì ä Ð ¾ ¨Ù øÇÃÏ    äã   ¯¡ ¬Á č  ò   ï   ª           ©     ¨ ´ Ñ  Ý  ¿  ą  ¹   Ð    ù  Ì   ÷ì    ¨     ¹¾Ý ¡ä¨   Ĉé² Ô   ±  Ô  Ùï   » «Ä ćÁ É   ¾¨  ÑÉ     Ù Ď±    öÇ       î Ď Ď îÄ  Ä      ¿   É  Û Ë  Üõ    õô    ą «  ¹Â´ ´¨           äà  ÷ ¥  ó       óÄ  Ãą ùÎ   ó  Ĉ   Íö Í     ù    ¹ Â î Ð    Á£  ×¹ éìÉ ù  Ä       ´    ą¾Ć  «    á á×     î ¾´   Ç £ ¶¶    ´  ç¾ ´Ý    Éð      ¾Æ£ ù Ã    ëÉ  ¨ à      Ď« Ë¡¯   ¯ á ´         ³ ¡ à¹ É ° ¨  «   ´ Á  ¹´  ąº¿¹  ±à ¿¹ÚĄá  ¨ ïÉ   Î à   ·â ą     ¹¹ º´¹ ¹«¨¹ ÉãÉýËñõÌ±     « ã½ Æ¼ ã É ©© Î þČ    ÒÄ    ù¯ øø    Áï  ¯Ùá     ±   ¿© ï Ä´Á ÓË      ąÝ    ïÉ  Ë ¼   ¥±      ö   ą Ú  ë õĄ õ¢ ò§¯   ·    Í Æ   ¬ °Í   ÑÝ         Æ    ÔÆÄ   ¡ã¿±ÑñÄ     òãâ Ý  Ý´        ï ï àĀ      «   ¼´í¦¯    í±´ Á      É  Éýý  č·æý ý«   É   ċ °     É ¡ ¾     ÄÉ  É   Äõ  ÆÆĎÙ    ¨¨¨¨ì   ´   ÂêÜ ­Ä âÆÂ    Â´ ÂÊ öÎÐą à Î« ÇÜ  Ĉ¯Ä  å ćÄª¯ú£´     ¯Ú  «Ò´£ç ù Éî ·  ïüÈ º  é   °¢ÁÁ   Ü         « ±±Óµ       ± ý ï Ú    ±    ¯¿µ     Éò    ± Ä   û    č÷Ä÷     «Ð¯  Ò§   Č¿ÍùĄÆą ·   ë¢  Ò·Ò  ø Ą÷þ Ð â     Ä º Ď  ·   « ó« ´÷Ú  Č Ñ         © ì ¿    þāä Ê  ì  ýĄČ¢Ñ      ´   ć    Úÿ¯¼ÉµãÒ Č ©  · Ü  ¸   ă  Ú  ÐÐò  ç ìÌî  É  â  ±Çý  čÁ    Æ©  Ç  ¡´ãĀ  Í Â   ĎÉ      ô ¡  ÍìÇ  ââ čă ü²  ±  ¡Ð   ÝÝ «¢  Òý  °   ¡³  à    À   čË¨   Čą ¯   Ý ø     ³   Ê÷²ß   · ÿ Í  Ñ   Ò´ Ã ¡   À    ¯  Ý ¨É ·           ÇÍ  Ò¡   ø   ì È   Ą   Âþ´æ± ÄÚ« © þÄ¯ć    ÁÀÒ«  Úµ ì  ¢   ċ  ÂÂªč  ö áª ÓÌìČ   ÐČÍÑ      åÕÈÈÍÙ    Ï   óČ   â ©Č´ãÓ ċČÄć    ¾¨ÝĂ    ¯Ñ  ¾Ý       ć   Ñ   Á ÀïÄ  Ą ÿ÷  Ñ   Ç Ä  ìø              ċ č Øº ć    é´ ć      ïÑ  À Í   É   Č  Éï  Ý    º     ¨   ³ØČ   º ÀČ É¨²É   ·  Ć¹·ã À    Ñ  Ä ¹Ñ           öÍÑ    ö î    Ö Ð Ĉ î         Ë Á    Ë    ýîîî  Ñ  ¦¦îýî ¿ ï ýä Ú ±   Õ  Ćâ       À ´Ì««ñ  Á     ÏÏª  â ¢ č ´ č ¹ªÉÜ± ċåñ  Æª« ×  àÔĈ     ï   ¥ Üč  ã Í« ³  ï  ëù  ´Òï¯¯Ù    Ç          ¥ Ê   Â    ý Ą  á §      Ü     Á ìÏ íø Ìč             Ä     č  ýË¸ Á ą Ć    ª ²¾Ï «  «  ´  ¼ąÔ    Ô¹      Ðî  ý   ¿ §î   ¢  Ê     č      Ã      ´      Ã  ă ç¹ Ù      ´´  Ø øá  ÄóØ  î íÃÉÃ  ¬ ô±Ć ÚĆìõ  ô        Ï ïï        ¯ »   «¬ ø  «    č    ØĆ    ċ Ć   Ü    í    č¿  ª    ªĄ ã¹  ´    ¢   ø ª ą       Òìý ć  Ù ï ª     É  ¨  ÙÜ Ä¶   ¿   ã ÍÍ  Í  Â  Â «Ð¾  òä ¸       §   ß      Áß¥¥    º Ą ôĈ ê    Ä Ĉè ¢  Ì    ÌÜ   č ë       Ë ÷  á·Ï   ¬Ï  °£ Ï    ā ±      Ä º¢¦ ½½   ¹Ø   ć  ´  °Û   ÈÝ¶     Ã  ´ Ã     ¯ð   µ  ¢     ±   ÜÔ÷âÇĄ  è «    ¢¿  Ò  Ćùñ   ««Ä     ÐÄ  «ą  ¶    ´     ¥©¹¹  «´´ ă    ù      ¿ Ä Ë«   þ ý  ¦  ¼É           Å   µ   ¿« č      ± ±ì  Ä þÉ ąÆċ  â  ïì    ö ąå²  »Č  Ñ Ā ª°° ôÔË      Í  ¢ ÷        ýąÉ     ¨¿   ± ­Ìè   č  Ý ÁÑĀ ç     Ã          Ć Ä     Ä  þ¾Í    è ¾       ¯    È¥ ÁÌ¼Ć   ù ´ ¤  æ § ì     Ù   ¬ øÔÉč        ©  ÍÍ   È Ð±            «        ¨      Ñ  Ä¢ ¸    ¤  ¨ìÅ È é ¯      Ĉ  ¤ð  ¢ ¿ Ô        Å    ÑËóÉ¦ ã «     È«ç  ò«Č  ÄĈ ´Ð½    ¦ § ö  ¨ý«Ô «É    ÀÀ ¦   Ø ä  Â î        óã  Ã ÷    ÄÄö¿  Ä    Ä õ  õČä·   ČÌ¿   óÎ   ² ´ ´ óÎÁÒĆ¹     Á  Ä   «    Á  ąàÁÍ± Ä ä¿   Ñ      Áö  ç Ä  ï Âå              Č ¼ĎĎĎ ¹           ÛÛ     ÛÛÛ    Ã ×Ð× ××Ä ¯ Ô  ¤ą   ¢ą ôÆ  ±£ÄÄ ´ Ć Ô        °  îïï  ïą ą       Ô þ É ÑÑ   ¶± ¿ ¾¸ ¶ðñ  ý±  ´         Æ     Üââ ą  ¥ åÉ Æ   Ì      ðÆÍåù   ¯          ÒÜ    Êï Ď Ë   Ä   «ó ´     É  Ć¦          §É    ¿ î     ±  ©  í ööØ  ą  ù  ãÐ ýý      Ć    Ć Č    Ïã   Ð «   ß      «Ää  ã ï   ´´  ¿  ± Ã     Ã ¸  Á   î       á ±  « Ï   øÀ ´Ä­ Ã   ¨Ê  î ¬   ÓÆ  ċ         Á  ©                 §   À ´   č ċ       ð   É      ą¨    §ËÓ ¦  À        ÷   ÓÓ õâ ąõą±ÐÐ   ´ ÄÜ«Ç     Ü   ·¢Ä    ÀÄ  « ÍÝ ¬        «÷ «č         Ć¸ ĆÄ     é ¬     ¡      Ć ó Ā    Êõ   óÌ ÑÃ   »    ¬ ¨ «Í  ¢¢¬ó ¨   é ¾   ×  ¹   ×    ´       Á¢Á   ý®  ï±   čë ý  ¯  æ°  « «  âČî         ¢´   ø   Á   Â  °    ¡  Â« Á         ï ¾¨îÄ   ±°   ¢     ï´   øÉ     č ¹Ñ Ñõ á     ą  ¬¢  Ď ÄĎÄÄõ£ Í  ± ¯ Ü¿č¬   čó ÍÓ½ Ć óË ¼­  £¬   Ý ¢¢ Ý¹¥Ú ¢Î¹ ČÝ   ó   ´´  ïï Ñ«ÑÑ    ðð       ¯²»£  ø ¬ ¯¯â ´æÃ Û ¢č  ÛĆ¾Û    ă  ï Û «  îöö öÕ   ´ «ö÷    ¹ÄÌ     æ   Ć  ÕĆ« Õö  Ñ Ñ    Æ  ¢ ú¶   ´¶¶¨ªĊĊ× Äç«Û    ôù Ãö±´± Ì  ö    «   Ĉ          Íá  Ĉ ±   ą  Óù âĆ ąñ½§Ć   ÍÍąĄ Äéč  î  ´   Ôê  ¢   ö   ¾¢  ªøÃ ó« Ä  Ä ©ă  «    Êć  ă   ÄÍ  ÑÑ¯Ì  ê Ñ« ¯ ½ă   ôõË  ð  ÕÑ    á §  øø    ð î      ć     Ñ ò  ă Ë  ±± É  ö ðÉ § í  ±ùö°òÕ   É´      ô   ÞÔÁé       ´  ºÒËª  ÀÛ Í     Ñ  Ã¹ø ą¨ Õò ¨Ý  §  ċÊ ç     ùÃ  éò  Ú    ¢  ù¢  øá        ì   × Ã      íõ       ´Ðą Ô áĆøÓ ¿ á   ø É¼  ¯  Ĉ  ¿ùõ ö    ¯¨¨¨ ùĊ¬     íÇ Ñá   Á ï      øÁ č«       ö ö«   Æ ò   Ć¯   Ñ      Ýª      Č  ©©ö   ù  ±¨ ¾ ª¿  ¾ §Ýª       ÁÁąÓ            ì    ¯    ì      é«     «       Ñ¨     ¨´ą     ó     Úð±¹     Ā Ú¹ º    ÌÊĉÌ´« ´     Ú¹  ¹ ïÍ     ÆÍÍÍ Ä  ÍÉ         Í° ÂÂ²· ú ÜĄ¶  ä ¬£    ¿  ÐÎ±  «¶  ¼  ñ    ñÌ     ««  Ç ´   Óą Íð ÜÁÝĆ  û    è     ëÜ   Î   Í  «    Ĉ Ć·  ÒÔ č¯ Ì   ýéÆù¾Ì ·ãÝ²  ³ ëñ  µê ąØÜ   ąâ Ç®®čÔą  ¹ ø     ă Ä Ć õõË ç·    Ñ  Äµ®¯à«   «   ĆÚ   µ  ·ïÊþ  ą«¦ýĀØ §  Ć´Ñ  ì      Ć ¡¡   ą ¹         ±    ºîâ ïÜ ¼À          äïÂ ©  ¹    Á   ù  ®ą Āì ðÃ   îÏµ ­âĀ    ¼ Á  Â£ č¬ ´        ý Ć à º Ć ²ª        ÷ąô  ®  ïêù «Ý ¨¼    ¹Ć ¹         ÷   À ÄÃĆ  ø       ýĀ  ´ ³³ á  î Ñ öČÊ     ·ò  Ï  Á¨Ú Ã  ¥Á íé     ¾   ¼   «½³¹Â           Ø·  ñĄÉ Í«þ    ôĆ   Ë ·Ú±     ®  Âª¡¨  ö ê   č Âä  ¯ ï  Ã Í·         « «À ¨Î¾      ¨ »  ¥  ´    ©         ¡§ Ä  Ą   ĆÑ  ´ÓÝÝ      Ï    â   Á    ï  Ø  Ā¹×øÙ ï â   ´  ÓÁÁ  Á Ý     ą   Âó´Ĉâ    ą    ÔĀ   Ú««  ¹  ª®Âï     Ù      ºÉ³  ï          ¨      ó¯ ¦ª É þ    É «      Â    õ×ñ Ćå Îù±ÐÒ Čó¾Úč  ù  ¿  ¯ ®    À¢    ×    ´èČ     ù ì ìĆčĆ   Æ     â  ¢ÉČČ    ä  ä °ññ     ¿ ÌÍ Ì Ć Ā   ¯    Æâ   Ä ââÁ â¾ ã ¨  Ä   æ   ï        ÔãÇ  ¼¹   «     ¸ ±´´´ºÖÝ «Ç     ³× Ĉč ¨Ä  ÄÛùù ç± ò  ñ  ¿Í ć   ù  ÁÍ      ª¿ą      åĆ çć â    ÇÃÄÄ °Ê Ô   ì  ÷    ÓÄ       «        Č  Ñ      ÷  ¿   ± Ñć  ôâċ÷    Ô Á   Ć «     ÛČ °     Ñ ù      Á  ¹   ç   ù á    ć Éì´´   ć  öÔ¬Ñ      ª      ´    Éª Č°¿Çć   ¿    ì       É  Ê  ºï     ¦   ãððÆ   ÍÒ ÓÓ¿    ċ¨ Ñ    ð      °Æ ½  Ć  ċù Û Ó´  ÃÛ  ©      Ï·   ã¶Ü    É ´ ¢  ¯¡ ·Ë  ×± ¡  ±«É ²ç¶» č¬ ¯  õ É           È Ä  °ò     ¾ç    éãé ñ ´Ā ¥´  ¢Û       Íý  Ć     Ç «ö  ¿ ÇčÉï¹     Č   Ĉ «êČÌÌ¥     ÄÀ¢    Ô³Òñ Ã ¯  ® ×    ¼    ¿  ·  øč«· ÝÐ    ¹Ü   ã¢ ² Äã Äê·   Ä«  É ·Ç» «  ï¿É ø    Ć É  ĆÉ à Ï¶Č®¶ «é ¯ ã¹ċĎĎ  õ ©    Ò  ÄÚä¦  ă          â «         ċ       ý Ć         ¡Ćò    Ï           ×          č îÇ Ð¢č ««¶ò ¹   Ì ´Čï ¼    ±ÉÉ Á  ą   â ¨   É    «  ¹â É   ö    ²Þ¨Õ°  ò Ã Ç´É   Ð    Ûč        Ë ¿¶   â   ÷÷Ç   ¿ÁÔ  ïć  éąą â  «ċýąò â«   ¾   ¹        «Ëù      ¿      ÌÃ¹ ¿    ¹ç Ò·Ā ¢ º ­ ³ ÏÑ   Ä   «¹  ¾ÍÍ           Ć Ê´  ¾  ÷   ´ á     úË  Ä ª    ïą¿¾¢ Ì    ó  Ð¹ąØ Ć ¡ «ù Ì   ×°· È    Ä«      íäÄ¿Ø  Ð      Úç  ´ ¥         â    Ì ċ   ã  ´ Ñø       ¿   Í Í  À     Ó  č ú  öÉ Á      Ùï ó Ó  ¾ »ï  · ¬  ¤   ã¡ Ëă¹ö´    Ď « ċö    Ć ð  ç  × ±                 ą     Ñ´     ã Ć   ă Ð © ¾ ¿« ´  ï ¾ Ø  ª    Ñ ċ  ×ąċ Á  Ù Ñ ´¸   ¾  ´ ÌÁä¹   »   É    Ĉ    º´ Ô      Á  óÇ ç´ å ¾Ú  «  ÙÙ¡ïÉ ï Ñ ï«   É°âÂ  ¾Áãï Éã     À      ąČ  ¹      ¨ ą   öËÆ    É ¦     ãÙÉÜ     ¯       Ó¾ á    Ò      ì   ¯Á     ¡à     Č Ú±ª  Í     Č    ¾     «Ć¯ ±   ßą ¯ ¯ Ã¸¸É  É   Ä¹     ¾ ô¿     ¨     Á    « ¨ Ý´ÊĆ  é     £ Ñ  Ý     ¹¹   ã Á ¡  Č  ÑÑÐ ´  Ñ  Č±    ì   ¢¢¢  ¢¨ ć²  Ì     Ď  ą ć  ¡ª ą  ¢       Ò¹Ø ï      ï ¼  ïÆÊÄčù              ¿ Á      ý Áý ÝïÁ   ¸¸Ć ø ¸úÔ    «     Ñ£  â   Ą         ±± Ä õ ¯±î  «« óÐÛ     ĈË´  × Ã   Í     Á Ā    ¿ Ý  Íº  ½ Ą óöæ¢¡«  ċ·¥     É    Í   ą·   ÒÉó  ° ô«ÇÐ  Ä  ą   ÌÃËåÑóÏ ãú Ð ×  ÄÍ ¯ «    ë  ÄÔą¡ã¿Ù    ùĈ ´ø Ï  ïÝ  å      ÑÑä    ¹  Ä´Ď  ¡ « ±  ã       Ù óË å Č       ąĎ÷    «  ùºþ  ±Æ  Ì    ĆÄâ  Ñ´ ¨ Í           â          ć  É  ± ç    ©  Ìö  ¸   ¿î  À  Č  îøČ        É¸ÄÙ¸  ©   Ā  čă ¹¬    Â ý ¬  Ā   ÒĀą   Øâ  Õ « Č Ð    ÷ ć    «ï§ą öÙ  ° ô Ý Ô ï×ó     Æ   ¿»çÍ   Á  ô «  Ï  ­°Á  ´   ï«  ¹     ¿¿  ã¹    Æ  · ĀĀč      Ò    ó       ¿ ä   ¯       ôé ¨  Ñ  ´ ¹¹Í     Ä   ª ¢ùÄî¿øą        º  ñ Ë  ¨ çÀ« Ä  ³  ¹      å            ĈĄþ ¥¼ù·Ä  È  Éä±    Ä ìÁÂ       ÔØÄ ì ¾¾æ   Ú ć  «č«    Ú«  ¸¢ ÑÞ   «    çï ¦  ª  Í¢»« Î¿ čó ïÍÍ ¨ øÞ Á  ´ýÓ  ´ï    ö «  É Ó öç     ó      þ¯×    «     ¬¬ö  º¹       ö      ČÃ   «    å Ñ ± ´      ï    ù   Ćö    ªÓ   ¼îã¡Ă¢ ¨¨            © ×ç Ä       ćÒ ¹   ï     Ç     ÉÄ   «øÑ¨     Ć¨ ÝÝ ¸ ąØÁ´â      ´¸Ñ¾Ø   ã   óÄ ó      ¢´ć  Ā    ¯ºÁ  ì â  Ð    °  ¹   ïÉ  ïÄ«  ÛÑ  ¿»¨  ¹   Ð º ïÁ   É Č ¸    ã    Í    ó´ ¹    ¹ð¨  ¹    â  Ù öÆø     ć ¡ ¦ Éó ª  ¨ ćÜã    ¦   ×  º»   ÑČČÑ  Ç  · ¯âää¨  Ã      ï  á  áæ Ó í    «     Ą Ćã Ç Ü   â ąªë ëĈĈ    ã·  Ä ¯ ÷Í     ăË       ±÷ Ä   äá © ã Ćå Ñ  Ñ ą ¼ Ñ           â        ¯ Í  Ò   Č     č ´± ï    ą ò       ± Ó Ā ö   ­   Ó          ¿ ¼   Æ Ò Ã  Ñ      ¹¢ ã      ¨     ¡ ·      Ç   ¸  ã Çà Í  Äº ¥  Ó      ±  ÒÒ        ó  ± õ    ¢»öï¹    ¸   Ã Í «           Ć¹    Č¯ ¨ ª       ¿  Ä    ¼          ã      ĈÇ¨¸ íÃ Ñã     ÇÑĄ    Ò  é  Ò » É  ­ï³     Éï       ¨ ð ö ö Æ ó  ã    ÇÇ Ćë  ì      ÜÊ  ã Ď   ¬Ê ø  ñ Ó¹    · Ê      ý      Ø ©¶     ± ÚòÄ¹Ð Ú¿ č ËË«Ċ    ±Ð ÉÉ ´ «ÏËç ąÌ¹   ą ¾ ò  È        É      é  éËËÜ  ´²â Ú  È    ý      č Ã ò ą ¿ë  Í ° Ô  ¥ ąÝ     ă ÒÇ´  Ø Â ©  Ä Ć   ¢   É    ò« ¡É    °Č® Ô»   ¹    Ãó  «Ćý ²¾    ÍÃ   Ā  ã     ý§ Ì         ù  ÂÈ   Äć  Ć ć    ¬¨  ć Ï ¢¢        ČÂ  Ú  Ñ   Ø    º   § ÂïØ ó  §      «ïï  Û   úÜ´ č ×     È ±   ý   ð    ¹ Ý               ¯¥Ì¼å¯  ¿¿ ãÌù  ¢ĆĆ     ¹É  ÷õ      ãÁ   Ď   ă ö ñ ©      č±±   ò  ¾      É   ý  É          ù ą  ù¿ ô¾âÏ Í     Ï ïö  £ò Á  íâÁ         ç     ù¹     ¹   Ë   ý§Í      Ä    ±Ć  È   É  ô   Ç ì     ö   ö É       ¬    ï±  Ć Æ            ´Ñ ì¢¨ÆÇ  ÞªÑ  ¸ô¾  ï   ċ  «  Ā Ù É« É    ¸³ ïÉ   ó      à Ê Í« ñ Éþ   ñ  Ý     Í   ¯®  ¯    ċ  ÷Ć ¯    č   Ï Ć± Ý   × ¿ôô  ¿Á¿¨¨ ¿ ¿ø ï øÏ  ô Ì¿·        Ćä ¢¢         ô  Ë  ô    þĄ  ÏĆ¾   ô ¢Ą«              Êé  ċ´     Ù´  Ê    é ÊÊ  Ý  « û  ¢   Ú ÷    É   Ü     ¢ ÉÃ  ãë × ¯ «ÝĆ « ą´°ą Ì · ÀĆø Ë     Ñª ¯«ăý   Č î  Č  É«  ±¡©Â   Ï¬ ª°È ¯´ô ¯¢¢ùÐ     ýã¾Ý¿Ã¯   ³  î     Ì   ¼ ¯    ´ ñÑ ²Â  Ą ª¬»¿¾  Ãé¬äÂ í£   Á        © °Ý Òìñ       ø ÙÉ Ý     ´¯   Ć Éº ´    Æøª  ¦¦   Ü   ®® ´ÇÇ Õ    ¯   ´   ì ć ¢ é  ìČć ć  ćČ åć ì  É Ò  ×ë÷  çí·Ð  ÷·ÐÇ ù   òÇÃ Ò Ò   Ò   ¹Ò        ¿ ï  É  ¹   ï ÷  ÐÉ  ×  Û«  ô       ùù¿Ä     Ý    ÎÄ Ć ¿ºĄĆ ą¿ ¿  ãĆĆ Ä ÊÔ««Ó·  ó ¸ óÊčûù ¯   Ć    Ã  Ć  ¼  č         ¹ ôÞ  Ä  ý ĆÉ ¸ ¸¸ ¢   Ôï  ²÷  È  ÑÞäç¹    ô      Ā é ó Î   Â   ù   ¬ £Î  ö ¯           ã ¿           ¹ ìÑ ¹ÐÇÆ é¼   º    Ù    ºï     ¾  ã       Ä ¿« ¿ ą÷   ì ĆðÜÄ  ´«×±       È¡Ý É ù   «     ý   ¸   þ     ·ą    čäĆ   ã³ ½   ëúå å¿·ìÉ  øÉ ¾ Ëã   § ïÑìÚ      ©    Ñ    Čí¨   Č   ø  Ā   í ¡  ¯ ï ¹  â   ċ   ÃÁ     £¹Òïì¸í ò  ±    §ò    Ê ÷     ¢  Ć    § ¹čª ô    ííÈõ   ¯ Ä      Ù ô         ³  Þ ¨    ï    Ù»    ÃÁ  ´ ©ÆĆ ¹   ª  · čÉ¹  ¬  ¹ ċÒ  Ù ¾ í        ì ¹   ë¯  È   ÙÙ«ÉÉ íë É         ÄÄÉ¶ ðÄ ØÈ     «Ï Ã¶ Ä «   óã«  âÆÍã¿¸¯²óï  ±  ã  «´ Ć ¸ ¿  č º  Ð ċ ï   «ï¨¢ Ñ   «ºĆ  ±  «  ÄčòâĆø´  ÄÈØ     ´Ä¨Ý ¸É ó É ð  Ù   É ÁÒî Ä¶î« ×      Ã ć   « ¢« ó ñ ÔÉ ã      Á â«« ą«º´  «ºÒ «« ¶  ãÑ       ¸ï ×   î¼¸ý ïÐâ¶  ®´««     éċ       ´    ÃÃ     « ´ Ć« Ì´  Ð ¸ ´  ¨ «´ï ´    Ò   ´¸Č  â âï¸  Ñ    ´   º ï»  âÉ  þ      ¿    î© ä     þã  £±  «      Č Î ĀÝ  â     â Āþý ą    Ó ô£ą  ±  Ç      Ç    Ç  É¾Ä  ¾  ć¿   Æ ã     ¬®Ä     £   Æ   É   çß   ããú  ¯× ã  ´ Ü ´ÁÇ ýċ Í Č ¢¢¹   ¿Ąčãµ¯ÐÉ ù  Ä  Ï Ą«č  ½ ¥ Ì× Ä åÄ¹  ù   Æ¯   ¢   Č Ë    ã ´Ą  ÃÎ ¢  Ć   î É ą ¹   «  ÄãâČ¼     ×é     Č¹  ÷¢¢¢ÚĈê ¹ Ð¯ĆÁ¡÷ï ´    ·Ð        ã     ÝČ­¹      Ć Í ãðçï±  ´         ã      Ð    Ò ðé °­Ć¥À Č    É¢â¾ ¯ã   ¹ ÉÑ¢čö  ¨           Í¨Î¾ Ç´    ï   £ ú ãČ ó   Ý  ¹ù      © ČïÄ     ×ąïï     ¥   ÷ Ä   ðćĆĈ Àé´    ÷ Â÷ â ïï¹         ðÃÆ    ÉÄ  ðâ óč ¿ ¿½ÒÙ «Ôç¬ ä¢ñ±¡   ¢   óØÍÜÉ×ąå ¾ ÷¯  É    « ð÷  ®© ĎÆÒ    ¨ Éðïą  ®¬ Ã           ÃÍ¹ ¯É   òÐ    ÌÓ  ó  Ç             Ã   ÀÉâčÀ  óÄ  õĆ  ´ ÷ ð  Ò ¶   µ«è  ´ ç Ć¡ «´  ¶Ý      ·ā  « «é ·Ù   ¿ ãÆ ã¼×   Ć ¾ÄÃ ã ñÆ  ċ  ¶   ãéà®  Í¯      Ë   Ï       Ù    Ê Ä  Ñ «¹ ¯ Ćï     Č Á   è     ¸    Í«   ´ ¶Ã  Éï éË¼       Â Á   ÛÏċ²      ¢     ôÃÞ÷ «   ° ù Ã ï   «  ¹    ´ öčù    Ä    ö    è¥   Ã    à«  ¨   Ã ¿      ċÔ Ð ÷¹¯Ë            Íä   ĆÃ  ²¢ ¾É   ÃÙ   «ï   ó Ã´ ¸ ïÏ ¼     ´Ã   ¸ Ćâ«        ¹ ¨  Ñ     Ą¿Ñ  ¹  Çö  ¢Ý  ¸   ´          Ù     Ù ¨ ï¨ ²  ċ  É  Ù Ä   ÷ Òð´  ´¶   ç ¡ µ¶Ã  «  ãĆ   ×   ã¿ «Ã÷ñ ¾¼        Ê Ñ        Č   ¸ ´ ´     °  Þ¿  ÂÏé  ËÃ  ïċ«  ¹    ´ ÑÄ    ¥ċ čï ù    Ć   ¨É ¹   Ù   ¼   Ć          í í   Ç   Á   ª    Ùªï ÛÛ Û    ¿ Ðãą Ðù Üà   ¿ Çċàâ «    Ä È Ü ÉÓ ¢´Ćö ´ óÇ  ´´¦ ó Ą     Ü  Ð ¬   ãč                          Ù   ¨ õ ö   ¯¯   Ï ³    «Æ       ÑÑČ¡  č ° ¡¯ã¹ ¯ Ã Ñ ÒÒ             Ñ   ©©    ¥¥¥ÊÊĎ     Ù « Óć Ü  ÄÆÌąº¾© ´     æ· ´©º   Ď   Ą Á ¯ÝÝ  « ÀÝĆ  Ć þ  «  Ďý    ć¿   ą¢č    ö Ô ąö   ö     ö ¿   À«Ý  Ô     ÇÄ   ÄÇÇ  Ù´  ÓÚ   ¯¶Č ÷    × Ā Ð«  °  æ¹   µ   õ        °  Ĉ¿Ã¬ ¿ ÷ÊÝ°Ü ÆôòàĈ«°«Ô « æĆ â Ì¿«  ÆÍ ¯      ï ½ æ    Ú ¯   Ď ă  «   «       ´   ¡¬ §ó ¦        ă     ç¿ Ċ ¾   ë     ¤§ Ð É ¬   ¸ »  Ù  Ýô   ³  ¶¿   ą°     Ã Ā Ô ¯é  č  §    Ã   î ¹   Ì ¢   Ô þ    ïþÂ  ċÚ   ´   ï   ï æ »      ï  ï« ç   Ô    Č  «  Í   ¸    Ý    ¢ø ¾  ³ ¼ Ð    §Ā¬ »  ³ ïº· Æ¬¦Ô·  Ā ¬  « Àé´ é À««Ú¹Ê« ĈĆ      ö      ą      Äª Äôª    ô   ±÷      Ĉ ñ   ñ¢ïÃ¹  ã    Ú  ï æ   Ç É¼        ą Â   Ê    Â Ó    ö   ï ´¹º  ïï¨   ¹¹      ÓÓ ú  ì       ² ó×   ¼  Í  «Ñ¸« ¢   ±«    ¶ Î ï ´Á   Ü  ´   ± ¥« Á ¾ ý°¶ ö      É     ã     Ĉ¼č ÁÉø  ò ¥ù  ą ­  Ô      Ï  · ąÊÀ×Í   ¿Ð¢  â  Ì  Ü¯ «č¯´  ö¤    ÚùÉ    ²  ć« ±´ ¯¹¯¥       ã« Ñ     ö  Ã ã   Ë Ą   Ó Ď  ¯¶¹   É ©  ĄÌ ¢  Ñ´ «           ÷   É  ¶ Ò¢  čî¸¸  ±   É ã É â  ¡   ą     ¿         ÌÛ  ¼            ÄĀî º   õç  ¯  čÆ ¹÷Ð³ïą  À Ò ä     é    ²ÜÉî   Á  Áč     Ĉ  Ð °Á ÛÏ÷ ã¹ ª ô Í Ò  ç¢  °     Ý¡        Ć    ¢   ë    Č¡            ĀçČ           ââã     Æ¹ ï       îã« ¶Ú Áó ¿   ÷¹    ´Í¬Ì   öË Ć    Ä  Ã     č    ¨á      øÂ ÄçÄ Ć   Éí  Éą  ¾ î º  ãå  ¾     µ    Ć¹´­  óć ĆùÂ   Ð     Ä     ò  ¢ÃÞâ    Ý´É¿     £   ¾   ö    ç   Ó  « ¢ï  ¬Ù    ´ Þ č ï  č    č  ¿  Í ó ¾Ã²å óö¤Ñ  ¹     Í¡Î È¬     Îì¢É ´ ¿   ¨     Ù  ¾ ¹    Æï Ñ  ° ċ      ý    ± ÄČ   ¼ ¹      ´ Ä Ù    ć ćì ÑÑ´¯      ¨¿    Ą   ¢      Ð  ¹ć ¡   ®Â      é   Ĉ´Ç ĆĎÔ  öČ  ¹  ´ £ó  ¬        ï   É ³Ù č«ò    » Âª     Ñ    É ¾ì Ç Á º ±   ăï       ´       À     ą      è ð Æ      ´  ÙÙÑ «    É´óÙ  ´ ï¹¡ ÙËČ ¦  ÍÍï ïÄČ ¾Í     ïÍ ć ą         ö £´  Ä      « Ñ Ú¸ ²Ä È   Ü¯      ðð     ¨  ÑÁ Ãýć Û   õÇ    ¯   Ô   · ¯ Ò ąÉ  ·¥   ã£  Ð Æ   ÐÝÐ É Æ Ú¯ÑÑ   þ ã    É   ā  Û     « © Ì§Ä    ¼øÌ  ò     ¿¿   ± É ¢¾   Ý    ÑĀ« °ąó    ³  Ä  ÉÊ       °      Ë  ÔÁ      ñčÛ¨   ¨ ³         Ä                  Äö ãÃ     ³ Í ÊÉĀ Æ  ç     æÄ ¯    Âñ  ´±  Á ¢     ÒÍ Èù    Ã ¼    ÄÓ¯č ï «   Æ  ¹  ÁÃ    Č   ÈÈ    öÉ Č ¬   ċÄ Ċ«   Æ     ´  °©  Ñ ¨  §Č±ö Ä¾  É    Ą¨ ¯   Á ²Éĉ  ã      ¹ ć ºâ  Ò  Ù ³ùÉçÉ Àï Čã É     Ð    ¨ÆË ¨ Æ ãâ  ½ ½ Ã Ď       Æ        ýÍ  ö   ăÆ   × »     Þ   µÃÝ ÃÃ «  «¶Á    ² ¤Ñ Ì    ë â¢¼ªąÒ  Ć   čþ Þ««     µ¥  Æò  ó   ¯¯ ¶  ¹  ĎÚ ã  ²        ¤ Ì  É ¿ Ú  Ć   ´   ¸¡ É   ¹ ¨¢    ¯ é »    °      «ą   à     ö  Ê    Ò       Ñò¾ïëÝ Ø¥Ą       ñ ¯ ¤       É Äï Ê   »Ó´ ¿  ¢ ¹ ¹ ´Ý·           Ó¸ ¨ ¢   ª¢   «  þÄ®          ą Ä¹   ý    ª   ÜÒ´´¹       óó ÄÄ¨  ó   «     ô    Áæ´ù ¥Æ    ¹ Æ¹  Æ  ¿č ¹   óÄ¨  ´ čô ¥ Æ   ¾ «Ó´ÐÝ«č  ËÚÄ  õ¾     Ô´ï«·¢ Í õ« ¾  É            ´  £ ²    ¶     ´    ý  ¿   Čû  «   Ó  ¡     ¯Ò¿Ò ĆãĆ¥«« Ð ¹Ê č É§ ÷× ą ·  ÆÇ ¢ ÆÜĄã ã¯ ø    ÒÄ ČÄă ¥ ËÑ     ¿÷ ó ù Ñ  àĎ   Ùã  ±  ´«¶¾    Ä Ýò¨   Á   Č   ±±   Ñ  Ć    ¸  ÆöČ¸Û °¯Ø Ô £ â¨  ´ ªċ ąÁ Ć ÷ â ¹¾ć ¿»   Ê  Ä Ä   Ãč    ¹  «  Ñ      ã    Ú       ÷ ¹å  ºÚ óČó       ¯ Ä   Ò   ï »öÁÉ     ¹    ¨ Þ â     Í  Ó  ¨ Ć  · Ć§    ´   Ñ ±Ć·Ä ªĆ ¿ Çª ¸ ´     ì  Ñ        ØÍ÷ćì ¹ ¹Ñ    Ù¿ ¨É     é é ¨     À        ´  ¶´          ´¶ Ñ ąýû         ĆÐÒ ãÄ · Ćč÷¯ÆÇ¢   ÙÄàÄ Ñ ã¿ Ý¥Ë   Ć     ÷ ±  ±  Ñ    Áã÷  â°    ¿£¨  ¸ª¿   Ê ¹       ¨«  čó        Ä ó   ¹ ªĆ        Ð   ´     º       ¯É  ¢   ««  Ä¾Ñ    ¹Ü  ¾  ¹  ą   ć ãÌ      čÃ  « ²  µ ¥µ £ Ä   Òć   ÉÔ¢ Ì     ą ¾ª  òĆ  ²õĊ    º ª  «ĎãÄ¢«Ď     ¿ °  ¯ Ò¢ï Ñ  «Ì ĉ  ¬¹  Ć      ¬÷  ¯  ô    ¹¸ ªöö«´¬   ç  ä   ´¿   ¥    ®  «ċ» ĆÝ       × ¬¢      ×¬òĆ  õ²  ®¬º« ª  ¥ã Ď¹ÏÄ     °Ò ĉ«ÌÑ« ï¬«   Ć    ´  ¯¢÷  Ý  ċ       Ć  ×¯      Ò    ÷÷É  Ç×     « Á¯¯  ÊąÓč   ðÆ´¯¾à «   × ¾ Ç  ą¹í   ïÆ  « Æ¯    Ç Ď  ã        ¹ «ØðÜ ð  Ĉ    ÜÊ  Ì¯ë ãą «  ą  ÔąÉ  ´    ãË      ¯ï «Ì ²¹Ą ¢  ´ą´ î¾ ÀČ  ç   ø é  Ø¹ Ā   ´ÀąÀ ï  ą¯ Ë  ã  ¾Ã²Ã «Ć «    øÃč·  ¹à ą ãÊ      ¹   Ø    ´À   ¢öï ¾     ´« č Ã ÏÇ   ą    ¾Ã  ¾¾   Ø       ÇĄ¢¢ãą¾  é´±ð   «É«¨¾          ¡ÀØÆ´      ¿õÝ Æ   õ ¶ ì´ą  ©   Æ © «      ý   ð    ¶       µ       ÍÆ č   Ć    òÐÐëã  Ü÷«   «Ä Ďõą  ïáË÷ä«   ¼      Á÷Ô    «ÑÛ      Þ   ò     ´   éçÚ    «  Ï    ÐĆ  ï Ó        ©   Ú    ´ċĎ ¹ Ù ÉÉï  ý   ¶     Ð ï÷« ÍĆÉ ÁÄä« ÷Ëï     òÑÞÛ  «é ´      ï   Ð¯¯¢ċ ³³¯ ñ     ñ¯      ¨   ¶  Ä  Ą¨×         ·Ûî  Ą   ý ±Ą   Ą    ¯ Ô «  Ì  ĎčåãÊ    Æ Ñ  óÏ´   ċ    Ä æ Ô      Č èã ččî       ±Ä  Ç    ÑÉÐ Ï  Ï  ï ÷       Ą  ¢   ¸ ¸  ¯  ÄĆ          Ą   ¥ é  Øč¯  Ø È  ¬ Ä ¯ Ç  č ¯          ąÄ¢   ¸   Ď   ³É   É    ø             µ ¿  çº  ±ą  Ĉ ¢  ¼òþč÷    ãÄ   Ò «´        Ì Ć      ï ±  ć Ì     òÉ  Č  Á ÷ª÷  Ô    Ýąø     ­ò         Â ù  ¾«÷ ±  ćø¢ Ó    Í  ¬    ¢ ¢Ć Ć   åÝ  Ó   ÷   ¨ ´ ¨      É   â ÷ ×   ċ Ć  Ć    Ĉô  â Ð åéäù© é  «    î    Ù ċ  ÄÅ ï     çªċċ¾    Í  ª ç å ÂóËé  ø ·      ÉÇ©     ª   Éą  Å  é  óóÅ   ó  ²Ä ÄÄÉÃ         Ç å Ü Ć«Ü¦  £  Î «       ÖčÄ  ²Äî ½  ¹   Ü    ð   µ    ¥  ñ¡¶Ó    Á     £ Ã  ÖºĈ  ï Á «ÔîÄùÐ   ÄÐ   Äâ  ôÌĆÄÄ ą¨ÄÄ Ç Ò¢¿¾Ä ã¯·å   ä   Éð  ñ  ¥ Ć   čÌ ª  Ä  ò¹    ¯ĎÚ Ä Ì  ÷ö   Ù´  ¶ «  ¯  Ë  ã ù       ©´  ó         ¦Äì£  Ä  Č  ¬  à Ãèï     ò±  ¨   Ì   ¨ «Ä     â  Á¿   ¾Ćą    É    ÉĊ ãĆî ċą  ¹ £      ïÉ   ùċ    ýċÙü Ø    «ĆÏÀÃçª   ċ´     ô   Ð  Ćï ï »        ÍÕ  º   á č    î Ã  ´    ·Í     ¿   Ç  Ä  ô    èö  ù¹ ¹  Í   Ć Ã«    ì ¹  Ą    á         É    Ą¢  «±    á ¡Â ćĆĆ    À ÌÚÈ  ã    µï  ã     Â    ¢  č Ã ï        ø¨  »   ö  ¹ÓÉ    Ï   ï ´ Ñ å      Ä §  ¸  Ë        ©   ´¹Ã ý           á¹°¸ï Ñ  â ¹âÙ¢      ą Ąò ìÃ £ãăċ´ÀÒºÁ     ¹¹  « ÉÙ´    ³   ï» ï    ï ¹  ¹ ¨ ¹   ÀÙ Æ   ¦ÇÀ  ã    Ć Çå î   ¡ £ ½ ²   Ĉą ÓÃµò ñ  Á ±¥  º  Ü  Ć Ð  å  ð  ªÌ         Ä Ø¢Ô    ©Ď ý  Ì §«  ï£ á·ã     Ë¡ā£ÚùĆ   ¨ö    ã© ± Ċ  Č ÉĆ¾         á¹   Áąü     Ï Õ    Ð  ċ «  º ª ¹ą «  á Ä   Ã Â  ì   «°  Ć ÚÀ  Àµ    Ì  »   Ïø čã  ¨   ï      ºÙ â   »³¨ ¬   ÊÆ ó¬ È  º  ¢ ¢ á Ï     ¹ù ¸ ·§     ¢ ì ÚÚ ¾  ù   ï ¡ąðð¨Æ              Æ  ñ    í  Ë ôÀØáÒí          Ñ¨   Ø Ø     ¢      ¹ù  ·§  Øùïá ÚÒ  ð          ¨ ÆÑ íÒôØí    ú   ± «    ¿ñ    «     Ć   Æčãâ  ü     ´ï          Ď       ç ¢  ¿«   Ć¾  À   °÷    ą      ï¿  ã ¶ ö   č    À ¸   ¸   ÑÚ ± ì  ´¬    ¡     ¸¸   ÔĎ´   «Ñ  ÉÉÉċÒ«    í Á  ý´Ð «¥ ¯øą¾Í·  é£¸ Ā  ¾·ø´ é É  ·´´   µ     æ É¯  Ù  ±  Í±£ ´  Č· Ć    ÷º¡°   Ôã     ±            ±     ìÝ   ï  ´æ Ü    ´   ÙÉºì°   ì É ÒÒÒ ÁÁ ôĆ  Á    ô°° ó    ôÑ Ú   ¶č ±¶Á   Ü ¡µ ãĄñ   ò  ë   Ú     ăõ Ą    ¸    ÏØ   ą³      Ò  ą¹ č¹  ¥Øò  Ú¢      ´¹ ¨ĄÍ   þ¹  ¶  ËÚ         Ú® ¥  ¢ ¸ þ  ¶          ´ · ¼ú        Í  Á              ñ čÝ å   ÙÒ      ¿      Ù ÌèÑ Ì     Í       ««   ª     Á        ø           Ù© ß ¾ ć Ð  Ñ¨     ï ÀË  Á      Ð  ñ   ï å  Ì Ò     Ñ      ø    À   ćÙ¨  Ë »à   »¡ÜĈ à ¼ą»Ä   ÂáÂ       »»» »      »¡ąÄÂ   »»° °°ÄÄ¨´ Ä     ¶  ¯     è â¢   ¯ Ä Ä  ¶ô Ì   ¯   Ď Ú ¨        Ä   Ä¹ċ    ª°¬     Í  Ñ¹ ì   Ð        Â      ¢       ¯Ý ´  ø         ¨    Ä ´    ¶ ¯  ¹Ä Ä  Ď  ÒÚ               ÐÂ¨          Â     Ô¢ î °¹ ì       È   č  ¯ ã«  Ö¡  «Ýï      Æ Æ åÇ  ÷ąã½ą ¬Ì ĆĈ  Ä¢  Ä È  «    Ë¿ Ď  ã  ÷Ý  ą Á   î      ìïċ÷     Ã    °¼ Ú ± ö  °  º  Ë Ã  Äà  Â  «    Ó   ÷¼  « ï  ¬  ¨»öÆ¢«     Č                 ÷  ï  ´ ą  É»È   ¯ÆÖ ï¬ÄÄ ą÷ã ½Ì  ČÈ      »É   Á    ċÃ ¨ « ¼±    » ö¨÷´  Ð    ×  è  ò¯ č     Ú   ¢   ¸  Č  ¯     Č ¬¸   ï     ©¼»  č    Ý     «    ¢  Ď Æõ  ´  ¼  É Ãč  ĆËÃ ¹ Í³   Ć  È   ¿             §          Ú  Á Ã      ´    Üå   Č    Û  ×¯ ¢ ´ é    ¶ Ü  £´   ¡    ¿ñ  ï Íï·  µ   Ò Æ        ¢¯ ą£Ü Þ   Ĉ  ·ąÐÄ  Ø    Ď  Çã            ÚÑ©       ¼· Á   Þ  ±     É¡¡   É÷ ø¿« Ć  ç´£ Ð÷  °Ô  ï     ÷É Ã« Í čÄ¿    ã³Ãĉ   Ëĉ   ç Ê     ¹¢    ×  ÍÄ­   ć± ¼ ÈÄÄ « Ø  ø   ­¿  úÑù´ Æ¹¿   »´´ã   ø¬    Æ               Ć     ĉ¼ ×  É Ù ì ´ Í É É Ć  ï É   ´  ï ÜÒÜ  ï ·     Ĉ    Ď ĉ  ´  ·   É ¹ÉÄ Þ¡  ´øÁ  ÷°  ÐÔ £ ¿Ä« Ê¢         Ë  ¼  Ø  æ¹ú»   ùø      Í×É  ¤  É    £´  ×Ä ù  «ÍÁ ñ ¹Ä       Ć  ýĆ     Ú     ùÉ «Ú ¯ÆČ¯Ýą ÐÃ   ý  ô  ±Ďàì« ăČÌ ã      Ú¶  ÷¯ ă  ¦Ì´î   ±     ¢  ąî     Í±¿   ï    â Á ò£ïí¹ąîý  É ċ   ¿     «   ç ą   ´  ¯     Í     çî Ò    Í  ±ą   Ò    ÄÒ¾  ­ ´Ð¹  ¯¯   ´ÉôÎ   îÈČ ô ´      ¯« øï¢ â ±   Ä   ¢           î    ï         ´       Íó  čð Ù ïÒ  ð  ÆÉ¦¤ ´ ùÄ ý  ĆÐ ïýČ  ¯Æ   Ä«Ďà ă÷Ú¦ ± É Ð    ±í   ò  ç   ÍÒ Ð ¯ ±    ´ ¹Ò        ï   Í   ï  ¹  ¹¹  ï ¾´ë¾ëã ã¹óó     Ô ï   É  ÌóÉ ¬     ¾  ÒÓ    ëÆÆ    Æ ¯  Æ È  Ñ ÷      ôè     É ¯ĂĂ  Ý      ¾     Æ  ÁðÉ  ¨   Ý Ć ¨     ï«    ù ¾ÆÓþã«    ¢ Ó  ó  «ÐÐ              ° Ü£ ÃÆ¿Ä Ä ±ą  ą îÄ   Ù¢   ±±   ·  ·   ä´«´´ ´¯  Òý     ²¯ ą   ¾Ë  À     ¾ Ô ÷Æ    Ā ¯÷ ¾ ý¯ Ò ą   «   ÆĀ æõæ   õ Ą Ą õ     ð Ò         Û   ÷    Â     ¦           Ć      Ø     ÚÝ                      ôÔ   Ü©  «   ó  Ì   ";
  var HAN_FUZZY_ALT = {"单":[7],"泌":[1],"种":[85],"秘":[1],"重":[85],"鸟":[2]};
  var EXTRA_NON_BMP_SYLS = {};
  var NICK_FILLER_SET = new Set(Array.from("的了呢啊呀哇哦喔嘛吧呗哈嘿哼呸兮之乎者也个大巨超真好太贼特最老小纯无敌级王神狗子儿头巴你我他她它尔汝某那这是就都还又也只才总算一二三四五六七八九十百千万亿零"));
  var BENIGN_NICK_COMPOUNDS = ["星蚀","断层","回响","护甲","装甲","机甲","全包","全息","绯樱","助手","辅助","使者","天使","骑士","战士","死神","白银","白金","白虎","白龙","白夜","白羽","白狼","白泽","飞龙","飞鹰","飞羽","飞刃","飞影","飞星","飞雪","霸主","霸王","月影","月光","月神","月华","沙暴","沙漠","沙鹰","戈壁","壁垒","铁壁","白沙","初晓","初心","初雪","剑圣","剑神","剑仙","剑客","剑豪","剑魂","猎人","浪人","仙人","达人","狂人","超人","示波","伺服","四维","立方","制式","稳压","制退","握把"];
  var PHONETIC_PATTERNS = [[0,1],[0,1],[0,2],[0,3],[0,4],[0,5],[6,7],[8,7],[6,9],[8,9],[10,11],[12,10],[13,14],[15,16],[15,17],[18,19],[20,19],[21,22],[22,23],[24,21],[24,25],[24,1],[26,10],[27,1],[27,25],[19,28],[29,30],[31,29],[32,33],[22,34],[4,35],[4,1],[4,22],[4,36],[37,35],[38,35],[35,39],[40,39],[35,41],[42,43,35],[35,42,43],[44,45,46],[47,48,49],[50,51,39],[50,51,39],[51,39,1],[51,39,35],[51,39,52],[37,51,39],[53,51,39],[54,51,39],[50,51],[54,51],[53,51],[39,52],[39,1],[55,39,52],[39,56,57,1],[39,1],[58,59],[58,59,60],[61,60],[61,29],[62,63],[64,63],[65,1],[15,66],[15,67],[15,68],[15,8],[15,4],[15,1],[69,10],[69,66],[69,1],[70,66],[46,66],[70,25],[66,71],[66,6],[72,1],[72,1],[72,59,73],[36,74],[75,10],[76,10],[77,78],[7,15],[79,59],[79,80],[28,26],[81,24],[82,83,84],[70,85,85],[77,40,77,19],[86,87,88]];
  var NICK_SPLIT_PAIRS = [["月巴","肥"],["月半","胖"],["米田共","粪"],["春虫虫","蠢"],["土立土及","垃圾"],["女表","婊"],["女干","奸"],["女马","妈"],["犭句","狗"],["豕者","猪"],["贝戋","贱"],["贝戈","贱"],["尸比","逼"],["穴比","逼"],["口区","呕"],["歹匕","死"],["月卤","脑"],["氵衮","滚"],["尸匕","屁"],["尸尿","尿"]];
  let t2s = null;
  function simpChar(ch) {
    if (!t2s) {
      t2s = new Map();
      const tc = Array.from(TRAD_STR), sc = Array.from(SIMP_STR);
      for (let i = 0; i < tc.length; i++) t2s.set(tc[i], sc[i]);
    }
    return t2s.get(ch) || ch;
  }

  var validFuzzySet = null;
  var fillerFuzzyIdSet = null;
  function ensurePhoneticReady() {
    if (validFuzzySet !== null) return;
    validFuzzySet = new Map();
    for (var i = 0; i < FUZZY_SYLS.length; i++) validFuzzySet.set(FUZZY_SYLS[i], i);
    fillerFuzzyIdSet = new Set();
    var fillSyls = ["de","le","ne","a","ya","wa","o","wo","ma","ba","bei","ha","hei","heng","ge","da","ju","cao","zeng","hao","tai","zei","te","zui","lao","xiao","cun","wu","di","ji","wang","seng","gou","zi","er","tou"];
    for (var j = 0; j < fillSyls.length; j++) {
      if (validFuzzySet.has(fillSyls[j])) fillerFuzzyIdSet.add(validFuzzySet.get(fillSyls[j]));
    }
  }

  function fuzzyNormalizeLatin(syl) {
    var o = syl.toLowerCase().replace(/v/g, 'u');
    if (o.indexOf('zh') === 0) o = 'z' + o.slice(2);
    else if (o.indexOf('ch') === 0) o = 'c' + o.slice(2);
    else if (o.indexOf('sh') === 0) o = 's' + o.slice(2);
    if (o.length >= 2 && (o.slice(-2) === 'in' || o.slice(-2) === 'en')) o += 'g';
    return o;
  }

  function getHanFuzzyIds(ch) {
    var cp = ch.codePointAt(0);
    if (cp >= 0x4E00 && cp <= 0x9FFF) {
      var code = HAN_FUZZY_PRIMARY.charCodeAt(cp - 0x4E00);
      if (code <= 0x00A0) return [];
      var out = [code - 0x00A1];
      var alt = HAN_FUZZY_ALT[ch];
      if (alt) {
        for (var i = 0; i < alt.length; i++) out.push(alt[i]);
      }
      return out;
    }
    return EXTRA_NON_BMP_SYLS[ch] || [];
  }

  function segmentLatinToFuzzyIds(rawWord) {
    var w = rawWord.toLowerCase()
      .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e')
      .replace(/4/g, 'a').replace(/5/g, 's').replace(/@/g, 'a').replace(/\$/g, 's')
      .replace(/[^a-z]/g, '');
    if (w.length < 2 || w.length > 24) return null;
    var n = w.length;
    var memo = new Array(n + 1);
    memo[n] = [];
    for (var pos = n - 1; pos >= 0; pos--) {
      var best = null;
      for (var len = Math.min(7, n - pos); len >= 1; len--) {
        var sub = w.slice(pos, pos + len);
        var fz = fuzzyNormalizeLatin(sub);
        if ((validFuzzySet.has(sub) || validFuzzySet.has(fz)) && memo[pos + len] !== null && memo[pos + len] !== undefined) {
          var id = validFuzzySet.has(fz) ? validFuzzySet.get(fz) : validFuzzySet.get(sub);
          best = [id].concat(memo[pos + len]);
          break;
        }
      }
      memo[pos] = best;
    }
    return memo[0] || null;
  }

  function hasPhoneticOrGappedEvade(rawInput, simpFn) {
    ensurePhoneticReady();
    var norm = String(rawInput || '').normalize('NFKC');
    var cps = Array.from(norm);
    var hanAll = [];
    var rawToHanIdx = new Array(cps.length).fill(-1);
    for (var i = 0; i < cps.length; i++) {
      var sCh = simpFn(cps[i]);
      if (/[\u4e00-\u9fff]|艹/.test(sCh)) {
        rawToHanIdx[i] = hanAll.length;
        hanAll.push(sCh);
      }
    }
    if (!hanAll.length) return false;

    // 1. Strip fillers + non-Han, then recompose split chars (e.g. "尸了个比" -> "尸比" -> "逼")
    var noFillerHan = [];
    for (var h = 0; h < hanAll.length; h++) {
      if (!NICK_FILLER_SET.has(hanAll[h])) noFillerHan.push(hanAll[h]);
    }
    var recompStr = noFillerHan.join('');
    for (var sp = 0; sp < NICK_SPLIT_PAIRS.length; sp++) {
      recompStr = recompStr.split(NICK_SPLIT_PAIRS[sp][0]).join(NICK_SPLIT_PAIRS[sp][1]);
    }
    if (/[肥胖猪婊贱蠢笨粪妓奸屄屌肏逼]/.test(recompStr)) return true;

    // 2. Targeted single-letter mixed slang (e.g. "傻b", "s逼", "c你m", "n马b")
    var simpFull = cps.map(simpFn).join('').toLowerCase();
    if (/(?:[傻沙砂煞厦][了个大的啊哦呀哈]*b(?![a-z])|(?<![a-z])s[了个大的啊哦呀哈]*[逼屄比]|(?<![a-z])c[了个大的啊哦呀哈]*[你尼泥][了个大的啊哦呀哈]*(?:[妈马玛吗]|m(?![a-z]))|(?<![a-z])n[了个大的啊哦呀哈]*[妈马玛][了个大的啊哦呀哈]*b(?![a-z]))/i.test(simpFull)) {
      return true;
    }

    // 3. Mark benign tactical/game compounds on the Hanzi sequence so normal names never false-trigger
    var hanJoined = hanAll.join('');
    var exemptHan = new Uint8Array(hanAll.length);
    for (var b = 0; b < BENIGN_NICK_COMPOUNDS.length; b++) {
      var bw = BENIGN_NICK_COMPOUNDS[b];
      var pos = 0;
      while ((pos = hanJoined.indexOf(bw, pos)) !== -1) {
        for (var k = 0; k < bw.length; k++) exemptHan[pos + k] = 1;
        pos += 1;
      }
    }

    // 4. Build unified syllable stream (Hanzi + Pinyin segments in mixed Hanzi/Latin names)
    var stream = [];
    var idx = 0;
    while (idx < cps.length) {
      var hIdx = rawToHanIdx[idx];
      if (hIdx >= 0) {
        var ch = hanAll[hIdx];
        var ids = getHanFuzzyIds(ch);
        if (ids.length) {
          stream.push({ syls: ids, isFiller: NICK_FILLER_SET.has(ch), isExempt: !!exemptHan[hIdx] });
        }
        idx++;
        continue;
      }
      if (/[A-Za-z]/.test(cps[idx])) {
        var end = idx + 1;
        while (end < cps.length && /[A-Za-z0-9@$]/.test(cps[end])) end++;
        var tok = cps.slice(idx, end).join('');
        var latIds = segmentLatinToFuzzyIds(tok);
        if (latIds && latIds.length) {
          for (var l = 0; l < latIds.length; l++) {
            stream.push({ syls: [latIds[l]], isFiller: fillerFuzzyIdSet.has(latIds[l]), isExempt: false });
          }
        }
        idx = end;
        continue;
      }
      idx++;
    }
    if (stream.length < 2) return false;

    // 5. Collapse consecutive identical filler syllables (e.g. "啊哈哈哈哈" -> 1 "ha")
    var compact = [];
    for (var s = 0; s < stream.length; s++) {
      var cur = stream[s];
      if (cur.isFiller && compact.length > 0 && compact[compact.length - 1].isFiller && compact[compact.length - 1].syls[0] === cur.syls[0]) {
        continue;
      }
      compact.push(cur);
    }

    // 6. Fuzzy subsequence matcher allowing arbitrary fillers and up to 2 non-filler inserted chars
    for (var pi = 0; pi < PHONETIC_PATTERNS.length; pi++) {
      var pat = PHONETIC_PATTERNS[pi];
      var patLen = pat.length;
      if (compact.length < patLen) continue;
      var dfs = function (si, pj, usedNonExempt) {
        if (pj === patLen) return usedNonExempt;
        var nonFillerSkipped = 0;
        var totalSkipped = 0;
        for (var q = si; q < compact.length; q++) {
          if (pj > 0 && q > si) {
            totalSkipped++;
            if (!compact[q - 1].isFiller) nonFillerSkipped++;
            if (nonFillerSkipped > 2 || totalSkipped > 7) break;
          }
          if (compact[q].syls.indexOf(pat[pj]) >= 0) {
            if (dfs(q + 1, pj + 1, usedNonExempt || !compact[q].isExempt)) {
              if (patLen > 2 || !compact[q].isExempt) return true;
            }
          }
        }
        return false;
      };
      for (var st = 0; st < compact.length; st++) {
        if (patLen === 2 && compact[st].isExempt) continue;
        if (compact[st].syls.indexOf(pat[0]) >= 0) {
          if (dfs(st + 1, 1, !compact[st].isExempt)) return true;
        }
      }
    }
    return false;
  }

  return (name) => hasPhoneticOrGappedEvade(name, simpChar);
})();
function isWorkerPhoneticBlocked(name) { return WORKER_PHONETIC_BLOCKED(name); }
// END AUTO-GENERATED PHONETIC FILTER

function isBlockedWorkerNickname(name) {
  const rawStr = String(name == null ? '' : name);
  if (/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u3297\u3299]/u.test(rawStr)) return true;
  if (/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202F\u2060-\u206F\uFEFF]/.test(rawStr)) return true;
  const trimmed = rawStr.trim();
  if (!trimmed) return false;
  if (!/^[\p{Script=Han}A-Za-z0-9_\-· ]+$/u.test(trimmed)) return true;
  const norm = trimmed.normalize('NFKC');
  const hanCompact = norm.replace(/[\s0-9`~!@#$%^&*()\-_=+\[\]{}\\|;:'",.<>/?·—…A-Za-z]+/g, '');
  let hanRecomposed = hanCompact;
  for (const [k, v] of [['月巴','肥'],['月半','胖'],['米田共','粪'],['春虫虫','蠢'],['土立土及','垃圾'],['女表','婊'],['女干','奸'],['女马','妈'],['犭句','狗'],['豕者','猪'],['贝戋','贱'],['貝戔','賤'],['尸比','逼'],['穴比','逼'],['口区','呕'],['歹匕','死'],['月卤','脑'],['氵衮','滚'],['尸匕','屁'],['尸尿','尿']]) {
    hanRecomposed = hanRecomposed.split(k).join(v);
  }
  const compactNoSep = norm.replace(/[\s`~!@#$%^&*()\-_=+\[\]{}\\|;:'",.<>/?·—…]+/g, '');
  const BAD_HAN_RE = WORKER_BAD_HAN_RE;
  if (BAD_HAN_RE.test(hanCompact) || BAD_HAN_RE.test(hanRecomposed) || BAD_HAN_RE.test(compactNoSep)) return true;
  const alphaOnly = norm.toLowerCase().replace(/[^a-z]/g, '');
  const leetNorm = norm.toLowerCase().replace(/[^a-z0-9@$]/g, '').replace(/0/g,'o').replace(/1/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/@/g,'a').replace(/\$/g,'s');
  const PINYIN_BAD_RE = WORKER_PINYIN_BAD_RE;
  if (PINYIN_BAD_RE.test(alphaOnly) || PINYIN_BAD_RE.test(leetNorm)) return true;
  const SHORT_BAD = new Set(['sb','2b','jb','cnm','nmb','tmd','nmd','mmp','fk','fuq','pig','ugly','fat','scum','idiot','moron','loser','nima','mabi','qusi','nmsl','mlgb','wdnmd','fw','nc']);
  const tokens = norm.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const alphaTokens = norm.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  if (SHORT_BAD.has(norm.toLowerCase().replace(/[^a-z0-9]/g, '')) || tokens.some(t => SHORT_BAD.has(t)) || alphaTokens.some(t => SHORT_BAD.has(t))) return true;
  if (isWorkerPhoneticBlocked(trimmed)) return true;
  return !!(GameSensitiveWord && GameSensitiveWord.validateNickname(trimmed).blocked);
}

function safeNickname(val, fallback = '') {
  const cleaned = safeText(val, 14, '');
  if (!cleaned) return fallback;
  return isBlockedWorkerNickname(cleaned) ? ('违规昵称' + Math.floor(10000 + Math.random() * 90000)) : cleaned;
}

function censorWorkerText(str) {
  const s = String(str == null ? '' : str);
  if (!s) return s;
  if (GameSensitiveWord && GameSensitiveWord.replace) return GameSensitiveWord.replace(s, '*');
  return s
    .replace(WORKER_BAD_HAN_GLOBAL, m => '*'.repeat(m.length))
    .replace(WORKER_PINYIN_GLOBAL, m => '*'.repeat(m.length));
}

function sanitizeWorkerHallData(raw, fallbackPlayer) {
  const redItems = Array.isArray(raw && raw.redItems)
    ? raw.redItems.slice(0, 20).map(it => ({
        id: safeText(it && it.id, 32),
        deposited: Math.max(0, Math.min(999, Number(it && it.deposited) || 0))
      }))
    : [];
  const slotItems = Array.isArray(raw && raw.slotItems)
    ? raw.slotItems.slice(0, 7).map(id => safeText(id, 32))
    : null;
  return {
    hostUid: Number(raw && raw.hostUid) || 0,
    hostName: safeNickname(raw && raw.hostName, safeNickname(fallbackPlayer && fallbackPlayer.name, '行者')),
    redItems,
    slotItems
  };
}

function safeJsonSend(ws, payload) {
  try {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(payload));
  } catch { }
}

const SEAT_HOLD_MS = 60000;

export class EclipseGameHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.clients = new Map(); // WebSocket -> playerObj
    this.rooms = new Map();   // roomId -> roomObj
    this.matchQueue = [];
    this.hydrated = false;
  }

  ensureHydrated() {
    if (this.hydrated) return;
    this.hydrated = true;
    const sockets = this.ctx.getWebSockets();
    for (const ws of sockets) {
      let saved = null;
      try { saved = ws.deserializeAttachment(); } catch { }
      const p = Object.assign({
        id: 'p_' + Math.random().toString(36).slice(2, 9),
        name: '行者-' + Math.floor(100 + Math.random() * 900),
        roomId: null,
        roomMeta: null,
        squadId: 1,
        team: 'squad_1',
        operatorId: 'phantom',
        walkerId: 'phantom',
        opSkinId: 'op_default',
        weaponId: 'ak47',
        skinId: 'default',
        x: 0, y: 1.7, z: 50,
        yaw: 0, pitch: 0,
        hp: 100, armor: 50, alive: true, slot: 1
      }, saved || {}, { ws });
      this.clients.set(ws, p);
      if (p.roomId && p.roomMeta) {
        let room = this.rooms.get(p.roomId);
        if (!room) {
          room = { ...p.roomMeta, players: new Map() };
          this.rooms.set(p.roomId, room);
        }
        room.players.set(p.id, p);
      }
      if (p.queueMode) {
        this.matchQueue.push(p);
      }
    }
  }

  persistPlayer(p) {
    if (!p || !p.ws || typeof p.ws.serializeAttachment !== 'function') return;
    try {
      p.ws.serializeAttachment({
        id: p.id,
        name: p.name,
        roomId: p.roomId,
        roomMeta: p.roomMeta,
        seat: p.seat,
        squadId: p.squadId,
        team: p.team,
        operatorId: p.operatorId,
        walkerId: p.walkerId,
        opSkinId: p.opSkinId,
        weaponId: p.weaponId,
        skinId: p.skinId,
        queueMode: p.queueMode || null,
        queueMap: p.queueMap || null,
        queueSquadSize: p.queueSquadSize || 0,
        queueJoinedAt: p.queueJoinedAt || 0,
        queueRank: p.queueRank || 0,
        queueNoAi: !!p.queueNoAi,
        queueDiff: p.queueDiff || ''
      });
    } catch { }
  }

  getOnlineStats() {
    let inMatch = 0;
    for (const r of this.rooms.values()) inMatch += r.players.size;
    return { online: this.clients.size, inMatch, queuing: this.matchQueue.length };
  }

  getRoomList() {
    const list = [];
    for (const r of this.rooms.values()) {
      if (r.mode === 'hall') continue;
      list.push({
        id: r.id,
        name: r.name,
        mode: r.mode,
        mapId: r.mapId,
        squadSize: r.squadSize,
        squadCount: r.squadCount,
        players: r.players.size,
        maxPlayers: r.maxPlayers
      });
    }
    return list;
  }

  makeRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 16; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
      if (!this.rooms.has(code)) return code;
    }
    return 'R' + Math.random().toString(36).slice(2, 5).toUpperCase();
  }

  broadcastRoom(room, payload, excludeWs = null) {
    const msg = JSON.stringify(payload);
    for (const p of room.players.values()) {
      if (p.ws !== excludeWs && p.ws && p.ws.readyState === 1) {
        try { p.ws.send(msg); } catch { }
      }
    }
  }

  broadcastOnlineStats() {
    const msg = JSON.stringify({ type: 'online_stats', ...this.getOnlineStats() });
    for (const ws of this.clients.keys()) {
      if (ws.readyState === 1) {
        try { ws.send(msg); } catch { }
      }
    }
  }

  removeFromQueue(player) {
    const idx = this.matchQueue.indexOf(player);
    if (idx !== -1) this.matchQueue.splice(idx, 1);
    const hadQueue = !!(player.queueMode || player.queueMap || player.queueSquadSize || player.queueJoinedAt);
    player.queueMode = null;
    player.queueMap = null;
    player.queueSquadSize = 0;
    player.queueJoinedAt = 0;
    player.queueRank = 0;
    player.queueNoAi = false;
    player.queueDiff = '';
    if (hadQueue) this.persistPlayer(player);
  }

  getQueueNeed(qMode, qMap, qSq) {
    if (qMode === 'duel') return 2;
    if (qMode === 'arena') return 8;
    if (qMode === 'bomb') return 10;
    if (qMode === 'br') return 8;
    const sc = MAP_SQUAD_COUNTS[qMap] || 3;
    const sq = Math.max(1, Math.min(4, Number(qSq) || 4));
    return sc * sq;
  }

  // 断线不等于离开：座位留一分钟，凭 seat 回来还在原来的小队。改动要同步 server/server.js
  heldSeats(room) {
    return (room.seats = (room.seats || []).filter(s => s.until > Date.now()));
  }

  roomLoad(room) {
    return room.players.size + this.heldSeats(room).length;
  }

  resumeRoom(code, back, mode, mapId) {
    const seed = Math.floor(Number(back.seed)), seat = String(back.seat || '');
    let room = this.rooms.get(code);
    if (room) {
      if (room.seed !== seed) return null; // 同号的另一个房间
      for (const p of [...room.players.values()]) {
        if (p.seat !== seat) continue;
        this.leaveCurrentRoom(p); // 旧连接还没发现自己断了，先请它离座
        try { p.ws.close(1000, 'resumed'); } catch { }
      }
      room.seats = this.heldSeats(room).filter(s => s.key !== seat);
    } else {
      // 人都掉光、或节点重启过：按客户端记得的内容把房间原样重开，先后回来的人仍在一起
      if (mode === 'hall' || !/^[A-HJ-NP-Z2-9]{4}$/.test(code) || !(seed > 0 && seed < 4294967296)) return null;
      const squadSize = mode === 'duel' ? 1 : (mode === 'arena' ? 4 : (mode === 'bomb' ? 5 : Math.max(1, Math.min(4, Math.floor(Number(back.squadSize)) || 1))));
      const squadCount = mode === 'br' ? Math.ceil(16 / squadSize) : (mode === 'extraction' ? (MAP_SQUAD_COUNTS[mapId] || 3) : 2);
      room = {
        id: code, name: '重连战局 #' + code, mode, mapId, squadSize, squadCount, maxPlayers: squadSize * squadCount,
        aiBackfill: !!back.aiBackfill, matchedHumans: Math.max(0, Math.min(16, Math.floor(Number(back.matchedHumans)) || 0)),
        difficulty: mode === 'extraction' && back.difficulty ? normExtractDiff(back.difficulty) : '',
        seed, openedAt: Date.now() - Math.max(0, Math.min(3600, Number(back.elapsed) || 0)) * 1000,
        hallData: null, players: new Map()
      };
    }
    this.rooms.set(code, room);
    return room;
  }

  leaveCurrentRoom(player, dropped = false) {
    if (!player.roomId) return;
    const room = this.rooms.get(player.roomId);
    if (room) {
      room.players.delete(player.id);
      const held = dropped && room.mode !== 'hall';
      if (held) this.heldSeats(room).push({ key: player.seat, squadId: player.squadId, until: Date.now() + SEAT_HOLD_MS });
      this.broadcastRoom(room, { type: 'player_left', id: player.id, name: player.name, dropped: held });
      if (room.players.size === 0) this.rooms.delete(room.id);
    }
    player.roomId = null;
    player.roomMeta = null;
    this.persistPlayer(player);
    this.broadcastOnlineStats();
  }

  joinRoom(player, room, preferFirstSquad = false, back = null) {
    const counts = {};
    for (let s = 1; s <= room.squadCount; s++) counts[s] = 0;
    for (const p of room.players.values()) counts[p.squadId] = (counts[p.squadId] || 0) + 1;
    for (const s of this.heldSeats(room)) counts[s.squadId]++;

    let assignedSquad = 1;
    if (back && counts[Number(back.squadId)] < room.squadSize) {
      assignedSquad = Number(back.squadId);
    } else if (preferFirstSquad && counts[1] < room.squadSize) {
      assignedSquad = 1;
    } else {
      let bestSq = 1, bestCnt = Infinity;
      for (let s = 1; s <= room.squadCount; s++) {
        if (counts[s] < room.squadSize && counts[s] < bestCnt) {
          bestCnt = counts[s];
          bestSq = s;
        }
      }
      assignedSquad = bestSq;
    }

    player.squadId = assignedSquad;
    player.team = 'squad_' + assignedSquad;
    player.roomId = room.id;
    player.seat = crypto.randomUUID();
    room.openedAt ||= Date.now();
    room.seed ||= crypto.getRandomValues(new Uint32Array(1))[0] || 1; // 风暴与撤离点开关按它推算，全房一致
    player.roomMeta = {
      id: room.id, name: room.name, mode: room.mode,
      mapId: room.mapId, squadSize: room.squadSize,
      squadCount: room.squadCount, maxPlayers: room.maxPlayers,
      ranked: !!room.ranked, aiBackfill: !!room.aiBackfill,
      matchedHumans: room.matchedHumans || 0, difficulty: room.difficulty || '',
      seed: room.seed, openedAt: room.openedAt
    };
    room.players.set(player.id, player);
    this.persistPlayer(player);

    const peers = [];
    for (const p of room.players.values()) {
      if (p.id !== player.id) {
        peers.push({
          id: p.id, name: p.name, squadId: p.squadId, team: p.team, operatorId: p.operatorId,
          weaponId: p.weaponId, skinId: p.skinId,
          helmetId: p.helmetId || '', armorId: p.armorId || '', backpackId: p.backpackId || '',
          x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: p.hp, alive: p.alive,
          eyeHeight: p.eyeHeight, pitch: p.pitch, spd: p.spd, slot: p.slot, knifeId: p.knifeId,
          walkerId: p.walkerId || p.operatorId, opSkinId: p.opSkinId,
          sliding: p.sliding, crouching: p.crouching, airborne: p.airborne, velY: p.velY,
          ads: p.ads, inspecting: p.inspecting, reloading: p.reloading, slash: p.slash
        });
      }
    }

    safeJsonSend(player.ws, {
      type: 'joined_room',
      room: {
        id: room.id, name: room.name, mode: room.mode,
        mapId: room.mapId, squadSize: room.squadSize, squadCount: room.squadCount,
        aiBackfill: !!room.aiBackfill,
        matchedHumans: room.matchedHumans || room.players.size,
        difficulty: room.difficulty || '',
        seed: room.seed,
        elapsed: Math.round((Date.now() - room.openedAt) / 100) / 10,
        hallData: room.hallData || null
      },
      yourId: player.id,
      yourSquadId: player.squadId,
      yourTeam: player.team,
      seat: player.seat,
      peers
    });

    this.broadcastRoom(room, {
      type: 'player_joined',
      player: {
        id: player.id, name: player.name, squadId: player.squadId, team: player.team, operatorId: player.operatorId,
        weaponId: player.weaponId, skinId: player.skinId,
        helmetId: player.helmetId || '', armorId: player.armorId || '', backpackId: player.backpackId || '',
        x: player.x, y: player.y, z: player.z, yaw: player.yaw, hp: player.hp, alive: true, back: !!back
      }
    }, player.ws);
  }

  async tryMatchQueue() {
    const groups = new Map();
    for (const p of this.matchQueue) {
      if (!p.ws || p.ws.readyState !== 1) continue;
      const key = p.queueMode === 'extraction'
        ? (p.queueMode + '|' + p.queueMap + '|' + p.queueSquadSize + '|' + normExtractDiff(p.queueDiff))
        : (p.queueMode + '|' + p.queueMap + '|0');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    for (const [key, list] of groups.entries()) {
      const [qMode, qMap, qSq, qDiff] = key.split('|');
      const need = this.getQueueNeed(qMode, qMap, qSq);
      list.forEach(p => safeJsonSend(p.ws, { type: 'queue_status', count: list.length, need }));
      const oldestWaitMs = list.length > 0 ? (Date.now() - Math.min(...list.map(p => p.queueJoinedAt || Date.now()))) : 0;
      // 與主站 tryMatchQueue 規則對齊：禁 AI 補位需 ≥2 真人且等 18 秒；高段位（≥1800）等 12 秒；其餘 6 秒
      const anyNoAi = list.some(p => p.queueNoAi);
      const maxRank = list.reduce((mx, p) => Math.max(mx, p.queueRank || 0), 0);
      const waitThresholdMs = anyNoAi ? 18000 : (maxRank >= 1800 ? 12000 : 6000);
      const minStartPlayers = anyNoAi ? 2 : 1;
      if (list.length >= need || (list.length >= minStartPlayers && oldestWaitMs >= waitThresholdMs)) {
        const batch = list.splice(0, Math.min(need, list.length));
        batch.forEach(p => this.removeFromQueue(p));
        const aiBackfill = !anyNoAi && (batch.length < need);
        const code = this.makeRoomCode();
        const brSq = Math.max(1, Math.min(4, Number(qSq) || 1));
        const squadSize = qMode === 'duel' ? 1 : (qMode === 'br' ? brSq : (qMode === 'arena' ? 4 : (qMode === 'bomb' ? 5 : (Number(qSq) || 4))));
        const squadCount = qMode === 'br' ? Math.ceil(16 / squadSize) : ((qMode === 'duel' || qMode === 'arena' || qMode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[qMap] || 3));
        const room = {
          id: code,
          name: '排位匹配 #' + code,
          mode: qMode,
          mapId: qMap || 'cargo_bay',
          squadSize,
          squadCount,
          maxPlayers: squadSize * squadCount,
          ranked: true,
          aiBackfill,
          matchedHumans: batch.length,
          difficulty: qMode === 'extraction' ? normExtractDiff(qDiff) : '',
          players: new Map()
        };
        this.rooms.set(code, room);
        batch.forEach(p => this.joinRoom(p, room, false));
      }
    }
    if (this.matchQueue.length > 0) {
      try { await this.ctx.storage.setAlarm(Date.now() + 2000); } catch { }
    }
  }

  async alarm() {
    this.ensureHydrated();
    if (this.matchQueue.length > 0) {
      await this.tryMatchQueue();
    }
  }

  async fetch(request) {
    this.ensureHydrated();
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);

    const player = {
      id: 'p_' + Math.random().toString(36).slice(2, 9),
      ws: server,
      name: '行者-' + Math.floor(100 + Math.random() * 900),
      roomId: null,
      roomMeta: null,
      squadId: 1,
      team: 'squad_1',
      operatorId: 'phantom',
      walkerId: 'phantom',
      opSkinId: 'op_default',
      weaponId: 'ak47',
      skinId: 'default',
      x: 0, y: 1.7, z: 50,
      yaw: 0, pitch: 0,
      hp: 100, armor: 50, alive: true, slot: 1
    };
    this.clients.set(server, player);
    this.persistPlayer(player);

    safeJsonSend(server, { type: 'welcome', id: player.id, edge: 'cf-apac', rooms: this.getRoomList(), ...this.getOnlineStats() });
    this.broadcastOnlineStats();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    this.ensureHydrated();
    const player = this.clients.get(ws);
    if (!player) return;
    let msg;
    try { msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)); } catch { return; }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;

    switch (msg.type) {
      case 'ping':
        safeJsonSend(ws, { type: 'pong', t: msg.t, edge: 'cf-apac', ...this.getOnlineStats() });
        break;

      case 'list_rooms':
        safeJsonSend(ws, { type: 'room_list', rooms: this.getRoomList() });
        break;

      case 'queue_match': {
        this.leaveCurrentRoom(player);
        this.removeFromQueue(player);
        const qName = safeNickname(msg.name, '');
        if (qName) player.name = qName;
        player.weaponId = safeText(msg.weaponId, 32, 'ak47');
        player.skinId = safeText(msg.skinId, 32, 'default');
        player.operatorId = safeText(msg.operatorId, 32, 'phantom');
        player.queueMode = (msg.mode === 'arena' || msg.mode === 'duel' || msg.mode === 'bomb' || msg.mode === 'br') ? msg.mode : 'extraction';
        const allowMap = MAP_SQUAD_COUNTS[msg.mapId] || ((player.queueMode === 'br' || player.queueMode === 'arena' || player.queueMode === 'bomb') && typeof msg.mapId === 'string' && msg.mapId.length <= 32);
        player.queueMap = allowMap ? safeText(msg.mapId, 32, 'cargo_bay') : 'cargo_bay';
        player.queueSquadSize = player.queueMode === 'duel' ? 1 : (player.queueMode === 'bomb' ? 5 : (player.queueMode === 'br' ? Math.max(1, Math.min(4, Number(msg.squadSize) || 1)) : Math.max(1, Math.min(4, Number(msg.squadSize) || 4))));
        player.queueRank = Math.max(0, Number(msg.rankPoints ?? 100) || 0);
        player.queueNoAi = !!msg.noAiBackfill;
        player.queueDiff = player.queueMode === 'extraction' ? normExtractDiff(msg.difficulty) : '';
        player.queueJoinedAt = Date.now();
        this.matchQueue.push(player);
        this.persistPlayer(player);
        await this.tryMatchQueue();
        this.broadcastOnlineStats();
        break;
      }

      case 'cancel_queue':
        this.removeFromQueue(player);
        this.persistPlayer(player);
        safeJsonSend(ws, { type: 'queue_cancelled' });
        await this.tryMatchQueue();
        this.broadcastOnlineStats();
        break;

      case 'create_room': {
        this.leaveCurrentRoom(player);
        this.removeFromQueue(player);
        const cName = safeNickname(msg.name, '');
        if (cName) player.name = cName;
        player.weaponId = safeText(msg.weaponId, 32, 'ak47');
        player.skinId = safeText(msg.skinId, 32, 'default');
        player.operatorId = safeText(msg.operatorId, 32, 'phantom');
        const code = this.makeRoomCode();
        const mode = ['extraction', 'arena', 'bomb', 'duel', 'hall', 'br'].includes(msg.mode) ? msg.mode : 'extraction';
        const isHallMode = mode === 'hall';
        const mapId = isHallMode ? 'collection_hall' : (MAP_SQUAD_COUNTS[msg.mapId] ? msg.mapId : 'cargo_bay');
        const squadSize = isHallMode ? 8 : ((mode === 'duel' || mode === 'br') ? 1 : (mode === 'arena' ? 4 : (mode === 'bomb' ? 5 : Math.max(1, Math.min(4, Number(msg.squadSize) || 4)))));
        const squadCount = isHallMode ? 1 : (mode === 'br' ? 16 : ((mode === 'duel' || mode === 'arena' || mode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[mapId] || 3)));
        const defaultRoomName = isHallMode ? `${player.name}的收藏展示室` : (mode === 'br' ? `${player.name}的猎场房` : (player.name + (mode === 'duel' ? '的单挑房' : '的小队')));
        const room = {
          id: code,
          name: censorWorkerText(safeText(msg.roomName, 24, defaultRoomName.slice(0, 24))),
          mode,
          mapId,
          squadSize,
          squadCount,
          maxPlayers: squadSize * squadCount,
          hallData: isHallMode ? sanitizeWorkerHallData(msg.hallData, player) : null,
          players: new Map()
        };
        this.rooms.set(code, room);
        this.joinRoom(player, room, true);
        if (!isHallMode) {
          const rMsg = JSON.stringify({ type: 'room_list', rooms: this.getRoomList() });
          for (const cws of this.clients.keys()) { if (cws.readyState === 1) try { cws.send(rMsg); } catch {} }
        }
        break;
      }
      case 'join_room': {
        this.leaveCurrentRoom(player);
        this.removeFromQueue(player);
        const jName = safeNickname(msg.name, '');
        if (jName) player.name = jName;
        player.weaponId = safeText(msg.weaponId, 32, 'ak47');
        player.skinId = safeText(msg.skinId, 32, 'default');
        player.operatorId = safeText(msg.operatorId, 32, 'phantom');
        const reqMode = ['extraction', 'arena', 'bomb', 'duel', 'hall', 'br'].includes(msg.mode) ? msg.mode : 'extraction';
        const reqMap = MAP_SQUAD_COUNTS[msg.mapId] ? msg.mapId : 'cargo_bay';
        const reqSquadSize = (reqMode === 'duel' || reqMode === 'br') ? 1 : (reqMode === 'arena' ? 4 : (reqMode === 'bomb' ? 5 : Math.max(1, Math.min(4, Number(msg.squadSize) || 4))));
        let room = null;
        let isByCode = false;
        const reqRoomId = safeText(msg.roomId, 16).toUpperCase();
        const back = msg.resume && typeof msg.resume === 'object' ? msg.resume : null;
        if (reqRoomId) {
          room = back ? this.resumeRoom(reqRoomId, back, reqMode, reqMap) : this.rooms.get(reqRoomId);
          isByCode = true;
        } else {
          for (const r of this.rooms.values()) {
            if (r.mode === 'hall') continue;
            if (r.mode === reqMode && (reqMode !== 'extraction' || (r.mapId === reqMap && r.squadSize === reqSquadSize)) && this.roomLoad(r) < r.maxPlayers) {
              room = r;
              break;
            }
          }
          if (!room && reqMode !== 'hall') {
            const code = this.makeRoomCode();
            const squadCount = reqMode === 'br' ? 16 : ((reqMode === 'duel' || reqMode === 'arena' || reqMode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[reqMap] || 3));
            room = {
              id: code,
              name: (reqMode === 'duel' ? '1v1 单挑房 #' : (reqMode === 'br' ? '星蚀吃鸡 #' : '战区匹配 #')) + code,
              mode: reqMode,
              mapId: reqMap,
              squadSize: reqSquadSize,
              squadCount,
              maxPlayers: reqSquadSize * squadCount,
              hallData: null,
              players: new Map()
            };
            this.rooms.set(code, room);
          }
        }
        if (!room) {
          safeJsonSend(ws, { type: 'error', message: '找不到该房间号，请检查后重试。' });
          return;
        }
        if (this.roomLoad(room) >= room.maxPlayers) {
          safeJsonSend(ws, { type: 'error', message: '房间已满员。' });
          return;
        }
        this.joinRoom(player, room, isByCode && (room.mode === 'extraction' || room.mode === 'hall'), back);
        if (room.mode !== 'hall') {
          const rMsg = JSON.stringify({ type: 'room_list', rooms: this.getRoomList() });
          for (const cws of this.clients.keys()) { if (cws.readyState === 1) try { cws.send(rMsg); } catch {} }
        }
        break;
      }

      case 'leave_room':
        this.leaveCurrentRoom(player);
        safeJsonSend(ws, { type: 'room_list', rooms: this.getRoomList() });
        break;

      case 'state': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        player.x = msg.x; player.y = msg.y; player.z = msg.z;
        player.eyeHeight = Number.isFinite(msg.eyeHeight) ? Math.max(0.85, Math.min(1.7, msg.eyeHeight)) : undefined;
        player.yaw = msg.yaw; player.pitch = msg.pitch;
        player.hp = msg.hp; player.armor = msg.armor;
        player.alive = msg.alive !== false;
        player.slot = msg.slot || 1;
        player.spd = Number(msg.spd) || 0;
        player.crouching = !!msg.crouching;
        player.down = !!msg.down;
        player.ads = !!msg.ads;
        player.sliding = !!msg.sliding;
        player.inspecting = !!msg.inspecting;
        player.reloading = !!msg.reloading;
        player.airborne = !!msg.airborne;
        player.slash = Number(msg.slash) || 0;
        player.velY = Number(msg.velY) || 0;
        if (msg.weaponId) player.weaponId = msg.weaponId;
        if (msg.skinId) player.skinId = msg.skinId;
        if (msg.knifeId) player.knifeId = msg.knifeId;
        if (msg.helmetId !== undefined) player.helmetId = String(msg.helmetId || '').slice(0, 32);
        if (msg.armorId !== undefined) player.armorId = String(msg.armorId || '').slice(0, 32);
        if (msg.backpackId !== undefined) player.backpackId = String(msg.backpackId || '').slice(0, 32);
        if (msg.walkerId) { player.walkerId = msg.walkerId; player.operatorId = msg.walkerId; }
        if (msg.opSkinId) player.opSkinId = msg.opSkinId;

        this.broadcastRoom(room, {
          type: 'player_state',
          id: player.id,
          name: player.name,
          squadId: player.squadId,
          team: player.team,
          operatorId: player.operatorId,
          walkerId: player.walkerId || player.operatorId,
          opSkinId: player.opSkinId || 'op_default',
          weaponId: player.weaponId,
          skinId: player.skinId,
          knifeId: player.knifeId || 'knife_default',
          helmetId: player.helmetId || '',
          armorId: player.armorId || '',
          backpackId: player.backpackId || '',
          slot: player.slot,
          x: player.x, y: player.y, z: player.z,
          eyeHeight: player.eyeHeight,
          yaw: player.yaw, pitch: player.pitch,
          hp: player.hp, armor: player.armor,
          alive: player.alive,
          spd: player.spd,
          crouching: player.crouching,
          down: !!player.down,
          ads: player.ads,
          sliding: player.sliding,
          inspecting: player.inspecting,
          reloading: player.reloading,
          airborne: player.airborne,
          slash: player.slash,
          velY: player.velY
        }, ws);
        break;
      }

      case 'squad_revive': {
        // 只能扶起同房同队、确实倒地而且就在身边的人
        const room = this.rooms.get(player.roomId);
        const mate = room && room.players.get(msg.targetId);
        if (!mate || mate.id === player.id || mate.squadId !== player.squadId || !mate.down || !player.alive || player.down) return;
        if (Math.hypot(mate.x - player.x, mate.z - player.z) > 6) return;
        mate.down = false;
        safeJsonSend(mate.ws, { type: 'receive_revive', fromName: player.name });
        break;
      }

      // 突袭里的暴露信号：只转发给同房间的人，位置与频率都限制住
      case 'raid_signal': {
        const room = this.rooms.get(player.roomId);
        const x = Number(msg.x), z = Number(msg.z), now = Date.now();
        if (!room || room.mode !== 'extraction' || !player.alive || !(Math.abs(x) <= 700 && Math.abs(z) <= 700)) return;
        const kind = msg.kind === 'portal' ? 'portal' : 'relic';
        player.signalAt ||= {};
        if (now - (player.signalAt[kind] || 0) < (kind === 'portal' ? 6000 : 15000)) return;
        player.signalAt[kind] = now;
        this.broadcastRoom(room, { type: 'raid_signal', kind, x: Math.round(x), z: Math.round(z), name: censorWorkerText(safeText(msg.name, 20)), id: player.id, squadId: player.squadId }, ws);
        break;
      }

      case 'squad_heal': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        for (const p of room.players.values()) {
          if (p.id !== player.id && p.squadId === player.squadId && p.alive) {
            safeJsonSend(p.ws, { type: 'receive_heal', fromName: player.name, hp: 45, armor: 30 });
          }
        }
        break;
      }

      case 'shoot': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        this.broadcastRoom(room, {
          type: 'remote_shoot',
          id: player.id,
          from: msg.from,
          to: msg.to,
          color: msg.color || 0x00f0ff
        }, ws);
        break;
      }

      case 'hit_player': {
        const room = this.rooms.get(player.roomId);
        if (!room || room.mode === 'hall') return;
        const target = room.players.get(msg.targetId);
        if (!target || !target.alive || target.squadId === player.squadId) return;
        const dmg = Math.min(250, Math.max(1, Number(msg.dmg) || 10));
        safeJsonSend(target.ws, {
          type: 'take_damage',
          fromId: player.id,
          fromName: player.name,
          dmg,
          headshot: !!msg.headshot
        });
        break;
      }

      case 'player_killed': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        this.broadcastRoom(room, {
          type: 'kill_event',
          killerId: msg.killerId,
          killerName: msg.killerName,
          victimId: player.id,
          victimName: player.name,
          headshot: !!msg.headshot,
          x: player.x, z: player.z
        });
        break;
      }

      case 'chat': {
        const room = this.rooms.get(player.roomId);
        const rawChatText = safeText(msg.text, 80);
        const chatText = censorWorkerText(rawChatText);
        if (!room || !chatText) return;
        const ch = msg.channel === 'team' ? 'team' : 'all';
        const payload = {
          type: 'chat',
          fromId: player.id,
          from: player.name,
          channel: ch,
          text: chatText
        };
        if (ch === 'team') {
          for (const p of room.players.values()) {
            const sameSide = (player.squadId && p.squadId && p.squadId === player.squadId)
              || (player.team && p.team && p.team === player.team)
              || p.id === player.id;
            if (sameSide) safeJsonSend(p.ws, payload);
          }
        } else {
          this.broadcastRoom(room, payload);
        }
        break;
      }

      case 'voice_chunk': {
        const room = this.rooms.get(player.roomId);
        if (!room || typeof msg.pcm !== 'string' || !msg.pcm.length || msg.pcm.length > 24000) return;
        const ch = msg.channel === 'all' ? 'all' : 'team';
        const sr = Math.max(8000, Math.min(24000, Number(msg.sr) || 16000));
        const payload = {
          type: 'voice_chunk',
          fromId: player.id,
          from: player.name,
          channel: ch,
          sr,
          pcm: msg.pcm
        };
        for (const p of room.players.values()) {
          if (p.id === player.id) continue;
          if (ch === 'team') {
            const sameSide = (player.squadId && p.squadId && p.squadId === player.squadId)
              || (player.team && p.team && p.team === player.team);
            if (!sameSide) continue;
          }
          safeJsonSend(p.ws, payload);
        }
        break;
      }

      case 'voice_state': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        const ch = msg.channel === 'all' ? 'all' : 'team';
        const payload = {
          type: 'voice_state',
          fromId: player.id,
          from: player.name,
          channel: ch,
          talking: !!msg.talking
        };
        for (const p of room.players.values()) {
          if (p.id === player.id) continue;
          if (ch === 'team') {
            const sameSide = (player.squadId && p.squadId && p.squadId === player.squadId)
              || (player.team && p.team && p.team === player.team);
            if (!sameSide) continue;
          }
          safeJsonSend(p.ws, payload);
        }
        break;
      }

      case 'megaphone': {
        const rawMegaText = safeText(msg.text, 64);
        const text = censorWorkerText(rawMegaText);
        if (!text) return;
        const rawMegaSender = safeText(msg.from, 14, safeText(player.name, 14, '行者'));
        const sender = censorWorkerText(rawMegaSender);
        const payload = JSON.stringify({ type: 'megaphone', from: sender, text, ts: Date.now() });
        for (const wsClient of this.clients.keys()) {
          if (wsClient.readyState === 1) {
            try { wsClient.send(payload); } catch { }
          }
        }
        break;
      }
    }
  }

  async handleDisconnect(ws) {
    this.ensureHydrated();
    const player = this.clients.get(ws);
    if (!player) return;
    this.removeFromQueue(player);
    this.leaveCurrentRoom(player, true);
    this.clients.delete(ws);
    await this.tryMatchQueue();
    this.broadcastOnlineStats();
  }

  async webSocketClose(ws) {
    await this.handleDisconnect(ws);
  }

  async webSocketError(ws) {
    await this.handleDisconnect(ws);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cf = request.cf || {};

    // Instant edge RTT probe (zero upstream Render hop!)
    if (url.pathname === '/edge-ping') {
      return new Response(JSON.stringify({
        ok: true,
        node: 'cf-apac-edge',
        colo: cf.colo || 'EDGE',
        country: cf.country || 'UNKNOWN',
        ts: Date.now()
      }), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'access-control-allow-origin': '*',
          'cache-control': 'no-store'
        }
      });
    }

    // Edge diagnostics endpoint
    if (url.pathname === '/cf-health') {
      return new Response(JSON.stringify({
        ok: true,
        node: 'cloudflare-ap-edge',
        edgeWs: true,
        colo: cf.colo || 'EDGE',
        country: cf.country || 'UNKNOWN',
        origin: ORIGIN,
        ts: Date.now()
      }), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'access-control-allow-origin': '*',
          'cache-control': 'no-store'
        }
      });
    }

    // Handle CORS preflight cleanly
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'access-control-allow-headers': 'Content-Type, Authorization, x-admin-key',
          'access-control-max-age': '86400'
        }
      });
    }

    // Route WebSocket traffic directly to APAC Edge Durable Object (zero trans-Pacific hop!)
    const upgradeHeader = request.headers.get('Upgrade');
    if (upgradeHeader && upgradeHeader.toLowerCase() === 'websocket' && env.GAME_HUB) {
      const id = env.GAME_HUB.idFromName('apac-hub-v1');
      const stub = env.GAME_HUB.get(id, { locationHint: 'apac' });
      return stub.fetch(request);
    }

    const upstreamUrl = new URL(url.pathname + url.search, ORIGIN);

    // Only cache versioned JS/CSS (?v=...) and static media assets; NEVER cache HTML, SW, version.json, or APK/ZIP installers!
    const isMediaOrBin = /\.(png|jpg|jpeg|webp|svg|ico|glb)$/i.test(url.pathname);
    const isVersionedCode = /\.(js|css)$/i.test(url.pathname) && url.searchParams.has('v') && !url.pathname.endsWith('sw.js');
    const isStaticAsset = request.method === 'GET' && !url.pathname.startsWith('/api/') && (isMediaOrBin || isVersionedCode);
    const ttl = url.searchParams.has('v') ? 86400 : 1800;

    const reqHeaders = new Headers(request.headers);
    reqHeaders.set('Host', new URL(ORIGIN).host);
    const visitorIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    if (visitorIp) reqHeaders.set('x-eclipse-client-ip', visitorIp);

    const init = {
      method: request.method,
      headers: reqHeaders,
      redirect: 'follow',
      cf: isStaticAsset
        ? { cacheEverything: true, cacheTtl: ttl }
        : { cacheEverything: false, cacheTtl: 0 }
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }

    const upstreamResp = await fetch(upstreamUrl.toString(), init);
    const respHeaders = new Headers(upstreamResp.headers);
    respHeaders.set('access-control-allow-origin', '*');
    respHeaders.set('x-eclipse-edge', cf.colo || 'CF');
    if (isStaticAsset && (upstreamResp.ok || upstreamResp.status === 304)) {
      respHeaders.set('cache-control', 'public, max-age=' + ttl + ', stale-while-revalidate=3600');
    } else if (request.method === 'GET' && !url.pathname.startsWith('/api/')) {
      respHeaders.set('cache-control', 'no-store, no-cache, must-revalidate, max-age=0');
      respHeaders.set('pragma', 'no-cache');
    }

    return new Response(upstreamResp.body, {
      status: upstreamResp.status,
      statusText: upstreamResp.statusText,
      headers: respHeaders
    });
  }
};
