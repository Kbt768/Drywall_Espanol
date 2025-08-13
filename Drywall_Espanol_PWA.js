import { speak } from './tts.js';

const $ = s=>document.querySelector(s);
const params = new URLSearchParams(location.search);
const mode = params.get('mode') || 'menu';
const catId = params.get('cat');

const storeKey = 'drywall-es-progress';
const loadProgress = () => JSON.parse(localStorage.getItem(storeKey)||'{}');
const saveProgress = (p) => localStorage.setItem(storeKey, JSON.stringify(p));

async function loadData(){
  const res = await fetch('./data/drywall.json');
  return await res.json();
}

function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; }

function updateStreak(){
  const key = 'drywall-es-streak';
  const today = new Date().toDateString();
  let data = JSON.parse(localStorage.getItem(key)||'{"last":"","count":0}');
  if(data.last !== today){ data.last = today; data.count += 1; localStorage.setItem(key, JSON.stringify(data)); }
  return data.count;
}

function renderMenu(categories){
  const streak = JSON.parse(localStorage.getItem('drywall-es-streak')||'{"count":0}').count;
  $('#app').innerHTML = `
    <div class="container">
      <h1>Drywall Español</h1>
      <p class="small">Laser-focused Spanish for hanging, mudding, taping, sanding, and texturing. Works offline.</p>
      <div class="card">
        <div class="toolbar" style="justify-content:space-between">
          <div><strong>Daily streak</strong></div>
          <div class="badge">${streak} day${streak===1?'':'s'}</div>
        </div>
      </div>
      <h3 style="margin-top:18px">Categories</h3>
      <div class="grid">
        ${categories.map(c=>`
          <div class="card">
            <h3>${c.name}</h3>
            <div class="small">${c.items.length} terms</div>
            <div style="margin-top:12px; display:flex; gap:8px">
              <a class="btn" href="./study.html?mode=flash&cat=${c.id}">Flashcards</a>
              <a class="btn secondary" href="./study.html?mode=quiz&cat=${c.id}">Quiz</a>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="card" style="margin-top:18px">
        <strong>Pro tip:</strong> Tap the speaker icon on any Spanish card to hear pronunciation.
      </div>
    </div>
  `;
}

function renderFlashcat(cat){
  const items = shuffle([...cat.items]);
  let i = 0;
  function draw(){
    const it = items[i];
    $('#app').innerHTML = `
      <div class="container">
        <a class="small" href="./">← Back</a>
        <h2>${cat.name} — Flashcards</h2>
        <div class="card flash">
          <div class="small">English</div>
          <div class="term">${it.en}</div>
          <hr/>
          <div class="small">Spanish</div>
          <div class="term">${it.es} <button class="btn secondary" id="speak" title="Hear it">🔊</button></div>
          ${it.hint ? `<div class="small" style="margin-top:6px">${it.hint}</div>` : ''}
        </div>
        <div class="card footer">
          <div class="toolbar">
            <button class="btn secondary" id="prev"><span>◀</span> Prev</button>
            <button class="btn" id="next">Next <span>▶</span></button>
          </div>
          <div class="small">${i+1} / ${items.length}</div>
        </div>
      </div>
    `;
    $('#speak').onclick = ()=> speak(it.es, 'es-MX');
    $('#prev').onclick = ()=>{ i = (i-1+items.length)%items.length; draw(); };
    $('#next').onclick = ()=>{ i = (i+1)%items.length; draw(); };
  }
  updateStreak();
  draw();
}

function renderQuiz(cat){
  let score = 0, q = 0;
  const qs = shuffle(cat.items).slice(0, Math.min(8, cat.items.length));
  function ask(){
    const it = qs[q];
    // create three random options
    const pool = shuffle([...cat.items]).filter(x=>x!==it).slice(0,3).map(x=>x.es);
    const options = shuffle([it.es, ...pool]);
    $('#app').innerHTML = `
      <div class="container">
        <a class="small" href="./">← Back</a>
        <h2>${cat.name} — Quiz</h2>
        <div class="card">
          <div class="small">Translate to Spanish:</div>
          <div class="term">${it.en}</div>
          <div style="margin-top:12px; display:grid; gap:8px">
            ${options.map((o,idx)=>`<button class="btn secondary opt" data-ok="${o===it.es}">${idx+1}. ${o}</button>`).join('')}
          </div>
          <div class="progress" style="margin-top:12px"><div style="width:${(q/qs.length)*100}%"></div></div>
        </div>
      </div>
    `;
    document.querySelectorAll('.opt').forEach(btn=>{
      btn.onclick = ()=>{
        const ok = btn.dataset.ok === 'true';
        if(ok){ score++; btn.classList.remove('secondary'); }
        btn.style.borderColor = ok ? 'green' : 'red';
        setTimeout(()=>{
          q++;
          if(q<qs.length){ ask(); }
          else {
            const p = loadProgress();
            p[cat.id] = Math.max(p[cat.id]||0, score);
            saveProgress(p);
            $('#app').innerHTML = `
              <div class="container">
                <h2>Result</h2>
                <div class="card">
                  You scored <strong>${score}</strong> / ${qs.length}.
                  <div style="margin-top:10px">
                    <a class="btn" href="./study.html?mode=quiz&cat=${cat.id}">Retry</a>
                    <a class="btn secondary" href="./">Menu</a>
                  </div>
                </div>
              </div>`;
          }
        }, 400);
      };
    });
  }
  updateStreak();
  ask();
}

(async function boot(){
  const data = await loadData();
  const categories = data.categories;
  if(location.pathname.endsWith('/study.html')){
    const cat = categories.find(c=>c.id===catId) || categories[0];
    if((new URLSearchParams(location.search)).get('mode')==='quiz') renderQuiz(cat);
    else renderFlashcat(cat);
  } else {
    renderMenu(categories);
  }
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('./sw.js'); }
})();