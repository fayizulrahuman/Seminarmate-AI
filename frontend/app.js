/* SeminarMate AI — Light-purple frontend, complete working controls.
   Expects FastAPI routes: /health, /upload, /script/generate, /slides/{id},
   /viva/start, /viva/answer, /speech/analyze, /intent and NEW /explain.
*/
'use strict';

const API_BASE = (window.SEMINARMATE_API || 'https://seminarmate-api.onrender.com/').replace(/\/$/, '');

const $ = id => document.getElementById(id);
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

let sid = '', slides = [], current = 0, questions = [], questionIndex = 0;
let generationController = null, generationStopped = false, draftDirty = false;
let pdf = null, pdfRenderTask = null, pdfRequestId = 0, lastRenderedPage = -1;
let recorder = null, mediaStream = null, recordedChunks = [], recordedUrl = null;
let recognizer = null, commandRecognizer = null, practiceStart = 0, clock = null;
let pauses = [], lastSpeech = 0, elapsed = 0, finalTranscript = '';
let studioContext = null, studioAnalyzer = null, studioSource = null, studioFrame = 0;
let activeUtterance = null, utteranceVersion = 0, speechState = 'stopped';
let currentTab = 'slides', recentEvents = [], unread = 0;

const SETTINGS_KEY = 'seminarmate-ui-prefs-v2';
let preferences = {rate: 0.9, language: 'en-IN', voiceURI: ''};
try { preferences = {...preferences, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')}; } catch (_) {}

function setStatus(message) { $('status').textContent = message; }
function notice(message) {
  setStatus(message);
  recentEvents.unshift({message, time: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})});
  recentEvents = recentEvents.slice(0, 20);
  unread += 1;
  renderNotifications();
}
function showError(e) { notice(e?.message || 'An unexpected error occurred.'); }
function renderNotifications() {
  const parent = $('notificationList');
  parent.replaceChildren();
  if (!recentEvents.length) parent.textContent = 'No activity yet.';
  for (const event of recentEvents) {
    const div = document.createElement('div'); div.className = 'notify-item';
    const msg = document.createElement('div'); msg.textContent = event.message;
    const time = document.createElement('small'); time.textContent = event.time;
    div.append(msg,time); parent.append(div);
  }
  $('noticeCount').textContent = unread > 9 ? '9+' : String(unread);
  $('noticeCount').classList.toggle('hidden', !unread);
}
function closeNotifications() {
  $('notificationPanel').classList.add('hidden');
  $('notifications').setAttribute('aria-expanded','false');
}
$('notifications').addEventListener('click', () => {
  const isOpen = $('notificationPanel').classList.toggle('hidden') === false;
  $('notifications').setAttribute('aria-expanded', String(isOpen));
  if (isOpen) { unread = 0; renderNotifications(); }
});
$('clearNotifications').addEventListener('click', () => {
  recentEvents = []; unread = 0; renderNotifications();
});
document.addEventListener('click', event => {
  if (!$('notificationWrap').contains(event.target)) closeNotifications();
});

