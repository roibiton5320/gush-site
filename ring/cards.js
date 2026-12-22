// The 13 rules. Change a rule here and every card and the rules list follow.
const RULES = [
  { r: "A", he: "אס", name: "חוק אישי", text: "ממציאים חוק לשחקן אחד. למשל, אסור לו להגיד שמות.", pay: "עבר עליו? צ'ייסר, והחוק נגמר." },
  { r: "2", he: "שתיים", name: "הצמדה", text: "בוחרים מישהו ונצמדים אליו. כשאחד שותה, גם השני שותה.", pay: "נמשך עד השתיים הבא." },
  { r: "3", he: "שלוש", name: "דו קרב מבטים", text: "בוחרים שני שחקנים שמסתכלים זה לזה בעיניים. לכל השאר מותר להפריע.", pay: "הראשון שצוחק לוקח צ'ייסר." },
  { r: "4", he: "ארבע", name: "כן לא שחור לבן", text: "מעכשיו אסור להגיד אף אחת מארבע המילים.", pay: "הראשון שאומר לוקח צ'ייסר." },
  { r: "5", he: "חמש", name: "חמש אצבעות", text: "סופרים עד שלוש, וכל אחד מרים בין אצבע אחת לחמש.", pay: "הרמתם כמו מי ששלף? שותים." },
  { r: "6", he: "שש", name: "כולם שותים", text: "אין משחק, אין חוקים, אין לאן לברוח.", pay: "צ'ייסר לכל השולחן." },
  { r: "7", he: "שבע", name: "שבע בום", text: "סופרים בסבב. כל מספר שיש בו שבע או שמתחלק בשבע, אומרים בום.", pay: "מי שטועה לוקח צ'ייסר." },
  { r: "8", he: "שמונה", name: "קטגוריה", text: "מי ששלף בוחר קטגוריה, למשל כלי מטבח. עושים סבב מהיר.", pay: "נתקעתם או חזרתם על משהו? צ'ייסר." },
  { r: "9", he: "תשע", name: "תשע ספונטני", text: "סופרים ביחד עד תשע, כל אחד מספר אחד, בלי סדר ובלי לתאם.", pay: "דיברתם ביחד? שותים, ומתחילים מאחת." },
  { r: "10", he: "עשר", name: "הפצצה", text: "זורקים חפץ רך מאחד לשני, וסופרים ביחד בקול מעשר עד אפס.", pay: "מי שמחזיק בו באפס לוקח צ'ייסר." },
  { r: "J", he: "נסיך", name: "האגודל", text: "שומרים את הקלף. מתי שרוצים, שמים בשקט אגודל על הראש.", pay: "האחרון ששם לב שותה." },
  { r: "Q", he: "מלכה", name: "החרם", text: "אסור לענות לשאלות של מי ששלף. גם \"מה?\" והנהון נחשבים תשובה.", pay: "הראשון שעונה לוקח צ'ייסר, והחרם נגמר." },
  { r: "K", he: "מלך", name: "בדוק לא בא לי", text: "שומרים את הקלף. נפל עליכם צ'ייסר, הצמדה או חוק? אומרים את המשפט ומעבירים למי שבא לכם.", pay: "עובד פעם אחת." },
];

