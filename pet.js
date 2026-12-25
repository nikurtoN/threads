(()=>{
// стрелка наверх
const up=document.createElement('button');
up.type='button';up.textContent='↑';up.title='Наверх';up.setAttribute('aria-label','Наверх');up.hidden=true;
up.style.cssText='position:fixed;right:1rem;bottom:calc(env(safe-area-inset-bottom,0px) + 5rem);width:3.2rem;height:3.2rem;padding:0;border-radius:50%;font-size:1.5rem;z-index:5;box-shadow:0 4px 14px #0005';
up.onclick=()=>scrollTo({top:0,behavior:'smooth'});
addEventListener('scroll',()=>up.hidden=scrollY<300,{passive:true});
document.body.append(up);

// обезьянка
const pet=document.createElement('img');
const pets={'Valera':'valera.png','Monkey':'monkey.png','Payk':'payk.png'};
let choice='Valera';try{const s=localStorage.getItem('pet');if(pets[s])choice=s}catch(e){}
pet.src=pets[choice];pet.alt='';pet.draggable=false;
pet.style.cssText='position:fixed;left:0;top:0;width:72px;height:72px;z-index:20;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;filter:drop-shadow(0 0 3px #000) drop-shadow(0 0 8px #ff9000)';
document.body.append(pet);
const S=72,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const W=()=>Math.max(0,document.documentElement.clientWidth-S),H=()=>Math.max(0,innerHeight-S);
// Валера каждый раз появляется в новом месте: сверху, слева или справа
const side=Math.floor(Math.random()*3);
let x=side===0?Math.random()*W():side===1?0:W(),
    y=side===0?0:Math.random()*H()*.6,
    vx=calm?0:side===0?(Math.random()-.5)*600:(side===1?1:-1)*(200+Math.random()*400),
    vy=calm?0:side===0?0:-Math.random()*400,angle=0,held=false,gx=0,gy=0,trail=[],last=performance.now(),think=2;

// меню выбора обезьяны: правая кнопка мыши или долгое нажатие на телефоне
const menu=document.createElement('div');
menu.hidden=true;
menu.style.cssText='position:fixed;z-index:30;display:flex;gap:.3rem;padding:.4rem;background:var(--card);border:1px solid var(--line);border-radius:10px;box-shadow:0 4px 14px #0008';
const items=Object.keys(pets).map(name=>{
  const b=document.createElement('button');b.type='button';b.title=name;b.style.padding='.35rem';
  const pic=document.createElement('img');pic.src=pets[name];pic.alt=name;pic.draggable=false;
  pic.style.cssText='display:block;width:56px;height:56px;object-fit:contain';b.append(pic);
  b.onclick=()=>{choice=name;pet.src=pets[name];closeMenu();try{localStorage.setItem('pet',name)}catch(e){}};
  menu.append(b);return [name,b];
});
document.body.append(menu);
let press;
function closeMenu(){
  if(menu.hidden)return;
  menu.hidden=true;
  if(calm)return;
  // сразу подпрыгивает и бежит дальше
  vx=(Math.random()<.5?-1:1)*(150+Math.random()*150);
  vy=-(700+Math.random()*300);
  think=1+Math.random()*2;
}
function openMenu(cx,cy){
  held=false;vx=vy=0;pet.style.cursor='grab';
  items.forEach(([name,b])=>{b.style.borderColor=name===choice?'var(--fire)':'var(--line)';b.setAttribute('aria-pressed',name===choice)});
  menu.hidden=false;
  menu.style.left=Math.max(0,Math.min(cx,document.documentElement.clientWidth-menu.offsetWidth))+'px';
  menu.style.top=Math.max(0,Math.min(cy,innerHeight-menu.offsetHeight))+'px';
}
pet.addEventListener('contextmenu',e=>{e.preventDefault();clearTimeout(press);openMenu(e.clientX,e.clientY)});
addEventListener('pointerdown',e=>{if(!menu.contains(e.target))closeMenu()},true);
addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});

