// Multi-Language Support v3.0: zh-CN, zh-TW, lzh-CN (简体文言文), lzh-TW (繁體文言文), en + Math Mode
window.GameI18n = (function () {
  let currentLang = 'zh-CN';
  let mathMode = false;
  let observer = null;
  let applying = false;

  // 1. Traditional Chinese Phrase Overrides (zh-CN -> zh-TW, compiled longest-match-first single-pass)
  const TW_PHRASES = [
    // 電腦／行動裝置（含最長短語保護紙本筆記本，筆電類轉為台灣慣用「筆電／筆記型電腦」）
    ['笔记本电脑', '筆記型電腦'], ['军用战术笔记本', '軍用戰術筆電'], ['战术笔记本', '戰術筆電'],
    ['纸质笔记本', '紙質筆記本'], ['实验笔记本', '實驗筆記本'], ['手写笔记本', '手寫筆記本'],
    ['笔记本', '筆電'], ['台式电脑', '桌上型電腦'], ['台式机', '桌機'],
    ['电脑端', '電腦版'], ['手机端', '手機版'], ['智能手机', '智慧型手機'],
    ['核能充电宝', '核能行動電源'], ['充电宝', '行動電源'], ['移动电源', '行動電源'],
    // 硬體／儲存／顯示
    ['加密数据U盘', '加密資料隨身碟'], ['优盘', '隨身碟'], ['U盘', '隨身碟'],
    ['固态硬盘', '固態硬碟'], ['移动硬盘', '外接硬碟'], ['硬盘', '硬碟'],
    ['显卡', '顯示卡'], ['显存', '顯示記憶體'], ['内存', '記憶體'],
    ['主板', '主機板'], ['芯片', '晶片'], ['鼠标', '滑鼠'],
    ['显示屏', '顯示螢幕'], ['全屏', '全螢幕'], ['分屏', '分割畫面'],
    ['录屏', '螢幕錄影'], ['截屏', '螢幕截圖'], ['屏幕', '螢幕'],
    ['分辨率', '解析度'], ['像素', '畫素'],
    ['原生刷新率', '原生更新率'], ['刷新率', '更新率'], ['自动刷新', '自動重新整理'], ['刷新', '重新整理'],
    // 網路／伺服器／軟體／檔案
    ['云端服务器', '雲端伺服器'], ['联机服务器', '連線伺服器'], ['服务器', '伺服器'],
    ['服务端', '伺服器端'], ['客户端', '用戶端'], ['云存档', '雲端存檔'],
    ['网络', '網路'], ['宽带', '寬頻'], ['带宽', '頻寬'],
    ['本地缓存', '本機快取'], ['缓存', '快取'], ['本地文件', '本機檔案'], ['本地版', '本機版'],
    ['文件夹', '資料夾'], ['文件', '檔案'], ['快捷链接', '捷徑連結'], ['链接', '連結'],
    ['二维码', 'QR Code'], ['浏览器', '瀏覽器'],
    ['软件', '軟體'], ['硬件', '硬體'], ['固件', '韌體'],
    ['数据库', '資料庫'], ['数据包', '封包'],
    ['连接', '連線'], ['在线', '線上'], ['离线', '離線'], ['实时', '即時'],
    // 影音／畫質／介面／操作
    ['视频', '影片'], ['音频', '音訊'], ['高清', '高畫質'], ['极清', '極致畫質'],
    ['画面质量', '畫面品質'], ['画质', '畫質'], ['帧率', '幀率'], ['帧数', '幀數'], ['质量', '品質'],
    ['菜单', '選單'], ['设置', '設定'], ['神经接口', '神經介面'], ['接口', '介面'],
    ['图标', '圖示'], ['弹窗', '彈出視窗'], ['窗口', '視窗'],
    ['滚动条', '捲軸'], ['滚动', '捲動'], ['拖拽', '拖曳'],
    ['粘贴', '貼上'], ['剪贴板', '剪貼簿'], ['剪切板', '剪貼簿'],
    ['空格键', '空白鍵'], ['快捷键', '快速鍵'], ['光标', '游標'],
    ['状态栏', '狀態列'], ['工具栏', '工具列'], ['导航栏', '導覽列'],
    ['快捷栏', '快捷列'], ['语音文字栏', '語音文字列'],
    ['卸载', '解除安裝'], ['调试', '除錯'], ['崩溃', '當機'], ['兼容', '相容'], ['支持', '支援'],
    ['登录', '登入'], ['注销', '登出'], ['保存', '儲存'], ['充值', '儲值'], ['首充', '首儲'],
    ['默认', '預設'], ['信息', '資訊'], ['自定义', '自訂'], ['激活', '啟動'],
    ['搜索', '搜尋'], ['教程', '教學'], ['账号', '帳號'], ['账户', '帳戶'],
    ['内置', '內建'], ['外置', '外接'],
    // 射擊／科技／日常用詞與一簡對多繁修訂
    ['激光', '雷射'], ['纳米', '奈米'], ['便携', '可攜'], ['后坐力', '後座力'],
    ['腕表', '腕錶'], ['秒表', '碼錶'], ['模块', '模組'], ['组件', '元件'],
    ['程序', '程式'], ['代码', '程式碼'], ['项目', '專案'], ['人工智能', '人工智慧'],
    ['概率', '機率'], ['几率', '機率'], ['短信', '簡訊'], ['邮箱', '信箱'],
    ['博客', '部落格'], ['社区', '社群'], ['渠道', '管道'],
    ['游戏', '遊戲'], ['手游', '手遊'], ['端游', '端遊'],
    ['游玩', '遊玩'], ['漫游', '漫遊'], ['游荡', '遊蕩'], ['游击', '遊擊'],
    ['躯干', '軀幹'], ['干员', '幹員'], ['干净', '乾淨'], ['轻松', '輕鬆'],
    ['放松', '放鬆'], ['松开', '鬆開'], ['标签', '標籤'], ['书签', '書籤'],
    ['签到', '簽到'], ['签名', '簽名'], ['合并', '合併'], ['采用', '採用'],
    ['采集', '採集'], ['采样', '採樣'], ['汇总', '彙總'], ['汇率', '匯率'],
    ['词汇', '詞彙'], ['汇报', '匯報'], ['特征', '特徵'], ['象征', '象徵'],
    ['心脏', '心臟'], ['内脏', '內臟'], ['批准', '批准'], ['皇后', '皇后'], ['王后', '王后']
  ];

  // 1b. Simplified Chinese Regional Overrides (zh-TW -> zh-CN, longest-match-first single-pass)
  // 僅針對明確台灣慣用詞轉回大陸簡體慣用語，避免誤改玩家繁體暱稱或古風專有名詞
  const CN_PHRASES = [
    ['筆記型電腦', '笔记本电脑'], ['軍用戰術筆電', '军用战术笔记本'], ['戰術筆電', '战术笔记本'],
    ['筆電', '笔记本'], ['桌上型電腦', '台式电脑'], ['桌機', '台式机'],
    ['電腦版', '电脑端'], ['手機版', '手机端'], ['智慧型手機', '智能手机'],
    ['核能行動電源', '核能充电宝'], ['行動電源', '充电宝'],
    ['加密資料隨身碟', '加密数据U盘'], ['隨身碟', 'U盘'],
    ['固態硬碟', '固态硬盘'], ['外接硬碟', '移动硬盘'], ['硬碟', '硬盘'],
    ['顯示卡', '显卡'], ['顯示記憶體', '显存'], ['記憶體', '内存'],
    ['主機板', '主板'], ['晶片', '芯片'], ['滑鼠', '鼠标'],
    ['顯示螢幕', '显示屏'], ['全螢幕', '全屏'], ['分割畫面', '分屏'],
    ['螢幕錄影', '录屏'], ['螢幕截圖', '截屏'], ['螢幕', '屏幕'],
    ['解析度', '分辨率'], ['畫素', '像素'],
    ['原生更新率', '原生刷新率'], ['更新率', '刷新率'], ['自動重新整理', '自动刷新'], ['重新整理', '刷新'],
    ['雲端伺服器', '云服务器'], ['連線伺服器', '联机服务器'], ['伺服器端', '服务端'], ['伺服器', '服务器'],
    ['用戶端', '客户端'], ['雲端存檔', '云存档'],
    ['網路', '网络'], ['寬頻', '宽带'], ['頻寬', '带宽'],
    ['本機快取', '本地缓存'], ['快取', '缓存'], ['本機檔案', '本地文件'], ['本機版', '本地版'],
    ['資料夾', '文件夹'], ['檔案', '文件'], ['捷徑連結', '快捷链接'], ['連結', '链接'],
    ['瀏覽器', '浏览器'], ['軟體', '软件'], ['硬體', '硬件'], ['韌體', '固件'],
    ['資料庫', '数据库'], ['連線', '连接'], ['線上', '在线'], ['離線', '离线'], ['即時', '实时'],
    ['影片', '视频'], ['音訊', '音频'], ['高畫質', '高清'], ['極致畫質', '极清'],
    ['畫面品質', '画面质量'], ['畫質', '画质'], ['幀率', '帧率'], ['幀數', '帧数'], ['品質', '质量'],
    ['選單', '菜单'], ['設定', '设置'], ['神經介面', '神经接口'], ['介面', '接口'],
    ['圖示', '图标'], ['彈出視窗', '弹窗'], ['視窗', '窗口'],
    ['捲軸', '滚动条'], ['捲動', '滚动'], ['拖曳', '拖拽'],
    ['貼上', '粘贴'], ['剪貼簿', '剪贴板'],
    ['空白鍵', '空格键'], ['快速鍵', '快捷键'], ['游標', '光标'],
    ['狀態列', '状态栏'], ['工具列', '工具栏'], ['導覽列', '导航栏'],
    ['快捷列', '快捷栏'], ['語音文字列', '语音文字栏'],
    ['解除安裝', '卸载'], ['除錯', '调试'], ['當機', '崩溃'], ['相容', '兼容'], ['支援', '支持'],
    ['登入', '登录'], ['儲存', '保存'], ['儲值', '充值'], ['首儲', '首充'],
    ['預設', '默认'], ['資訊', '信息'], ['自訂', '自定义'],
    ['搜尋', '搜索'], ['教學', '教程'], ['帳號', '账号'], ['帳戶', '账户'],
    ['內建', '内置'], ['外接', '外置'],
    ['雷射', '激光'], ['奈米', '纳米'], ['可攜', '便携'], ['後座力', '后坐力'],
    ['腕錶', '腕表'], ['碼錶', '秒表'], ['模組', '模块'], ['元件', '组件'],
    ['程式碼', '代码'], ['程式', '程序'], ['專案', '项目'], ['人工智慧', '人工智能'],
    ['機率', '概率'], ['簡訊', '短信'], ['信箱', '邮箱'],
    ['部落格', '博客'], ['社群', '社区']
  ];

  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function compilePhraseReplacer(pairs) {
    const sorted = [...pairs].sort((a, b) => b[0].length - a[0].length);
    const map = Object.create(null);
    const keys = [];
    for (let i = 0; i < sorted.length; i++) {
      const [k, v] = sorted[i];
      if (!k || Object.prototype.hasOwnProperty.call(map, k)) continue;
      map[k] = v;
      keys.push(escapeRe(k));
    }
    return {
      map,
      re: keys.length ? new RegExp(keys.join('|'), 'g') : null
    };
  }

  const TW_REPLACER = compilePhraseReplacer(TW_PHRASES);
  const CN_REPLACER = compilePhraseReplacer(CN_PHRASES);

  // 2. Comprehensive 1-to-1 Simplified -> Traditional Chinese character pairs (verified equal length!)
  const S2T_CHUNKS = [
    ['蚀断层协议联机单练枪备仓库黑市易涂装满载归航册录设键触控动开闭排位段积尘币晶总值撤离击杀选战拥有专属主技队突袭连云端服号数图浮空运港浅炽核熔炉中观测塔深真匹配绝直接创房入态整系送阵亡掉落头盔护甲武背弹药级缺卖补给改名卡荣誉榜绩胜场挑配镜口握匣刀皮工坊员肤常规镜头灵敏狙击手机转缩放透明拖拽暂继退厅启标无限测伤害倍率滑铲取消微辉斥候裂隙猎曜石卫苍穹裁决统帅虚界执永恒尊购已使穿领达负重移速败反双三四五超神爆破防跃迁光柱脱离遗物保险',
     '蝕斷層協議聯機單練槍備倉庫黑市易塗裝滿載歸航冊錄設鍵觸控動開閉排位段積塵幣晶總值撤離擊殺選戰擁有專屬主技隊突襲連雲端服號數圖浮空運港淺熾核熔爐中觀測塔深真匹配絕直接創房入態整系送陣亡掉落頭盔護甲武背彈藥級缺賣補給改名卡榮譽榜績勝場挑配鏡口握匣刀皮工坊員膚常規鏡頭靈敏狙擊手機轉縮放透明拖拽暫繼退廳啟標無限測傷害倍率滑鏟取消微輝斥候裂隙獵曜石衛蒼穹裁決統帥虛界執永恆尊購已使穿領達負重移速敗反雙三四五超神爆破防躍遷光柱脫離遺物保險'],
    ['收藏馆珍宝图鉴实物展柜点亮防误随时观赏旋转打造进度估值键选置顶镇之筛选传说史诗稀有精良普通白品红金紫蓝绿发现累计获得取回返回继续重新尝试失败成功完成自动手动定义导入导出还原删除编辑称收费价格余额收益亏损涨跌买持有期货权股票存款利率风险银行邮箱喇叭语音说明确认击查看升经验件械安全箱利品强度消音瞄导轨托肤器盾急救医疗射程稳定机动容量时间总数提示请先将至锁仅次再战力冠名',
     '收藏館珍寶圖鑑實物展櫃點亮防誤隨時觀賞旋轉打造進度估值鍵選置頂鎮之篩選傳說史詩稀有精良普通白品紅金紫藍綠發現累計獲得取回返回繼續重新嘗試失敗成功完成自動手動定義導入導出還原刪除編輯稱收費價格餘額收益虧損漲跌買持有期貨權股票存款利率風險銀行郵箱喇叭語音說明確認擊查看升經驗件械安全箱利品強度消音瞄導軌托膚器盾急救醫療射程穩定機動容量時間總數提示請先將至鎖僅次再戰力冠名'],
    ['模式大厅专区独立免费随便搭花钱攻防拆包零门槛缩圈进化娱乐切磋对局快捷栏功能中心统整菜单实时大盘快报每日委托领手赛季限时活动首充返兑换码福利机甲切换当前出配置指南冲刺跳跃左键射击挥右键精确换太搜索宝箱战术脉冲扫描紧急脱困暂停单人练熟悉地图随时切回多人竞技潜入周期触发低重力潮汐夺取召唤网格背匣相位地面丢全装备须用重新配装每次击败即激活越打越快捡敌人实枪械按每对手轮换精通制胜占安装星核爆破弹独创充能加速引爆倒计时鼓励正面猛攻回合先赢',
     '模式大廳專區獨立免費隨便搭花錢攻防拆包零門檻縮圈進化娛樂切磋對局快捷欄功能中心統整菜單實時大盤快報每日委託領手賽季限時活動首充返兌換碼福利機甲切換當前出配置指南衝刺跳躍左鍵射擊揮右鍵精確換太搜索寶箱戰術脈衝掃描緊急脫困暫停單人練熟悉地圖隨時切回多人競技潛入週期觸發低重力潮汐奪取召喚網格背匣相位地面丟全裝備須用重新配裝每次擊敗即激活越打越快撿敵人實槍械按每對手輪換精通制勝占安裝星核爆破彈獨創充能加速引爆倒計時鼓勵正面猛攻回合先贏'],
    ['废旧电路板铜芯线束锂电池压缩粮光学镜片高能容组医用纳米凝胶备用芯加密据神经口便携示波微型雷达阵列军硬盘赛博义眼原型算力卡陀螺仪黄金芯片机密蓝图聚变反应天网矩阵高强钛螺栓盒军规绝缘胶卷对讲核充电宝氢燃料罐侦察飞控热成像星轨机械腕表磁轨加速线圈笔记本纯度星金锭液氮提纯瓶刀片服务器典藏陈酿鎏金狮雕像量子处理器皇冠奇点容器回收商交易行行情买卖挂单撤单成交历史持仓杠杆强平保证金利息破产',
     '廢舊電路板銅芯線束鋰電池壓縮糧光學鏡片高能容組醫用納米凝膠備用芯加密據神經口便攜示波微型雷達陣列軍硬盤賽博義眼原型算力卡陀螺儀黃金芯片機密藍圖聚變反應天網矩陣高強鈦螺栓盒軍規絕緣膠卷對講核充電寶氫燃料罐偵察飛控熱成像星軌機械腕表磁軌加速線圈筆記本純度星金錠液氮提純瓶刀片服務器典藏陳釀鎏金獅雕像量子處理器皇冠奇點容器回收商交易行行情買賣掛單撤單成交歷史持倉槓桿強平保證金利息破產'],
    ['枪管握把枪托弹鼓制退消焰补偿反射全息红点棱镜热感锁敌穿甲虚空零噪碳纤维竞赛电磁超频折叠轻量重型狙击步枪冲锋霰弹左轮轻机枪太刀武士苦无镰刀皮肤涂装外观饰品商城特惠礼包免费领取邮寄附件未读已读清空发送广播全服公告频道昵称密码注册账号同步云端登出切换账号语言简体繁体英文画面质量低中高极清目标帧率不限显示实时帧数恢复默认教程新手引导跳过上一步下一步靶场练习生涯统计总击杀总撤离最高价值带出响与',
     '槍管握把槍托彈鼓制退消焰補償反射全息紅點稜鏡熱感鎖敵穿甲虛空零噪碳纖維競賽電磁超頻摺疊輕量重型狙擊步槍衝鋒霰彈左輪輕機槍太刀武士苦無鐮刀皮膚塗裝外觀飾品商城特惠禮包免費領取郵寄附件未讀已讀清空發送廣播全服公告頻道暱稱密碼註冊帳號同步雲端登出切換帳號語言簡體繁體英文畫面質量低中高極清目標幀率不限顯示實時幀數恢復默認教程新手引導跳過上一步下一步靶場練習生涯統計總擊殺總撤離最高價值帶出響與'],
    ['阁库剑锋阵归览阅辞诸戏荡宝锻筹账币赏斩颅尽寻罢阖枢灵铠枪铳劲载军营义驿敌师书蛰阙澜鸮蝎枭钴',
     '閣庫劍鋒陣歸覽閱辭諸戲蕩寶鍛籌帳幣賞斬顱盡尋罷闔樞靈鎧槍銃勁載軍營義驛敵師書蟄闕瀾鴞蠍梟鈷'],
    ['纳务质检优节横档脑资阶抢悬拟隐内终谁挡齐麦关听扩渊躯贴访车输财监异块约赚赔掷择长详势岛纵峡奖驾驶陆亚国际围结远视静张绪闪雾滚摇剂调项畅锐弃饮来钢辅踪轴滤见墙迟条侧预颜细边户页觉销该询赠类训欢丛从础讯盖为济竖错够没净写样驱减职鸣络词华阴晓圣会这烧织马烬弯腾毕违坏镭洁则杂烁矿业冻剧担挤争庄跻题颗径亿许吗较闸环坚状残刚绑综铁乱侠让脚抬丝拢锚绕释构顺东涡泽绯亲鸦岚鸿猫楼鹰阳顿却钮问阔舱伞浏垒声呐灭贯缠坠寿馈话虽犹温两颂轰临纪严粪妈猪贝戋贱呕衮粤庞纱鲨厦哔鸟恼蚕惨瘫滞痴鸡肿趋玛秃驴谐唇们顾莺齿难峰钨谕绽镀扬识么灯嘱撑气钩骜逻飙湾陨宾脸倾泻宽锤举窝笼镂缓浓晋秘哑镶樱渐厉艺贵纹罚龙鳞缄烫壳铭谱胆玺浑浇梦窥铸尔缕涟鸭抛阀喷洒斗准别后参钟荐万并范烟占钥链苹个摆适筑针于厂团闲佣毁几虫尸卤丑腊种炼伙迹苏弥着',
     '納務質檢優節橫檔腦資階搶懸擬隱內終誰擋齊麥關聽擴淵軀貼訪車輸財監異塊約賺賠擲擇長詳勢島縱峽獎駕駛陸亞國際圍結遠視靜張緒閃霧滾搖劑調項暢銳棄飲來鋼輔蹤軸濾見牆遲條側預顏細邊戶頁覺銷該詢贈類訓歡叢從礎訊蓋為濟豎錯夠沒淨寫樣驅減職鳴絡詞華陰曉聖會這燒織馬燼彎騰畢違壞鐳潔則雜爍礦業凍劇擔擠爭莊躋題顆徑億許嗎較閘環堅狀殘剛綁綜鐵亂俠讓腳抬絲攏錨繞釋構順東渦澤緋親鴉嵐鴻貓樓鷹陽頓卻鈕問闊艙傘瀏壘聲吶滅貫纏墜壽饋話雖猶溫兩頌轟臨紀嚴糞媽豬貝戔賤嘔袞粵龐紗鯊廈嗶鳥惱蠶慘癱滯癡雞腫趨瑪禿驢諧唇們顧鶯齒難峰鎢諭綻鍍揚識麼燈囑撐氣鉤驁邏飆灣隕賓臉傾瀉寬錘舉窩籠鏤緩濃晉秘啞鑲櫻漸厲藝貴紋罰龍鱗緘燙殼銘譜膽璽渾澆夢窺鑄爾縷漣鴨拋閥噴灑鬥準別後參鐘薦萬並範煙佔鑰鏈蘋個擺適築針於廠團閒傭毀幾蟲屍滷醜臘種煉夥跡蘇彌著']
  ];

  const S2T_MAP = {};
  for (let c = 0; c < S2T_CHUNKS.length; c++) {
    const from = S2T_CHUNKS[c][0];
    const to = S2T_CHUNKS[c][1];
    const len = Math.min(from.length, to.length);
    for (let i = 0; i < len; i++) {
      if (from[i] !== to[i] && !S2T_MAP[from[i]]) {
        S2T_MAP[from[i]] = to[i];
      }
    }
  }

  // 3. Comprehensive English Phrase Dictionary (auto-sorted longest-first!)
  const EN_PHRASES = [
    // Brand & Titles
    ['星蚀回响：断层协议', 'Eclipse Echo: Rift Protocol'],
    ['星蚀回响', 'Eclipse Echo'],
    ['断层协议', 'Rift Protocol'],
    ['3D 科幻断层夺宝 FPS', '3D Sci-Fi Tactical FPS'],

    // Top Header & Navigation Tabs
    ['模式大厅', 'Lobby Hub'],
    ['对局大厅', 'Match Lobby'],
    ['断层突袭仓库', 'Rift Stash'],
    ['仓库整备', 'Stash & Gear'],
    ['整备仓库', 'Stash & Gear'],
    ['红色收藏大厅', 'Red Relic Hall'],
    ['星蚀红色收藏大厅', 'Eclipse Red Hall'],
    ['收藏大厅', 'Red Hall'],
    ['品阶图鉴', 'Rarity Tiers'],
    ['战利品收藏馆', 'Trophy Vault'],
    ['收藏馆', 'Trophy Vault'],
    ['黑市回收', 'Black Market'],
    ['黑市交易', 'Black Market'],
    ['断层突袭交易行', 'Rift Exchange'],
    ['交易行/银行', 'Exchange & Bank'],
    ['交易行', 'Exchange'],
    ['战术任务', 'Missions'],
    ['任务与喇叭', 'Missions & Radio'],
    ['改枪与涂装', 'Gunsmith & Skins'],
    ['改枪与对比', 'Gunsmith'],
    ['军械改枪', 'Gunsmith'],
    ['全服排行', 'Leaderboard'],
    ['排行榜', 'Leaderboard'],
    ['补给与手册', 'Supply & Pass'],
    ['手册与补给', 'Pass & Supply'],
    ['充值与手册', 'Pass & Supply'],
    ['3D 靶场/单人', '3D Range / Solo'],
    ['3D 靶场', '3D Range'],
    ['单人练枪', 'Solo Practice'],
    ['登录 / 注册', 'Sign In / Up'],
    ['设置/改键', 'Settings'],
    ['安装 App', 'Install App'],
    ['实时在线', 'Online'],
    ['排位段位', 'Rank Tier'],
    ['断层币', 'Rift Credits'],
    ['星尘币', 'Credits'],
    ['信用点', 'Credits'],
    ['蚀晶', 'Shards'],
    ['蚀晶点券', 'Shards'],
    ['仓库总值', 'Stash Value'],
    ['撤离 / 击杀', 'Extracts / Kills'],
    ['功能中心', 'Menu Hub'],
    ['喇叭/任务', 'Radio / Quests'],
    ['喇叭', 'Radio'],
    ['邮箱', 'Mail'],
    ['新手教程', 'Tutorial'],
    ['战绩生涯', 'Career Stats'],

    // Mode Gateway & 4-Zone Hub
    ['请选择要进入的游戏模式', 'Select Game Mode'],
    ['进入后将锁定为该模式专属大厅与系统（如需切换其他模式，请前往右上角「⚙️ 设置 → 🔀 切换游戏模式」）', 'Locks into the dedicated mode lobby (switch anytime via Settings → Switch Mode).'],
    ['断层突袭专区 · 独立排位', 'Extraction Zone · Ranked'],
    ['断层突袭专区 · 断层突袭（专属仓库与货币）', 'Extraction Zone · Rift Raid (Dedicated Stash & Credits)'],
    ['断层突袭', 'Rift Raid'],
    ['搜物资 · 活着撤离', 'Loot Gear · Extract Alive'],
    ['专属仓库 · 活着撤离', 'Dedicated Stash · Extract Alive'],
    ['断层突袭 // 活着撤离', 'Rift Raid // Extract Alive'],
    ['活着撤离 · 独立仓库', 'Extract Alive · Dedicated Stash'],
    ['搜打撤离', 'Loot & Extract'],
    ['搜物资 · 专属经济', 'Loot Gear · Dedicated Economy'],
    ['断层突袭 · 撤离教程', 'Rift Raid · Extraction Guide'],
    ['出战准备', 'Deploy Prep'],
    ['确认匹配', 'Confirm Match'],
    ['跳过（奖励照领）', 'Skip (Keep Rewards)'],
    ['专属仓库 · 专属货币 · 夺宝撤离', 'Dedicated Stash · Credits · Extract Loot'],
    ['死斗专区 · 独立排位', 'Arena Zone · Ranked'],
    ['4v4 星穹演武', '4v4 Star Arena'],
    ['全枪械配件免费随便搭 · 不花钱', 'Free Full Loadouts · Zero Cost'],
    ['爆破专区 · 独立排位', 'Bomb Zone · Ranked'],
    ['5v5 星核爆破', '5v5 StarCore Bomb'],
    ['突袭大厅', 'Raid Lobby'],
    ['爆破大厅', 'Bomb Lobby'],
    ['爆破背包', 'Bomb Loadout'],
    ['爆破排行', 'Bomb Rank'],
    ['演武大厅', 'Arena Lobby'],
    ['演武背包', 'Arena Loadout'],
    ['演武排行', 'Arena Rank'],
    ['单挑大厅', 'Duel Lobby'],
    ['单挑背包', 'Duel Loadout'],
    ['爆破仓库与战术背包', 'Bomb Armory & Loadouts'],
    ['演武仓库与战术背包', 'Arena Armory & Loadouts'],
    ['单挑仓库与战术背包', 'Duel Armory & Loadouts'],
    ['免费自由配装 · BO9 攻防拆包', 'Free Loadouts · BO9 Plant & Defuse'],
    ['单挑专区 · 无排位', 'Duel Zone · Unranked'],
    ['1v1 宿命单挑', '1v1 Fate Duel'],
    ['零门槛缩圈决斗 · 击杀武器进化', 'Shrinking Ring · Gun Evolution'],
    ['无排位系统 · 纯娱乐切磋', 'Unranked · Pure Casual Duel'],
    ['1v1 单挑 · 无排位系统', '1v1 Duel · Unranked'],

    // Lobby Left Rail & Center Stage
    ['S1 赛季手册', 'S1 Battle Pass'],
    ['星蚀断层手册', 'Eclipse Rift Pass'],
    ['打对局领金皮与蚀晶', 'Play matches for Gold Skins & Shards'],
    ['限时活动', 'Limited Event'],
    ['传说红皮 & 补给特惠', 'Mythic Skins & Supply Deals'],
    ['首充蚀晶 100% 返利 · 兑换码福利', 'Bonus Shards · Redeem Codes'],
    ['24H 实时行情', '24H Live Market'],
    ['实时大盘价格快报', 'Live Market Ticker'],
    ['正在同步实时股价与期货...', 'Syncing live stocks & futures...'],
    ['每日任务', 'Daily Quests'],
    ['战术委托进度', 'Tactical Mission Progress'],
    ['点击领取任务奖励与手册经验', 'Click to claim quest rewards & BP XP'],
    ['切换出战 3D 机甲行者', 'Select 3D Mecha Walker'],
    ['突击先锋', 'Assault Vanguard'],
    ['幽影斥候', 'Phantom Scout'],
    ['光盾医护', 'Aegis Medic'],
    ['重装堡垒', 'Bastion Heavy'],
    ['断层制式战服', 'Standard Rift Suit'],

    // Matchmaking & Rooms
    ['多人小队联机', 'Multiplayer'],
    ['极速排位匹配', 'Quick Ranked Match'],
    ['排位断层突袭', 'Ranked Raid'],
    ['星穹演武 4v4', '4v4 Arena'],
    ['1v1 单挑', '1v1 Duel'],
    ['创建小队房间', 'Create Squad Room'],
    ['创建小队', 'Create Room'],
    ['房间号组队加入', 'Join by Room Code'],
    ['在线战局房间', 'Live Rooms'],
    ['已连接服务器', 'Server Connected'],
    ['正在连接联机服务器...', 'Connecting to server...'],
    ['正在匹配真人玩家…', 'Searching for players...'],
    ['取消匹配', 'Cancel Queue'],
    ['启动部署', 'Deploy Now'],
    ['单排', 'Solo'], ['双排', 'Duo'], ['三排', 'Trio'], ['四排', 'Quad'],
    ['浮空转运港', 'Skyport Transit'],
    ['炽核熔炉区', 'Ember Reactor'],
    ['星蚀观测塔', 'Eclipse Spire'],

    // Collection Vault
    ['星蚀珍宝收藏馆', 'Eclipse Trophy Vault'],
    ['39 件全图鉴 · 3D 实物展柜', '39-Item Codex · 3D Display'],
    ['在断层突袭中带出战利品自动点亮图鉴！可将仓库里的珍品「入藏展柜」永久防误卖，随时 360° 观赏 3D 实物模型或取回仓库，打造你的专属星蚀珍宝馆。', 'Extract loot in Rift Raid to unlock the Codex! Deposit prized trophies from Stash to protect them from accidental selling and inspect them in 360° 3D anytime.'],
    ['图鉴点亮：', 'Codex Unlocked: '],
    ['馆藏实物：', 'In Vault: '],
    ['馆藏总估值：', 'Vault Value: '],
    ['一键将仓库新珍品入藏', 'Deposit All New Loot'],
    ['前往仓库挑选', 'Open Stash'],
    ['荣誉 3D 展台（最多置顶 6 件镇馆之宝 · 点击展品 360° 3D 旋转观赏）', '6 Featured Trophy Pedestals (Click any trophy for 360° 3D Inspect)'],
    ['空置荣誉展台', 'Empty Pedestal'],
    ['搜刮带出战利品即可入驻', 'Extract loot to display here'],
    ['传说大红', 'Mythic Red'],
    ['史诗金品', 'Gold Tier'],
    ['稀有紫品', 'Epic Purple'],
    ['精良蓝品', 'Rare Blue'],
    ['优良绿品', 'Uncommon'],
    ['普通白品', 'Common'],
    ['已入藏', 'In Vault'],
    ['未点亮', 'Locked'],
    ['尚未发现', 'Undiscovered'],
    ['累计获得', 'Collected'],
    ['仓库可入藏', 'In Stash'],
    ['馆藏', 'Vault'],
    ['已置顶', 'Pinned'],
    ['置顶', 'Pinned'],
    ['展台', 'Pin'],
    ['入藏', 'Store'],
    ['取回', 'Withdraw'],
    ['全部', 'All'],

    // Stash & Loadout
    ['多人正式仓库（联机/交易行）', 'Multiplayer Stash (Online / Exchange)'],
    ['单人专属仓库（与多人完全隔离）', 'Solo Stash (Isolated)'],
    ['仓库已无限容量', 'Unlimited Stash'],
    ['无限容量', 'Unlimited'],
    ['全部放入仓库', 'Move All to Stash'],
    ['随身背包', 'Backpack'],
    ['安全箱', 'Safe Box'],
    ['战术头盔', 'Helmet'],
    ['战术护甲', 'Armor'],
    ['主战武器', 'Primary Gun'],
    ['战术背包', 'Backpack'],
    ['装配弹药等级', 'Equipped Ammo'],
    ['未配备', 'Empty'],
    ['缺少头盔', 'No Helmet'],
    ['缺少护甲', 'No Armor'],
    ['未配枪', 'No Gun'],
    ['无背包', 'No Bag'],
    ['一键出售全部战利品', 'Sell All Loot'],
    ['放仓库', 'To Stash'],
    ['去黑市配装', 'Buy Gear'],
    ['军火武器', 'Weapons'],
    ['护甲与背包', 'Armor & Gear'],
    ['补给与改名卡', 'Ammo & Items'],

    // Gunsmith & Weapon Leveling
    ['全 7 槽位配件已全部直接解锁（仅 5v5 爆破模式需升级枪械，本模式直接免费点击装配）', 'All 7-Slot Attachments Unlocked (Free to equip — leveling is 5v5 Bomb only)'],
    ['5v5 爆破专属', '5v5 Bomb Exclusive'],
    ['吃经验卡 (+100XP)', 'Use XP Card (+100XP)'],
    ['买卡', 'Buy Card'],
    ['免费给枪改名 (仅1次)', 'Free Rename (1x)'],
    ['再次改名', 'Rename Again'],
    ['解锁免费改枪名', 'Unlock Free Rename'],
    ['枪械榜', 'Gun Ranks'],
    ['导入 .glb', 'Import .glb'],
    ['换 .glb', 'Swap .glb'],
    ['我的改枪预设方案', 'Gunsmith Presets'],
    ['保存当前配装', 'Save Preset'],
    ['已解锁 · 点击装配', 'Unlocked · Equip'],
    ['点击装配', 'Equip'],
    ['已装配', 'Equipped'],
    ['需枪械', 'Requires'],
    ['瞄具（Optic）', 'Optic'],
    ['战术导轨（Rail）', 'Tactical Rail'],
    ['枪管（Barrel）', 'Barrel'],
    ['枪口（Muzzle）', 'Muzzle'],
    ['下挂 / 握把（Grip）', 'Underbarrel / Grip'],
    ['弹匣 / 弹鼓（Magazine）', 'Magazine'],
    ['枪托（Stock）', 'Stock'],
    ['改枪配件', 'Attachments'],
    ['突击步枪', 'Assault Rifle'],
    ['冲锋枪', 'SMG'],
    ['轻机枪', 'LMG'],
    ['狙击步枪', 'Sniper Rifle'],
    ['狙击枪', 'Sniper'],
    ['霰弹枪', 'Shotgun'],
    ['手枪/左轮', 'Handgun'],
    ['手枪', 'Pistol'],
    ['步枪', 'Rifle'],
    ['机枪', 'LMG'],
    ['五级枪皮', 'Gun Skins'],
    ['刀皮工坊', 'Star Blades'],
    ['行者皮肤', 'Walker Suits'],

    // Leaderboard & Ranks
    ['我的全模式独立排位与战绩（除 1v1 单挑外均独立算分）', 'My Ranked Tiers & Stats (Independent per Mode)'],
    ['刷新全服榜单', 'Refresh Leaderboard'],
    ['断层突袭排位榜', 'Extraction Rank'],
    ['4v4 死斗排位榜', '4v4 Arena Rank'],
    ['5v5 爆破排位榜', '5v5 Bomb Rank'],
    ['全服荣誉排行榜（实时同步云端战绩）', 'Global Leaderboard (Live Cloud Stats)'],
    ['微尘行者', 'Dust Walker'],
    ['星辉斥候', 'Star Scout'],
    ['裂隙猎手', 'Rift Hunter'],
    ['玄岩卫士', 'Obsidian Guard'],
    ['天穹裁决', 'Sky Arbiter'],
    ['星蚀猎场', 'Eclipse Hunt'],
    ['星蚀猎场排位', 'Eclipse Hunt Rank'],
    ['猎场大厅', 'Hunt Lobby'],
    ['猎场排行', 'Hunt Rank'],
    ['星蚀统帅', 'Eclipse Marshal'],
    ['虚界执政', 'Void Archon'],
    ['永恒星尊', 'Eternal Apex'],

    // Settings, Pause & Controls
    ['操作与键位设置', 'Controls & Settings'],
    ['切换游戏模式', 'Switch Game Mode'],
    ['常规镜头灵敏度：', 'Look Sensitivity: '],
    ['开镜 / 狙击灵敏度：', 'ADS / Scope Sensitivity: '],
    ['手机触控转向灵敏度：', 'Touch Look Sensitivity: '],
    ['手机按键缩放大小：', 'Mobile Button Scale: '],
    ['手机按键透明度：', 'Mobile Button Opacity: '],
    ['拖拽自定义手机键位', 'Customize Mobile HUD'],
    ['保存并关闭', 'Save & Close'],
    ['操作指南', 'Controls'],
    ['行动暂停', 'Paused'],
    ['继续战斗', 'Resume'],
    ['撤退回大厅', 'Return to Lobby'],
    ['进入 3D 战术靶场（无限弹药 · 测伤害倍率/滑铲/刀皮）', 'Enter 3D Shooting Range (Infinite Ammo)'],
    ['当前出战配置', 'Current Loadout'],

    // 39 Loot Item Names
    ['废旧电路板', 'Scrap PCB'], ['铜芯线束', 'Copper Wiring'], ['旧锂电池', 'Old Li-Ion Battery'],
    ['战术压缩粮', 'Tactical Rations'], ['光学瞄具镜片', 'Optic Lens'], ['高能电容组', 'Capacitor Bank'],
    ['医用纳米凝胶', 'Nano Med-Gel'], ['备用护盾芯', 'Spare Shield Core'], ['加密数据U盘', 'Encrypted USB'],
    ['神经接口模块', 'Neural Module'], ['便携示波器', 'Mini Oscilloscope'], ['微型雷达阵列', 'Micro Radar Array'],
    ['军用加密硬盘', 'Military Encrypted HDD'], ['赛博义眼原型', 'Cyber Eye Prototype'], ['算力显卡阵列', 'Compute GPU Rig'],
    ['量子陀螺仪', 'Quantum Gyroscope'], ['金辉密钥芯片', 'Gold Protocol Chip'], ['断层绝密蓝图', 'Classified Blueprint'],
    ['聚变微型反应核', 'Micro Fusion Core'], ['渊网中枢矩阵', 'AbyssNet Core Matrix'], ['源初协议·星核', 'Origin Core Heart'],
    ['高强钛螺栓盒', 'Titanium Bolt Kit'], ['军规绝缘胶卷', 'Mil-Spec Tape'], ['加密对讲机', 'Encrypted Radio'],
    ['核能充电宝', 'Nuclear Powerbank'], ['高能氢燃料罐', 'Hydrogen Fuel Cell'], ['侦察机飞控芯', 'Drone Flight Core'],
    ['微型热成像仪', 'Micro Thermal Cam'], ['寰宇陀飞轮腕表', 'Tourbillon Watch'], ['磁轨加速线圈', 'Railgun Plasma Coil'],
    ['军用战术笔记本', 'Tactical Laptop'], ['高纯度星金锭', 'Star Gold Bullion'], ['液氮星尘提纯瓶', 'Cryo Stardust Flask'],
    ['量子刀片服务器', 'Quantum Server Blade'], ['星际典藏陈酿', 'Galactic Vintage Wine'], ['鎏金星狮雕像', 'Gilded Star Lion'],
    ['源初量子处理器', 'Origin Processor'], ['星蚀皇冠遗物', 'Eclipse Crown Relic'], ['反物质奇点容器', 'Antimatter Singularity'],
    ['圣御全息玉玺', 'Sacred Hologram Seal'], ['天枢鎏金浑天仪', 'Celestial Armillary'],

    // Common UI Buttons & Words (safe multi-char only!)
    ['确认', 'Confirm'], ['取消', 'Cancel'], ['关闭', 'Close'], ['刷新', 'Refresh'],
    ['重连', 'Reconnect'], ['加入', 'Join'], ['购买', 'Buy'], ['出售', 'Sell'],
    ['丢弃', 'Drop'], ['还原', 'Reset'], ['删除', 'Delete'], ['已拥有', 'Owned'],
    ['使用中', 'Equipped'], ['装备', 'Equip'], ['穿戴', 'Equip'], ['免费', 'Free'],
    ['领取', 'Claim'], ['已领', 'Claimed'], ['未达', 'Locked'], ['移速', 'Speed'],
    ['负重', 'Weight'], ['伤害', 'DMG'], ['射速', 'RPM'], ['射程', 'Range'],
    ['稳定', 'Stability'], ['机动', 'Mobility'], ['容量', 'Capacity'],
    ['排名', 'Rank'], ['总击败', 'Kills'], ['经验卡', 'XP Cards'], ['战力', 'Power'],
    ['移动', 'Move'], ['冲刺', 'Sprint'], ['跳跃', 'Jump'], ['射击/挥刀', 'Fire / Melee'],
    ['精确瞄准', 'ADS'], ['换弹', 'Reload'], ['主枪 / 太刀', 'Gun / Blade'],
    ['搜索宝箱', 'Loot Box'], ['脉冲扫描', 'Pulse Scan'], ['急救包 / 护盾', 'Medkit / Shield'],
    ['紧急脱困', 'Unstuck'], ['暂停菜单', 'Pause']
  ];

  // Sort longest Chinese phrase first so shorter substrings never shadow longer phrases!
  EN_PHRASES.sort((a, b) => b[0].length - a[0].length);

  // 4. Classical Chinese (文言文) Phrase Dictionary (auto-sorted longest-first!)
  const CLASSICAL_PHRASES = [
    ['星蚀回响：断层协议', '星蚀回响：断层盟约'],
    ['3D 科幻断层夺宝 FPS', '三维玄甲奇兵破阵录'],
    ['断层实时交易行', '断层实时市舶司'],
    ['全服排位与战绩殿堂', '天下英豪位次录'],
    ['黑市极速回收柜台', '暗市速典柜坊'],
    ['每日委托与赛季悬赏', '日课悬赏与时令令契'],
    ['蚀晶补给站与赛季手册', '蚀晶辎重库与时令秘录'],
    ['星蚀红色收藏大厅', '星蚀赤红宝阁'],
    ['红色收藏大厅', '赤红奇珍阁'],
    ['收藏大厅', '赤珍阁'],
    ['星蚀珍宝收藏馆', '星蚀奇珍宝阁'],
    ['模式大厅', '总枢堂'],
    ['对局大厅', '校场总署'],
    ['断层突袭仓库', '断层府库'],
    ['仓库整备', '府库整军'],
    ['整备仓库', '府库整军'],
    ['收藏馆', '奇珍阁'],
    ['黑市回收', '暗市典当'],
    ['交易行', '市舶司'],
    ['战术任务', '军机悬赏'],
    ['改枪与涂装', '神机锻造坊'],
    ['排行榜', '英豪榜'],
    ['补给与手册', '辎重与秘录'],
    ['3D 靶场', '三维试箭场'],
    ['单人练枪', '独习演武'],
    ['登录 / 注册', '通名 / 立籍'],
    ['设置/改键', '制宪 / 易符'],
    ['实时在线', '同阵诸君'],
    ['排位段位', '爵秩位次'],
    ['断层币', '断层泉币'],
    ['星尘币', '星尘钱'],
    ['仓库总值', '府库估值'],
    ['撤离 / 击杀', '凯旋 / 斩首'],
    ['启动部署', '点将出征'],
    ['撤退回大厅', '鸣金回营'],
    ['继续战斗', '再战疆场'],
    ['行动暂停', '暂歇兵戈'],
    ['行动阵亡', '壮烈殉国'],
    ['已连接服务器', '已通驿传'],
    ['正在连接联机服务器...', '方通驿传诸营...'],
    ['正在匹配真人玩家…', '方寻天下豪杰对阵…'],
    ['取消匹配', '罢阵'],
    ['断层突袭', '断层奇袭'],
    ['星穹演武', '星穹演武'],
    ['星核爆破', '星核焚营'],
    ['突袭大厅', '突袭大帐'],
    ['爆破大厅', '焚营大帐'],
    ['爆破背包', '焚营军囊'],
    ['爆破排行', '焚营榜'],
    ['演武大厅', '演武大帐'],
    ['演武背包', '演武军囊'],
    ['演武排行', '演武榜'],
    ['单挑大厅', '决斗大帐'],
    ['单挑背包', '决斗军囊'],
    ['宿命单挑', '宿命决斗'],
    ['突击先锋', '破阵先锋'],
    ['幽影斥候', '幽影细作'],
    ['光盾医护', '光盾医官'],
    ['重装堡垒', '重甲铁卫'],
    ['战术头盔', '玄铁兜鍪'],
    ['战术护甲', '护心宝甲'],
    ['主战武器', '主战神兵'],
    ['战术背包', '行军行囊'],
    ['随身背包', '随身行囊'],
    ['安全箱', '秘藏铁匣'],
    ['急救包', '金疮药囊'],
    ['护盾充能', '玄甲充盈'],
    ['突击步枪', '连珠火铳'],
    ['狙击步枪', '千里神铳'],
    ['冲锋枪', '疾射短铳'],
    ['轻机枪', '重机连铳'],
    ['霰弹枪', '散珠铁铳'],
    ['手枪/左轮', '袖箭短铳'],
    ['太刀', '横刀'],
    ['爆头击败', '贯颅斩之'],
    ['击败了', '斩却'],
    ['搜刮宝箱', '启宝藏箱'],
    ['脉冲扫描', '玄波窥敌'],
    ['手雷', '震天雷'],
    ['闪光', '耀目雷'],
    ['烟雾', '迷烟弹'],
    ['未配备', '尚虚'],
    ['已装备', '已披挂'],
    ['已装配', '已镶嵌'],
    ['点击装配', '点击披挂'],
    ['已拥有', '已藏'],
    ['购买', '购入'],
    ['出售', '售出'],
    ['刷新', '重览'],
    ['确认', '准奏'],
    ['取消', '作罢'],
    ['关闭', '阖扉'],
    ['领取', '受赏'],
    ['已领', '已受'],
    ['未达', '未及'],
    ['免费', '无偿'],
    ['全部', '尽数'],
    ['伤害', '杀伤'],
    ['射程', '矢距'],
    ['移速', '步速'],
    ['负重', '载重'],
    ['排名', '位次'],
    ['邮箱', '鸿雁驿'],
    ['语音', '传音'],
    ['喇叭', '号角'],
    ['设置', '制宪'],
    ['皮肤', '彩绘'],
    ['涂装', '丹青'],
    ['仓库', '府库'],
    ['好友', '袍泽'],
    ['系统', '天枢'],
    ['玩家', '豪杰'],
    ['敌人', '敌寇'],
    ['队友', '同袍']
  ];
  CLASSICAL_PHRASES.sort((a, b) => b[0].length - a[0].length);

  const MATH_EXACT = {
    0: 'ln(1)', 1: 'e⁰', 2: '√4', 3: '√9', 4: '(√2)⁴', 5: '√25', 6: '3!',
    7: '√49', 8: '2³', 9: '3²', 10: '√100', 12: '√144', 15: '3×5', 16: '2⁴',
    20: '4×5', 24: '4!', 25: '5²', 30: '5×3!', 32: '2⁵', 36: '6²', 45: '√2025',
    48: '2⁴×3', 50: '2×5²', 60: '5!/2', 64: '2⁶', 75: '3×5²', 80: '4²×5',
    90: '3²×10', 100: '10²', 120: '5!', 144: '12²', 150: '6×5²', 200: '2×10²',
    250: '2×5³', 500: '5×10²', 720: '6!', 1000: '10³'
  };
  const SUP_DIGITS = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  const toSup = n => String(n).split('').map(ch => SUP_DIGITS[ch] || ch).join('');
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; };

  function numberToMathExpr(rawNum) {
    const clean = rawNum.replace(/,/g, '');
    if (!clean || clean.length > 9) return rawNum;
    if (clean.includes('.')) {
      const parts = clean.split('.');
      if (parts.length !== 2 || parts[1].length > 3) return rawNum;
      const decLen = parts[1].length;
      const den = Math.pow(10, decLen);
      const num = Math.round(parseFloat(clean) * den);
      if (!Number.isFinite(num)) return rawNum;
      if (num === 0) return 'ln(1)';
      const g = gcd(num, den);
      const rn = num / g;
      const rd = den / g;
      if (rd === 1) return numberToMathExpr(String(rn));
      if (rd <= 100) return `${rn}/${rd}`;
      const intPart = Math.floor(num / den);
      const rem = num % den;
      return `${intPart}+${rem}/${den}`;
    }
    const n = parseInt(clean, 10);
    if (!Number.isFinite(n) || n < 0) return rawNum;
    if (Object.prototype.hasOwnProperty.call(MATH_EXACT, n)) return MATH_EXACT[n];
    const rt = Math.round(Math.sqrt(n));
    if (rt >= 2 && rt * rt === n && n <= 10000) return `${rt}²`;
    if (n < 100) {
      const mod = n % 3;
      if (mod === 0) return `√${n * n}`;
      if (mod === 1) {
        const a = Math.floor(Math.sqrt(n));
        return `${a}²+${n - a * a}`;
      }
      const c = Math.ceil(Math.sqrt(n));
      return `${c}²-${c * c - n}`;
    }
    if (n >= 10000 && n % 10000 === 0) {
      const q = n / 10000;
      return q === 1 ? '10⁴' : `${q}×10⁴`;
    }
    if (n >= 1000 && n % 1000 === 0) {
      const q = n / 1000;
      return `${q}×10³`;
    }
    if (n % 100 === 0) {
      return `${n / 100}×10²`;
    }
    if (n >= 1000) {
      const q = Math.floor(n / 1000);
      const r = n % 1000;
      return `${q}×10³+${r}`;
    }
    const q = Math.floor(n / 100);
    const r = n % 100;
    return `${q}×10²+${r}`;
  }

  function toMathExpr(str) {
    return str.replace(/https?:\/\/\S+|#[0-9a-fA-F]{3,8}\b|(\d[\d,]*(?:\.\d+)?)/g, (m, numGroup) => {
      if (!numGroup) return m;
      return numberToMathExpr(numGroup);
    });
  }

  function toClassicalChinese(str) {
    let out = str;
    for (let i = 0; i < CLASSICAL_PHRASES.length; i++) {
      const zh = CLASSICAL_PHRASES[i][0];
      if (out.includes(zh)) {
        out = out.split(zh).join(CLASSICAL_PHRASES[i][1]);
      }
    }
    return out;
  }

  function toTraditional(str) {
    const out = TW_REPLACER.re
      ? str.replace(TW_REPLACER.re, m => TW_REPLACER.map[m])
      : str;
    let res = '';
    for (let i = 0; i < out.length; i++) {
      res += S2T_MAP[out[i]] || out[i];
    }
    return res;
  }

  function toSimplified(str) {
    if (!CN_REPLACER.re) return str;
    return str.replace(CN_REPLACER.re, m => CN_REPLACER.map[m]);
  }

  function toEnglish(str) {
    let out = str;
    for (let i = 0; i < EN_PHRASES.length; i++) {
      const zh = EN_PHRASES[i][0];
      if (out.includes(zh)) {
        out = out.split(zh).join(EN_PHRASES[i][1]);
      }
    }
    // Context-safe numeric unit patterns (never corrupts normal words!)
    out = out
      .replace(/(\d+)\s*人/g, '$1 online')
      .replace(/(\d+)\s*分/g, '$1 pts')
      .replace(/(\d+)\s*格/g, '$1 slots')
      .replace(/(\d+)\s*件/g, '$1 items')
      .replace(/(\d+)\s*秒/g, '$1s')
      .replace(/第\s*(\d+)\s*回合/g, 'Round $1')
      .replace(/（/g, ' (')
      .replace(/）/g, ')')
      .replace(/：/g, ': ');
    return out;
  }

  function translateText(orig, lang, useMath = mathMode) {
    if (!orig) return orig;
    let out = orig;
    if (lang === 'zh-CN') out = toSimplified(orig);
    else if (lang === 'zh-TW') out = toTraditional(orig);
    else if (lang === 'lzh-CN') out = toClassicalChinese(orig);
    else if (lang === 'lzh-TW') out = toTraditional(toClassicalChinese(orig));
    else if (lang === 'en') out = toEnglish(orig);
    return useMath ? toMathExpr(out) : out;
  }

  function walkAndTranslate(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE' || parent.tagName === 'KBD' || parent.id === 'set-lang-select') continue;
      if (parent.closest && (parent.closest('#set-lang-select') || parent.closest('#set-lang-math-row'))) continue;
      const val = node.nodeValue;
      if (!val || !val.trim()) continue;
      if (node._origZh == null) {
        node._origZh = val;
      } else if (val !== node._lastApplied) {
        // Dynamic JS updated this node with fresh Simplified Chinese text
        node._origZh = val;
      }
      const next = translateText(node._origZh, currentLang, mathMode);
      if (node.nodeValue !== next) {
        node.nodeValue = next;
      }
      node._lastApplied = next;
    }

    if (root.querySelectorAll) {
      root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(el => {
        if (el.closest && el.closest('#set-lang-math-row')) return;
        if (el._origPh == null) el._origPh = el.placeholder;
        else if (el.placeholder !== el._lastPh) el._origPh = el.placeholder;
        const nextPh = translateText(el._origPh, currentLang, mathMode);
        if (el.placeholder !== nextPh) el.placeholder = nextPh;
        el._lastPh = nextPh;
      });
      root.querySelectorAll('[title]').forEach(el => {
        if (el.id === 'set-lang-select' || (el.closest && el.closest('#set-lang-math-row'))) return;
        if (el._origTitle == null) el._origTitle = el.title;
        else if (el.title !== el._lastTitle) el._origTitle = el.title;
        const nextTitle = translateText(el._origTitle, currentLang, mathMode);
        if (el.title !== nextTitle) el.title = nextTitle;
        el._lastTitle = nextTitle;
      });
    }
  }

  const VALID_LANGS = ['zh-CN', 'zh-TW', 'lzh-CN', 'lzh-TW', 'en'];
  function apply(lang, nextMath) {
    currentLang = VALID_LANGS.includes(lang) ? lang : 'zh-CN';
    if (typeof nextMath === 'boolean') mathMode = nextMath;
    document.documentElement.lang = currentLang.startsWith('lzh') ? (currentLang === 'lzh-TW' ? 'zh-TW' : 'zh-CN') : currentLang;
    applying = true;
    try {
      walkAndTranslate(document.body);
      document.title = translateText('星蚀回响：断层协议 | 3D 科幻断层夺宝 FPS', currentLang, mathMode);
    } finally {
      applying = false;
    }
  }

  function setMathMode(val) {
    apply(currentLang, !!val);
  }

  function init() {
    const save = window.GameStorage ? GameStorage.get() : {};
    currentLang = VALID_LANGS.includes(save.language) ? save.language : 'zh-CN';
    mathMode = !!save.mathMode;
    apply(currentLang, mathMode);

    if (!observer && typeof MutationObserver !== 'undefined') {
      let timer = null;
      observer = new MutationObserver(() => {
        if (applying) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          applying = true;
          try { walkAndTranslate(document.body); } finally { applying = false; }
        }, 40);
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  return {
    init,
    apply,
    setMathMode,
    isMathMode: () => mathMode,
    getLang: () => currentLang,
    t: str => translateText(str, currentLang, mathMode),
    toTraditional,
    toSimplified
  };
})();
