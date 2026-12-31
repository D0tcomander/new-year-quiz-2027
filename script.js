"use strict";
const $ = s => document.querySelector(s);
const KEY = "erudity-2027-game-v2";
const SETTINGS_KEY = "erudity-2027-settings-v2";
const LETTERS = ["А","Б","В","Г"];
const stage = $("#stage");
const defaults = {music:false,fx:true,musicVolume:30,fxVolume:55,motion:true};
const empty = (count=2,names=[]) => ({mode:"count",count,players:names.slice(0,count),round:0,q:0,review:0,results:[],draft:[]});
function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
let settings={...defaults,...read(SETTINGS_KEY)},game=read(KEY);
const modes=["count","names","question","review","scores","summary","final"];
if(!game || !modes.includes(game.mode) || !Array.isArray(game.players) || !Array.isArray(game.results) || !Array.isArray(game.draft) || !Number.isInteger(game.round) || game.round<0 || game.round>4)game=null;
let home=true;
let lastAction=0;
let toastTimer;
function notify(msg){const el=$("#toast");el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3200);}
function store(){try{if(game)localStorage.setItem(KEY,JSON.stringify(game));else localStorage.removeItem(KEY);localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{notify("Браузер не разрешает сохранить прогресс. Не закрывайте страницу.");}}
function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function allow(){const now=performance.now();if(now-lastAction<280)return false;lastAction=now;return true;}
function transition(mode, cue="click"){game.mode=mode;home=false;store();render();soundEffect(cue);}
function panel(content,cls=""){stage.innerHTML='<section class="panel '+cls+'">'+content+'</section>';}
function bind(id,fn){const el=$(id);if(el)el.addEventListener("click",()=>{if(allow())fn();});}
function error(msg){const box=$("#error");if(box){box.textContent=msg;box.hidden=false;}}
function reset(keep){game=empty(keep?game.players.length:2,keep?game.players:[]);home=false;store();render();}
function ask(title,body,action,label="Да, продолжить"){const d=$("#confirm");$("#confirmTitle").textContent=title;$("#confirmText").textContent=body;$("#confirmAction").textContent=label;d.returnValue="";d.onclose=()=>{d.onclose=null;if(d.returnValue==="yes")action();};d.showModal();}
function newGame(keep=false){if(game)ask("Начать новую игру?","Все баллы и прогресс текущей игры будут сброшены.",()=>reset(keep),"Начать заново");else reset(false);}
function render(){document.body.classList.toggle("reduced",!settings.motion);$("#motion").setAttribute("aria-pressed",String(settings.motion));if(home || !game){welcome();return;}switch(game.mode){case "count":countScreen();break;case "names":namesScreen();break;case "question":questionScreen(false);break;case "review":questionScreen(true);break;case "scores":scoreScreen();break;case "summary":summaryScreen();break;case "final":finalScreen();break;}window.scrollTo({top:0,behavior:"instant"});}
function welcome(){
  const resume=game?'<button id="resume" class="btn green large">'+(game.mode==="final"?"Посмотреть итоги":"Продолжить игру")+' →</button><button id="new" class="btn plain">Начать новую игру</button>':'<button id="new" class="btn red large">Начать игру →</button>';
  panel('<div class="hero-copy"><div class="eyebrow">Праздничная битва умов</div><h1>Ну что,<span>эрудиты?</span></h1><h2>Большая новогодняя викторина</h2><div class="mini-stats"><span class="tag">30 вопросов</span><span class="tag">5 раундов</span><span class="tag">2–20 игроков</span></div><p>Собирайте компанию, приготовьте бумагу и ручки. Ответы проверим вместе после каждого раунда.</p><div class="actions">'+resume+'</div></div><div class="hero-art"><div class="emoji-art" aria-hidden="true">🎄<br>🎁 🍊 ⛄</div><img src="./assets/hero.webp" alt="Ёлка, подарки, снеговик и мандарины" onerror="this.remove()"><span class="hero-year">2027</span></div>',"hero");
  bind("#new",()=>newGame(false));bind("#resume",()=>{home=false;soundEffect("click");render();});
}
function countScreen(){
  panel('<div class="narrow center"><div class="eyebrow">Регистрация участников</div><h1 class="title">Сколько нас сегодня?</h1><p class="subtitle">От 2 до 20 участников</p><form id="countForm" novalidate><div class="count-box"><button type="button" id="minus" aria-label="Уменьшить количество">−</button><input id="count" aria-label="Количество игроков" type="number" min="2" max="20" inputmode="numeric" value="'+game.count+'"><button type="button" id="plus" aria-label="Увеличить количество">+</button></div><p class="error" id="error" hidden role="alert"></p><div class="actions"><button type="button" class="btn plain" id="back">Назад</button><button class="btn red" type="submit">Ввести имена →</button></div></form></div>');
  const inp=$("#count");
  function resize(v){if(Number.isInteger(v)&&v>=2&&v<=20){game.count=v;inp.value=v;store();}}
  bind("#minus",()=>resize(Math.max(2,(+inp.value||2)-1)));bind("#plus",()=>resize(Math.min(20,(+inp.value||2)+1)));
  inp.oninput=()=>{if(/^\d+$/.test(inp.value)&&+inp.value>=2&&+inp.value<=20){game.count=+inp.value;store();}};
  bind("#back",()=>{home=true;render();});
  $("#countForm").onsubmit=e=>{e.preventDefault();if(!allow())return;const n=+inp.value;if(!Number.isInteger(n)||n<2||n>20){error("Укажите целое число от 2 до 20.");return;}game.count=n;game.players=Array.from({length:n},(_,i)=>game.players[i]||"");transition("names");};
}
function namesScreen(){
  panel('<div class="narrow"><div class="eyebrow center">Регистрация участников</div><h1 class="title">Знакомимся с эрудитами</h1><p class="subtitle">Введите имя каждого игрока</p><form id="nameForm" novalidate><div class="fields">'+Array.from({length:game.count},(_,i)=>'<label class="name-field"><span class="field-num">'+(i+1)+'</span><input class="name-input" aria-label="Имя игрока '+(i+1)+'" maxlength="60" placeholder="Имя участника" autocomplete="off" value="'+esc(game.players[i])+'"></label>').join("")+'</div><p class="error" id="error" hidden role="alert"></p><div class="actions"><button type="button" class="btn plain" id="back">Изменить количество</button><button type="submit" class="btn red">Начать викторину →</button></div></form></div>');
  const fields=[...document.querySelectorAll(".name-input")];fields.forEach((f,i)=>f.oninput=()=>{game.players[i]=f.value;store();});
  bind("#back",()=>transition("count"));
  $("#nameForm").onsubmit=e=>{e.preventDefault();if(!allow())return;const names=fields.map(f=>f.value.trim());if(names.some(n=>!n)){error("Заполните все имена участников.");fields[names.findIndex(n=>!n)].focus();return;}if(new Set(names.map(n=>n.toLocaleLowerCase("ru"))).size!==names.length){error("Имена повторяются. Добавьте, например, первую букву фамилии.");return;}game.players=names;game.round=0;game.q=0;game.review=0;game.results=[];game.draft=[];transition("question","round");};
}
function round(){return ROUNDS[game.round];}
function roundHeader(r,idx,review){const n=r.questions.length;return '<div class="round-top"><span class="round-chip">'+(review?"ПРОВЕРКА":"РАУНД "+r.number+" / 5")+'</span><div class="round-title">'+esc(r.title)+'</div><div class="progress-wrap"><span>'+(review?"Ответ ":"Вопрос ")+(idx+1)+' из '+n+'</span><div class="progress" role="progressbar" aria-valuenow="'+(idx+1)+'" aria-valuemin="0" aria-valuemax="'+n+'"><span style="width:'+((idx+1)/n*100)+'%"></span></div></div></div>';}
function questionScreen(review){
  const r=round(),idx=review?game.review:game.q,q=r.questions[idx],last=idx===r.questions.length-1;
  const answers=q.options.map((o,i)=>'<div class="answer'+(review&&i===q.correct?" correct":"")+'"><span class="letter">'+LETTERS[i]+'</span><span>'+esc(o)+'</span>'+(review&&i===q.correct?'<span class="checkmark" aria-label="Правильный вариант">✓</span>':"")+'</div>').join("");
  const fact=review?'<div class="fact"><p class="answer-text">Правильный ответ: '+esc(q.answer)+'</p><strong>💡 '+(q.number===30?"Интересный факт / пояснение":"Интересный факт")+'</strong><p>'+esc(q.fact)+'</p></div>':"";
  panel(roundHeader(r,idx,review)+'<div class="question-head"><div class="question-num">Вопрос '+q.number+' / 30</div><span class="status-label">'+(review?"Правильный ответ":"Запишите ответ на бумаге")+'</span></div><h1 class="question'+(q.question.length>145?" long":"")+'">'+esc(q.question)+'</h1><div class="answers">'+answers+'</div>'+fact+'<div class="actions">'+(idx>0?'<button id="prev" class="btn plain">← '+(review?"Предыдущий ответ":"Предыдущий вопрос")+'</button>':"")+'<button id="next" class="btn '+(review?"green":"red")+' large">'+(review?(last?"Ввести баллы":"Следующий ответ"):(last?"Перейти к проверке":"Следующий вопрос"))+' →</button></div>',"question-panel");
  bind("#prev",()=>{if(review)game.review--;else game.q--;store();render();soundEffect("click");});
  bind("#next",()=>{if(!last){if(review)game.review++;else game.q++;store();render();soundEffect("next");}else if(review){if(!game.draft.length)game.draft=Array.from({length:game.players.length},(_,i)=>game.results[game.round]?.[i]?.toString()??"");transition("scores","round");}else{game.review=0;transition("review","round");}});
}
function scoreScreen(){
  const r=round(),max=r.questions.length;
  panel('<div class="eyebrow center">Раунд '+r.number+' · '+esc(r.title)+'</div><h1 class="title">Подводим итоги раунда</h1><p class="subtitle">Введите количество правильных ответов каждого игрока (от 0 до '+max+').</p><form id="scoreForm" novalidate><div class="score-list">'+game.players.map((name,i)=>'<label class="score-field"><span>'+esc(name)+'</span><input class="score-input" type="number" min="0" max="'+max+'" step="1" inputmode="numeric" aria-label="Баллы: '+esc(name)+'" placeholder="0" value="'+esc(game.draft[i]??"")+'"><span class="max">из '+max+'</span></label>').join("")+'</div><p class="error" id="error" hidden role="alert"></p><div class="actions"><button type="button" class="btn plain" id="back">← К проверке</button><button type="submit" class="btn red">Сохранить результаты →</button></div></form>');
  const inputs=[...document.querySelectorAll(".score-input")];
  inputs.forEach((f,i)=>f.oninput=()=>{game.draft[i]=f.value;store();});
  bind("#back",()=>{game.review=r.questions.length-1;transition("review");});
  $("#scoreForm").onsubmit=e=>{e.preventDefault();if(!allow())return;const vals=inputs.map(f=>f.value.trim()),bad=vals.findIndex(v=>!/^\d+$/.test(v)||+v>max);if(bad>=0){error("Для каждого игрока введите целое число от 0 до "+max+".");inputs[bad].focus();return;}
    // Сохраняем один массив на раунд, а не прибавляем баллы повторно.
    game.results[game.round]=vals.map(Number);game.draft=[];
    if(game.round===4){transition("final","win");celebrate(95);}else{transition("summary","round");celebrate(28);}
  };
}
function titleFor(n){if(n<=10)return "Новогодний турист";if(n<=17)return "Знаток мандаринов";if(n<=23)return "Эрудит праздничного стола";if(n<=27)return "Главный интеллектуал вечера";return "Новогодний гений";}
function standings(){
  const all=game.players.map((name,i)=>({name,i,rounds:ROUNDS.map((_,j)=>game.results[j]?.[i]??null)}));
  all.forEach(p=>p.total=p.rounds.reduce((sum,n)=>sum+(n??0),0));
  all.sort((a,b)=>b.total-a.total||a.i-b.i);all.forEach((p,i)=>p.place=i&&all[i-1].total===p.total?all[i-1].place:i+1);return all;
}
function table(final=false){
  return '<div class="table-wrap"><table class="results '+(final?"final":"")+'"><thead><tr><th>Место</th><th>Участник</th>'+(final?ROUNDS.map(r=>'<th>Раунд '+r.number+'</th>').join(""):'<th>За раунд</th>')+'<th>Всего</th>'+(final?'<th>Звание</th>':"")+'</tr></thead><tbody>'+standings().map(p=>'<tr><td>'+(p.place===1?"🏆 1":p.place)+'</td><td>'+esc(p.name)+'</td>'+(final?p.rounds.map(n=>'<td>'+n+'</td>').join(""):'<td>'+p.rounds[game.round]+' / '+round().questions.length+'</td>')+'<td class="total">'+p.total+'</td>'+(final?'<td>'+titleFor(p.total)+'</td>':"")+'</tr>').join("")+'</tbody></table></div>';
}
function editCurrent(){game.draft=game.results[game.round].map(String);transition("scores");}
function summaryScreen(){
  const r=round();panel('<div class="eyebrow center">Раунд '+r.number+' завершён</div><h1 class="title">Так держать! 🎉</h1><p class="subtitle">'+esc(r.title)+'</p>'+table()+'<div class="actions"><button class="btn plain" id="edit">Исправить баллы</button><button class="btn green large" id="nextRound">Начать следующий раунд →</button></div>');
  bind("#edit",editCurrent);bind("#nextRound",()=>{game.round++;game.q=0;game.review=0;game.draft=[];transition("question","round");});
}
function finalScreen(){
  const ranked=standings(),best=ranked[0].total,winners=ranked.filter(p=>p.total===best);
  panel('<div class="eyebrow center">Все 5 раундов завершены</div><h1 class="title">Вот это битва умов!</h1><div class="winner"><div class="trophy" aria-hidden="true">🏆</div><div class="eyebrow">'+(winners.length>1?"Совместные победители":"Победитель викторины")+'</div><h3>'+winners.map(p=>esc(p.name)).join(" · ")+'</h3><div class="points">'+best+' из 30 баллов</div><div class="rank-title">'+titleFor(best)+'</div></div><h2 class="title" style="font-size:30px">Итоговая таблица</h2>'+table(true)+'<div class="actions"><button class="btn plain" id="edit">Исправить баллы 5-го раунда</button><button class="btn red large" id="again">Сыграть ещё раз ↻</button></div><div id="repeat" hidden class="actions"><button class="btn green" id="same">С теми же участниками</button><button class="btn plain" id="different">Изменить список игроков</button></div>');
  bind("#edit",editCurrent);bind("#again",()=>{$("#repeat").hidden=false;$("#same").focus();});bind("#same",()=>newGame(true));bind("#different",()=>newGame(false));
}
function celebrate(n){if(!settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches)return;const colors=["#ffcb50","#1bc776","#fc405a","#fbfbfb","#55ccee"];for(let i=0;i<n;i++){const c=document.createElement("i");c.className="confetti";c.style.left=Math.random()*100+"vw";c.style.background=colors[i%colors.length];c.style.animationDelay=Math.random()*.9+"s";c.style.animationDuration=2.2+Math.random()*1.7+"s";document.body.append(c);setTimeout(()=>c.remove(),5000);}}
function decorate(){const snow=$("#snow"),garland=$(".garland");for(let i=0;i<32;i++){const f=document.createElement("span");f.className="flake";f.textContent=["❄","✦","·"][i%3];f.style.left=Math.random()*100+"%";f.style.fontSize=9+Math.random()*14+"px";f.style.animationDuration=10+Math.random()*17+"s";f.style.animationDelay=-Math.random()*26+"s";snow.append(f);}for(let i=0;i<24;i++){const b=document.createElement("span");b.className="bulb";garland.append(b);}}
/* Оригинальная музыкальная подложка и синтезируемые короткие эффекты.
   Музыка не запускается автоматически до пользовательского действия. */
const music=new Audio("./assets/festive.mp3");music.loop=true;music.preload="none";
let audioContext=null;
function audioLevel(){music.volume=settings.musicVolume/100;}
function musicUpdate(){audioLevel();if(settings.music){music.play().then(()=>{$("#audioStatus").textContent="Музыка включена.";}).catch(()=>{$("#audioStatus").textContent="Не удалось воспроизвести музыку. Проверьте звук браузера.";});}else{music.pause();$("#audioStatus").textContent="Музыка выключена.";}}
function soundEffect(kind="click"){if(!settings.fx||!settings.fxVolume)return;try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();if(audioContext.state==="suspended")audioContext.resume().catch(()=>{});const cues={click:[490],next:[550,660],round:[440,554,740],win:[523,659,784,1047,1319]};const notes=cues[kind]||cues.click;notes.forEach((hz,i)=>{const o=audioContext.createOscillator(),g=audioContext.createGain(),t=audioContext.currentTime+i*.095;o.type=kind==="win"?"triangle":"sine";o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(settings.fxVolume/100*.10,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.22);o.connect(g);g.connect(audioContext.destination);o.start(t);o.stop(t+.23);});}catch{}}
$("#sound").onclick=()=>{$("#musicOn").checked=settings.music;$("#fxOn").checked=settings.fx;$("#musicVol").value=settings.musicVolume;$("#fxVol").value=settings.fxVolume;$("#audioStatus").textContent=settings.music&&music.paused?"Нажмите переключатель, чтобы активировать музыку.":"";$("#settings").showModal();};
$("#musicOn").onchange=e=>{settings.music=e.target.checked;store();musicUpdate();};
$("#fxOn").onchange=e=>{settings.fx=e.target.checked;store();soundEffect();};
$("#musicVol").oninput=e=>{settings.musicVolume=+e.target.value;audioLevel();store();};
$("#fxVol").oninput=e=>{settings.fxVolume=+e.target.value;store();};
$("#motion").onclick=()=>{settings.motion=!settings.motion;store();document.body.classList.toggle("reduced",!settings.motion);$("#motion").setAttribute("aria-pressed",String(settings.motion));notify(settings.motion?"Анимации включены":"Анимации отключены");};
$("#full").onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notify("Полноэкранный режим недоступен в этом браузере.");}catch{notify("Не удалось включить полноэкранный режим.");}};
$("#home").onclick=()=>{home=true;render();};
document.addEventListener("pointerdown",()=>{if(settings.music&&music.paused)musicUpdate();},{once:true});
document.addEventListener("keydown",e=>{if(e.repeat&&e.key==="Enter"){e.preventDefault();return;}if(e.key==="Enter"&&!home&&["question","review"].includes(game?.mode)&&!document.querySelector("dialog[open]")&&!["INPUT","BUTTON","TEXTAREA"].includes(document.activeElement?.tagName)){e.preventDefault();$("#next")?.click();}});
decorate();render();