pet.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(e.pointerType==='touch'){const cx=e.clientX,cy=e.clientY;press=setTimeout(()=>openMenu(cx,cy),600)}
  e.preventDefault();held=true;pet.setPointerCapture(e.pointerId);pet.style.cursor='grabbing';
  gx=e.clientX-x;gy=e.clientY-y;vx=vy=0;trail=[[e.clientX,e.clientY,e.timeStamp]];
});
pet.addEventListener('pointermove',e=>{
  if(!held)return;
  if(Math.hypot(e.clientX-gx-x,e.clientY-gy-y)>8)clearTimeout(press);
  x=Math.min(W(),Math.max(0,e.clientX-gx));y=Math.min(H(),Math.max(0,e.clientY-gy));
  trail.push([e.clientX,e.clientY,e.timeStamp]);
  while(trail.length>2&&e.timeStamp-trail[0][2]>100)trail.shift();
});
function drop(e){
  clearTimeout(press);
  if(!held)return;held=false;pet.style.cursor='grab';
  const [px,py,t]=trail[0],dt=(e.timeStamp-t)/1000;
  if(dt>0){const clamp=v=>Math.max(-2500,Math.min(2500,v));vx=clamp((e.clientX-px)/dt);vy=clamp((e.clientY-py)/dt)}
}
pet.addEventListener('pointerup',drop);pet.addEventListener('pointercancel',drop);

function frame(now){
  const dt=Math.min(.03,(now-last)/1000);last=now;
  if(!held&&menu.hidden){   // пока меню открыто, обезьянка ждёт
    const floor=y>=H()-1&&Math.abs(vy)<60;
    if(floor){
      y=H();vy=0;think-=dt;
      if(Math.abs(vx)>260)vx*=Math.pow(.2,dt);      // тормозит после броска
      else if(think<0&&!calm){                      // бежит, прыгает, меняет сторону
        think=1+Math.random()*3;
        vx=(Math.random()<.5?-1:1)*(80+Math.random()*180);
        if(Math.random()<.35)vy=-(500+Math.random()*500);
      }else if(calm)vx*=Math.pow(.05,dt);
    }else vy+=1800*dt;
    x+=vx*dt;y+=vy*dt;
    if(x<0){x=0;vx=Math.abs(vx)*.8}
    if(x>W()){x=W();vx=-Math.abs(vx)*.8}
    if(y<0){y=0;vy=Math.abs(vy)*.6}
    if(y>H()){y=H();vy=vy>200?-vy*.6:0;vx*=.92}
    angle=floor?(Math.abs(vx)>20?Math.sin(now/80)*12:0):angle+vx*dt*.6;
  }else if(held)angle=0;
  pet.style.transform='translate('+x+'px,'+y+'px) rotate('+angle+'deg)';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();

// снег
(()=>{
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
const c=document.createElement('canvas'),g=c.getContext('2d');
c.setAttribute('aria-hidden','true');
c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:15';
document.body.append(c);
let W,H,flakes=[],last=performance.now();
const flake=y=>({x:Math.random()*W,y,r:1+Math.random()*2.5,s:25+Math.random()*45,p:Math.random()*6.3});
function size(){
  const d=devicePixelRatio||1;W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;g.setTransform(d,0,0,d,0,0);
  flakes=Array.from({length:Math.min(160,Math.round(W*H/9000))},()=>flake(Math.random()*H));
}
addEventListener('resize',size);size();
function fall(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  const light=document.documentElement.classList.contains('light');
  g.clearRect(0,0,W,H);
  g.fillStyle=light?'#fff':'#ffffffb0';g.shadowColor=light?'#3a4f8c':'transparent';g.shadowBlur=light?4:0;
  for(const f of flakes){
    f.y+=f.s*dt;f.p+=dt;f.x+=Math.sin(f.p)*15*dt;
    if(f.y>H+5)Object.assign(f,flake(-5));
    g.beginPath();g.arc(f.x,f.y,f.r,0,6.3);g.fill();
  }
  requestAnimationFrame(fall);
}
requestAnimationFrame(fall);
})();
