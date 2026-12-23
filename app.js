/* MPPSC ITI Principal 2027 — Offline Interactive PWA Engine */
(function () {
  "use strict";

  const STORE_KEY = "mppsc_iti_2027_state_v1";
  const state = Object.assign({
    xp: 0,
    streak: 1,
    lastVisit: new Date().toDateString(),
    reelsSeen: [],
    reelsLiked: [],
    pinsDone: [],
    cardsKnown: [],
    caRead: [],
    studyDone: [],
    studyFont: 14.5,
    paperBest: {},
    paperSaves: {},
    bestQuiz: 0,
    theme: "dark",
  }, JSON.parse(localStorage.getItem(STORE_KEY) || "{}"));

  // Update daily streak
  const today = new Date().toDateString();
  if (state.lastVisit !== today) {
    const diff = Math.round((new Date(today) - new Date(state.lastVisit)) / 86400000);
    state.streak = diff === 1 ? state.streak + 1 : 1;
    state.lastVisit = today;
  }
  const save = () => {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
    updateHUD();
  };
  const addXP = (n) => { state.xp += n; save(); };

  // Theme
  if (state.theme === "light") document.body.classList.add("light");
  const themeBtn = document.getElementById("themeToggle");
  themeBtn.textContent = state.theme === "light" ? "🌙" : "☀️";
  themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("light");
    state.theme = document.body.classList.contains("light") ? "light" : "dark";
    themeBtn.textContent = state.theme === "light" ? "🌙" : "☀️";
    save();
  });

  // HUD
  function updateHUD() {
    document.getElementById("streakPill").textContent = `🔥 ${state.streak}d`;
    document.getElementById("xpPill").textContent = `⚡ ${state.xp} XP`;
    document.getElementById("kpiReels").textContent = `${state.reelsSeen.length}/${DEEP_REELS.length}`;
    document.getElementById("kpiPins").textContent = `${state.pinsDone.length}/${MAP_PINS.length}`;
    document.getElementById("kpiCards").textContent = `${state.cardsKnown.length}/${FLASHCARDS.length}`;
    document.getElementById("kpiQuiz").textContent = state.bestQuiz;
    const pl = document.getElementById("pinCountLabel");
    const pd = document.getElementById("pinDoneLabel");
    if (pl) pl.textContent = MAP_PINS.length;
    if (pd) pd.textContent = state.pinsDone.length;
    const hs = document.getElementById("homeStudySub");
    const totalStudy = (window.STUDY_MODULES || []).length;
    if (hs && totalStudy) {
      const sd = (state.studyDone || []).length;
      hs.textContent = `खंड 'अ' (U1–U5) + खंड 'ब' (T1–T10) + 2026 ट्रेंड • ${sd}/${totalStudy} मॉड्यूल पूर्ण`;
    }
    const hp = document.getElementById("homePapersSub");
    const totalPapers = (window.SAMPLE_PAPERS || []).length;
    if (hp && totalPapers) {
      const attempted = Object.keys(state.paperBest || {}).length;
      hp.textContent = `Paper 01–06 (900 प्रश्न • 2026 ट्रेंड) • ${attempted}/${totalPapers} मॉक पूर्ण • OMR + द्विभाषी व्याख्या`;
    }
  }

  // Live Countdown to 18 April 2027 10:00 AM IST
  const EXAM_TIME = new Date("2027-04-18T10:00:00+05:30").getTime();
  function tickCountdown() {
    const d = Math.max(0, EXAM_TIME - Date.now());
    document.getElementById("cdDays").textContent = Math.floor(d / 86400000);
    document.getElementById("cdHours").textContent = String(Math.floor((d % 86400000) / 3600000)).padStart(2, "0");
    document.getElementById("cdMins").textContent = String(Math.floor((d % 3600000) / 60000)).padStart(2, "0");
    document.getElementById("cdSecs").textContent = String(Math.floor((d % 60000) / 1000)).padStart(2, "0");
  }
  tickCountdown();
  setInterval(tickCountdown, 1000);

  // Navigation
  let currentTab = "home";
  function goTab(tab) {
    currentTab = tab;
    stopReelAuto();
    if (window.speechSynthesis) speechSynthesis.cancel();
    document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === `view-${tab}`));
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (tab === "reels") renderReel();
    if (tab === "map") renderPins();
    if (tab === "lab") renderSim(activeSim);
    if (tab === "cards") renderCard();
    if (tab === "ca") renderCA();
    if (tab === "study") renderStudyCatalog();
    if (tab === "papers") renderPapersCatalog();
  }
  document.querySelectorAll(".nav-btn").forEach(b => b.addEventListener("click", () => goTab(b.dataset.tab)));
  document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => goTab(b.dataset.go)));

  // ==================== 2. DEEP-DIVE 5-SLIDE STORY REELS ====================
  const DEEP_REELS = []
    .concat(window.REELS_PART1 || [])
    .concat(window.REELS_PART2 || [])
    .concat(window.REELS_PART3 || [])
    .concat(window.REELS_PART4 || []);
  const REEL_GRADS = [
    "linear-gradient(160deg,#0f172a 0%,#1e3a8a 52%,#0f766e 100%)",
    "linear-gradient(160deg,#1e1b4b 0%,#6d28d9 52%,#be185d 100%)",
    "linear-gradient(160deg,#052e16 0%,#0f766e 52%,#0284c7 100%)",
    "linear-gradient(160deg,#451a03 0%,#b45309 52%,#9f1239 100%)",
    "linear-gradient(160deg,#0f172a 0%,#334155 48%,#1d4ed8 100%)",
  ];
  let reelList = DEEP_REELS.slice(), reelIdx = 0, slideIdx = 0, autoTimer = null;

  function syncJumpDropdown() {
    const sel = document.getElementById("reelJump");
    if (!sel) return;
    sel.innerHTML = reelList.map((r, i) => {
      const done = state.reelsSeen.includes(r.id) ? "✓ " : "";
      return `<option value="${i}" ${i === reelIdx ? "selected" : ""}>${done}#${r.id} ${r.emoji} ${r.title}</option>`;
    }).join("");
  }
  const jumpEl = document.getElementById("reelJump");
  if (jumpEl) jumpEl.addEventListener("change", () => {
    reelIdx = Number(jumpEl.value); slideIdx = 0; stopReelAuto(); renderReel();
  });

  function renderReel() {
    const r = reelList[reelIdx];
    if (!r) return;
    syncJumpDropdown();
    const totalSlides = r.slides.length + 1; // 4 teaching slides + 1 quiz slide = 5
    if (slideIdx < 0) slideIdx = 0;
    if (slideIdx >= totalSlides) slideIdx = totalSlides - 1;
    if (slideIdx === r.slides.length && !state.reelsSeen.includes(r.id)) {
      state.reelsSeen.push(r.id); addXP(10);
    }

    const card = document.getElementById("reelCard");
    card.style.background = REEL_GRADS[r.id % REEL_GRADS.length];
    document.getElementById("reelTag").textContent = r.tag;
    document.getElementById("reelCounter").textContent = `टॉपिक ${reelIdx + 1} / ${reelList.length}`;
    document.getElementById("reelEmoji").textContent = r.emoji;
    document.getElementById("reelTitle").textContent = r.title;

    // Story segment bars
    document.getElementById("reelSegBar").innerHTML = Array.from({ length: totalSlides }, (_, i) =>
      `<div class="rseg ${i < slideIdx ? 'done' : i === slideIdx ? 'active' : ''}"></div>`
    ).join("");

    const liked = state.reelsLiked.includes(r.id);
    document.getElementById("reelLike").querySelector("span").textContent = liked ? "❤️" : "🤍";
    document.getElementById("reelLikeTxt").textContent = liked ? "Saved" : "Save";

    const story = document.getElementById("reelStoryCard");
    const body = document.getElementById("reelBody");
    body.style.animation = "none"; void body.offsetWidth; body.style.animation = "";

    if (slideIdx < r.slides.length) {
      const s = r.slides[slideIdx];
      document.getElementById("reelSlideLbl").textContent = s.label || `स्लाइड ${slideIdx + 1}/${totalSlides}`;
      let html = `<h3 class="rstory-h">${s.heading}</h3><p class="rstory-txt">${s.text}</p>`;
      if (s.flow && s.flow.length) {
        html += `<div class="rflow">${s.flow.map((st, idx) => `<span class="rflow-step">${st}</span>${idx < s.flow.length - 1 ? '<span class="rflow-arr">→</span>' : ''}`).join("")}</div>`;
      }
      if (s.bullets && s.bullets.length) {
        html += `<ul class="rbullets">${s.bullets.map(b => `<li>${b}</li>`).join("")}</ul>`;
      }
      if (s.trap) {
        html += `<div class="reel-trap">${s.trap}</div>`;
      }
      story.innerHTML = html;
    } else {
      const q = r.quiz;
      document.getElementById("reelSlideLbl").textContent = `${totalSlides}/${totalSlides} त्वरित परीक्षा जाँच`;
      story.innerHTML = `
        <h3 class="rstory-h">⚡ समझ की जाँच (Quick Check)</h3>
        <p class="rstory-txt" style="font-weight:700;">${q.q}</p>
        <div class="rmq-opts">${q.opts.map((o, i) => `<button class="rmq-btn" data-i="${i}">(${String.fromCharCode(65 + i)}) ${o}</button>`).join("")}</div>
        <div class="rmq-exp" id="rmqExp" style="display:none;"></div>
      `;
      story.querySelectorAll(".rmq-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.i);
          story.querySelectorAll(".rmq-btn").forEach((x, idx) => {
            x.disabled = true;
            if (idx === q.a) x.classList.add("ok");
            else if (idx === i) x.classList.add("bad");
          });
          const ex = document.getElementById("rmqExp");
          ex.innerHTML = `<b>${i === q.a ? "🎉 बिल्कुल सही (+10 XP)!" : "❌ सही उत्तर: " + q.opts[q.a]}</b><br>${q.exp}`;
          ex.style.display = "block";
          if (i === q.a) addXP(10);
        });
      });
    }

    document.getElementById("slideDotLbl").textContent = `${slideIdx + 1} / ${totalSlides}`;
    document.getElementById("slidePrev").disabled = slideIdx === 0;
    document.getElementById("slideNext").textContent = slideIdx === totalSlides - 1 ? "अगला टॉपिक ⤵" : "अगली स्लाइड ›";
  }

  function nextSlide() {
    const r = reelList[reelIdx];
    if (!r) return;
    if (slideIdx < r.slides.length) { slideIdx++; renderReel(); }
    else { nextReel(); }
  }
  function prevSlide() {
    if (slideIdx > 0) { slideIdx--; renderReel(); }
  }
  function nextReel() { reelIdx = (reelIdx + 1) % reelList.length; slideIdx = 0; renderReel(); }
  function prevReel() { reelIdx = (reelIdx - 1 + reelList.length) % reelList.length; slideIdx = 0; renderReel(); }

  function stopReelAuto() {
    clearInterval(autoTimer); autoTimer = null;
    const ab = document.getElementById("reelAuto");
    if (ab) { ab.classList.remove("active"); ab.querySelector("span").textContent = "▶️"; }
  }
  document.getElementById("slideNext").addEventListener("click", nextSlide);
  document.getElementById("slidePrev").addEventListener("click", prevSlide);
  document.getElementById("reelNext").addEventListener("click", nextReel);
  document.getElementById("reelPrev").addEventListener("click", prevReel);
  document.getElementById("reelLike").addEventListener("click", () => {
    const id = reelList[reelIdx].id;
    const k = state.reelsLiked.indexOf(id);
    if (k >= 0) state.reelsLiked.splice(k, 1); else state.reelsLiked.push(id);
    save(); renderReel();
  });
  document.getElementById("reelAuto").addEventListener("click", (e) => {
    if (autoTimer) { stopReelAuto(); return; }
    e.currentTarget.classList.add("active");
    e.currentTarget.querySelector("span").textContent = "⏸️";
    autoTimer = setInterval(nextSlide, 9000);
  });
  document.getElementById("reelSpeak").addEventListener("click", () => {
    if (!("speechSynthesis" in window)) { alert("आपके ब्राउज़र में Voice/TTS उपलब्ध नहीं है।"); return; }
    speechSynthesis.cancel();
    const r = reelList[reelIdx];
    let msg = "";
    if (slideIdx < r.slides.length) {
      const s = r.slides[slideIdx];
      msg = `${r.title}. ${s.heading}. ${s.text}. ${(s.bullets || []).join(". ")}. ${s.trap || ""}`;
    } else {
      msg = `क्विज़ प्रश्न: ${r.quiz.q}`;
    }
    const u = new SpeechSynthesisUtterance(msg);
    u.lang = "hi-IN"; u.rate = 0.96;
    speechSynthesis.speak(u);
  });
  document.getElementById("reelFilters").addEventListener("click", (e) => {
    if (!e.target.classList.contains("chip")) return;
    document.querySelectorAll("#reelFilters .chip").forEach(c => c.classList.remove("active"));
    e.target.classList.add("active");
    const cat = e.target.dataset.cat;
    reelList = cat === "all" ? DEEP_REELS.slice() : DEEP_REELS.filter(r => r.cat === cat);
    reelIdx = 0; slideIdx = 0; stopReelAuto(); renderReel();
  });
  // Horizontal swipe = slides, Vertical swipe = topics!
  let touchX = 0, touchY = 0;
  document.getElementById("reelCard").addEventListener("touchstart", e => {
    touchX = e.touches[0].clientX; touchY = e.touches[0].clientY;
  }, { passive: true });
  document.getElementById("reelCard").addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 45) {
      if (dx < 0) nextSlide(); else prevSlide();
    } else if (Math.abs(dy) > 55) {
      if (dy < 0) nextReel(); else prevReel();
    }
  }, { passive: true });
  document.addEventListener("keydown", e => {
    if (currentTab !== "reels") return;
    if (e.key === "ArrowRight") nextSlide();
    if (e.key === "ArrowLeft") prevSlide();
    if (e.key === "ArrowDown") nextReel();
    if (e.key === "ArrowUp") prevReel();
  });

  // ==================== 3. INTERACTIVE MP MAP ====================
  const PIN_COLORS = { history: "#f59e0b", geo: "#38bdf8", mineral: "#ef4444", tribe: "#22c55e", ca2026: "#c084fc" };
  const PIN_LABELS = { history: "इतिहास व शैलचित्र", geo: "पर्वत, नदियाँ व बाँध", mineral: "खनिज एवं ऊर्जा", tribe: "जनजाति एवं संस्थान", ca2026: "2026 हॉटस्पॉट" };
  let activeLayer = "all", selectedPin = null;

  function renderPins() {
    const grp = document.getElementById("mpPinsGroup");
    const list = activeLayer === "all" ? MAP_PINS : MAP_PINS.filter(p => p.cat === activeLayer);
    grp.innerHTML = list.map(p => {
      const col = PIN_COLORS[p.cat];
      const done = state.pinsDone.includes(p.id);
      const sel = selectedPin === p.id;
      return `<g class="mp-pin" data-pid="${p.id}" transform="translate(${p.x},${p.y})">
        <circle class="pulse" r="8" fill="${col}" opacity="0.55"></circle>
        <circle r="${sel ? 10 : 7.5}" fill="${col}" stroke="${done ? '#ffffff' : '#0f172a'}" stroke-width="${sel ? 3 : 2}" filter="url(#glow)"></circle>
        ${done ? '<text y="3.5" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">✓</text>' : ''}
      </g>`;
    }).join("");
    grp.querySelectorAll(".mp-pin").forEach(el => {
      el.addEventListener("click", () => selectPin(el.dataset.pid));
    });
    updateHUD();
  }
  function selectPin(id) {
    selectedPin = id;
    const p = MAP_PINS.find(x => x.id === id);
    if (!p) return;
    renderPins();
    const done = state.pinsDone.includes(p.id);
    const panel = document.getElementById("mapDetail");
    panel.innerHTML = `
      <span class="pin-tag" style="background:${PIN_COLORS[p.cat]}">${PIN_LABELS[p.cat]}</span>
      <span class="pyq-badge">${p.pyq}</span>
      <h3>📍 ${p.name}</h3>
      <ul class="fact-list">${p.facts.map(f => `<li>${f}</li>`).join("")}</ul>
      <button class="btn ${done ? 'sec' : 'ok'}" id="pinMarkBtn">${done ? '✓ सीख लिया गया (हटाएँ)' : '✓ मैंने याद कर लिया (+5 XP)'}</button>
    `;
    document.getElementById("pinMarkBtn").addEventListener("click", () => {
      const k = state.pinsDone.indexOf(p.id);
      if (k >= 0) state.pinsDone.splice(k, 1);
      else { state.pinsDone.push(p.id); addXP(5); }
      save(); selectPin(p.id);
    });
  }
  document.getElementById("mapLayers").addEventListener("click", (e) => {
    if (!e.target.classList.contains("chip")) return;
    document.querySelectorAll("#mapLayers .chip").forEach(c => c.classList.remove("active"));
    e.target.classList.add("active");
    activeLayer = e.target.dataset.layer;
    renderPins();
  });

  // ==================== 4. LIVE ANIMATION & FORMULA LAB ====================
  let activeSim = "carnot", imAnim = null, rectAnim = null;
  document.getElementById("labTabs").addEventListener("click", (e) => {
    if (!e.target.classList.contains("chip")) return;
    document.querySelectorAll("#labTabs .chip").forEach(c => c.classList.remove("active"));
    e.target.classList.add("active");
    activeSim = e.target.dataset.sim;
    renderSim(activeSim);
  });

  function stopLabLoops() { cancelAnimationFrame(imAnim); imAnim = null; cancelAnimationFrame(rectAnim); rectAnim = null; }

  function renderSim(id) {
    stopLabLoops();
    const box = document.getElementById("labContainer");
    if (id === "carnot") {
      box.innerHTML = `
        <h2>🔥 Carnot Cycle &amp; Otto Cycle Live Simulator</h2>
        <p class="lab-sub">स्लाइडर घुमाकर तापमान (T<sub>H</sub>, T<sub>L</sub>) और संपीड़न अनुपात (r) का दक्षता (η%) व COP पर लाइव प्रभाव देखें!</p>
        <div class="lab-grid">
          <svg class="sim-svg" viewBox="0 0 360 230" id="carnotSvg"></svg>
          <div class="ctrl-box">
            <div class="ctrl"><label><span>T<sub>H</sub> (Source K)</span><b id="thVal">600 K</b></label><input type="range" id="thSl" min="400" max="1200" value="600" step="20"></div>
            <div class="ctrl"><label><span>T<sub>L</sub> (Sink K)</span><b id="tlVal">300 K</b></label><input type="range" id="tlSl" min="200" max="380" value="300" step="10"></div>
            <div class="ctrl"><label><span>Otto Compression Ratio (r)</span><b id="rVal">8</b></label><input type="range" id="rSl" min="4" max="14" value="8" step="0.5"></div>
            <div class="readout-grid">
              <div class="readout"><small>Carnot η = 1 − T<sub>L</sub>/T<sub>H</sub></small><b id="etaC">50.0%</b></div>
              <div class="readout"><small>Carnot COP<sub>R</sub></small><b id="copC">1.00</b></div>
              <div class="readout"><small>Otto η (γ=1.4)</small><b id="etaO">56.5%</b></div>
              <div class="readout"><small>Heat Pump COP<sub>HP</sub></small><b id="copH">2.00</b></div>
            </div>
          </div>
        </div>`;
      const draw = () => {
        const TH = +thSl.value, TL = +tlSl.value, r = +rSl.value;
        const etaC = (1 - TL / TH) * 100;
        const copR = TL / (TH - TL);
        const etaO = (1 - 1 / Math.pow(r, 0.4)) * 100;
        thVal.textContent = TH + " K"; tlVal.textContent = TL + " K"; rVal.textContent = r;
        document.getElementById("etaC").textContent = etaC.toFixed(1) + "%";
        document.getElementById("copC").textContent = copR.toFixed(2);
        document.getElementById("etaO").textContent = etaO.toFixed(1) + "%";
        document.getElementById("copH").textContent = (copR + 1).toFixed(2);
        // P-V stylized Carnot + Otto comparison bar
        const h1 = 42 + (TH - 400) / 16, h2 = 165 + (TL - 200) / 8;
        document.getElementById("carnotSvg").innerHTML = `
          <line x1="40" y1="20" x2="40" y2="200" stroke="#94a3b8" stroke-width="1.8"/>
          <line x1="40" y1="200" x2="340" y2="200" stroke="#94a3b8" stroke-width="1.8"/>
          <text x="15" y="34" fill="#cbd5e1" font-size="11">P</text>
          <text x="328" y="218" fill="#cbd5e1" font-size="11">V</text>
          <path d="M 85 ${185 - h1 * 0.9} Q 150 ${160 - h1 * 0.45} 215 ${150 - h1 * 0.2} Q 255 ${165 - h1 * 0.05} 295 ${h2} Q 225 ${h2 + 10} 150 ${h2 - 2} Q 110 ${150 - h1 * 0.35} 85 ${185 - h1 * 0.9} Z"
            fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2.6"/>
          <text x="148" y="${Math.max(40, 155 - h1 * 0.55)}" fill="#fde68a" font-size="11" font-weight="700">1→2 Isothermal (T_H=${TH}K)</text>
          <text x="148" y="${Math.min(194, h2 + 18)}" fill="#7dd3fc" font-size="10.5">3→4 Isothermal (T_L=${TL}K)</text>
          <text x="58" y="220" fill="#4ade80" font-size="11" font-weight="700">Same r: η_Otto (${etaO.toFixed(1)}%) &gt; η_Dual &gt; η_Diesel</text>
        `;
      };
      ["thSl", "tlSl", "rSl"].forEach(i => document.getElementById(i).addEventListener("input", draw));
      draw();
    } else if (id === "im") {
      box.innerHTML = `
        <h2>⚙️ 3-Phase Induction Motor — Rotating Magnetic Field &amp; Slip</h2>
        <p class="lab-sub">स्टेटस का नीला <b>RMF (N<sub>s</sub>)</b> बनाम पीला <b>रोटर (N)</b> लाइव घूमता देखें — slip और rotor frequency (f<sub>r</sub> = s·f) तुरंत निकालें!</p>
        <div class="lab-grid">
          <svg class="sim-svg" viewBox="0 0 320 240" id="imSvg">
            <circle cx="160" cy="120" r="88" fill="none" stroke="#38bdf8" stroke-width="10" stroke-dasharray="18,10" opacity="0.5"/>
            <g id="rmfG"><line x1="160" y1="120" x2="160" y2="34" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/><circle cx="160" cy="34" r="6" fill="#38bdf8"/></g>
            <circle cx="160" cy="120" r="54" fill="#1e293b" stroke="#fbbf24" stroke-width="4"/>
            <g id="rotG">
              <line x1="160" y1="68" x2="160" y2="172" stroke="#fbbf24" stroke-width="3" opacity="0.65"/>
              <line x1="108" y1="120" x2="212" y2="120" stroke="#fbbf24" stroke-width="3" opacity="0.65"/>
              <circle cx="160" cy="72" r="6" fill="#fbbf24"/>
            </g>
            <text x="16" y="24" fill="#38bdf8" font-size="11" font-weight="700">● Stator RMF (N_s)</text>
            <text x="16" y="42" fill="#fbbf24" font-size="11" font-weight="700">● Rotor (N)</text>
          </svg>
          <div class="ctrl-box">
            <div class="ctrl"><label><span>Poles (P)</span><b id="pVal">4</b></label><input type="range" id="pSl" min="2" max="8" step="2" value="4"></div>
            <div class="ctrl"><label><span>Frequency (f Hz)</span><b id="fVal">50 Hz</b></label><input type="range" id="fSl" min="50" max="60" step="10" value="50"></div>
            <div class="ctrl"><label><span>Rotor Speed (N rpm)</span><b id="nVal">1440 rpm</b></label><input type="range" id="nSl" min="0" max="1800" step="30" value="1440"></div>
            <div class="readout-grid">
              <div class="readout"><small>Sync Speed N<sub>s</sub></small><b id="nsOut">1500 rpm</b></div>
              <div class="readout"><small>Slip (s)</small><b id="sOut">4.0%</b></div>
              <div class="readout"><small>Rotor Freq f<sub>r</sub> = s·f</small><b id="frOut">2.0 Hz</b></div>
              <div class="readout"><small>State</small><b id="stOut">Running</b></div>
            </div>
          </div>
        </div>`;
      let a1 = 0, a2 = 0, nsCur = 1500, nCur = 1440;
      const calc = () => {
        const P = +pSl.value, f = +fSl.value, Ns = 120 * f / P;
        nSl.max = Ns; if (+nSl.value > Ns) nSl.value = Ns;
        const N = +nSl.value, s = (Ns - N) / Ns, fr = s * f;
        pVal.textContent = P; fVal.textContent = f + " Hz"; nVal.textContent = N + " rpm";
        nsOut.textContent = Ns + " rpm"; sOut.textContent = (s * 100).toFixed(1) + "%";
        frOut.textContent = fr.toFixed(2) + " Hz";
        stOut.textContent = N === 0 ? "Standstill (s=1)" : (s === 0 ? "Sync (no torque)" : "Motoring");
        nsCur = Ns; nCur = N;
      };
      ["pSl", "fSl", "nSl"].forEach(i => document.getElementById(i).addEventListener("input", calc));
      calc();
      const loop = () => {
        a1 = (a1 + nsCur / 700) % 360;
        a2 = (a2 + nCur / 700) % 360;
        const r1 = document.getElementById("rmfG"), r2 = document.getElementById("rotG");
        if (!r1 || !r2) return;
        r1.setAttribute("transform", `rotate(${a1} 160 120)`);
        r2.setAttribute("transform", `rotate(${a2} 160 120)`);
        imAnim = requestAnimationFrame(loop);
      };
      loop();
    } else if (id === "conic") {
      box.innerHTML = `
        <h2>📐 Conic Sections Eccentricity (e) Morph Simulator</h2>
        <p class="lab-sub">उत्केंद्रता <b>e</b> को 0 से 1.8 तक खिसकाएँ और देखें कैसे आकार <b>Circle → Ellipse → Parabola → Hyperbola</b> में बदलता है!</p>
        <div class="lab-grid">
          <svg class="sim-svg" viewBox="0 0 360 240" id="conicSvg"></svg>
          <div class="ctrl-box">
            <div class="ctrl"><label><span>Eccentricity (e)</span><b id="eVal">0.70</b></label><input type="range" id="eSl" min="0" max="1.8" step="0.05" value="0.7"></div>
            <div class="readout-grid">
              <div class="readout"><small>Conic Type</small><b id="cType">Ellipse</b></div>
              <div class="readout"><small>BIS A2 Sheet</small><b>420×594 mm</b></div>
            </div>
            <div class="tip-card" style="margin:0;font-size:12px;">
              <b>PYQ याद रखें:</b> Circle <code>e=0</code> • Ellipse <code>e&lt;1</code> • Parabola <code>e=1</code> • Hyperbola <code>e&gt;1</code> • Rect. Hyperbola <code>e=√2</code>
            </div>
          </div>
        </div>`;
      const drawC = () => {
        const e = +eSl.value; eVal.textContent = e.toFixed(2);
        let name = "Circle", col = "#22c55e", shape = "";
        if (e === 0) {
          shape = `<circle cx="180" cy="120" r="70" fill="rgba(34,197,94,0.2)" stroke="${col}" stroke-width="3"/>`;
        } else if (e < 1) {
          name = "Ellipse (e < 1)"; col = "#38bdf8";
          const rx = 105, ry = rx * Math.sqrt(1 - e * e);
          shape = `<ellipse cx="180" cy="120" rx="${rx}" ry="${Math.max(12, ry)}" fill="rgba(56,189,248,0.2)" stroke="${col}" stroke-width="3"/>`;
        } else if (Math.abs(e - 1) < 0.03) {
          name = "Parabola (e = 1)"; col = "#fbbf24";
          shape = `<path d="M 310 35 Q 60 120 310 205" fill="none" stroke="${col}" stroke-width="3.5"/>`;
        } else {
          name = "Hyperbola (e > 1)"; col = "#f472b6";
          const sp = 28 + (e - 1) * 35;
          shape = `<path d="M ${180 - sp - 65} 30 Q ${180 - sp} 120 ${180 - sp - 65} 210 M ${180 + sp + 65} 30 Q ${180 + sp} 120 ${180 + sp + 65} 210" fill="none" stroke="${col}" stroke-width="3.2"/>`;
        }
        cType.textContent = name;
        conicSvg.innerHTML = `<line x1="15" y1="120" x2="345" y2="120" stroke="#475569" stroke-dasharray="4,4"/><line x1="180" y1="10" x2="180" y2="230" stroke="#475569" stroke-dasharray="4,4"/>${shape}<text x="16" y="24" fill="${col}" font-size="13" font-weight="700">${name}  (e = ${e.toFixed(2)})</text>`;
      };
      eSl.addEventListener("input", drawC); drawC();
    } else if (id === "osi") {
      const layers = [
        ["7. Application", "HTTP (80), HTTPS (443), SMTP (25), DNS (53)"],
        ["6. Presentation", "Encryption, Compression, Formatting"],
        ["5. Session", "Dialog Control & Session Management"],
        ["4. Transport", "TCP / UDP • Segments • Flow Control"],
        ["3. Network", "IP Addressing • Router • Packets"],
        ["2. Data Link", "MAC • Switch / Bridge • Frames"],
        ["1. Physical", "Bits • Cables • Hub / Repeater"],
      ];
      box.innerHTML = `
        <h2>🌐 OSI 7-Layer Packet Journey Animator</h2>
        <p class="lab-sub"><b>Send Packet</b> दबाएँ और देखें डेटा कैसे Layer 7 से Layer 1 तक जाता है (प्रोटोकॉल व डिवाइस याद रखने के लिए बेस्ट!)</p>
        <div class="lab-grid">
          <div class="osi-stack" id="osiStack">${layers.map((l, i) => `<div class="osi-layer" data-idx="${i}"><b>${l[0]}</b><span>${l[1]}</span></div>`).join("")}</div>
          <div class="ctrl-box">
            <button class="btn pri" id="osiGo">🚀 Send Packet (7 → 1)</button>
            <button class="btn sec" id="osiUp">⬆️ Receive Packet (1 → 7)</button>
            <div class="tip-card" style="margin:0;font-size:12.5px;" id="osiNote">क्लिक करके एनिमेशन शुरू करें! PYQ 2023: <b>Repeater = Physical Layer</b> • <b>SMTP = Port 25</b></div>
          </div>
        </div>`;
      const runOsi = (down) => {
        let step = down ? 0 : 6;
        const els = document.querySelectorAll(".osi-layer");
        const iv = setInterval(() => {
          els.forEach(x => x.classList.remove("lit"));
          els[step].classList.add("lit");
          document.getElementById("osiNote").innerHTML = `<b>${layers[step][0]}:</b> ${layers[step][1]}`;
          step += down ? 1 : -1;
          if (step < 0 || step > 6) clearInterval(iv);
        }, 550);
      };
      osiGo.addEventListener("click", () => runOsi(true));
      osiUp.addEventListener("click", () => runOsi(false));
    } else if (id === "rect") {
      box.innerHTML = `
        <h2>〰️ Rectifier Waveform Comparator (Live AC → DC)</h2>
        <p class="lab-sub">तीनों रेक्टिफ़ायर प्रकार बदलकर लाइव आउटपुट वेवफ़ॉर्म, <b>Efficiency (η)</b>, <b>Ripple (γ)</b> और <b>PIV</b> की तुलना करें!</p>
        <div class="lab-grid">
          <svg class="sim-svg" viewBox="0 0 360 200" id="rectSvg"></svg>
          <div class="ctrl-box">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn sec" data-rt="hw">Half-Wave</button>
              <button class="btn sec" data-rt="ct">Center-Tap FW</button>
              <button class="btn pri" data-rt="br">Bridge FW</button>
            </div>
            <div class="readout-grid">
              <div class="readout"><small>Max Efficiency η</small><b id="rEta">81.2%</b></div>
              <div class="readout"><small>Ripple Factor γ</small><b id="rGam">0.482</b></div>
              <div class="readout"><small>PIV Rating</small><b id="rPiv">V_m</b></div>
              <div class="readout"><small>I_dc Formula</small><b id="rIdc">2I_m / π</b></div>
            </div>
          </div>
        </div>`;
      let mode = "br", phase = 0;
      const spec = { hw: ["40.6%", "1.21", "V_m", "I_m / π"], ct: ["81.2%", "0.482", "2 V_m", "2I_m / π"], br: ["81.2%", "0.482", "V_m ✓", "2I_m / π"] };
      box.querySelectorAll("[data-rt]").forEach(b => b.addEventListener("click", () => {
        mode = b.dataset.rt;
        box.querySelectorAll("[data-rt]").forEach(x => x.className = x === b ? "btn pri" : "btn sec");
        [rEta.textContent, rGam.textContent, rPiv.textContent, rIdc.textContent] = spec[mode];
      }));
      const drawR = () => {
        phase += 0.06;
        let pIn = "M ", pOut = "M ";
        for (let x = 0; x <= 320; x += 4) {
          const s = Math.sin(x * 0.05 + phase);
          const yIn = 120 - s * 55;
          const outVal = mode === "hw" ? Math.max(0, s) : Math.abs(s);
          const yOut = 120 - outVal * 55;
          pIn += `${x + 20} ${yIn.toFixed(1)} ` + (x < 320 ? "L " : "");
          pOut += `${x + 20} ${yOut.toFixed(1)} ` + (x < 320 ? "L " : "");
        }
        const svg = document.getElementById("rectSvg");
        if (!svg) return;
        svg.innerHTML = `<line x1="20" y1="120" x2="340" y2="120" stroke="#64748b" stroke-dasharray="4,4"/><path d="${pIn}" fill="none" stroke="rgba(148,163,184,0.45)" stroke-width="1.8"/><path d="${pOut}" fill="none" stroke="#22c55e" stroke-width="3"/><text x="22" y="24" fill="#94a3b8" font-size="11">--- Input AC</text><text x="125" y="24" fill="#22c55e" font-size="11" font-weight="700">— Rectified Output (${mode.toUpperCase()})</text>`;
        rectAnim = requestAnimationFrame(drawR);
      };
      drawR();
    } else if (id === "pmsetu") {
      box.innerHTML = `
        <h2>🏛️ PM-SETU (₹60,000 Cr) — Hub &amp; Spoke Architecture</h2>
        <p class="lab-sub">आगामी ITI Principal परीक्षा 2027 का #1 सबसे संभावित योजना प्रश्न — पूरी फंडिंग व संरचना एक नज़र में!</p>
        <div class="lab-grid">
          <svg class="sim-svg" viewBox="0 0 360 220">
            <rect x="115" y="18" width="130" height="44" rx="10" fill="#1d4ed8" stroke="#93c5fd" stroke-width="2"/>
            <text x="180" y="38" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">200 HUB ITIs</text>
            <text x="180" y="54" text-anchor="middle" fill="#dbeafe" font-size="10">SPV + Anchor Industry</text>
            <line x1="145" y1="62" x2="65" y2="120" stroke="#fbbf24" stroke-width="2.5" stroke-dasharray="5,4"/>
            <line x1="180" y1="62" x2="180" y2="120" stroke="#fbbf24" stroke-width="2.5" stroke-dasharray="5,4"/>
            <line x1="215" y1="62" x2="295" y2="120" stroke="#fbbf24" stroke-width="2.5" stroke-dasharray="5,4"/>
            <rect x="18" y="120" width="95" height="40" rx="8" fill="#0f766e"/><text x="65" y="144" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="700">800 Spoke ITIs</text>
            <rect x="128" y="120" width="104" height="40" rx="8" fill="#6d28d9"/><text x="180" y="138" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="700">5 NSTIs → NCOEs</text><text x="180" y="152" text-anchor="middle" fill="#e9d5ff" font-size="8.5">BBSR, MAA, HYD, KNP, LDH</text>
            <rect x="248" y="120" width="95" height="40" rx="8" fill="#b45309"/><text x="295" y="144" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="700">Smart/XR Labs</text>
            <text x="180" y="196" text-anchor="middle" fill="#fde68a" font-size="11.5" font-weight="700">Total: 1,000 Upgraded Govt. ITIs</text>
          </svg>
          <div>
            <small><b>Central Share (50%) — ₹30,000 Cr (50% WB/ADB co-financed)</b></small>
            <div class="bar-track"><div class="bar-fill" style="width:100%;background:#1d4ed8">₹30,000 Cr (50%)</div></div>
            <small><b>State Share (33.3%) — ₹20,000 Cr</b></small>
            <div class="bar-track"><div class="bar-fill" style="width:66.7%;background:#0f766e">₹20,000 Cr (33.3%)</div></div>
            <small><b>Industry Contribution (16.7%) — ₹10,000 Cr</b></small>
            <div class="bar-track"><div class="bar-fill" style="width:33.3%;background:#d97706">₹10,000 Cr</div></div>
            <div class="readout-grid">
              <div class="readout"><small>BE 2025–26</small><b>₹3,000 Cr</b></div>
              <div class="readout"><small>BE 2026–27 (+104.7%)</small><b>₹6,140.50 Cr</b></div>
            </div>
          </div>
        </div>`;
    }
  }

  // ==================== 5. 3D FLASHCARDS ====================
  let fcList = FLASHCARDS.slice(), fcIdx = 0;
  function renderCard() {
    const c = fcList[fcIdx];
    if (!c) return;
    document.getElementById("fcFlipBox").classList.remove("flipped");
    document.getElementById("fcProgress").textContent = `कार्ड ${fcIdx + 1} / ${fcList.length} • याद किए: ${state.cardsKnown.length}/${FLASHCARDS.length}`;
    document.getElementById("fcBadge").textContent = c.t;
    document.getElementById("fcFront").textContent = c.f;
    document.getElementById("fcBack").textContent = c.b;
  }
  document.getElementById("fcFlipBox").addEventListener("click", () => {
    document.getElementById("fcFlipBox").classList.toggle("flipped");
  });
  document.getElementById("fcNext").addEventListener("click", () => { fcIdx = (fcIdx + 1) % fcList.length; renderCard(); });
  document.getElementById("fcPrev").addEventListener("click", () => { fcIdx = (fcIdx - 1 + fcList.length) % fcList.length; renderCard(); });
  document.getElementById("fcAgain").addEventListener("click", () => { fcIdx = (fcIdx + 1) % fcList.length; renderCard(); });
  document.getElementById("fcKnow").addEventListener("click", () => {
    const key = fcList[fcIdx].f;
    if (!state.cardsKnown.includes(key)) { state.cardsKnown.push(key); addXP(5); }
    fcIdx = (fcIdx + 1) % fcList.length;
    save(); renderCard();
  });
  document.getElementById("fcFilters").addEventListener("click", (e) => {
    if (!e.target.classList.contains("chip")) return;
    document.querySelectorAll("#fcFilters .chip").forEach(c => c.classList.remove("active"));
    e.target.classList.add("active");
    const cat = e.target.dataset.fcat;
    fcList = cat === "all" ? FLASHCARDS.slice() : FLASHCARDS.filter(x => x.c === cat);
    fcIdx = 0; renderCard();
  });

  // ==================== 6. SMART QUIZ ENGINE (3R - W) ====================
  let qDeck = [], qPos = 0, qRight = 0, qWrong = 0, qSkip = 0, qTimerIv = null, qSecs = 0;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function startQuiz(mode) {
    if (mode === "rapid10") qDeck = shuffle(QUIZ_BANK).slice(0, 10);
    else if (mode === "mini25") qDeck = shuffle(QUIZ_BANK).slice(0, 25);
    else qDeck = shuffle(QUIZ_BANK.filter(x => x.grp === mode));
    qPos = 0; qRight = 0; qWrong = 0; qSkip = 0; qSecs = 0;
    document.getElementById("quizSetup").style.display = "none";
    document.getElementById("quizResult").style.display = "none";
    document.getElementById("quizPlay").style.display = "block";
    clearInterval(qTimerIv);
    qTimerIv = setInterval(() => {
      qSecs++;
      document.getElementById("qTimer").textContent = `⏱️ ${String(Math.floor(qSecs / 60)).padStart(2, "0")}:${String(qSecs % 60).padStart(2, "0")}`;
    }, 1000);
    renderQ();
  }
  function renderQ() {
    const q = qDeck[qPos];
    const score = 3 * qRight - qWrong;
    document.getElementById("qProg").textContent = `Q ${qPos + 1} / ${qDeck.length}`;
    document.getElementById("qScore").textContent = `अंक: ${score}`;
    document.getElementById("qTag").textContent = `${q.tag} • Q#${q.id}`;
    document.getElementById("qText").innerHTML = q.hi_q ? `${q.hi_q}<em>${q.en_q}</em>` : q.en_q;
    document.getElementById("qExp").style.display = "none";
    document.getElementById("qNext").style.display = "none";
    document.getElementById("qSkip").style.display = "inline-block";

    const optsBox = document.getElementById("qOpts");
    optsBox.innerHTML = ["A", "B", "C", "D"].map(k => `<button class="q-opt" data-k="${k}"><b>(${k})</b> ${q.opts[k]}</button>`).join("");
    optsBox.querySelectorAll(".q-opt").forEach(b => b.addEventListener("click", () => answerQ(b.dataset.k)));
  }
  function answerQ(k) {
    const q = qDeck[qPos];
    document.querySelectorAll(".q-opt").forEach(b => {
      b.disabled = true;
      if (b.dataset.k === q.ans) b.classList.add("correct");
      else if (b.dataset.k === k) b.classList.add("wrong");
    });
    if (k === q.ans) { qRight++; addXP(15); }
    else { qWrong++; save(); }
    document.getElementById("qScore").textContent = `अंक: ${3 * qRight - qWrong}`;
    const exp = document.getElementById("qExp");
    exp.innerHTML = `<b>✅ सही उत्तर: (${q.ans})</b><br><b>हिंदी:</b> ${q.hi_exp.replace(/\n/g, "<br>")}<br><b>English:</b> ${q.en_exp.replace(/\n/g, "<br>")}`;
    exp.style.display = "block";
    document.getElementById("qSkip").style.display = "none";
    document.getElementById("qNext").style.display = "inline-block";
  }
  function advanceQ() {
    qPos++;
    if (qPos >= qDeck.length) finishQuiz();
    else renderQ();
  }
  function finishQuiz() {
    clearInterval(qTimerIv);
    const score = 3 * qRight - qWrong, max = qDeck.length * 3;
    const pct = max ? Math.round((Math.max(0, score) / max) * 100) : 0;
    if (score > state.bestQuiz) { state.bestQuiz = score; save(); }
    document.getElementById("quizPlay").style.display = "none";
    const res = document.getElementById("quizResult");
    res.style.display = "block";
    res.innerHTML = `
      <h2>🎯 क्विज़ परिणाम (3R − W)</h2>
      <div class="score-big">${score} / ${max}</div>
      <p>${pct >= 70 ? "🔥 उत्कृष्ट! चयन स्तर की तैयारी!" : pct >= 40 ? "👍 अच्छा प्रयास — पासिंग ज़ोन से ऊपर, रिवीज़न बढ़ाएँ!" : "📚 और अभ्यास की ज़रूरत है — रील्स व फ़्लैशकार्ड देखें!"}</p>
      <div class="mini-stat-row" style="max-width:420px;margin:14px auto;">
        <div><b style="color:#22c55e">${qRight}</b><span>सही (+${qRight * 3})</span></div>
        <div><b style="color:#ef4444">${qWrong}</b><span>गलत (−${qWrong})</span></div>
      </div>
      <p style="font-size:12.5px;color:var(--muted);">छोड़े: ${qSkip} • समय: ${Math.floor(qSecs / 60)}m ${qSecs % 60}s</p>
      <button class="btn pri" id="qBackBtn">↩️ नया क्विज़ शुरू करें</button>
    `;
    document.getElementById("qBackBtn").addEventListener("click", () => {
      res.style.display = "none";
      document.getElementById("quizSetup").style.display = "block";
    });
  }
  document.querySelectorAll(".qmode").forEach(b => b.addEventListener("click", () => startQuiz(b.dataset.mode)));
  document.getElementById("qSkip").addEventListener("click", () => { qSkip++; advanceQ(); });
  document.getElementById("qNext").addEventListener("click", advanceQ);
  document.getElementById("qQuit").addEventListener("click", () => {
    clearInterval(qTimerIv);
    document.getElementById("quizPlay").style.display = "none";
    document.getElementById("quizSetup").style.display = "block";
  });

  // ==================== 7. DAILY CURRENT AFFAIRS ====================
  let caIdx = 0;
  function renderCA() {
    const feed = window.DAILY_CA || [];
    const sub = document.getElementById("homeCaSub");
    if (sub && feed.length) {
      sub.textContent = `नवीनतम: ${feed[0].label} • कुल ${feed.length} दिन सेव • रोज़ रात 8:00 बजे ऑटो-अपडेट`;
    }
    const banner = document.getElementById("caNotifBanner");
    const dateBar = document.getElementById("caDateBar");
    const box = document.getElementById("caContent");
    if (!feed.length) {
      box.innerHTML = `<div class="ca-card">अभी कोई डेली अपडेट उपलब्ध नहीं है।</div>`;
      return;
    }
    const item = feed[caIdx] || feed[0];
    banner.className = "ca-notif " + (item.notificationReleased ? "released" : "pending");
    banner.innerHTML = `<b>${item.notificationReleased ? "🚨 आधिकारिक नोटिफिकेशन जारी!" : "📢 नोटिफिकेशन स्थिति (mppsc.mp.gov.in):"}</b> ${item.notificationStatus}`;

    dateBar.innerHTML = feed.map((d, i) => {
      const done = (state.caRead || []).includes(d.date);
      return `<button class="chip ${i === caIdx ? 'active' : ''}" data-ci="${i}">${done ? '✓ ' : '📅 '}${d.label}</button>`;
    }).join("");
    dateBar.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
      caIdx = Number(b.dataset.ci);
      renderCA();
    }));

    const isRead = (state.caRead || []).includes(item.date);
    box.innerHTML = `
      <div class="ca-card">
        <h3>🇮🇳 मध्यप्रदेश विशेष — ${item.label}</h3>
        <ul class="ca-list">${item.mp.map(x => `<li>${x}</li>`).join("")}</ul>
      </div>
      <div class="ca-card">
        <h3>🌍 राष्ट्रीय, कौशल विकास एवं प्रौद्योगिकी</h3>
        <ul class="ca-list">${item.national.map(x => `<li>${x}</li>`).join("")}</ul>
      </div>
      <div class="ca-card">
        <h3>⚡ आज के संभावित MCQ (${item.mcqs.length})</h3>
        ${item.mcqs.map((m, mi) => `
          <div class="ca-mcq" data-mi="${mi}">
            <p>${mi + 1}. ${m.q}</p>
            <div class="ca-mcq-opts">
              ${m.opts.map((o, oi) => `<button class="ca-mcq-btn" data-oi="${oi}">(${String.fromCharCode(65 + oi)}) ${o}</button>`).join("")}
            </div>
            <div class="ca-mcq-exp" style="display:none;">✅ <b>${m.opts[m.a]}</b> — ${m.exp}</div>
          </div>
        `).join("")}
        <div class="ca-footer">
          <button class="btn ${isRead ? 'sec' : 'ok'}" id="caReadBtn">${isRead ? '✓ आज का अपडेट पढ़ा हुआ' : '✓ पूरा पढ़ लिया (+10 XP)'}</button>
          <a class="btn pri" href="https://docs.google.com/document/d/1RkhAmp3B2EiZYth9JgteZ-FVUzhlz14waD_gDaXZmQw/edit" target="_blank" rel="noopener" style="text-decoration:none;">📄 Google Doc खोलें</a>
        </div>
      </div>
    `;
    box.querySelectorAll(".ca-mcq").forEach(card => {
      const mi = Number(card.dataset.mi);
      const m = item.mcqs[mi];
      card.querySelectorAll(".ca-mcq-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const oi = Number(btn.dataset.oi);
          card.querySelectorAll(".ca-mcq-btn").forEach((x, idx) => {
            x.disabled = true;
            if (idx === m.a) x.classList.add("ok");
            else if (idx === oi) x.classList.add("bad");
          });
          card.querySelector(".ca-mcq-exp").style.display = "block";
          if (oi === m.a) addXP(10);
        });
      });
    });
    document.getElementById("caReadBtn").addEventListener("click", () => {
      state.caRead = state.caRead || [];
      const idx = state.caRead.indexOf(item.date);
      if (idx >= 0) state.caRead.splice(idx, 1);
      else { state.caRead.push(item.date); addXP(10); }
      save(); renderCA();
    });
  }

  // ==================== 8. SUBJECT-WISE DEEP STUDY ====================
  const STUDY_MODS = window.STUDY_MODULES || [];
  let studyCat = "all", studyQuery = "", activeModId = null;

  const STUDY_GROUPS = [
    { key: "parta", label: "🇮🇳 खंड 'अ': सामान्य ज्ञान (50 Qs • 150 अंक • द्विभाषी)" },
    { key: "skill", label: "🎓 खंड 'ब' (Topics 1–4): सबसे ज़्यादा हाई-यील्ड (~40 Qs • ~120 अंक 🔥)" },
    { key: "engg", label: "⚙️ खंड 'ब' (Topics 5–10): इंजीनियरिंग कोर (~60 Qs • 180 अंक • अंग्रेज़ी)" },
    { key: "pattern", label: "📊 2026 MPPSC पेपर पैटर्न डीप विश्लेषण" },
  ];

  function plainTextOf(htmlStr) {
    return (htmlStr || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").toLowerCase();
  }

  function findMatchHint(mod, q) {
    if (!q) return "";
    const ql = q.toLowerCase();
    for (let i = 0; i < mod.sections.length; i++) {
      const sec = mod.sections[i];
      if (sec.title.toLowerCase().includes(ql) || plainTextOf(sec.html).includes(ql)) {
        return { idx: i, text: `मैच: ${sec.title}` };
      }
    }
    return null;
  }

  function renderStudyCatalog() {
    const listPane = document.getElementById("studyListPane");
    const readerPane = document.getElementById("studyReaderPane");
    const catalog = document.getElementById("studyCatalog");
    if (!catalog) return;
    if (activeModId) {
      openStudyModule(activeModId);
      return;
    }
    listPane.style.display = "block";
    readerPane.style.display = "none";

    const q = studyQuery.trim().toLowerCase();
    let htmlOut = "";
    STUDY_GROUPS.forEach(grp => {
      if (studyCat !== "all" && studyCat !== grp.key) return;
      const items = STUDY_MODS.filter(m => m.cat === grp.key).map(m => {
        if (!q) return { m, hit: null };
        const inMeta = (m.title + " " + m.badge + " " + m.weight).toLowerCase().includes(q);
        const hit = findMatchHint(m, q);
        if (inMeta || hit) return { m, hit };
        return null;
      }).filter(Boolean);
      if (!items.length) return;

      htmlOut += `<div class="study-group-h">${grp.label}</div><div class="study-grid">`;
      items.forEach(({ m, hit }) => {
        const done = (state.studyDone || []).includes(m.id);
        const openSec = hit ? hit.idx : 0;
        htmlOut += `
          <button class="study-card ${done ? 'done' : ''}" data-mid="${m.id}" data-sec="${openSec}">
            <div class="sc-ico">${m.emoji}</div>
            <div class="sc-body">
              <div class="sc-top">
                <span class="sc-badge">${m.badge}</span>
                ${done ? '<span class="sc-done">✓ पूर्ण</span>' : ''}
              </div>
              <div class="sc-title">${m.title}</div>
              <div class="sc-meta">${m.weight} • ${m.sections.length} सब-टॉपिक • ~${m.readMin} मिनट</div>
              ${hit ? `<div class="sc-hit">🔎 ${hit.text}</div>` : ''}
            </div>
          </button>`;
      });
      htmlOut += `</div>`;
    });

    if (!htmlOut) {
      htmlOut = `<div class="ca-card" style="text-align:center;">इस खोज ("${studyQuery}") के लिए कोई टॉपिक नहीं मिला। कोई अन्य शब्द आज़माएँ!</div>`;
    }
    catalog.innerHTML = htmlOut;
    catalog.querySelectorAll(".study-card").forEach(btn => {
      btn.addEventListener("click", () => openStudyModule(btn.dataset.mid, Number(btn.dataset.sec || 0)));
    });
  }

  function openStudyModule(mid, openIdx = 0) {
    const pos = STUDY_MODS.findIndex(m => m.id === mid);
    if (pos < 0) { activeModId = null; renderStudyCatalog(); return; }
    activeModId = mid;
    const m = STUDY_MODS[pos];
    const done = (state.studyDone || []).includes(m.id);
    const fs = Number(state.studyFont || 14.5);

    const listPane = document.getElementById("studyListPane");
    const readerPane = document.getElementById("studyReaderPane");
    listPane.style.display = "none";
    readerPane.style.display = "block";
    window.scrollTo({ top: 0, behavior: "smooth" });

    const prevMod = pos > 0 ? STUDY_MODS[pos - 1] : null;
    const nextMod = pos < STUDY_MODS.length - 1 ? STUDY_MODS[pos + 1] : null;

    readerPane.innerHTML = `
      <div class="sr-bar">
        <button class="btn sec" id="srBack">← सभी विषय</button>
        <div class="sr-tools">
          <button class="sr-tool" id="srFontMinus" title="फ़ॉन्ट छोटा करें">A−</button>
          <button class="sr-tool" id="srFontPlus" title="फ़ॉन्ट बड़ा करें">A+</button>
          <button class="sr-tool" id="srExpandAll" title="सभी खोलें/बंद करें">▾ सभी</button>
          <button class="sr-tool" id="srSpeak" title="इस विषय को सुनें">🔊</button>
        </div>
      </div>
      <div class="sr-head">
        <div style="font-size:11.5px;font-weight:800;opacity:0.9;">${m.badge} • ${m.weight}</div>
        <h2>${m.emoji} ${m.title}</h2>
        <div class="sr-meta">
          <span>📑 ${m.sections.length} सब-टॉपिक</span>
          <span>⏱️ ~${m.readMin} मिनट</span>
          ${done ? '<span style="color:#bbf7d0;font-weight:700;">✅ पढ़ा हुआ</span>' : ''}
        </div>
      </div>
      <div class="sr-toc">
        ${m.sections.map((s, i) => `<button class="sr-toc-btn" data-tidx="${i}">${i + 1}. ${s.title.length > 34 ? s.title.slice(0, 34) + '…' : s.title}</button>`).join("")}
      </div>
      <div id="srBody" style="font-size:${fs}px;">
        ${m.introHtml ? `<div class="sm-intro">${m.introHtml}</div>` : ''}
        ${m.sections.map((s, i) => `
          <details class="sm-details" id="sm-sec-${i}" ${i === openIdx ? 'open' : ''}>
            <summary>${i + 1}. ${s.title}</summary>
            <div class="sm-sec-body">${s.html}</div>
          </details>
        `).join("")}
      </div>
      <div class="sr-footer">
        <div class="sr-nav-pair">
          <button class="btn ${done ? 'sec' : 'ok'}" id="srDoneBtn">${done ? '✓ पूरा पढ़ लिया' : '✓ पढ़ लिया (+25 XP)'}</button>
          <button class="btn pri" id="srGoReels">🎬 इस विषय की रील्स</button>
        </div>
        <div class="sr-nav-pair">
          ${prevMod ? `<button class="btn sec" id="srPrev">‹ ${prevMod.emoji} पिछला</button>` : ''}
          ${nextMod ? `<button class="btn pri" id="srNext">अगला ${nextMod.emoji} ›</button>` : ''}
        </div>
      </div>
    `;

    document.getElementById("srBack").addEventListener("click", () => {
      if (window.speechSynthesis) speechSynthesis.cancel();
      activeModId = null; renderStudyCatalog();
    });
    document.getElementById("srFontMinus").addEventListener("click", () => {
      state.studyFont = Math.max(12.5, (state.studyFont || 14.5) - 1);
      document.getElementById("srBody").style.fontSize = state.studyFont + "px"; save();
    });
    document.getElementById("srFontPlus").addEventListener("click", () => {
      state.studyFont = Math.min(20, (state.studyFont || 14.5) + 1);
      document.getElementById("srBody").style.fontSize = state.studyFont + "px"; save();
    });
    let allOpen = false;
    document.getElementById("srExpandAll").addEventListener("click", (e) => {
      allOpen = !allOpen;
      readerPane.querySelectorAll(".sm-details").forEach(d => d.open = allOpen);
      e.currentTarget.textContent = allOpen ? "▴ समेटें" : "▾ सभी";
    });
    document.getElementById("srSpeak").addEventListener("click", () => {
      if (!window.speechSynthesis) return;
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
      const openEl = readerPane.querySelector(".sm-details[open]") || readerPane.querySelector(".sm-details");
      const txt = m.title + ". " + (openEl ? openEl.innerText.slice(0, 1400) : "");
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = m.cat === "engg" ? "en-IN" : "hi-IN";
      u.rate = 0.98;
      speechSynthesis.speak(u);
    });
    readerPane.querySelectorAll(".sr-toc-btn").forEach(b => {
      b.addEventListener("click", () => {
        const el = document.getElementById("sm-sec-" + b.dataset.tidx);
        if (el) { el.open = true; el.scrollIntoView({ behavior: "smooth", block: "start" }); }
      });
    });
    document.getElementById("srDoneBtn").addEventListener("click", () => {
      state.studyDone = state.studyDone || [];
      const idx = state.studyDone.indexOf(m.id);
      if (idx >= 0) state.studyDone.splice(idx, 1);
      else { state.studyDone.push(m.id); addXP(25); }
      save(); openStudyModule(m.id, openIdx);
    });
    document.getElementById("srGoReels").addEventListener("click", () => {
      const chip = document.querySelector(`#reelFilters .chip[data-cat="${m.reelCat}"]`);
      if (chip) chip.click();
      goTab("reels");
    });
    if (prevMod) document.getElementById("srPrev").addEventListener("click", () => openStudyModule(prevMod.id, 0));
    if (nextMod) document.getElementById("srNext").addEventListener("click", () => openStudyModule(nextMod.id, 0));
  }

  document.querySelectorAll("#studyFilters .chip").forEach(c => {
    c.addEventListener("click", () => {
      document.querySelectorAll("#studyFilters .chip").forEach(x => x.classList.remove("active"));
      c.classList.add("active");
      studyCat = c.dataset.scat;
      renderStudyCatalog();
    });
  });
  const studySearchEl = document.getElementById("studySearch");
  if (studySearchEl) {
    studySearchEl.addEventListener("input", () => {
      studyQuery = studySearchEl.value;
      renderStudyCatalog();
    });
  }

  // ==================== 9. SAMPLE PAPERS (6 x 150 = 900 MCQs) ====================
  const PAPERS = window.SAMPLE_PAPERS || [];
  let spTimerIv = null;

  function fmtHMS(sec) {
    sec = Math.max(0, sec);
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function showPapersPane(which) {
    document.getElementById("papersListPane").style.display = which === "list" ? "block" : "none";
    document.getElementById("papersPlayPane").style.display = which === "play" ? "block" : "none";
    document.getElementById("papersReadPane").style.display = which === "read" ? "block" : "none";
  }

  function renderPapersCatalog() {
    clearInterval(spTimerIv);
    const box = document.getElementById("papersCatalog");
    if (!box) return;
    showPapersPane("list");
    state.paperBest = state.paperBest || {};
    state.paperSaves = state.paperSaves || {};
    box.innerHTML = PAPERS.map(p => {
      const best = state.paperBest[p.id];
      const saved = state.paperSaves[p.id];
      const ansCount = saved ? Object.keys(saved.ans || {}).length : 0;
      return `
        <div class="paper-card">
          <div class="paper-card-top">
            <div class="sc-ico">${p.emoji}</div>
            <div class="sc-body">
              <div class="sc-top">
                <span class="sc-badge">${p.badge}</span>
                <span class="sc-meta">${p.total} Qs • 450 अंक</span>
              </div>
              <div class="sc-title">${p.title}</div>
              <div class="sc-meta">${p.subtitle}</div>
            </div>
          </div>
          ${best ? `<div class="paper-best">🏆 सर्वश्रेष्ठ: <b>${best.score}/450</b> (Part A: ${best.aScore}/150 • Part B: ${best.bScore}/300)</div>` : ''}
          ${saved ? `<div class="paper-saved">⏸️ अधूरा मॉक सेव है: ${ansCount}/${p.total} हल • ${fmtHMS(saved.secsLeft)} शेष</div>` : ''}
          <div class="paper-actions">
            <button class="btn pri sp-start-mock" data-pid="${p.id}">${saved ? '▶️ मॉक जारी रखें' : '🎯 मॉक टेस्ट (3 घंटे)'}</button>
            <button class="btn sec sp-start-read" data-pid="${p.id}">📖 व्याख्या सहित पढ़ें</button>
          </div>
        </div>`;
    }).join("");

    box.querySelectorAll(".sp-start-mock").forEach(b => b.addEventListener("click", () => startMockPaper(b.dataset.pid)));
    box.querySelectorAll(".sp-start-read").forEach(b => b.addEventListener("click", () => openPaperReader(b.dataset.pid)));
  }

  function startMockPaper(pid, forceReset = false) {
    const p = PAPERS.find(x => x.id === pid);
    if (!p) return;
    state.paperSaves = state.paperSaves || {};
    let session = (!forceReset && state.paperSaves[pid]) ? state.paperSaves[pid] : {
      idx: 0, ans: {}, rev: {}, secsLeft: 10800,
    };
    state.paperSaves[pid] = session;
    save();
    showPapersPane("play");
    const pane = document.getElementById("papersPlayPane");
    let showOmr = false;

    function persist() {
      state.paperSaves[pid] = session;
      save();
    }

    function scoreSession() {
      let r = 0, w = 0, aR = 0, aW = 0, bR = 0, bW = 0;
      p.qs.forEach(q => {
        const pick = session.ans[q.n];
        if (!pick) return;
        if (pick === q.a) { r++; if (q.part === "A") aR++; else bR++; }
        else { w++; if (q.part === "A") aW++; else bW++; }
      });
      return { r, w, skip: p.qs.length - r - w, score: 3 * r - w, aScore: 3 * aR - aW, bScore: 3 * bR - bW };
    }

    function submitMock() {
      clearInterval(spTimerIv);
      const sc = scoreSession();
      const prev = state.paperBest[pid];
      if (!prev || sc.score > prev.score) {
        state.paperBest[pid] = sc;
      }
      delete state.paperSaves[pid];
      addXP(Math.max(20, Math.min(120, Math.round(sc.r * 1.2))));
      const urPass = sc.aScore >= 60 && sc.bScore >= 120;
      const resPass = sc.aScore >= 45 && sc.bScore >= 90;

      pane.innerHTML = `
        <div class="sp-score-card">
          <div style="font-size:12px;font-weight:800;color:var(--pri);">${p.title} — अंतिम परिणाम</div>
          <div class="score-big">${sc.score} / 450</div>
          <p style="font-size:13px;color:var(--muted);">सही: <b style="color:#22c55e">${sc.r}</b> (+${sc.r * 3}) • गलत: <b style="color:#ef4444">${sc.w}</b> (−${sc.w}) • छोड़े: <b>${sc.skip}</b></p>
          <div class="mini-stat-row" style="max-width:420px;margin:10px auto;">
            <div><b>${sc.aScore} / 150</b><span>Part A (GS)</span></div>
            <div><b>${sc.bScore} / 300</b><span>Part B (Tech/Skill)</span></div>
          </div>
          <div class="cutoff-row">
            <span class="cutoff-chip ${urPass ? 'pass' : 'fail'}">UR (40% अलग-अलग: 60 &amp; 120): ${urPass ? 'QUALIFIED ✅' : 'Not Yet ❌'}</span>
            <span class="cutoff-chip ${resPass ? 'pass' : 'fail'}">SC/ST/OBC/EWS (30%: 45 &amp; 90): ${resPass ? 'QUALIFIED ✅' : 'Not Yet ❌'}</span>
          </div>
          <div class="sr-nav-pair" style="justify-content:center;margin-top:12px;">
            <button class="btn pri" id="spRevBtn">📖 सभी 150 उत्तर व व्याख्या देखें</button>
            <button class="btn sec" id="spRetakeBtn">🔁 दोबारा दें</button>
            <button class="btn sec" id="spListBtn">← सभी पेपर</button>
          </div>
        </div>`;
      document.getElementById("spRevBtn").addEventListener("click", () => openPaperReader(pid, session.ans));
      document.getElementById("spRetakeBtn").addEventListener("click", () => startMockPaper(pid, true));
      document.getElementById("spListBtn").addEventListener("click", () => renderPapersCatalog());
    }

    function renderPlayQ() {
      const q = p.qs[session.idx];
      const pick = session.ans[q.n];
      const isRev = !!session.rev[q.n];
      const ansCnt = Object.keys(session.ans).length;

      pane.innerHTML = `
        <div class="sp-hud">
          <span>${p.emoji} ${p.title.replace(" (2026 ट्रेंड)", "")}</span>
          <span class="sp-timer" id="spClock">⏱️ ${fmtHMS(session.secsLeft)}</span>
          <span>हल: ${ansCnt}/${p.qs.length}</span>
          <button class="btn-sm" id="spExitBtn">सेव/बाहर</button>
        </div>
        <div class="sr-bar" style="margin-bottom:8px;">
          <div class="sr-tools">
            <button class="sr-tool" id="spJumpA">Part A (1–50)</button>
            <button class="sr-tool" id="spJumpB">Part B (51–150)</button>
          </div>
          <div class="sr-tools">
            <button class="sr-tool" id="spOmrToggle">${showOmr ? 'OMR छुपाएँ' : 'OMR पैलेट'}</button>
            <button class="btn ok" style="padding:5px 10px;font-size:12px;" id="spSubmitTop">सबमिट</button>
          </div>
        </div>
        <div class="sp-q-box">
          <span class="q-tag">${q.part === "A" ? "खंड 'अ' • द्विभाषी" : "Part B • English ONLY"} — Q${q.n}</span>
          <div class="sp-q-stem">${q.q}</div>
          ${["A", "B", "C", "D"].map(k => `<button class="sp-opt-btn ${pick === k ? 'picked' : ''}" data-k="${k}"><b>(${k})</b><span>${q.o[k]}</span></button>`).join("")}
          <div class="sp-ctrl-row">
            <button class="btn sec" id="spPrevQ" ${session.idx === 0 ? 'disabled' : ''}>← पिछला</button>
            <button class="btn warn" id="spRevMark">${isRev ? '★ Review हटाएँ' : '☆ Review'}</button>
            <button class="btn sec" id="spClearOpt">साफ़ करें</button>
            <button class="btn pri" id="spNextQ">${session.idx === p.qs.length - 1 ? 'सबमिट करें ✓' : 'अगला →'}</button>
          </div>
        </div>
        ${showOmr ? `
          <div class="omr-wrap">
            <div class="omr-head"><span>OMR पैलेट (टैप करके जाएँ)</span><span>हरा=हल • पीला=Review</span></div>
            <div class="omr-grid">
              ${p.qs.map((it, ii) => {
                const cls = ii === session.idx ? 'cur' : (session.rev[it.n] ? 'rev' : (session.ans[it.n] ? 'ans' : ''));
                return `<button class="omr-btn ${cls}" data-ii="${ii}">${it.n}</button>`;
              }).join("")}
            </div>
          </div>` : ''}`;

      pane.querySelectorAll(".sp-opt-btn").forEach(b => b.addEventListener("click", () => {
        session.ans[q.n] = b.dataset.k;
        persist(); renderPlayQ();
      }));
      document.getElementById("spPrevQ").addEventListener("click", () => { if (session.idx > 0) { session.idx--; persist(); renderPlayQ(); } });
      document.getElementById("spNextQ").addEventListener("click", () => {
        if (session.idx < p.qs.length - 1) { session.idx++; persist(); renderPlayQ(); }
        else submitMock();
      });
      document.getElementById("spRevMark").addEventListener("click", () => {
        if (session.rev[q.n]) delete session.rev[q.n];
        else session.rev[q.n] = true;
        persist(); renderPlayQ();
      });
      document.getElementById("spClearOpt").addEventListener("click", () => {
        delete session.ans[q.n]; persist(); renderPlayQ();
      });
      document.getElementById("spJumpA").addEventListener("click", () => { session.idx = 0; persist(); renderPlayQ(); });
      document.getElementById("spJumpB").addEventListener("click", () => { session.idx = Math.min(50, p.qs.length - 1); persist(); renderPlayQ(); });
      document.getElementById("spOmrToggle").addEventListener("click", () => { showOmr = !showOmr; renderPlayQ(); });
      document.getElementById("spExitBtn").addEventListener("click", () => { persist(); renderPapersCatalog(); });
      document.getElementById("spSubmitTop").addEventListener("click", () => {
        if (confirm(`क्या आप पेपर सबमिट करना चाहते हैं? (हल किए: ${Object.keys(session.ans).length}/${p.qs.length})`)) submitMock();
      });
      pane.querySelectorAll(".omr-btn").forEach(b => b.addEventListener("click", () => {
        session.idx = Number(b.dataset.ii); persist(); renderPlayQ();
      }));
    }

    clearInterval(spTimerIv);
    spTimerIv = setInterval(() => {
      session.secsLeft--;
      const clk = document.getElementById("spClock");
      if (clk) clk.textContent = `⏱️ ${fmtHMS(session.secsLeft)}`;
      if (session.secsLeft % 15 === 0) state.paperSaves[pid] = session, localStorage.setItem(STORE_KEY, JSON.stringify(state));
      if (session.secsLeft <= 0) submitMock();
    }, 1000);
    renderPlayQ();
  }

  function openPaperReader(pid, userAnsMap = null) {
    clearInterval(spTimerIv);
    const p = PAPERS.find(x => x.id === pid);
    if (!p) return;
    showPapersPane("read");
    const pane = document.getElementById("papersReadPane");
    let partFilter = "all", query = "", revealAll = !!userAnsMap, limit = 30;

    function renderRead() {
      const ql = query.trim().toLowerCase();
      const filtered = p.qs.filter(q => {
        if (partFilter !== "all" && q.part !== partFilter) return false;
        if (!ql) return true;
        return (`q${q.n} ` + q.q + " " + q.hi + " " + q.en + " " + q.o.A + " " + q.o.B + " " + q.o.C + " " + q.o.D).toLowerCase().includes(ql);
      });
      const shown = filtered.slice(0, limit);

      pane.innerHTML = `
        <div class="sr-bar">
          <button class="btn sec" id="spRBack">← सभी पेपर</button>
          <div class="sr-tools">
            <button class="sr-tool" id="spRReveal">${revealAll ? '🙈 उत्तर छुपाएँ' : '👁️ सभी व्याख्या खोलें'}</button>
            <button class="btn pri" style="padding:6px 10px;font-size:12px;" id="spRStartMock">🎯 मॉक टेस्ट</button>
          </div>
        </div>
        <div class="sr-head">
          <div style="font-size:11.5px;font-weight:800;opacity:0.9;">${p.badge} • ${p.total} MCQs • द्विभाषी व्याख्या</div>
          <h2>${p.emoji} ${p.title}</h2>
          <div class="sr-meta"><span>${p.subtitle}</span><span>परिणाम: ${filtered.length} प्रश्न</span></div>
        </div>
        <input type="search" id="spRSearch" class="study-search" value="${query.replace(/"/g, '&quot;')}" placeholder="🔎 प्रश्न या विषय खोजें (जैसे: Q45, Narmada, Carnot, PM-SETU)..." style="margin-bottom:8px;" />
        <div class="filter-bar">
          <button class="chip ${partFilter === 'all' ? 'active' : ''}" data-pf="all">सभी (${p.qs.length})</button>
          <button class="chip ${partFilter === 'A' ? 'active' : ''}" data-pf="A">खंड 'अ' (1–50)</button>
          <button class="chip ${partFilter === 'B' ? 'active' : ''}" data-pf="B">Part B (51–150)</button>
        </div>
        <div id="spRList">
          ${shown.map(q => {
            const uPick = userAnsMap ? userAnsMap[q.n] : null;
            return `
              <div class="sp-read-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                  <span class="q-tag" style="margin:0;">Q${q.n} • Part ${q.part}</span>
                  ${uPick ? `<span class="cutoff-chip ${uPick === q.a ? 'pass' : 'fail'}" style="font-size:11px;padding:2px 8px;">${uPick === q.a ? '✅ सही (+3)' : `❌ आपका: (${uPick})`}</span>` : ''}
                </div>
                <div class="sp-q-stem" style="margin-bottom:8px;">${q.q}</div>
                <div style="font-size:13px;line-height:1.5;">
                  ${["A", "B", "C", "D"].map(k => {
                    const mark = (revealAll && k === q.a) ? 'color:#22c55e;font-weight:800;' : ((uPick === k && k !== q.a) ? 'color:#ef4444;text-decoration:line-through;' : '');
                    return `<div style="margin:2px 0;${mark}"><b>(${k})</b> ${q.o[k]}</div>`;
                  }).join("")}
                </div>
                <details ${revealAll ? 'open' : ''} style="margin-top:8px;">
                  <summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:var(--pri);">💡 उत्तर एवं द्विभाषी व्याख्या देखें</summary>
                  <div class="sp-read-exp">
                    <b>✅ सही उत्तर: (${q.a})</b><br>
                    <b>हिंदी व्याख्या:</b> ${q.hi}<br>
                    <b>English Explanation:</b> ${q.en}
                  </div>
                </details>
              </div>`;
          }).join("")}
        </div>
        ${filtered.length > shown.length ? `<button class="btn pri sp-load-more" id="spRMore">और प्रश्न लोड करें (${filtered.length - shown.length} शेष)</button>` : ''}`;

      document.getElementById("spRBack").addEventListener("click", () => renderPapersCatalog());
      document.getElementById("spRStartMock").addEventListener("click", () => startMockPaper(pid));
      document.getElementById("spRReveal").addEventListener("click", () => { revealAll = !revealAll; renderRead(); });
      pane.querySelectorAll("[data-pf]").forEach(c => c.addEventListener("click", () => { partFilter = c.dataset.pf; limit = 30; renderRead(); }));
      const sEl = document.getElementById("spRSearch");
      sEl.addEventListener("input", () => { query = sEl.value; limit = 30; renderRead(); const n = document.getElementById("spRSearch"); if (n) { n.focus(); n.setSelectionRange(query.length, query.length); } });
      const more = document.getElementById("spRMore");
      if (more) more.addEventListener("click", () => { limit += 40; renderRead(); });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    renderRead();
  }

  // Initial render + optional ?tab=&sim= deep link
  const params = new URLSearchParams(location.search);
  if (params.get("sim")) {
    activeSim = params.get("sim");
    document.querySelectorAll("#labTabs .chip").forEach(c => c.classList.toggle("active", c.dataset.sim === activeSim));
  }
  updateHUD();
  if ((window.DAILY_CA || []).length) {
    const sub = document.getElementById("homeCaSub");
    if (sub) sub.textContent = `नवीनतम: ${window.DAILY_CA[0].label} • कुल ${window.DAILY_CA.length} दिन सेव • रोज़ रात 8:00 बजे ऑटो-अपडेट`;
  }
  if (params.get("slide")) slideIdx = Math.max(0, Number(params.get("slide")) - 1);
  const startTab = params.get("tab");
  if (startTab && ["home", "study", "papers", "reels", "map", "lab", "cards", "quiz", "ca"].includes(startTab)) {
    goTab(startTab);
  }
})();
