// Every word on the screen, in Hebrew and in Chinese (Simplified). Each phone picks its own language; the table, the cards and the timing are shared.
// Card texts are in cards.js. {0}, {1} are names or numbers.
const TEXT = {
  he: {
    title: "טבעת האש", ringLabel: "חבילת הקלפים", playersLabel: "מי מחובר", fxLabel: "מה פעיל עכשיו", handLabel: "הקלפים ששמורים אצלך", closedCard: "קלף סגור {0}",
    invite: "להזמין", rules: "החוקים", settings: "הגדרות", newGame: "משחק חדש",
    askName: "איך קוראים לך?", askCode: "קוד שולחן", askCodeHint: "אם אין, נפתח חדש", codePh: "ארבע ספרות", sharedScreen: "זה המסך המשותף, לא שחקן",
    enter: "להיכנס", enterTable: "להיכנס לשולחן", openTable: "לפתוח שולחן חדש", joinTip: "סאונד על חזק, והדף נשאר פתוח כל המשחק. טלפון נעול לא יצפצף.",
    off: "לכבות!", rules13: "13 החוקים", close: "סגור", table: "שולחן", scan: "סורקים, או נכנסים לכתובת {0} ומקלידים את הקוד.", share: "לשלוח קישור", copied: "הקישור הועתק",
    language: "שפה", paceLabel: "כל כמה דקות",
    newQ: "משחק חדש?", newText: "אצל כולם: 52 הקלפים חוזרים לטבעת, וכל ההצמדות, התיקים והקלפים השמורים נמחקים. השולחן והשחקנים נשארים.", newNo: "לא, להמשיך", later: "אחר כך",
    secretCard: "הקלף של {0} סודי", tapClose: "נוגעים כדי לסגור", youDrew: "שלפת {0}", theyDrew: "הקלף של {0}: {1}", secretOnly: "סודי. רק אצלך על המסך", tapPick: "נוגעים כדי לבחור על מי",
    someone: "מישהו פה שותה", drawnYou: "יצאת בהגרלה. צ'ייסר!", drawn: "יצא בהגרלה. צ'ייסר!", alsoYou: "גם אצלך: צמודים", alsoMate: "וגם {0}: צמודים", go: "להמשיך", king: "בדוק לא בא לי",
    breathe: "שניות. אפשר לנשום.", notYet: "עוד לא כיבו: {0}", waitAll: "מחכים לכולם", alone: "לבד?", aloneText: "צריך לפחות שניים בשביל שמישהו ישתה.",
    drink: "לשתות!", slowest: "הכי לאט מכולם.", drinkMany: "שותים", never: "לא כיבה", away: "לא היו על המסך: {0}",
    left1: "נשאר קלף אחד", left: "נשארו {0} קלפים", empty: "החבילה נגמרה",
    alOn: "הצפצוף וההגרלה פעילים. כל אחד מהם קורה פעם בכמה דקות?", alOff: "הצפצוף וההגרלה כבויים.", alWait: "הצפצוף וההגרלה מתחילים לבד עם הקלף הראשון. כל אחד מהם קורה פעם בכמה דקות?", alStop: "לעצור את הצפצוף וההגרלה", alStart: "להפעיל את הצפצוף וההגרלה",
    nobody: "עוד אין פה אף אחד.", pairQ: "למי נצמדים?", pairText: "כשאחד שותה, גם השני שותה.", pairNote: "נצמדת אל {0}", kingLink: "רוצים להצמיד אותך. למי מעבירים?", kingDrink: "למי מעבירים?", kingNote: "{0}: בדוק לא בא לי. עובר אל {1}",
    thumbNow: "עכשיו. אגודל על הראש, בשקט.", sure: "ללחוץ שוב כדי להשתמש", connecting: "מתחבר...", over: "נגמר!", yourTurn: "תורך!", turnOf: "התור של {0}", skip: "{0} לא על המסך. לדלג", pickPair: "לבחור למי נצמדים",
    fxPair: "צמודים:", fxWith: "עם {0}", fxWords: "כן לא שחור לבן", fxNo: "אסור", fxQ: "שני וי כחולים:", fxQme: "לא עונים לך", fxQthem: "לא עונים לשאלות", fxHands: "בלי ידיים", fxHandsT: "עד התור הבא שלך", ended: "נגמר: {0}",
    kingAlso: "מי ששלף מלך מקבל גם קלף סודי, רק אצלו על המסך.", giftTitle: "וזה רק בשבילך", giftTap: "נוגעים כדי לראות את הקלף הסודי שלך", giftThey: "{0} קיבל גם קלף סודי",
    haveK: "בדוק לא בא לי", haveJ: "יש לך נסיך", newNote: "משחק חדש!", screenName: "המסך", comma: ", ",
  },
  zh: {
    title: "火圈", ringLabel: "整副牌", playersLabel: "在线玩家", fxLabel: "正在生效", handLabel: "你留着的牌", closedCard: "未翻开的牌 {0}",
    invite: "邀请", rules: "规则", settings: "设置", newGame: "新一局",
    askName: "你叫什么名字？", askCode: "桌号", askCodeHint: "没有就开一桌新的", codePh: "四位数字", sharedScreen: "这是公用屏幕，不是玩家",
    enter: "进入", enterTable: "加入这一桌", openTable: "开一桌新的", joinTip: "把声音开大，整局都别关页面，也别锁屏，锁屏了就不会响。游戏中手机会突然一起响，最后一个关掉的人喝。有时还会随机抽一个人喝。",
    off: "关掉！", rules13: "13 条规则", close: "关闭", table: "桌号", scan: "扫码，或者打开 {0} 再输入桌号。", share: "发送链接", copied: "链接已复制",
    language: "语言", paceLabel: "间隔几分钟",
    newQ: "重新开一局？", newText: "所有人的手机都会重置：52 张牌放回牌圈，绑定、罪名和留着的牌全部清空。桌号和玩家不变。", newNo: "不了，继续玩", later: "等一下再选",
    secretCard: "{0} 抽到的牌是秘密", tapClose: "点一下关闭", youDrew: "你抽到了 {0}", theyDrew: "{0} 抽到了 {1}", secretOnly: "这是秘密，只有你看得到", tapPick: "点一下，选择和谁绑定",
    someone: "有人要喝了", drawnYou: "抽中你了，罚一杯 shot！", drawn: "被抽中了，罚一杯 shot！", alsoYou: "你也要喝，你们绑定了", alsoMate: "{0} 也要喝，你们绑定了", go: "继续", king: "我才不要",
    breathe: "秒，可以松口气了。", notYet: "还没关掉：{0}", waitAll: "等其他人", alone: "就你一个？", aloneText: "至少要两个人，才有人喝。",
    drink: "喝！", slowest: "你是最慢的。", drinkMany: "都要喝", never: "没关掉", away: "不在线：{0}",
    left1: "还剩 1 张牌", left: "还剩 {0} 张牌", empty: "牌抽完了",
    alOn: "响铃和随机抽人都已开启。各自每隔几分钟来一次？", alOff: "响铃和随机抽人都已关闭。", alWait: "翻开第一张牌后，响铃和随机抽人会自动开始。各自每隔几分钟来一次？", alStop: "关闭响铃和随机抽人", alStart: "开启响铃和随机抽人",
    nobody: "这里还没有别人。", pairQ: "你要和谁绑定？", pairText: "一个人喝，另一个也得喝。", pairNote: "{0} 和你绑定了", kingLink: "有人要和你绑定。转给谁？", kingDrink: "转给谁？", kingNote: "{0}：我才不要！\u200b转给 {1}",
    thumbNow: "就是现在，悄悄把大拇指放到头上。", sure: "再点一次就使用", connecting: "连接中…", over: "结束了！", yourTurn: "轮到你了！", turnOf: "轮到 {0}", skip: "{0} 不在，跳过", pickPair: "选择和谁绑定",
    fxPair: "绑定：", fxWith: "和 {0}", fxWords: "禁词：", fxNo: "是不黑白", fxQ: "已读不回：", fxQme: "没人理你", fxQthem: "别回答", fxHands: "不许动手", fxHandsT: "直到下次轮到你", ended: "结束：{0}",
    kingAlso: "抽到 K 的人还会得到一张秘密牌，只有自己看得到。", giftTitle: "这张只给你", giftTap: "点一下，看你的秘密牌", giftThey: "{0} 还得到了一张秘密牌",
    haveK: "我才不要", haveJ: "你有一张 J", newNote: "新一局开始！", screenName: "公用屏幕", comma: "、",
  },
};

