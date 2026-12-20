const DAY=86400000;
export const CURRENCIES=["EUR","USD","GBP","PLN","AZN"];
export const DELIMITERS=[",",";","\t"];
export function readTable(input, delimiter) {
  if(typeof input!=="string"||new TextEncoder().encode(input).length>2_000_000)throw Error("CSV exceeds 2 MB.");
  if(!DELIMITERS.includes(delimiter))throw Error("Unsupported delimiter.");
  input=input.replace(/^\uFEFF/,"");
  const rows=[];let row=[],field="",quoted=false,closed=false;
  function cell(){row.push(field);field="";closed=false;if(row.length>100)throw Error("Maximum 100 columns.");}
  function line(){cell();if(row.some(v=>v.trim()))rows.push(row);row=[];if(rows.length>10001)throw Error("Maximum 10,000 transaction records.");}
  for(let i=0;i<input.length;i++){const c=input[i];
    if(quoted){if(c==='"'){if(input[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
    if(c===delimiter){cell();continue;}
    if(c==="\r"||c==="\n"){if(c==="\r"&&input[i+1]==="\n")i++;line();continue;}
    if(closed)throw Error("Unexpected text following a quoted field.");
    if(c==='"'){if(field)throw Error("Unexpected quote in an unquoted field.");quoted=true;}else field+=c;
  }
  if(quoted)throw Error("Unclosed quoted field.");if(field||row.length||closed)line();
  if(!rows.length)throw Error("CSV is empty.");
  const headers=rows.shift().map(x=>x.trim());
  if(headers.length<2||headers.some(x=>!x||x.length>200))throw Error("Expected multiple nonempty header names (max 200 characters).");
  return {headers,rows,delimiter};
}
export function inspectCSV(input,delimiter="auto"){
  if(delimiter!=="auto")return readTable(input,delimiter);
  const candidates=[];
  for(const sep of DELIMITERS){try{const t=readTable(input,sep);if(t.rows.every(r=>r.length===t.headers.length))candidates.push(t);}catch{}}
  if(candidates.length!==1)throw Error("Delimiter could not be determined uniquely. Select comma, semicolon or tab and inspect again.");
  return candidates[0];
}
const ALIASES={
  date:["date","booking date","transaction date","buchungstag","buchungsdatum","datum","data","data księgowania","data operacji"],
  merchant:["merchant","description","payee","name","verwendungszweck","empfänger","zahlungsempfänger","empfänger/auftraggeber","opis","odbiorca","nazwa kontrahenta"],
  amount:["amount","betrag","kwota","transaction amount"],debit:["debit","withdrawal","soll","obciążenie"],credit:["credit","deposit","haben","uznanie"],currency:["currency","währung","waluta","ccy"]
};
export function suggestMapping(headers){
  const values=headers.map(x=>x.trim().toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," "));
  return Object.fromEntries(Object.entries(ALIASES).map(([field,names])=>{const hits=values.map((v,i)=>names.includes(v)?i:-1).filter(i=>i>=0);return [field,hits.length===1?hits[0]:-1];}));
}
export function parseDate(value,format){
  const v=value.trim();let year,month,day;
  if(format==="ISO"){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);if(!m)throw Error("Date must use YYYY-MM-DD.");[,year,month,day]=m;}
  else if(format==="DMY"||format==="MDY"){const m=/^(\d{1,2})([./-])(\d{1,2})\2(\d{4})$/.exec(v);if(!m)throw Error("Date does not match the selected order.");year=m[4];[day,month]=format==="DMY"?[m[1],m[3]]:[m[3],m[1]];}
  else throw Error("Select a date format.");
  const date=year+"-"+month.padStart(2,"0")+"-"+day.padStart(2,"0"),time=Date.parse(date+"T00:00:00Z");
  if(+year<1900||+year>9998||!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date)throw Error("Invalid calendar date (supported years 1900–9998).");
  return {date,day:time/DAY};
}
export function parseAmount(value,decimal,allowEmpty=false){
  const v=value.trim();if(!v&&allowEmpty)return 0;
  if(decimal!=="."&&decimal!==",")throw Error("Select a decimal separator.");
  const pattern=decimal==="."?/^[+-]?\d{1,7}(?:\.\d{1,2})?$/:/^[+-]?\d{1,7}(?:,\d{1,2})?$/;
  if(!pattern.test(v))throw Error("Invalid amount. Use the selected decimal, no grouping, and at most two decimal places.");
  const sign=v.startsWith("-")?-1:1,[whole,fraction=""]=v.replace(/^[+-]/,"").split(decimal);
  return sign*(Number(whole)*100+Number(fraction.padEnd(2,"0")));
}
const RULES=[
 ["Utilities",/\b(electricity|gas bill|water bill|internet|strom|stadtwerke|süwag|suwag|telekom|vodafone)\b/i],
 ["Housing",/\b(rent|miete|kaltmiete|warmmiete|czynsz)\b/i],
 ["Groceries",/\b(aldi|lidl|rewe|edeka|kaufland|biedronka|grocery|groceries)\b/i],
 ["Entertainment",/\b(netflix|spotify|disney|streaming|cinema)\b/i],
 ["Transport",/\b(uber|shell|aral|tankstelle|deutsche bahn|train ticket|orlen|parking)\b/i],
 ["Insurance",/\b(insurance|versicherung|ubezpieczenie)\b/i],
 ["Dining",/\b(restaurant|cafe|café|mcdonald|lieferando|pizzeria)\b/i],
 ["Software",/\b(adobe|microsoft 365|github|cloud storage|software)\b/i]
];
export function suggestCategory(merchant,cents){return cents>0?"Credits":RULES.find(([,p])=>p.test(merchant))?.[0]??"Uncategorized";}
export function validateMapping(table, settings){
  const {mapping,mode,currency,dateFormat,decimal,sign}=settings;
  if(!CURRENCIES.includes(currency))throw Error("Select a supported currency.");
  if(!["ISO","DMY","MDY"].includes(dateFormat)||![".",","].includes(decimal))throw Error("Select date and amount formats.");
  if(!["signed","split"].includes(mode)||(mode==="signed"&&!["negative","positive"].includes(sign)))throw Error("Select an amount convention.");
  const fields=["date","merchant",...(mode==="signed"?["amount"]:["debit","credit"]),...(mapping.currency!==-1?["currency"]:[])], indexes=fields.map(k=>mapping[k]);
  if(indexes.some(i=>!Number.isInteger(i)||i<0||i>=table.headers.length)||new Set(indexes).size!==indexes.length)throw Error("Map every required field to a distinct column.");
}
export function normalizeTable(table,settings){
  validateMapping(table,settings);const {mapping:m,mode,currency,dateFormat,decimal,sign}=settings;
  const transactions=[],errors=[],seen=new Map();let errorCount=0,duplicates=0;
  table.rows.forEach((r,i)=>{
    const row=i+2;
    try{
      if(r.length!==table.headers.length)throw Error("Column count differs from header.");
      if(m.currency!==-1&&r[m.currency].trim().toUpperCase()!==currency)throw Error("Currency differs from the selected currency or is missing.");
      const date=parseDate(r[m.date],dateFormat),merchant=r[m.merchant].trim();
      if(!merchant||merchant.length>200)throw Error("Merchant must contain 1–200 characters.");
      let cents;
      if(mode==="signed")cents=parseAmount(r[m.amount],decimal)*(sign==="negative"?1:-1);
      else{const debit=parseAmount(r[m.debit],decimal,true),credit=parseAmount(r[m.credit],decimal,true);if(debit<0||credit<0||(debit>0&&credit>0))throw Error("Separate debit and credit require nonnegative magnitudes, only one nonzero.");cents=credit-debit;}
      if(!cents)throw Error("Zero-value transactions are not supported.");
      const key=JSON.stringify([date.date,merchant.toLowerCase().replace(/\s+/g," "),cents]),duplicateOf=seen.get(key)??null;
      if(duplicateOf!==null)duplicates++;else seen.set(key,row);
      transactions.push({...date,merchant,cents,row,duplicateOf,category:suggestCategory(merchant,cents)});
    }catch(e){errorCount++;if(errors.length<20)errors.push({row,message:e.message});}
  });
  return {transactions,errors,errorCount,duplicates,total:table.rows.length};
}
export function approvedTransactions(draft,excluded=new Set()){
  if(!draft||draft.errorCount||!draft.transactions.length)throw Error("Resolve all import errors and provide at least one valid transaction.");
  const rows=draft.transactions.filter(t=>!(t.duplicateOf!==null&&excluded.has(t.row)));
  if(!rows.length)throw Error("No transactions remain.");
  return rows;
}
export function summarizeCategories(transactions){
  const totals=new Map();for(const t of transactions)if(t.cents<0){const category=t.category??suggestCategory(t.merchant,t.cents);totals.set(category,(totals.get(category)??0)-t.cents);}
  return [...totals].map(([category,cents])=>({category,cents})).sort((a,b)=>b.cents-a.cents||a.category.localeCompare(b.category));
}
