(()=>{
if(!db)return;
const box=$('polls');
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
let voter=store('voter');if(!voter){voter=crypto.randomUUID();store('voter',voter)}
const fail=e=>{$('msg').textContent='Опросы: '+e.message};
const button=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b};
const show=()=>{box.hidden=location.hash.startsWith('#s-')||!!$('q').value.trim()};
addEventListener('hashchange',show);$('q').addEventListener('input',show);show();

async function pollCard(p){
  const a=el('article');a.append(el('h3',p.question));
  const done=store('voted:'+p.id);
  if(done||p.closed||canWrite){
    const {data,error}=await db.rpc('poll_results',{p:p.id});
    if(error){fail(error);return a}
    const total=data.reduce((s,r)=>s+Number(r.n),0);
    const line=(name,n)=>{const d=el('div'),bar=el('progress');bar.max=total||1;bar.value=n;
      bar.style.cssText='width:100%;accent-color:var(--fire)';d.append(el('div',name+': '+n),bar);a.append(d)};
    p.options.forEach((o,i)=>line(o,Number(data.find(r=>r.choice===i+1)?.n||0)));
    line('Свой вариант',Number(data.find(r=>r.choice===null)?.n||0));
    a.append(el('p',p.closed?'Опрос закрыт.':done?'Ваш голос принят.':'','mute'));
  }
  if(!done&&!p.closed){
    const f=el('form');f.style.cssText='border:0;padding:0';
    const send=async values=>{
      f.querySelectorAll('button').forEach(b=>b.disabled=true);
      const {error}=await db.from('votes').insert({poll_id:p.id,voter,...values});
      if(error&&error.code!=='23505'){fail(error)}else store('voted:'+p.id,'1');
      draw();
    };
    p.options.forEach((o,i)=>f.append(button(o,()=>send({choice:i+1}))));
    const own=el('input');own.maxLength=200;own.required=true;own.placeholder='Предложить свой вариант';own.setAttribute('aria-label',own.placeholder);
    f.append(own,el('button','Отправить свой вариант','main'));
    f.onsubmit=e=>{e.preventDefault();const v=own.value.trim();if(v)send({suggestion:v})};
    a.append(f);
  }
  if(canWrite){
    const {data,error}=await db.from('votes').select('id,suggestion').eq('poll_id',p.id).not('suggestion','is',null).order('id');
    if(error)fail(error);
    else if(data.length){a.append(el('h4','Предложенные варианты'));
      data.forEach(v=>{const row=el('p',v.suggestion+' ');
        row.append(button('Добавить в опрос',async()=>{const {error}=await db.rpc('accept_suggestion',{p:p.id,s:v.suggestion});if(error)fail(error);draw()},'main'),' ');
        row.append(button('✕',async()=>{await db.from('votes').delete().eq('id',v.id);draw()}));a.append(row)})}
    const bar=el('div');bar.style.cssText='display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1rem';
    bar.append(button(p.closed?'Открыть опрос':'Закрыть опрос',async()=>{const {error}=await db.from('polls').update({closed:!p.closed}).eq('id',p.id);if(error)fail(error);draw()}));
    let sure=false;const del=button('Удалить опрос',async()=>{if(!sure){sure=true;del.textContent='Точно удалить?';return}
      const {error}=await db.from('polls').delete().eq('id',p.id);if(error)fail(error);draw()});
    bar.prepend(button('Редактировать опрос',()=>edit(a,p)));bar.append(del);a.append(bar);
  }
  return a;
}
function edit(a,p){
  const f=el('form'),q=el('input'),list=el('div');f.style.cssText='border:0;padding:0';list.style.cssText='display:grid;gap:.5rem';
  q.value=p.question;q.required=true;q.setAttribute('aria-label','Вопрос');
  const add=(value,old)=>{const row=el('div'),i=el('input');row.style.cssText='display:flex;gap:.5rem';
    i.value=value;i.required=true;i.maxLength=200;i.old=old;i.setAttribute('aria-label','Вариант');
    row.append(i,button('✕',()=>row.remove()));list.append(row);return i};
  p.options.forEach((o,n)=>add(o,n+1));
  f.append(q,list,button('Добавить вариант',()=>add('',null).focus()),el('button','Сохранить изменения','main'),button('Отмена',draw));
  f.onsubmit=async e=>{e.preventDefault();
    const inputs=[...list.querySelectorAll('input')],opts=inputs.map(i=>i.value.trim());
    if(opts.filter(Boolean).length<2||opts.some(x=>!x)){$('msg').textContent='Нужно хотя бы два непустых варианта.';return}
    const {error}=await db.rpc('edit_poll',{p:p.id,q:q.value.trim(),opts,keep:inputs.map(i=>i.old)});
    if(error)fail(error);else draw()};
  a.replaceChildren(f);
}
function createForm(){
  const d=el('details'),f=el('form'),q=el('input'),o=el('textarea');
  d.append(el('summary','Создать опрос'),f);d.style.margin='1rem 0';
  q.required=true;q.placeholder='Вопрос, например: какой сериал следующий?';q.setAttribute('aria-label','Вопрос');
  o.required=true;o.rows=5;o.placeholder='Варианты, каждый с новой строки';o.setAttribute('aria-label','Варианты');
  f.append(q,o,el('button','Опубликовать опрос','main'));
  f.onsubmit=async e=>{e.preventDefault();
    const options=o.value.split('\n').map(x=>x.trim()).filter(Boolean);
    if(options.length<2){$('msg').textContent='Нужно хотя бы два варианта.';return}
    const {error}=await db.from('polls').insert({question:q.value.trim(),options});
    if(error)fail(error);else draw()};
  return d;
}
let turn=0;
async function draw(){
  const mine=++turn;
  const {data,error}=await db.from('polls').select('*').order('id',{ascending:false});
  if(error){fail(error);return}
  const cards=await Promise.all(data.map(pollCard));
  if(mine!==turn)return;
  box.replaceChildren(...(canWrite?[createForm()]:[]),...cards);
}
let last=canWrite;
db.auth.onAuthStateChange(()=>setTimeout(()=>{if(last!==canWrite){last=canWrite;draw()}},0));
draw();
})();
