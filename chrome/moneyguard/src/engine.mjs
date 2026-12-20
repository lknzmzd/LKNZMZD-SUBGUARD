export function parseCSV(input) {
  if(typeof input!=="string"||input.length>2_000_000) throw Error("CSV exceeds size limit");
  input=input.replace(/^\uFEFF/,"");
  const rows=[]; let row=[], field="", quoted=false, closed=false;
  const cell=()=>{row.push(field);field="";closed=false;};
  const line=()=>{cell();if(row.some(v=>v.trim()))rows.push(row);row=[];if(rows.length>10001)throw Error("Maximum 10,000 transactions");};
  for(let i=0;i<input.length;i++){const c=input[i];
    if(quoted){if(c==='"'){if(input[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
    if(c===","){cell();continue;}if(c==="\r"||c==="\n"){if(c==="\r"&&input[i+1]==="\n")i++;line();continue;}
    if(closed)throw Error("Unexpected text after quoted CSV field");
    if(c==='"'){if(field)throw Error("Unexpected quote in CSV");quoted=true;}else field+=c;
  }
  if(quoted)throw Error("Unclosed CSV quote");if(field||row.length||closed)line();
  if(!rows.length)throw Error("CSV is empty");
  const header=rows.shift().map(x=>x.trim().toLowerCase());
  if(header.length!==3||!["date","merchant","amount"].every(x=>header.includes(x)))throw Error("Expected date,merchant,amount columns");
  const [di,mi,ai]=["date","merchant","amount"].map(x=>header.indexOf(x));
  return rows.map((r,i)=>{
    const bad=()=>{throw Error("Invalid transaction at data row "+(i+1));};
    if(r.length!==3)bad();const date=r[di].trim(), merchant=r[mi].trim(), amount=r[ai].trim();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))bad();
    const day=Date.parse(date+"T00:00:00Z");
    if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==date||!merchant||merchant.length>200||!/^[+-]?\d{1,7}(?:\.\d{1,2})?$/.test(amount))bad();
    const sign=amount.startsWith("-")?-1:1, [whole,frac=""]=amount.replace(/^[+-]/,"").split(".");
    const cents=sign*(Number(whole)*100+Number(frac.padEnd(2,"0")));if(!cents)bad();
    return {date,day:day/86400000,merchant,cents};
  });
}

// Calendar-based UTC estimate; preserve stable day-of-month and month-end patterns.
export function estimateNextDay(days, cadence) {
  const last = days.at(-1);
  if (cadence === "Weekly") return last + 7;
  const dates = days.map(d => new Date(d * 86400000));
  const monthEnd = d => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 0)).getUTCDate();
  const endPattern = dates.every(d => d.getUTCDate() === monthEnd(d));
  const latest = dates.at(-1);
  const months = cadence === "Annual" ? 12 : 1;
  const target = new Date(Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth()+months, 1));
  const limit = monthEnd(target);
  const anchor = Math.max(...dates.map(d => d.getUTCDate()));
  const stable = dates.every(d => d.getUTCDate() === Math.min(anchor, monthEnd(d)));
  target.setUTCDate(endPattern ? limit : Math.min(stable ? anchor : latest.getUTCDate(), limit));
  return target.getTime()/86400000;
}

export function analyze(transactions,asOf) {
  const median=a=>{const s=[...a].sort((a,b)=>a-b),n=s.length;return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2;};
  const groups=new Map(), seen=new Set();let duplicates=0,expenses=0,income=0;
  for(const t of transactions){const k=t.merchant.toLowerCase().replace(/\s+/g," "), signature=JSON.stringify([t.date,k,t.cents]);if(seen.has(signature))duplicates++;seen.add(signature);
    if(t.cents>0){income+=t.cents;continue;}expenses-=t.cents;
    if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t);
  }
  const recurring=[], unusual=[];
  for(const ts of groups.values()){
    ts.sort((a,b)=>a.day-b.day);const last=ts.at(-1), merchant=last.merchant;
    const days=[...new Set(ts.map(t=>t.day))], gaps=days.slice(1).map((d,i)=>d-days[i]);
    if(gaps.length>=2&&days.length===ts.length){
      const monthIndexes=days.map(d=>{const dt=new Date(d*86400000);return dt.getUTCFullYear()*12+dt.getUTCMonth();});
      const cadence=[{name:"Weekly",days:7,tolerance:2,factor:52},{name:"Monthly",days:30,tolerance:4,factor:12,months:1},{name:"Annual",days:365,tolerance:10,factor:1,months:12}].find(c=>gaps.every((g,i)=>Math.abs(g-c.days)<=c.tolerance&&(!c.months||monthIndexes[i+1]-monthIndexes[i]===c.months)));
      if(cadence){const typical=Math.round(median(ts.map(t=>-t.cents))),next=estimateNextDay(days,cadence.name);
        recurring.push({merchant,cadence:cadence.name,typical,annual:typical*cadence.factor,count:ts.length,next:new Date(next*86400000).toISOString().slice(0,10),overdue:next<asOf});}
    }
    const prior=ts.slice(0,-1).filter(t=>t.day<last.day).map(t=>-t.cents);
    if(prior.length>=3&&ts.filter(t=>t.day===last.day).length===1){const baseline=Math.round(median(prior)),latest=-last.cents;if(latest>=baseline*1.25&&latest-baseline>=100)unusual.push({merchant,baseline,latest,date:last.date});}
  }
  recurring.sort((a,b)=>b.annual-a.annual);unusual.sort((a,b)=>(b.latest-b.baseline)-(a.latest-a.baseline));
  return {expenses,income,duplicates,recurring,unusual};
}