// ---------- the tea game: the same engine, nobody drinks. The loser gets a task and a burnt match ----------
Object.assign(TEXT.he, {
  title: "גפרורים", ringLabel: "טבעת הגפרורים", closedCard: "גפרור {0}", newNo: "לא, להמשיך",
  joinTip: "סאונד על חזק, והדף נשאר פתוח כל המשחק. טלפון נעול לא יצפצף. מי שמפסיד מקבל משימה וגפרור שרוף. הכי הרבה שרופים בסוף? קפה לכולם בבוקר.",
  newText: "אצל כולם: 52 הגפרורים חוזרים לטבעת, וכל ההצמדות, הקנסות והקלפים השמורים נמחקים. השולחן והשחקנים נשארים.",
  someone: "למי תיכבה האש?", drawnYou: "האש שלך כבתה.", drawn: "האש כבתה.", drink: "קנס!", drinkMany: "קנס לכולם!", aloneText: "צריך לפחות שניים בשביל שמישהו יפסיד.",
  left1: "נשאר גפרור אחד", left: "נשארו {0} גפרורים", empty: "כל הגפרורים נשרפו", pairText: "כשאחד מקבל קנס, גם השני מקבל.", kingDrink: "למי מעבירים את הקנס?",
  fxWords: "אסור להגיד:", fxHands: "לוחשים", fxHandsT: "עד התור הבא שלך",
  fineBtn: "קנס למישהו", fineQ: "מי הפסיד?", fineText: "המשחק ממציא את המשימה.", fine: "קנס", passed: "{0}: בדוק לא בא לי!", undo: "טעות, לבטל", coffee: "קפה לכולם בבוקר: {0}", start: "להתחיל, {0} שניות", timeUp: "נגמר הזמן!", burnt: "{0} גפרורים שרופים",
});
Object.assign(TEXT.zh, {
  title: "火柴", ringLabel: "火柴圈", closedCard: "火柴 {0}",
  joinTip: "把声音开大，整局都别关页面，也别锁屏，锁屏了就不会响。手机会突然一起响，最后一个关掉的人受罚。受罚的人要完成一个小任务，再得一根烧过的火柴。最后谁的最多，明早谁给大家做咖啡。",
  newText: "所有人的手机都会重置：52 根火柴放回圈里，绑定、惩罚和留着的牌全部清空。桌号和玩家不变。",
  someone: "谁的火会灭？", drawnYou: "你的火灭了。", drawn: "火灭了。", drink: "受罚！", drinkMany: "都要受罚！", alsoYou: "你也要受罚，你们绑定了", alsoMate: "{0} 也要受罚，你们绑定了", aloneText: "至少要两个人，才有输赢。",
  left1: "还剩 1 根火柴", left: "还剩 {0} 根火柴", empty: "火柴全烧完了", pairText: "一个人受罚，另一个也得受罚。", kingDrink: "把惩罚转给谁？",
  fxWords: "禁词：", fxHands: "只许小声说", fxHandsT: "直到下次轮到你",
  fineBtn: "罚一个人", fineQ: "谁输了？", fineText: "任务由游戏来定。", fine: "受罚", passed: "{0}：我才不要！", undo: "点错了，取消", coffee: "明早给大家做咖啡的是：{0}", start: "开始，{0} 秒", timeUp: "时间到！", burnt: "{0} 根烧过的火柴",
});