async function api(path, data, {signal}={}) {
  const r = await fetch(API_BASE+path, {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data), signal
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(typeof j.detail === 'string' ? j.detail : `Request failed (${r.status}).`);
  return j;
}

function showTab(name) {
  const destination = name==='feedback' ? 'practice' : name==='commands' ? 'slides' : name;
  for (const key of ['slides','viva','practice','settings']) {
    $(key+'Tab').classList.toggle('hidden', key!==destination);
  }
  currentTab = destination;
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active', b.dataset.tab===name));
  closeNotifications();
  if (name==='feedback') {
    setStatus('Speech feedback: record your speech or type a transcript, then click Analyze speech feedback.');
    $('analyze').focus();
  }
  if (name==='commands') {
    setStatus('Click Voice Command to speak: next slide, previous slide, read slide, stop audio, or viva.');
    $('voice').focus();
  }
  if (name==='settings') refreshVoices();
}
document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

// ----------------------------------------
// PDF.js: render the ORIGINAL PDF page locally. No AI requests.
// ----------------------------------------
function pdfMessage(message) {
  $('pdfSlideCanvas').classList.add('hidden');
  $('pdfSlideMessage').textContent = message;
  $('pdfSlideMessage').classList.remove('hidden');
}
async function renderPdf(force=false) {
  if (!pdf || !slides.length) {
    pdfMessage('Upload a PDF to preview its original slide design here.');
    return;
  }
  if (!force && lastRenderedPage === current) return;
  const token = ++pdfRequestId;
  if (pdfRenderTask) { try { pdfRenderTask.cancel(); } catch (_) {} pdfRenderTask = null; }
  lastRenderedPage = current;
  try {
    if (current+1 > pdf.numPages) { pdfMessage('This slide has no matching PDF page.'); return; }
    const page = await pdf.getPage(current+1);
    if (token!==pdfRequestId) return;
    const frame = $('pdfSlideFrame'), canvas = $('pdfSlideCanvas');
    const view = page.getViewport({scale:1});
    const scale = Math.max(0.05, Math.min((frame.clientWidth-24)/view.width, (frame.clientHeight-24)/view.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scaled = page.getViewport({scale:scale*dpr});
    canvas.width = Math.max(1, Math.round(scaled.width));
    canvas.height = Math.max(1, Math.round(scaled.height));
    canvas.style.width = `${Math.round(scaled.width/dpr)}px`;
    canvas.style.height = `${Math.round(scaled.height/dpr)}px`;
    const task = page.render({canvasContext:canvas.getContext('2d', {alpha:false}), viewport:scaled});
    pdfRenderTask = task;
    await task.promise;
    if (token!==pdfRequestId) return;
    pdfRenderTask = null;
    $('pdfSlideMessage').classList.add('hidden');
    canvas.classList.remove('hidden');
  } catch(e) {
    if (e?.name==='RenderingCancelledException' || token!==pdfRequestId) return;
    lastRenderedPage = -1;
    pdfMessage('Could not render this page. Try selecting the PDF again.');
    console.warn('PDF preview failed',e);
  }
}
async function openPdf(file) {
  pdfRequestId++;
  if (pdfRenderTask) { try { pdfRenderTask.cancel(); } catch (_) {} pdfRenderTask = null; }
  if (pdf) { try { await pdf.destroy(); } catch (_) {} pdf = null; }
  lastRenderedPage=-1;
  if (!window.pdfjsLib) { pdfMessage('PDF preview needs PDF.js. Check your network.'); return; }
  pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  try {
    pdf = await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
    await renderPdf(true);
  } catch(e) {
    console.warn('PDF file preview error',e);
    pdfMessage('Preview unavailable. Make sure the uploaded file is a valid PDF.');
  }
}
let resizeTimeout;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  resizeTimeout=setTimeout(() => { if (pdf) void renderPdf(true); },180);
});

// ----------------------------------------
// Slides, script, cues, and controls.
// ----------------------------------------
function words(text) { return (text.trim().match(/\S+/g)||[]).length; }
function updateWordCount(text) {
  const count = words(text);
  $('wordCount').textContent = `${count} words`;
  $('estimatedTime').textContent = count ? `Est. Time: ~${Math.round(count/2.2)} sec` : 'Est. Time: —';
}
function buildKeyPoints(text) {
  const lines = (text||'').split('\n').map(v=>v.trim()).filter(Boolean).slice(0,8);
  return lines.length ? lines.map(line=>`• ${line}`).join('\n') : 'No key points available.';
}
function buildCues(text) {
  const lines=(text||'').split(/(?<=[.!?])\s+/).map(t=>t.trim()).filter(Boolean).slice(0,6);
  return lines.length ? lines.map((t,i)=>`${i+1}. ${t}`).join('\n\n') : 'Generate a script to view presentation cues.';
}
function render() {
  const s=slides[current];
  const list=$('slideList'), oldScroll=list.scrollTop;
  list.replaceChildren(); $('slidesCount').textContent=`(${slides.length})`;
  if (!slides.length) {
    const empty=document.createElement('p'); empty.className='empty-note'; empty.textContent='Upload a PDF to see your slides.'; list.append(empty);
  }
  slides.forEach((slide,i)=>{
    const row=document.createElement('div'); row.className='slide'+(i===current?' active':'');
    const content=document.createElement('div');
    const heading=document.createElement('span'); heading.className='slide-title'; heading.textContent=`Slide ${slide.number||i+1}`;
    const sub=document.createElement('span'); sub.className='slide-sub';
    sub.textContent=(slide.text||'').split('\n').find(t=>t.trim())?.trim().slice(0,65)||'Untitled slide';
    content.append(heading,sub); row.append(content);
    if (slide.script?.trim()) {const done=document.createElement('span'); done.className='done'; done.textContent='✓'; row.append(done)}
    row.addEventListener('click',()=>gotoSlide(i)); list.append(row);
  });
  list.scrollTop=oldScroll;
  if (s) {
    const active=list.querySelector('.slide.active');
    if (active && (active.offsetTop < list.scrollTop || active.offsetTop+active.offsetHeight > list.scrollTop+list.clientHeight)) {
      active.scrollIntoView({block:'nearest'});
    }
  }
  $('slideTitle').textContent=s ? `Slide ${s.number||current+1}: ${((s.text||'').split('\n').find(t=>t.trim())||'Untitled').trim().slice(0,55)}` : 'Exact slide';
  $('keyPoints').textContent=buildKeyPoints(s?.text);
  $('script').value=s?.script||'';
  $('cuePanel').textContent=buildCues(s?.script);
  updateWordCount($('script').value);
  $('prev').disabled=!s||current===0;
  $('next').disabled=!s||current===slides.length-1;
  draftDirty=false;
  // If a previous term was shown, it belongs to the prior slide.
  $('explainResult').classList.add('hidden');
  void renderPdf();
}
function gotoSlide(index) {
  if (index===current || index<0 || index>=slides.length) return;
  if (draftDirty && !window.confirm('Discard your unsaved script edits?')) return;
  stopAudio();
  current=index; render();
}
$('prev').onclick=()=>gotoSlide(current-1);
$('next').onclick=()=>gotoSlide(current+1);
$('script').addEventListener('input',()=>{
  draftDirty=true;
  updateWordCount($('script').value);
  $('cuePanel').textContent=buildCues($('script').value);
});
function selectCoachTab(which) {
  document.querySelectorAll('.coach-tabs button').forEach(b=>b.classList.remove('active'));
  if (which==='script') {
    document.querySelector('.coach-tabs button:first-child').classList.add('active');
    $('script').classList.remove('hidden'); $('cuePanel').classList.add('hidden');
  } else {
    $('toggleCue').classList.add('active');
    $('script').classList.add('hidden'); $('cuePanel').classList.remove('hidden');
  }
}
$('toggleCue').onclick=()=>selectCoachTab('cues');
document.querySelector('.coach-tabs button:first-child').onclick=()=>selectCoachTab('script');

$('file').addEventListener('change',()=>{
  const f=$('file').files?.[0];
  $('selectedFile').textContent=f?`${f.name} • ${(f.size/1024/1024).toFixed(2)} MB`:'No file selected yet';
});
const drop=$('dropZone');
for (const name of ['dragenter','dragover']) drop.addEventListener(name,e=>{e.preventDefault();drop.classList.add('dragover')});
for (const name of ['dragleave','drop']) drop.addEventListener(name,e=>{e.preventDefault();drop.classList.remove('dragover')});
drop.addEventListener('drop',e=>{
  const f=e.dataTransfer?.files?.[0]; if(!f) return;
  $('file').files=e.dataTransfer.files;
  $('file').dispatchEvent(new Event('change'));
});
function requireSession(){if(!sid){setStatus('Upload a presentation first.');return false}return true}
$('upload').onclick=()=>{
  const f=$('file').files?.[0];
  if (!f) {setStatus('Choose a PDF file first.');return}
  if (!/\.pdf$/i.test(f.name) || f.size>20*1024*1024) {setStatus('Choose a PDF file smaller than 20 MB.');return}
  if (generationController) {setStatus('Stop script generation before uploading another PDF.');return}
  stopAudio();
  const xhr=new XMLHttpRequest(); const fd=new FormData(); fd.append('file',f);
  $('upload').disabled=true; $('progress').classList.remove('hidden'); $('progress').value=0; setStatus('Uploading and reading PDF...');
  xhr.upload.onprogress=e=>{if(e.lengthComputable) $('progress').value=Math.round(e.loaded/e.total*90)};
  xhr.onload=async()=>{
    $('upload').disabled=false;
    try {
      const j=JSON.parse(xhr.responseText);
      if(xhr.status>=400) throw Error(j.detail||'Upload failed.');
      sid=j.session_id; slides=j.slides||[]; current=0; lastRenderedPage=-1;
      render(); $('progress').value=100; notice(`${slides.length} slides uploaded successfully.`);
      await openPdf(f);
    } catch(e) {showError(e)}
  };
  xhr.onerror=()=>{ $('upload').disabled=false; notice('Upload failed. Check that FastAPI is running.'); };
  xhr.open('POST',API_BASE+'/upload'); xhr.send(fd);
};
$('save').onclick=async()=>{
  if(!requireSession()) return;
  try {
    const j=await api('/script/generate',{session_id:sid,slide:current+1,text:$('script').value});
    slides=j.slides; draftDirty=false; render(); notice(`Slide ${current+1} script saved.`);
  } catch(e){showError(e)}
};

async function generateOne(index, signal) {
  const j=await api('/script/generate',{session_id:sid,slide:index+1,style:$('style').value,minutes:Number($('minutes').value)}, {signal});
  slides=j.slides;
  render();
}
function toggleGeneration(inProgress) {
  $('generate').disabled=inProgress; $('generateCurrent').disabled=inProgress;
  $('cancelGeneration').classList.toggle('hidden',!inProgress);
}
$('generateCurrent').onclick=async()=>{
  if(!requireSession())return;
  if(draftDirty && !confirm('Replace your unsaved script edits?'))return;
  generationController=new AbortController(); generationStopped=false; toggleGeneration(true);
  try{setStatus(`Generating slide ${current+1}...`); await generateOne(current,generationController.signal); notice(`Slide ${current+1} is ready.`)}
  catch(e){if(e.name!=='AbortError')showError(e);else notice('Generation cancelled.')} finally{generationController=null;toggleGeneration(false)}
};
$('generate').onclick=async()=>{
  if(!requireSession())return;
  if(draftDirty && !confirm('Discard your unsaved script edits?'))return;
  const count=slides.filter(s=>!s.script?.trim()).length;
  if(!count){notice('All slides already have scripts.');return}
  if(count>10 && !confirm(`Generate ${count} scripts? This can consume up to ${count} AI requests on your free-tier quota.`))return;
  generationController=new AbortController(); generationStopped=false; toggleGeneration(true);
  try{
    for(let i=0;i<slides.length;i++){
      if(generationStopped) break;
      if(slides[i].script?.trim())continue;
      setStatus(`Generating slide ${i+1} of ${slides.length}...`);
      await generateOne(i,generationController.signal);
    }
    if(!generationStopped) notice('All missing slide scripts are ready.');
  }catch(e){if(e.name!=='AbortError')showError(e);else notice('Generation cancelled. A request already sent may still count toward your quota.')}
  finally{generationController=null;generationStopped=false;toggleGeneration(false)}
};
$('cancelGeneration').onclick=()=>{
  generationStopped=true;
  generationController?.abort();
  setStatus('Stopping generation...');
};

// ----------------------------------------
// Built-in speech synthesis: Play/Pause/Resume/Stop.
// ----------------------------------------
function updateAudioControls() {
  const btn=$('listen');
  btn.classList.toggle('audio-playing',speechState==='playing');
  btn.classList.toggle('audio-paused',speechState==='paused');
  btn.textContent=speechState==='playing'?'⏸ Pause Audio':speechState==='paused'?'▶ Resume Audio':'▶ Play Audio';
  btn.setAttribute('aria-label',btn.textContent);
  $('stopAudio').disabled=speechState==='stopped';
}
function stopAudio() {
  utteranceVersion++;
  if('speechSynthesis' in window){ try{ window.speechSynthesis.cancel(); }catch(_){} }
  activeUtterance=null; speechState='stopped'; updateAudioControls();
}
function playOrPauseAudio(forceRestart=false) {
  if (!('speechSynthesis' in window)) {setStatus('Text-to-speech is not available in this browser.');return}
  if (!forceRestart && speechState==='playing') {
    window.speechSynthesis.pause(); speechState='paused'; updateAudioControls(); return;
  }
  if (!forceRestart && speechState==='paused') {
    window.speechSynthesis.resume(); speechState='playing'; updateAudioControls(); return;
  }
  const text=$('script').value.trim();
  if (!text){setStatus('Generate a script or type one before playing audio.');return}
  stopAudio();
  const token=++utteranceVersion;
  const u=new SpeechSynthesisUtterance(text);
  u.lang=preferences.language;
  u.rate=Number(preferences.rate)||0.9;
  const matching=window.speechSynthesis.getVoices().find(v=>v.voiceURI===preferences.voiceURI);
  if(matching)u.voice=matching;
  u.onstart=()=>{if(token===utteranceVersion){speechState='playing';updateAudioControls()}};
  u.onend=()=>{if(token===utteranceVersion){speechState='stopped';activeUtterance=null;updateAudioControls()}};
  u.onerror=e=>{if(token===utteranceVersion){speechState='stopped';activeUtterance=null;updateAudioControls();if(e.error!=='canceled'&&e.error!=='interrupted')setStatus(`Speech playback failed: ${e.error}.`)}};
  activeUtterance=u; speechState='playing'; updateAudioControls();
  window.speechSynthesis.speak(u);
}
$('listen').onclick=()=>playOrPauseAudio();
$('stopAudio').onclick=stopAudio;
$('repeat').onclick=()=>playOrPauseAudio(true);
$('stop').onclick=stopAudio;

// ----------------------------------------
// Accurate term explanation via backend AI and slide evidence.
// No dummy copied context or fake explanations.
// ----------------------------------------
$('explainForm').addEventListener('submit',async event=>{
  event.preventDefault();
  if(!requireSession())return;
  const term=$('helperQuestion').value.trim();
  if(!term){setStatus('Enter a technical term from your presentation.');return}
  const panel=$('explainResult'); panel.classList.remove('hidden','is-warning');
  panel.textContent='Searching the presentation and preparing an explanation...';
  $('explainHelper').disabled=true;
  try{
    const j=await api('/explain',{session_id:sid,slide:current+1,term});
    panel.textContent=j.explanation || 'No explanation returned.';
    if(j.matched_slides?.length) panel.textContent+=`\n\nSlide references: ${j.matched_slides.join(', ')}`;
    if(!j.found)panel.classList.add('is-warning');
    notice(j.found?`Explained “${term}” using the presentation.`:`“${term}” was not found in your slide text.`);
  }catch(e){
    panel.classList.add('is-warning');
    panel.textContent=e.message.includes('404')?'The backend needs the updated main.py with POST /explain.':e.message;
    showError(e);
  }finally{$('explainHelper').disabled=false}
});

// ----------------------------------------
// Viva questions and scoring.
// ----------------------------------------
$('openViva').onclick=()=>{showTab('viva');if(!questions.length && sid)void startViva();};
$('startViva').onclick=()=>void startViva();
async function startViva() {
  if(!requireSession())return;
  $('startViva').disabled=true; setStatus('Generating 10 viva questions...');
  try{
    const j=await api('/viva/start',{session_id:sid});
    questions=j.questions||[];questionIndex=0;
    renderQuestion();showTab('viva');notice('Viva questions generated.');
  }catch(e){showError(e)}finally{$('startViva').disabled=false}
}
function renderQuestion() {
  $('vivaArea').replaceChildren(); const q=questions[questionIndex]; if(!q)return;
  const box=document.createElement('div');box.className='question';
  const title=document.createElement('h3');title.textContent=`Question ${questionIndex+1} of ${questions.length} (${q.difficulty})`;
  const question=document.createElement('p');question.textContent=q.question;
  const answer=document.createElement('textarea');answer.className='answer';answer.placeholder='Type your answer or use speech recognition...';
  const speakBtn=document.createElement('button');speakBtn.className='ghost';speakBtn.textContent='🎤 Speak answer';
  speakBtn.onclick=()=>recognizeOnce(t=>{answer.value+=(answer.value?' ':'')+t});
  const check=document.createElement('button');check.className='primary';check.textContent='Check answer';
  const result=document.createElement('div');result.className='result-box hidden';
  check.onclick=async()=>{
    if(!answer.value.trim()){setStatus('Enter an answer first.');return}
    check.disabled=true;
    try{
      const j=await api('/viva/answer',{session_id:sid,index:questionIndex,answer:answer.value});
      result.classList.remove('hidden');
      result.textContent=`Score: ${j.result.score}/10\n${j.result.feedback}\nMissing points: ${typeof j.result.missing_points==='string'?j.result.missing_points:JSON.stringify(j.result.missing_points)}\nModel answer: ${j.result.model_answer}\nTotal: ${j.total_score}/${j.out_of}`;
      const next=document.createElement('button');next.className='primary';next.style.marginTop='10px';
      next.textContent=questionIndex===questions.length-1?'Finish viva':'Next question';
      next.onclick=()=>{
        if(questionIndex<questions.length-1){questionIndex++;renderQuestion();}
        else{$('vivaArea').replaceChildren();const summary=document.createElement('div');summary.className='result-box';summary.textContent=`Viva complete. Score: ${j.total_score}/${j.out_of}\nTopics to review: ${(j.weak_topics||[]).join(', ')||'None'}`;$('vivaArea').append(summary)}
      };
      result.append(document.createElement('br'),next);
    }catch(e){showError(e);check.disabled=false}
  };
  box.append(title,question,answer,speakBtn,document.createTextNode(' '),check,result);
  $('vivaArea').append(box);
}
function recognizeOnce(callback) {
  if(!SpeechRecognition){setStatus('Speech recognition is unavailable here. Type your answer instead.');return}
  const r=new SpeechRecognition();r.lang=preferences.language;
  r.onresult=e=>callback(e.results[0][0].transcript);
  r.onerror=e=>setStatus(`Speech recognition failed: ${e.error}. Try typing.`);
  try{r.start()}catch(e){showError(e)}
}

// Voice commands. Avoid firing unsupported actions or false feedback.
$('voice').onclick=()=>{
  if(!SpeechRecognition){setStatus('Voice commands require supported browser speech recognition.');return}
  if(commandRecognizer){commandRecognizer.stop();return}
  const r=new SpeechRecognition();commandRecognizer=r;r.lang=preferences.language;
  $('voiceState').textContent='Listening...';
  r.onresult=async e=>{
    const heard=e.results[0][0].transcript.toLowerCase();
    try{
      const j=await api('/intent',{text:heard});
      const actions={next_slide:()=>$('next').click(),previous_slide:()=>$('prev').click(),start_viva:()=>$('openViva').click(),read_slide:()=>playOrPauseAudio(true),repeat:()=>playOrPauseAudio(true),stop:stopAudio,give_feedback:()=>showTab('feedback'),show_script:()=>showTab('slides')};
      if(j?.intent && actions[j.intent])actions[j.intent]();
      else if(/stop audio|stop speaking/.test(heard))stopAudio();
      else setStatus(`Command not recognized: “${heard}”.`);
      $('voiceState').textContent=`Heard: ${heard}`;
    }catch(e){showError(e)}
  };
  r.onerror=e=>setStatus(`Voice command failed: ${e.error}.`);
  r.onend=()=>{commandRecognizer=null;setTimeout(()=>{$('voiceState').textContent='Voice recognition is ready.'},2500)};
  try{r.start()}catch(e){commandRecognizer=null;showError(e)}
};

// ----------------------------------------
// Microphone recording and real speech feedback.
// Audio alone cannot be scored by the current backend:
// /speech/analyze requires transcript text and duration.
// ----------------------------------------
const barsL=$('recordWaveLeft'),barsR=$('recordWaveRight');
for(const box of [barsL,barsR])for(let i=0;i<18;i++){
  const bar=document.createElement('span');bar.className='studio-bar';bar.style.height=`${12+i*13%24}%`;box.append(bar);
}
function updateWave(){
  if(!studioAnalyzer)return;
  const data=new Uint8Array(studioAnalyzer.frequencyBinCount);studioAnalyzer.getByteFrequencyData(data);
  const all=[...barsL.children,...barsR.children];
  all.forEach((el,i)=>{const level=data[Math.floor(i/all.length*data.length*.7)]/255;el.style.height=`${Math.max(10,Math.min(95,level*130+12))}%`});
  studioFrame=requestAnimationFrame(updateWave);
}
function studioBegin(stream){
  $('recordingStudio').classList.add('is-recording');
  $('recordPill').querySelector('span').textContent='Recording';
  $('studioHint').textContent='Speak naturally. The waveform follows your microphone.';
  try{
    const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;
    studioContext=new AudioCtx();studioAnalyzer=studioContext.createAnalyser();studioAnalyzer.fftSize=128;
    studioSource=studioContext.createMediaStreamSource(stream);studioSource.connect(studioAnalyzer);updateWave();
  }catch(e){console.warn('Waveform not available',e)}
}
function studioEnd(){
  $('recordingStudio').classList.remove('is-recording');
  $('recordPill').querySelector('span').textContent='Recording complete';
  $('studioHint').textContent='Play your recording or analyze the transcript.';
  cancelAnimationFrame(studioFrame);studioAnalyzer=null;
  if(studioSource){studioSource.disconnect();studioSource=null}
  if(studioContext){void studioContext.close().catch(()=>{});studioContext=null}
  [...barsL.children,...barsR.children].forEach(b=>b.style.height='14%');
}
async function startPractice(){
  showTab('practice');
  if(recorder?.state==='recording'){setStatus('Already recording. Click Stop recording when finished.');return}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setStatus('Microphone recording needs a supported browser on localhost or HTTPS.');return}
  try{
    stopAudio();
    mediaStream=await navigator.mediaDevices.getUserMedia({audio:true});
    recordedChunks=[];pauses=[];finalTranscript='';lastSpeech=Date.now();practiceStart=Date.now();
    $('transcript').value='';$('speechResult').textContent='Feedback will appear here.';
    if(recordedUrl){URL.revokeObjectURL(recordedUrl);recordedUrl=null}
    $('audio').classList.add('hidden');$('seconds').value='1';
    recorder=new MediaRecorder(mediaStream);
    recorder.ondataavailable=e=>{if(e.data?.size)recordedChunks.push(e.data)};
    recorder.onstop=()=>{
      const blob=new Blob(recordedChunks,{type:recorder.mimeType||'audio/webm'});
      if(blob.size){recordedUrl=URL.createObjectURL(blob);$('audio').src=recordedUrl;$('audio').classList.remove('hidden')}
      mediaStream?.getTracks().forEach(t=>t.stop());mediaStream=null;
    };
    recorder.start(); studioBegin(mediaStream);
    $('startPractice').disabled=true;
    clearInterval(clock);clock=setInterval(()=>{
      const seconds=Math.max(1,Math.round((Date.now()-practiceStart)/1000));
      $('timer').textContent=`Time: ${seconds} seconds`; $('studioTimer').textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
      $('seconds').value=String(seconds);
    },500);
    if(SpeechRecognition){
      recognizer=new SpeechRecognition();recognizer.continuous=true;recognizer.interimResults=true;recognizer.lang=preferences.language;
      recognizer.onresult=e=>{
        let interim='';
        for(let i=e.resultIndex;i<e.results.length;i++){
          const phrase=e.results[i][0].transcript;
          if(e.results[i].isFinal){
            const now=Date.now();if(now-lastSpeech>2000)pauses.push((now-lastSpeech)/1000);
            lastSpeech=now;finalTranscript+=phrase+' ';
          } else interim+=phrase;
        }
        $('transcript').value=finalTranscript+interim;
      };
      recognizer.onerror=e=>{
        $('analysisHint').textContent=`Speech recognition issue (${e.error}). Recording can continue. Type your spoken words in Transcript before analyzing.`;
      };
      try{recognizer.start()}catch(e){console.warn('Recognition unavailable',e)}
    }else $('analysisHint').textContent='Speech recognition is unsupported; type what you spoke into Transcript after recording.';
    notice('Recording started.');
  }catch(e){
    mediaStream?.getTracks().forEach(t=>t.stop());mediaStream=null;
    showError(Error(`Microphone access failed: ${e.message}`));
  }
}
function stopPractice(){
  if(recorder?.state!=='recording'){setStatus('No recording is active.');return}
  elapsed=Math.max(1,(Date.now()-practiceStart)/1000);
  $('seconds').value=String(elapsed);
  clearInterval(clock);clock=null;
  if(recognizer){try{recognizer.stop()}catch(_){}recognizer=null}
  recorder.stop();studioEnd();$('startPractice').disabled=false;
  notice('Recording stopped. Check your transcript, then click Analyze speech feedback.');
}
$('startPractice').onclick=()=>void startPractice();
$('record').onclick=()=>void startPractice();
$('stopPractice').onclick=stopPractice;
$('feedback').onclick=()=>showTab('feedback');
$('analyze').onclick=async()=>{
  const transcript=$('transcript').value.trim();
  if(!transcript){
    $('speechResult').textContent='No transcript available. Record with speech recognition enabled, or type the words you spoke in the Transcript box. Audio recording alone cannot be analyzed by this endpoint.';
    setStatus('Speech feedback needs transcript text.');return;
  }
  const btn=$('analyze');btn.disabled=true;$('speechResult').textContent='Analyzing your transcript...';
  try{
    const j=await api('/speech/analyze',{transcript,seconds:Number($('seconds').value)||60,script:$('script').value,pauses});
    $('speechResult').textContent=`Speaking speed: ${j.wpm} words/min (target 110–150)\nFiller words: ${j.filler_total}\nLong pauses: ${j.long_pauses}\nKey points covered: ${j.coverage}%\nPractice score: ${j.confidence_score}/100\n\nTips:\n${(j.tips||[]).map((v,i)=>`${i+1}. ${v}`).join('\n')}\n\nNext step: ${j.next_step||'Keep practicing.'}\n${j.note||''}`;
    notice('Speech feedback is ready.');
  }catch(e){$('speechResult').textContent=`Analysis failed: ${e.message}`;showError(e)}finally{btn.disabled=false}
};

