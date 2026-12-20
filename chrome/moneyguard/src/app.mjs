import { analyze } from "./engine.mjs";
import { inspectCSV, suggestMapping, normalizeTable, approvedTransactions, summarizeCategories } from "./importer.mjs";
export function startMoneyGuard(onStatement){
const $=id=>document.getElementById(id);
const fields=["date","merchant","amount","debit","credit","currency"], PAGE_SIZE=30;
let source=null,table=null,draft=null,report=null,excluded=new Set(),selected=new Set(),generation=0,page=0;
const money=cents=>new Intl.NumberFormat(undefined,{style:"currency",currency:$("currency").value||"EUR"}).format(cents/100);
const cell=(tr,v)=>{const td=document.createElement("td");td.textContent=v;tr.append(td);return td;};
const row=(body,values)=>{const tr=document.createElement("tr");values.forEach(v=>cell(tr,v));body.append(tr);return tr;};
function empty(body,message,columns){row(body,[message]).firstChild.colSpan=columns;}
function clearResults(){
  onStatement(null,"");
  report=null;selected.clear();$("results").hidden=true;
  for(const id of ["expenses","income","count","savings"])$(id).textContent="—";
  $("period").textContent="";
  for(const id of ["categories","unusual","recurring"])$(id).replaceChildren();
}
function clearDraft(){
  clearResults();draft=null;excluded.clear();page=0;
  $("review-panel").hidden=true;$("preview-rows").replaceChildren();$("errors").replaceChildren();
  for(const id of ["quality","review-count","page-info"])$(id).textContent="";
  $("analyze").disabled=true;
}
function resetSettings(){
  for(const id of ["currency","dateFormat","decimal","sign"])$(id).value="";
  $("mode").value="signed";for(const f of fields)$("map-"+f).replaceChildren();
  $("duplicates-only").checked=false;displayMode();
}
function clear(status="No data loaded."){
  generation++;source=null;table=null;clearDraft();resetSettings();
  $("file").value="";$("delimiter").value="auto";$("mapping-panel").hidden=true;$("status").textContent=status;
}
function displayMode(){
  const split=$("mode").value==="split";
  $("amount-label").hidden=split;$("sign-label").hidden=split;$("debit-label").hidden=!split;$("credit-label").hidden=!split;
}
function option(value,text){const el=document.createElement("option");el.value=value;el.textContent=text;return el;}
function inspect(){
  clearDraft();resetSettings();table=null;$("mapping-panel").hidden=true;if(source===null)return;
  try{
    const d=$("delimiter").value;table=inspectCSV(source,d==="tab"?"\t":d);
    const suggested=suggestMapping(table.headers);
    for(const f of fields){const control=$("map-"+f);control.append(option(-1,f==="currency"?"Not mapped":"Select column…"));table.headers.forEach((h,i)=>control.append(option(i,(i+1)+": "+h)));control.value=String(suggested[f]);}
    $("mode").value=suggested.amount<0&&suggested.debit>=0&&suggested.credit>=0?"split":"signed";displayMode();$("mapping-panel").hidden=false;
    const label=table.delimiter==="\t"?"tab":table.delimiter===";"?"semicolon":"comma";
    $("status").textContent=table.rows.length+" transaction records · "+table.headers.length+" columns · "+label+" delimiter. Confirm mapping below.";
  }catch(e){$("status").textContent="Cannot inspect statement: "+e.message;}
}
function settings(){return {mapping:Object.fromEntries(fields.map(f=>[f,Number($("map-"+f).value)])),mode:$("mode").value,currency:$("currency").value,dateFormat:$("dateFormat").value,decimal:$("decimal").value,sign:$("sign").value};}
function syncReview(){
  const valid=draft.transactions.length,remaining=valid-excluded.size;
  $("quality").textContent=draft.total+" records · "+valid+" valid · "+draft.errorCount+" invalid · "+draft.duplicates+" possible duplicate copies · "+excluded.size+" excluded."+(draft.errorCount?" Fix the file or mapping before analysis.":"");
  $("analyze").disabled=!!draft.errorCount||remaining===0;$("review-count").textContent=remaining+" included in analysis";
}
function renderReview(){
  if(!draft)return;
  const filtered=$("duplicates-only").checked?draft.transactions.filter(t=>t.duplicateOf!==null):draft.transactions,last=Math.max(0,Math.ceil(filtered.length/PAGE_SIZE)-1);
  page=Math.min(page,last);const body=$("preview-rows");body.replaceChildren();
  filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).forEach(t=>{
    const tr=row(body,[t.row,t.date,t.merchant,money(t.cents),t.category]);
    if(t.duplicateOf===null){cell(tr,"—");return;}
    const td=cell(tr,""),label=document.createElement("label"),cb=document.createElement("input");label.className="inline";cb.type="checkbox";cb.checked=excluded.has(t.row);
    cb.setAttribute("aria-label","Exclude possible duplicate record "+t.row);
    cb.addEventListener("change",()=>{if(cb.checked)excluded.add(t.row);else excluded.delete(t.row);clearResults();syncReview();});
    label.append(cb,document.createTextNode("Exclude copy of "+t.duplicateOf));td.append(label);
  });
  if(!filtered.length)empty(body,"No records to show.",6);
  $("prev").disabled=page===0;$("next").disabled=page===last;$("page-info").textContent="Page "+(page+1)+" of "+(last+1);syncReview();
}
function preview(){
  clearDraft();if(!table)return;
  try{
    draft=normalizeTable(table,settings());$("review-panel").hidden=false;$("duplicates-only").checked=false;
    draft.errors.forEach(e=>{const li=document.createElement("li");li.textContent="Record "+e.row+": "+e.message;$("errors").append(li);});
    if(draft.errorCount>draft.errors.length){const li=document.createElement("li");li.textContent="Additional invalid records: "+(draft.errorCount-draft.errors.length);$("errors").append(li);}
    $("status").textContent="Validation complete. Check the preview below.";renderReview();
  }catch(e){$("status").textContent="Cannot validate statement: "+e.message;}
}
function renderResults(){
  const {transactions,analysis}=report,dates=transactions.map(t=>t.date).sort();
  $("period").textContent=dates[0]+" to "+dates.at(-1)+" · "+transactions.length+" included records · "+analysis.duplicates+" possible duplicate copies retained";
  for(const [id,value] of [["expenses",money(analysis.expenses)],["income",money(analysis.income)],["count",analysis.recurring.length],["savings",money(0)]])$(id).textContent=value;
  const cat=$("categories"),unusual=$("unusual"),recurring=$("recurring");for(const body of [cat,unusual,recurring])body.replaceChildren();
  for(const c of summarizeCategories(transactions))row(cat,[c.category,money(c.cents),(100*c.cents/analysis.expenses).toFixed(1)+"%"]);
  for(const r of analysis.unusual)row(unusual,[r.merchant,r.date,money(r.baseline),money(r.latest)]);
  analysis.recurring.forEach((r,i)=>{
    const tr=document.createElement("tr"),cb=document.createElement("input");cb.type="checkbox";cb.setAttribute("aria-label","Review "+r.merchant);
    cb.addEventListener("change",()=>{if(cb.checked)selected.add(i);else selected.delete(i);$("savings").textContent=money(analysis.recurring.reduce((s,x,j)=>s+(selected.has(j)?x.annual:0),0));});
    cell(tr,"").append(cb);[r.merchant,r.cadence+" ("+r.count+")",money(r.typical),r.next+(r.overdue?" · past estimate":""),money(r.annual)].forEach(v=>cell(tr,v));recurring.append(tr);
  });
  if(!cat.children.length)empty(cat,"No debit records.",3);if(!unusual.children.length)empty(unusual,"No matching high-charge patterns.",4);if(!recurring.children.length)empty(recurring,"No matching recurring patterns.",6);
  onStatement(transactions,$("currency").value);
  $("results").hidden=false;
}
$("file").addEventListener("change",async()=>{
  const f=$("file").files[0];if(!f)return;const chosenDelimiter=$("delimiter").value;
  clear("Reading file…");$("delimiter").value=chosenDelimiter;const id=generation;
  if(f.size>2_000_000){clear("File exceeds 2 MB.");return;}
  try{const data=new TextDecoder("utf-8",{fatal:true}).decode(await f.arrayBuffer());if(id!==generation)return;source=data;inspect();}
  catch{if(id===generation)clear("Could not read UTF-8 statement. Export it as UTF-8 CSV.");}
});
$("delimiter").addEventListener("change",inspect);
for(const id of ["currency","dateFormat","decimal","mode","sign",...fields.map(f=>"map-"+f)])$(id).addEventListener("change",()=>{clearDraft();displayMode();$("status").textContent="Settings changed. Validate and preview again.";});
$("demo").addEventListener("click",()=>{
  clear();
  source="Buchungstag;Empfänger;Betrag;Währung\n31.01.2026;Cloudnest;-20,00;EUR\n28.02.2026;Cloudnest;-20,00;EUR\n31.03.2026;Cloudnest;-20,00;EUR\n30.04.2026;Cloudnest;-30,00;EUR\n05.01.2026;Soundline;-11,99;EUR\n05.02.2026;Soundline;-11,99;EUR\n05.03.2026;Soundline;-11,99;EUR\n02.04.2026;Demo salary;2500,00;EUR\n02.04.2026;Demo Lidl;-34,15;EUR\n02.04.2026;Demo Lidl;-34,15;EUR";
  inspect();$("currency").value="EUR";$("dateFormat").value="DMY";$("decimal").value=",";$("sign").value="negative";preview();
});
$("preview").addEventListener("click",preview);$("clear").addEventListener("click",()=>clear());
$("duplicates-only").addEventListener("change",()=>{page=0;renderReview();});
$("prev").addEventListener("click",()=>{page--;renderReview();});$("next").addEventListener("click",()=>{page++;renderReview();});
$("analyze").addEventListener("click",()=>{clearResults();try{const transactions=approvedTransactions(draft,excluded);report={transactions,analysis:analyze(transactions,Math.floor(Date.now()/86400000))};renderResults();$("status").textContent="Analysis complete. Review your results below.";}catch(e){$("quality").textContent=e.message;}});
clear();
}