// One small flat picture per rule. r = red, y = yellow, k = ink, w = cream.
const glass = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="w" d="M-15-22h30l-5 44h-20z"/><path class="y" d="M-13-6h26l-3 26h-20z"/><path class="ln" d="M-15-22h30l-5 44h-20z"/></g>`;
const ART = {
  A: `<g transform="rotate(-32 60 60)"><rect class="k" x="55" y="50" width="10" height="62" rx="5"/><rect class="r" x="26" y="22" width="68" height="34" rx="5"/><rect class="y" x="20" y="18" width="12" height="42" rx="4"/><rect class="y" x="88" y="18" width="12" height="42" rx="4"/></g><rect class="k" x="12" y="98" width="52" height="10" rx="5"/>`,
  2: `${glass(28, 52, 1.25)}${glass(92, 52, 1.25)}<g class="ch"><ellipse cx="42" cy="92" rx="12" ry="8"/><ellipse cx="60" cy="97" rx="12" ry="8"/><ellipse cx="78" cy="92" rx="12" ry="8"/></g>`,
  3: `<g><circle class="w" cx="32" cy="60" r="27"/><circle class="ln" cx="32" cy="60" r="27"/><circle class="r" cx="43" cy="60" r="14"/><circle class="k" cx="47" cy="60" r="7"/><circle class="w" cx="88" cy="60" r="27"/><circle class="ln" cx="88" cy="60" r="27"/><circle class="r" cx="77" cy="60" r="14"/><circle class="k" cx="73" cy="60" r="7"/><path class="ln" d="M10 26l34 10M110 26L76 36" style="stroke-width:7"/></g>`,
  4: `<rect class="k" x="10" y="16" width="46" height="38" rx="8"/><rect class="w" x="64" y="16" width="46" height="38" rx="8"/><rect class="ln" x="64" y="16" width="46" height="38" rx="8"/><rect class="y" x="10" y="62" width="46" height="38" rx="8"/><rect class="r" x="64" y="62" width="46" height="38" rx="8"/><path class="ln" d="M22 81l9 9 14-18" style="stroke-width:6"/><path d="M77 71l20 20M97 71l-20 20" fill="none" stroke="#fff3dc" stroke-width="6" stroke-linecap="round"/>`,
  5: `<g class="y"><rect x="24" y="30" width="15" height="54" rx="7.5"/><rect x="42" y="14" width="15" height="66" rx="7.5"/><rect x="60" y="10" width="15" height="66" rx="7.5"/><rect x="78" y="20" width="15" height="60" rx="7.5"/><rect x="24" y="58" width="69" height="52" rx="22"/><rect x="88" y="52" width="16" height="46" rx="8" transform="rotate(34 96 80)"/></g>`,
  6: `${glass(24, 66, 1.1)}${glass(96, 66, 1.1)}${glass(60, 60, 1.7)}<path class="ln" d="M60 4v12M34 10l6 10M86 10l-6 10" style="stroke-width:5"/>`,
  7: `<path class="r" d="M60 4l11 21 21-13-2 25 25-1-14 21 16 18-24 5 7 24-23-9-9 23-14-20-20 15 1-25-25 2 14-20L6 52l24-6-9-23 24 8z"/><text x="60" y="74" class="boom">בום</text>`,
  8: `<rect class="r" x="24" y="48" width="72" height="50" rx="10"/><rect class="k" x="18" y="40" width="84" height="12" rx="6"/><rect class="y" x="52" y="26" width="16" height="12" rx="6"/><rect class="k" x="4" y="60" width="22" height="9" rx="4.5"/><rect class="k" x="94" y="60" width="22" height="9" rx="4.5"/><path class="ln" d="M36 20c-6-6 6-8 0-16M84 20c-6-6 6-8 0-16" style="stroke-width:4"/>`,
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const x = 24 + (i % 3) * 36, y = 24 + ((i / 3) | 0) * 36, hot = i === 4 || i === 5; return `<circle class="${hot ? "r" : "y"}" cx="${x}" cy="${y}" r="15"/><circle class="k" cx="${x - 5}" cy="${y - 4}" r="2.2"/><circle class="k" cx="${x + 5}" cy="${y - 4}" r="2.2"/>${hot ? `<circle class="k" cx="${x}" cy="${y + 5}" r="4.5"/>` : `<path class="ln" d="M${x - 5} ${y + 5}h10" style="stroke-width:2.5"/>`}`; }).join(""),
  10: `<circle class="k" cx="54" cy="72" r="38"/><rect class="k" x="70" y="28" width="20" height="18" rx="4" transform="rotate(38 80 37)"/><path class="ln" d="M86 30c6-14 14-4 20-14" style="stroke-width:5"/><path class="y" d="M106 2l4 9 9-3-4 9 5 7-10-1-5 8-3-9-9-2 8-6z"/><path d="M30 66c2-12 10-18 20-19" fill="none" stroke="#fff3dc" stroke-width="6" stroke-linecap="round"/>`,
  J: `<circle class="y" cx="60" cy="76" r="38"/><circle class="k" cx="47" cy="78" r="4.5"/><circle class="k" cx="73" cy="78" r="4.5"/><path class="ln" d="M50 95c7 5 14 5 20-1" style="stroke-width:4"/><rect class="r" x="51" y="22" width="18" height="38" rx="9"/><rect class="r" x="51" y="6" width="46" height="30" rx="12"/><path d="M80 14v14M89 15v12" stroke="#fff3dc" stroke-width="3" stroke-linecap="round"/>`,
  Q: `<circle class="y" cx="60" cy="74" r="36"/><path class="r" d="M24 48L18 12l22 16L60 4l20 24 22-16-6 36z"/><circle class="k" cx="46" cy="70" r="4.5"/><circle class="k" cx="74" cy="70" r="4.5"/><path class="ln" d="M42 90h36" style="stroke-width:4"/><path class="ln" d="M47 85v10M56 85v10M65 85v10M74 85v10" style="stroke-width:3"/>`,
  K: `<path class="r" d="M60 84C50 60 34 44 12 50c-4-24 34-32 48 0z"/><path class="k" d="M60 84c10-24 26-40 48-34 4-24-34-32-48 0z"/><path class="y" d="M36 84C38 54 48 32 60 10c12 22 22 44 24 74z"/><rect class="k" x="24" y="80" width="72" height="18" rx="9"/><circle class="y" cx="12" cy="54" r="8"/><circle class="r" cx="108" cy="54" r="8"/><circle class="r" cx="60" cy="11" r="8"/>`,
};
const SUITS = [
  ["r", "M12 21C5 15 2 11.500 2 7.500 2 4.500 4.300 2.500 7 2.500c2 0 3.900 1.100 5 3 1.100-1.900 3-3 5-3 2.700 0 5 2 5 5 0 4-3 7.500-10 13.500z"],
  ["k", "M12 2C18 8 21 11 21 14.500c0 2.500-1.800 4-4 4-1.500 0-2.800-.6-3.600-1.700.2 2 .9 3.700 2.100 5.200h-7c1.200-1.500 1.900-3.200 2.100-5.200-.8 1.100-2.100 1.700-3.600 1.700-2.200 0-4-1.500-4-4C3 11 6 8 12 2z"],
  ["r", "M12 1.500L20 12l-8 10.500L4 12z"],
  ["k", "M12 2a4.600 4.600 0 0 1 4.200 6.500A4.600 4.600 0 1 1 13.300 16c.2 2.300.9 4.200 2.200 6h-7c1.300-1.800 2-3.700 2.200-6a4.600 4.600 0 1 1-2.900-7.500A4.600 4.600 0 0 1 12 2z"],
];
const suitSvg = (s) => `<svg viewBox="0 0 24 24" class="suit" aria-hidden="true"><path class="${SUITS[s][0]}" d="${SUITS[s][1]}"/></svg>`;
const artSvg = (r) => `<svg viewBox="0 0 120 120" class="art" aria-hidden="true">${ART[r]}</svg>`;
