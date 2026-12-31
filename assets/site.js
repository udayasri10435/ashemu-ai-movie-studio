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

/* GitHub Pages only. This session controls local UI, never server access. */
let account = null;
let expiryTimer;
let googleLoading;

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (!googleLoading) {
    googleLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const timeout = setTimeout(failed, 12000);
      function failed() {
        clearTimeout(timeout);
        script.remove();
        googleLoading = null;
        reject(new Error("Google unavailable"));
      }
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onerror = failed;
      script.onload = () => {
        clearTimeout(timeout);
        if (!window.google?.accounts?.id) return failed();
        resolve(window.google.accounts.id);
      };
      document.head.append(script);
    });
  }
  return googleLoading;
}

function signOut() {
  clearTimeout(expiryTimer);
  account = null;
  $("#login span").textContent = "Sign in with Google";
  if ($("#draft")) modal.close();
  window.google?.accounts?.id?.disableAutoSelect();
}

function showProfile() {
  show("My review notes", `<p id="email"></p>
    <label for="draft">Ideas for your next review</label>
    <textarea id="draft" rows="5" maxlength="3000"></textarea>
    <p>Notes stay on this browser, even after sign-out. Anyone with access to this browser’s storage can read them. Save an empty note to delete it.</p>
    <button id="logout">Sign out</button><button class="primary" id="save">Save notes</button>
    <div id="feedback" role="status"></div>`);
  $("#email").textContent = account.email;
  const key = "ashemu-movie-studio:notes:" + account.id;
  const status = $("#feedback");
  try {
    $("#draft").value = localStorage.getItem(key) || "";
  } catch { status.textContent = "Browser storage is unavailable."; }
  on("#logout", signOut);
  on("#save", () => {
    if (!account || Date.now() >= account.expires) return signOut();
    const note = $("#draft").value;
    try {
      if (note) localStorage.setItem(key, note);
      else localStorage.removeItem(key);
      status.textContent = note ? "Notes saved in this browser" : "Notes deleted";
    } catch { status.textContent = "Couldn’t save. Copy your notes before closing."; }
  });
}

function signInPanel(content) {
  show("Sign in to Ashemu", content + `<button id="guest">Continue as guest</button>`);
  on("#guest", () => modal.close());
}

function retry(message) {
  signInPanel(`<p role="alert">${message}</p><button class="primary" id="retry">Try again</button><br>`);
  on("#retry", openAccount);
}

async function openAccount() {
  if (account && Date.now() < account.expires) return showProfile();
  if (account) signOut();
  signInPanel(`<p>Save your review notes in this browser. Your videos stay on your PC.</p>
    <div id="googleButton" role="status">Loading sign-in…</div><br>`);
  const button = $("#googleButton");
  const active = () => modal.open && button.isConnected;
  try {
    const config = await fetch("./assets/google-client-id.txt", {
      cache: "no-store", signal: AbortSignal.timeout(10000)
    });
    if (!config.ok) throw new Error("Missing configuration");
    const clientId = (await config.text()).trim();
    if (!active()) return;
    if (!clientId) {
      signInPanel(`<p>Google sign-in is waiting for setup. You can still explore the timeline and watch the demo.</p>`);
      $("#guest").className = "primary";
      return;
    }
    if (!/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
      throw new Error("Invalid configuration");
    }
    const [identity, {verifyGoogle}] = await Promise.all([loadGoogle(), import("./verify.js")]);
    if (!active()) return;
    const nonce = crypto.randomUUID();
    let used = false;
    identity.initialize({client_id: clientId, nonce, auto_select: false, ux_mode: "popup",
      callback: async response => {
        if (used || !active()) return;
        used = true;
        button.textContent = "Verifying your account…";
        try {
          const user = await verifyGoogle(response.credential, clientId, nonce);
          if (!active()) return;
          account = user;
          expiryTimer = setTimeout(signOut, user.expires - Date.now());
          $("#login span").textContent = user.name;
          showProfile();
        } catch {
          if (active()) retry("We couldn’t verify your Google account. Please sign in again.");
        }
      }
    });
    button.replaceChildren();
    identity.renderButton(button, {
      theme: "outline", size: "large", text: "signin_with", width: Math.min(330, panel.clientWidth)
    });
  } catch {
    if (active()) retry("Google sign-in couldn’t load. Check your connection and try again.");
  }
}

on("#privacy", () => show("Privacy", `<p>GitHub Pages serves this site and may log requests, including your IP address. The demo runs in your browser. Your desktop projects and videos stay on your PC.</p>
  <p>Opening a configured sign-in loads Google Identity Services. Google handles your password. Your browser verifies your sign-in with Google’s public keys and uses your account ID, name and email. The session ends on sign-out, reload or expiry within an hour.</p>
  <p>Notes are stored as plain text in this browser, separate for each account. They can be read by anyone with access to this browser’s site data and by other pages on this origin. They don’t sync across devices. Save a blank note to delete it.</p>
  <p><a href="https://policies.google.com/privacy">Google privacy policy</a> · <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a></p>`));
on("#login", openAccount);
modal.addEventListener("close", () => { if (!modal.open) panel.replaceChildren(); });
document.addEventListener("visibilitychange", () => {
  if (account && Date.now() >= account.expires) signOut();
});
