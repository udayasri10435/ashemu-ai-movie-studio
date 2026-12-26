"use strict";
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const on = (selector, callback) => $(selector).addEventListener("click", callback);
function icon(selector, id, label) {
  $(selector + " use").setAttribute("href", "#" + id);
  $(selector).setAttribute("aria-label", label);
  $(selector).title = label;
}
all("button[aria-label]").forEach(button => button.title = button.getAttribute("aria-label"));
function menu(open) {
  $("#nav").classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", String(open));
}
on("#menu", () => menu(!$("#nav").classList.contains("open")));
on("#nav", () => menu(false));
document.addEventListener("keydown", event => { if (event.key === "Escape") menu(false); });
const nav = all("nav a");
function highlight() {
  let active = nav.filter(item => $(item.hash).getBoundingClientRect().top <= 120).pop() || nav[0];
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 3) active = nav.at(-1);
  nav.forEach(item => item.classList.toggle("current", item === active));
}
addEventListener("scroll", highlight, {passive:true});
highlight();
const descriptions = ["Train crossing Nine Arch Bridge","Traveler looking out of the window","Sunrise in the hills"];
all("#tabs button").forEach((button,index) => button.onclick = () => {
  all("#tabs button").forEach(other => {
    other.setAttribute("aria-pressed", String(other === button));
    other.nextElementSibling.hidden = other !== button;
  });
  $("#featureShot").className = "shot s" + button.dataset.shot;
  $("#featureShot").setAttribute("aria-label",descriptions[index]);
});

const audio = $("#audio"), cinema = $("#cinema"), editor = $("#editor"), seek = $("#seek");
const scenes = [4,0,5,3,2,1];
const subtitles = ["කඳු අතරින්", "උදෑසන හිරු", "ගමන ඇරඹේ", "අඳුරු බිම්ගෙය", "ජනේලයෙන් එහා", "ආරුක්කු නවය"];
scenes.forEach((shot,i) => {
  const clip = document.createElement("div");
  clip.innerHTML = ('<div class="shot s' + shot + '"></div>').repeat(3);
  $("#frames").append(clip);
  const text = document.createElement("span");
  text.textContent = subtitles[i];
  $("#subs").append(text);
});
const pad = value => String(value).padStart(2,"0");
for(let i=0; i<=24; i+=4) {
  const time = document.createElement("span");
  time.textContent = "00:" + pad(i);
  $(".ruler").append(time);
}
fetch("./assets/peaks.json").then(r => r.json()).then(peaks => {
  const canvas = $("#amplitude");
  function draw(){
    const w = canvas.width = Math.round(canvas.clientWidth*devicePixelRatio);
    const h = canvas.height = Math.round(canvas.clientHeight*devicePixelRatio);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#57d7ba";
    const count = Math.max(1,Math.floor(canvas.clientWidth/1.7));
    for(let i=0;i<count;i++){
      const peak = peaks[Math.floor(i*peaks.length/count)];
      const height = Math.max(2,Math.min(h*.96, peak*h*.017));
      ctx.fillRect(i*w/count,(h-height)/2,w/count*.72,height);
    }
  }
  new ResizeObserver(draw).observe(canvas);
  draw();
});
let frame = 0;
function display(t) {
  const time = Math.min(24,t);
  const i = Math.min(5,Math.floor(time/4));
  $("#now").textContent = "00:00:"+pad(Math.floor(time))+":"+pad(Math.floor((time%1)*24));
  seek.value = time;
  editor.style.setProperty("--time", time/24*100+"%");
  $(".screen .shot").className = "shot s"+scenes[i];
  $(".subtitle").textContent = subtitles[i];
}
function jump(t) {
  const target = Math.max(0,Math.min(24,t));
  audio.currentTime = target;
  display(target);
}
function tick(){
  display(audio.currentTime);
  if(!audio.paused) frame = requestAnimationFrame(tick);
}
audio.onplay = () => {
  icon("#toggle","pause","Pause");
  cancelAnimationFrame(frame);
  tick();
};
audio.onpause = () => {cancelAnimationFrame(frame); icon("#toggle","play","Play")};
audio.onended = () => display(24);
const play = () => audio.play().catch(() => { $("#now").textContent = "Audio unavailable"; });
function toggle(){
  if(!audio.paused) return audio.pause();
  if(!cinema.open) expand();
  if(audio.currentTime>=23.99) jump(0);
  play();
}
seek.oninput = () => jump(Number(seek.value));
audio.addEventListener("loadedmetadata", () => { if (!cinema.open && audio.paused) jump(Number(seek.value)); }, {once:true});
if(audio.readyState) jump(10); else display(10);
on("#toggle",toggle);
on("#prev",() => jump((Math.ceil(audio.currentTime/4)-1)*4));
on("#next",() => jump((Math.floor(audio.currentTime/4)+1)*4));
on("#mute", () => {
  audio.muted = !audio.muted;
  icon("#mute",audio.muted?"silent":"sound", audio.muted?"Unmute audio":"Mute audio");
  $("#mute").setAttribute("aria-pressed",String(audio.muted));
});
on("#captions",() => {
  const shown = $(".subtitle").hidden;
  $(".subtitle").hidden = !shown;
  $("#captions").setAttribute("aria-pressed",String(shown));
  $("#subs").style.opacity = shown?1:.35;
});
function expand() {
  if(cinema.open) return cinema.close();
  $("#movieDock").append(editor);
  cinema.showModal();
  icon("#expand","x","Collapse player");
}
on("#expand",expand);
on("#demo",() => {expand();jump(0);play()});
cinema.addEventListener("close",() => {
  audio.pause(); $("#dock").append(editor);
  icon("#expand","full","Expand player");
});
for(const dialog of all("dialog")){
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.addEventListener("click", e => {
    const rect = dialog.getBoundingClientRect();
    if(e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) dialog.close();
  });
}

const modal = $("#modal"), panel = $("#panel");
function show(title, html) {
  $("#heading").textContent = title;
  panel.innerHTML = html;
  if(!modal.open) modal.showModal();
}

on("#privacy", () => show("Privacy", "<p>This site runs on GitHub Pages. GitHub serves the preview and the installer and may log requests, including your IP address.</p><p>The preview runs in your browser. This site doesn’t read your projects, upload your videos or store review notes.</p><p><a href='https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement'>GitHub privacy statement</a></p>"));
on("#login", () => {
  show("Google sign-in", "<p>Sign-in isn’t available on this site yet. You can watch the demo, download Movie Studio and edit your videos without an account.</p><button id='guest' class='primary'>Continue as guest</button>");
  on("#guest", () => modal.close());
});
modal.addEventListener("close", () => panel.replaceChildren());
