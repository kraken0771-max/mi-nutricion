(() => {
"use strict";
const KEY="miNutricionData_v2";
const $=id=>document.getElementById(id);
const today=()=>new Date().toLocaleDateString("en-CA");
const isoDate=d=>new Date(d+"T12:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"short"});
const emptyData=()=>({version:2,profile:{name:"",age:"",sex:"",height:"",weight:"",activity:"1.2",exercise:"0",goal:"wellbeing",calories:""},library:(window.SEED_FOODS||[]).map((f,i)=>({...f,id:"seed-"+i,custom:false})),diary:{},weights:[]});
let data;
try{data=JSON.parse(localStorage.getItem(KEY))||emptyData()}catch{data=emptyData()}
if(!Array.isArray(data.library)||!data.library.length)data.library=emptyData().library;
if(!data.diary)data.diary={}; if(!data.profile)data.profile=emptyData().profile;if(!Array.isArray(data.weights))data.weights=[];
let selectedFood=null, searchTimer=null, externalPage=1, externalQuery="", externalResults=[];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>v===""||v===null||v===undefined?null:Number(v);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(data))}catch(e){toast("No se pudo guardar. Exporta una copia y libera espacio.");}};
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2300)}
function todayEntries(){return data.diary[today()]||[]}
function totals(){return todayEntries().reduce((a,f)=>{a.kcal+=(Number(f.kcal)||0);for(const k of ["protein","carbs","fat","fiber"])if(f[k]!==null&&f[k]!==undefined)a[k]+=Number(f[k])||0;return a},{kcal:0,protein:0,carbs:0,fat:0,fiber:0})}
function estimateCalories(){const p=data.profile,age=num(p.age),h=num(p.height),w=num(p.weight);if(!age||!h||!w||!p.sex)return null;const bmr=10*w+6.25*h-5*age+(p.sex==="male"?5:-161);let t=bmr*(Number(p.activity)||1.2);if(p.goal==="lose")t*=.85;else if(p.goal==="gain")t*=1.08;return Math.round(t/50)*50}
function target(){return num(data.profile.calories)||estimateCalories()}
function macroTargets(){const c=target();if(!c)return {};return {protein:Math.round((c*.25)/4),carbs:Math.round((c*.45)/4),fat:Math.round((c*.30)/9),fiber:25}}
function renderToday(){
 const t=totals(),goal=target(),mt=macroTargets();$("caloriesNow").textContent=Math.round(t.kcal);$("caloriesLeft").textContent=goal?Math.round(goal-t.kcal):"—";
 $("calorieBar").style.width=goal?Math.min(100,t.kcal/goal*100)+"%":"0%";
 $("goalTitle").textContent=({lose:"Perder grasa",gain:"Ganar músculo",maintain:"Recomposición / mantener",wellbeing:"Sentirme mejor"})[data.profile.goal]||"Sentirme mejor";
 [["protein","Proteína"],["carbs","Carbohidratos"],["fat","Grasas"],["fiber","Fibra"]].forEach(([k])=>{$(k+"Now").textContent=t[k]?"≈ "+Math.round(t[k])+" g": "—";$(k+"Bar").style.width=mt[k]&&t[k]?Math.min(100,t[k]/mt[k]*100)+"%":"0%"});
 const list=$("diaryList"),entries=todayEntries();list.innerHTML=entries.length?entries.map((f,i)=>`<div class="diary-row"><div class="food-emoji">${esc(f.emoji||"🍽️")}</div><div class="food-info"><b>${esc(f.name)}</b><small>${esc(f.serving||"1 ración")}</small></div><div class="food-kcal">${Math.round(f.kcal||0)}<small>kcal</small></div><button class="remove" data-remove="${i}" aria-label="Eliminar">×</button></div>`).join(""):`<div class="empty">Todavía no has añadido alimentos.<br>Empieza con el botón «Añadir».</div>`;
 const last=data.weights.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];$("lastWeight").textContent=last?last.kg.toLocaleString("es-ES")+" kg":"—";$("weightDate").textContent=last?"Registrado el "+isoDate(last.date):"Registra tu peso para empezar";
}
function foodRow(f,opts={}){return `<div class="food-row"><div class="food-emoji">${esc(f.emoji||"🍽️")}</div><div class="food-info"><b>${esc(f.name)}</b><small>${esc(f.serving||"Porción variable")}${f.source==="Open Food Facts"?' · <span class="source-tag">Base de productos</span>':""}</small></div><div class="food-kcal">${f.kcal===null||f.kcal===undefined?"—":Math.round(f.kcal)}<small>kcal</small></div>${opts.library?`<span title="Guardado en biblioteca" style="color:var(--lime)">✓</span>`:""}<button class="add-mini" data-addid="${esc(f.id)}" aria-label="Añadir ${esc(f.name)}">+</button></div>`}
function renderLibrary(q=""){const list=$("libraryList");const items=data.library.filter(f=>f.name.toLowerCase().includes(q.toLowerCase()));list.innerHTML=items.length?items.map(f=>foodRow(f,{library:true})).join(""):`<div class="empty">No hay alimentos con ese nombre.</div>`}
function renderProgress(){
 const w=data.weights.slice().sort((a,b)=>a.date.localeCompare(b.date));$("weightCount").textContent=w.length+" registros";
 const chart=$("weightChart");if(!w.length)chart.innerHTML='<div class="empty" style="width:100%">Cuando registres tu peso, verás aquí tu evolución.</div>';else{const vals=w.slice(-12),min=Math.min(...vals.map(x=>x.kg)),max=Math.max(...vals.map(x=>x.kg));chart.innerHTML=vals.map(x=>{const h=max===min?55:25+(x.kg-min)/(max-min)*65;return `<div class="weight-bar" style="height:${h}%"><span>${x.kg.toLocaleString("es-ES")}</span></div>`}).join("")}
 $("weightHistory").innerHTML=w.slice().reverse().slice(0,12).map(x=>`<div class="food-row"><div class="food-info"><b>${isoDate(x.date)}</b></div><div class="food-kcal">${x.kg.toLocaleString("es-ES")} kg</div></div>`).join("");
 $("progressGoal").textContent=$("goalTitle").textContent;
}
function fillProfile(){const p=data.profile;["Name","Age","Sex","Height","Weight","Activity","Exercise","Calories"].forEach(k=>{const id="profile"+k;if($(id))$(id).value=p[k.toLowerCase()]??""});const r=document.querySelector(`input[name="goal"][value="${p.goal||"wellbeing"}"]`);if(r)r.checked=true}
function showPage(name){document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+name));document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===name));if(name==="progreso")renderProgress();if(name==="ajustes")fillProfile();window.scrollTo(0,0)}
document.addEventListener("click",e=>{const go=e.target.closest("[data-go]");if(go)showPage(go.dataset.go);const nav=e.target.closest("[data-page]");if(nav)showPage(nav.dataset.page);const add=e.target.closest("[data-addid]");if(add){const f=data.library.find(x=>x.id===add.dataset.addid);if(f)openPortion(f)}const rem=e.target.closest("[data-remove]");if(rem){const entries=todayEntries();entries.splice(Number(rem.dataset.remove),1);save();renderToday();toast("Alimento eliminado del diario")}});