// ----------------------------------------
// Settings and persistence (no API keys in browser storage).
// ----------------------------------------
function savePreferences(){localStorage.setItem(SETTINGS_KEY,JSON.stringify(preferences))}
$('speechRate').value=String(preferences.rate);
$('speechRateValue').textContent=`${Number(preferences.rate).toFixed(1)}×`;
$('speechLanguage').value=preferences.language;
$('speechRate').oninput=()=>{
  preferences.rate=Number($('speechRate').value);
  $('speechRateValue').textContent=`${preferences.rate.toFixed(1)}×`;
  savePreferences();
};
$('speechLanguage').onchange=()=>{
  preferences.language=$('speechLanguage').value;preferences.voiceURI='';savePreferences();refreshVoices();
};
function refreshVoices(){
  if(!('speechSynthesis' in window))return;
  const voices=window.speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en'));
  const select=$('speechVoice'); select.replaceChildren();
  const defaultOpt=document.createElement('option');defaultOpt.value='';defaultOpt.textContent='System default';select.append(defaultOpt);
  voices.sort((a,b)=>a.name.localeCompare(b.name));
  for(const voice of voices){const opt=document.createElement('option');opt.value=voice.voiceURI;opt.textContent=`${voice.name} (${voice.lang})`;select.append(opt)}
  select.value=voices.some(v=>v.voiceURI===preferences.voiceURI)?preferences.voiceURI:'';
}
$('speechVoice').onchange=()=>{preferences.voiceURI=$('speechVoice').value;savePreferences()};
if('speechSynthesis' in window){window.speechSynthesis.addEventListener('voiceschanged',refreshVoices);refreshVoices()}
window.addEventListener('beforeunload',()=>stopAudio());
updateAudioControls();
render();
renderNotifications();