function openPortion(f){selectedFood=f;$("portionTitle").textContent=f.name;$("portionServing").value=f.serving||"1 ración";$("portionKcal").value=f.kcal??"";["Protein","Carbs","Fat","Fiber"].forEach(k=>$("portion"+k).value=f[k.toLowerCase()]??"");$("portionDialog").showModal()}
$("portionForm").addEventListener("submit",e=>{if(e.submitter?.id!=="confirmPortion")return;e.preventDefault();if(!selectedFood)return;const item={...selectedFood,serving:$("portionServing").value||"1 ración",kcal:num($("portionKcal").value)||0};["protein","carbs","fat","fiber"].forEach(k=>item[k]=num($("portion"+k.charAt(0).toUpperCase()+k.slice(1)).value));if(!data.diary[today()])data.diary[today()]=[];data.diary[today()].push(item);save();$("portionDialog").close();renderToday();toast("Añadido a tu día 💚")});
document.querySelectorAll("[data-addtab]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-addtab]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".add-pane").forEach(x=>x.classList.toggle("active",x.id==="add-"+b.dataset.addtab));if(b.dataset.addtab==="biblioteca")renderLibrary()}));
$("librarySearch").addEventListener("input",e=>renderLibrary(e.target.value));
$("foodSearch").addEventListener("input",e=>{clearTimeout(searchTimer);const q=e.target.value.trim();if(!q){$("searchResults").innerHTML="";return}searchTimer=setTimeout(()=>searchFoods(q,1),450)});
$("clearSearch").addEventListener("click",()=>{$("foodSearch").value="";$("searchResults").innerHTML="";$("foodSearch").focus()});
async function searchFoods(q,page=1){
 externalQuery=q;externalPage=page;if(page===1)externalResults=[];
 const local=data.library.filter(f=>f.name.toLowerCase().includes(q.toLowerCase())).slice(0,12);
 if(page===1)$("searchResults").innerHTML=local.length?local.map(f=>foodRow(f,{library:true})).join(""):'<div class="empty">Buscando en productos...</div>';
 try{
  const url=`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&page=${page}&fields=code,product_name,brands,nutriments,quantity`;
  const r=await fetch(url,{headers:{"Accept":"application/json"}});if(!r.ok)throw Error("HTTP "+r.status);const j=await r.json();
  const mapped=(j.products||[]).filter(p=>p.product_name&&p.nutriments).map(p=>{const n=p.nutriments;const kcal=num(n["energy-kcal_100g"]??n["energy-kcal_value"]??(n["energy_100g"]?n["energy_100g"]/4.184:null));return {id:"off-"+(p.code||Math.random()),emoji:"🥗",name:[p.product_name,p.brands].filter(Boolean).join(" · "),serving:"100 g",kcal:kcal===null?null:Math.round(kcal),protein:num(n.proteins_100g),carbs:num(n.carbohydrates_100g),fat:num(n.fat_100g),fiber:num(n.fiber_100g),source:"Open Food Facts",code:p.code}}).filter(x=>x.kcal!==null);
  externalResults=page===1?mapped:externalResults.concat(mapped);
  const merged=[...local,...externalResults.filter(x=>!local.some(l=>l.name.toLowerCase()===x.name.toLowerCase()))];
  $("searchResults").innerHTML=merged.length?merged.map(f=>foodRow(f,{library:!!data.library.find(l=>l.id===f.id)})).join(""):`<div class="empty">No se han encontrado resultados para «${esc(q)}». Prueba otra forma de escribirlo o añádelo manualmente.</div>`;
  $("moreResults").classList.toggle("hidden",!j.products||j.products.length<20);
 }catch(err){$("moreResults").classList.add("hidden");if(!local.length)$("searchResults").innerHTML='<div class="empty">No hay conexión con la base de alimentos. Puedes probar más tarde o introducirlo manualmente.</div>';}
}
$("moreResults").addEventListener("click",()=>searchFoods(externalQuery,externalPage+1));
$("manualForm").addEventListener("submit",e=>{e.preventDefault();const f={id:"custom-"+Date.now(),emoji:"🍽️",name:$("manualName").value.trim(),serving:$("manualServing").value.trim()||"1 ración",kcal:Number($("manualKcal").value),protein:num($("manualProtein").value),carbs:num($("manualCarbs").value),fat:num($("manualFat").value),fiber:num($("manualFiber").value),source:"Introducido manualmente",custom:true};if($("manualSaveLibrary").checked&&!data.library.some(x=>x.name.toLowerCase()===f.name.toLowerCase()))data.library.unshift(f);if(!data.diary[today()])data.diary[today()]=[];data.diary[today()].push(f);save();e.target.reset();$("manualSaveLibrary").checked=true;renderToday();renderLibrary();toast("Alimento añadido a tu día"+(f.custom?" y biblioteca":""))});
$("weightForm").addEventListener("submit",e=>{e.preventDefault();const kg=Number($("weightInput").value);if(!kg||kg<20||kg>400)return toast("Revisa el peso introducido");data.weights=data.weights.filter(x=>x.date!==today());data.weights.push({date:today(),kg});data.profile.weight=String(kg);save();$("weightInput").value="";renderProgress();renderToday();toast("Peso guardado 💚")});
$("profileForm").addEventListener("submit",e=>{e.preventDefault();const p=data.profile;p.name=$("profileName").value.trim();p.age=$("profileAge").value;p.sex=$("profileSex").value;p.height=$("profileHeight").value;p.weight=$("profileWeight").value;p.activity=$("profileActivity").value;p.exercise=$("profileExercise").value;p.goal=document.querySelector('input[name="goal"]:checked')?.value||"wellbeing";p.calories=$("profileCalories").value;save();renderToday();renderProgress();toast("Perfil guardado 💚")});
$("exportBackup").addEventListener("click",()=>{const blob=new Blob([JSON.stringify({...data,exportedAt:new Date().toISOString()},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="mi-nutricion-copia-"+today()+".json";a.click();URL.revokeObjectURL(url);toast("Copia preparada para guardar en Archivos")});
$("importBackup").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const restored=JSON.parse(await file.text());if(!restored.profile||!restored.diary||!Array.isArray(restored.library)||!Array.isArray(restored.weights))throw Error("Formato no válido");if(!confirm("La restauración sustituirá los datos actuales de esta app. ¿Continuar?"))return;data=restored;save();renderToday();renderLibrary();fillProfile();renderProgress();toast("Copia restaurada")}catch{toast("No se pudo leer esa copia")};e.target.value=""});
const label=new Date().toLocaleDateString("es-ES",{weekday:"short",day:"numeric",month:"short"});$("todayLabel").textContent=label;
const hour=new Date().getHours();$("greeting").textContent=hour<12?"BUENOS DÍAS":hour<20?"BUENAS TARDES":"BUENAS NOCHES";
renderToday();renderLibrary();renderProgress();fillProfile();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
})();