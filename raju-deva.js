"use strict";

(() => {
  /* ========================================================================
     1. PERSONALIZED GUEST NAME (?to=Nama+Tamu) & START AT TOP
     ======================================================================== */
  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }
  window.scrollTo(0, 0);

  const params = new URLSearchParams(window.location.search);
  if (params.has("v") && history.replaceState) {
    params.delete("v");
    const cleanQuery = params.toString();
    const cleanUrl = window.location.pathname + (cleanQuery ? `?${cleanQuery}` : "") + window.location.hash;
    history.replaceState(null, "", cleanUrl);
  }
  const rawGuest = (params.get("to") || params.get("kepada") || "").trim();
  const guestDisplay = rawGuest || "Tamu Undangan";

  const coverGuestEl = document.getElementById("coverGuestName");
  if (coverGuestEl) coverGuestEl.textContent = guestDisplay;

  const wishNameInput = document.getElementById("wishName");
  if (wishNameInput && rawGuest) {
    wishNameInput.value = rawGuest.slice(0, wishNameInput.maxLength || 80);
  }

  /* ========================================================================
     2. ACT 1 — CHOREOGRAPHED 1-BY-1 COVER ENTRANCE ON INITIAL LOAD
     ======================================================================== */
  const cover = document.getElementById("coverluar");
  const openBtn = document.getElementById("bukaUndangan");
  const heroMotion = document.getElementById("coverdalam");
  const desktopShowcase = document.getElementById("desktopShowcase");
  const audio = document.getElementById("bgMusic");
  const musicBtn = document.getElementById("musicToggle");
  let isPlaying = false;
  let invitationOpened = false;

  function triggerCoverEntrance() {
    if (!cover) return;
    // Double rAF guarantees initial hidden state is painted first before CSS transitions fire
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        cover.classList.add("cover-ready");
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", triggerCoverEntrance, { once: true });
  } else {
    triggerCoverEntrance();
  }

  /* ========================================================================
     3. ACT 2 — COVER CURTAIN LIFT, MUSIC (KASIH PUTIH), & 2.5D HERO MOTION
     ======================================================================== */
  function setMusicState(playing) {
    isPlaying = playing;
    if (!musicBtn) return;
    musicBtn.classList.toggle("is-playing", playing);
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.setAttribute("title", playing ? "Jeda musik" : "Putar musik");
    musicBtn.setAttribute("aria-label", playing ? "Jeda musik Kasih Putih" : "Putar musik Kasih Putih");
  }

  async function tryPlayAudio() {
    if (!audio) return;
    try {
      audio.volume = 0.78;
      await audio.play();
      setMusicState(true);
    } catch {
      setMusicState(false);
    }
  }

  function openInvitation() {
    if (!cover || invitationOpened) return;
    invitationOpened = true;
    window.scrollTo(0, 0);

    cover.classList.add("is-open");
    document.body.classList.remove("locked");
    if (musicBtn) musicBtn.classList.remove("is-hidden");

    // Kick off 2.5D layered Palembang opening & desktop panel right as curtain lifts
    window.setTimeout(() => {
      if (heroMotion) heroMotion.classList.add("motion-active");
      if (desktopShowcase) desktopShowcase.classList.add("motion-active");
    }, 120);

    // Activate scroll-triggered 1-by-1 queue ONLY after invitation is actually opened
    window.setTimeout(initScrollChoreography, 450);

    tryPlayAudio();
    loadWishes();
    window.setInterval(() => {
      if (!document.hidden) loadWishes();
    }, 15000);
  }

  if (openBtn) {
    openBtn.addEventListener("click", openInvitation, { once: true });
  }

  if (musicBtn && audio) {
    musicBtn.addEventListener("click", async () => {
      if (isPlaying) {
        audio.pause();
        setMusicState(false);
      } else {
        await tryPlayAudio();
      }
    });
  }

  /* ========================================================================
     4. ACT 3 — SEQUENTIAL 1-BY-1 SCROLL CHOREOGRAPHY QUEUE
        Elements entering the viewport together cascade smoothly 1-by-1 in DOM
        reading order instead of popping in all at once.
     ======================================================================== */
  const animatedNodes = [...document.querySelectorAll("[data-anim]")];
  const nodeOrder = new Map(animatedNodes.map((el, i) => [el, i]));
  const queuedSet = new Set();
  const revealQueue = [];
  let drainTimer = null;

  function drainRevealQueue() {
    drainTimer = null;
    const vh = window.innerHeight || document.documentElement.clientHeight;

    while (revealQueue.length) {
      const next = revealQueue.shift();
      queuedSet.delete(next);

      if (next.classList.contains("is-visible")) continue;

      const rect = next.getBoundingClientRect();
      // Already scrolled past above viewport: reveal immediately without consuming queue time
      if (rect.bottom < -20) {
        next.classList.add("is-visible");
        continue;
      }
      // Scrolled back strictly below viewport: skip cleanly
      if (rect.top > vh + 80) {
        continue;
      }

      // Currently on screen: reveal this ONE item smoothly, then pace the next calmly
      next.classList.add("is-visible");
      const stepMs = next.classList.contains("gallery-item") ? 190 : 240;
      drainTimer = window.setTimeout(drainRevealQueue, stepMs);
      return;
    }
  }

  function enqueueVisible(nodes) {
    if (!nodes.length) return;
    nodes.sort((a, b) => (nodeOrder.get(a) || 0) - (nodeOrder.get(b) || 0));

    let added = false;
    for (const node of nodes) {
      if (node.classList.contains("is-visible") || queuedSet.has(node)) continue;
      const rect = node.getBoundingClientRect();
      // If user jumped far past this element already, reveal immediately so queue stays snappy
      if (rect.bottom < -20) {
        node.classList.add("is-visible");
        continue;
      }
      queuedSet.add(node);
      revealQueue.push(node);
      added = true;
    }

    if (added) {
      revealQueue.sort((a, b) => (nodeOrder.get(a) || 0) - (nodeOrder.get(b) || 0));
      if (!drainTimer) {
        drainRevealQueue();
      }
    }
  }

  function scanViewportAnimations() {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const triggerLine = vh * 0.94;
    const entering = [];

    for (const node of animatedNodes) {
      const rect = node.getBoundingClientRect();
      if (rect.top <= triggerLine && rect.bottom >= -40) {
        if (!node.classList.contains("is-visible") && !queuedSet.has(node)) {
          entering.push(node);
        }
      } else if (rect.top > vh + 80) {
        // Strictly below viewport (user scrolled back up): reset so scrolling down replays neatly 1-by-1
        if (node.classList.contains("is-visible")) {
          node.classList.remove("is-visible");
        }
        if (queuedSet.has(node)) {
          queuedSet.delete(node);
          const idx = revealQueue.indexOf(node);
          if (idx !== -1) revealQueue.splice(idx, 1);
        }
      } else if (rect.bottom < -40 && !node.classList.contains("is-visible")) {
        // Scrolled completely above viewport: ensure never stuck hidden when scrolling back up
        node.classList.add("is-visible");
      }
    }

    if (entering.length) {
      enqueueVisible(entering);
    }
  }

  function initScrollChoreography() {
    if (!animatedNodes.length) return;
    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      animatedNodes.forEach((n) => n.classList.add("is-visible"));
      return;
    }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          const entering = [];
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entering.push(entry.target);
            } else if (entry.boundingClientRect.top > window.innerHeight + 80) {
              entry.target.classList.remove("is-visible");
              if (queuedSet.has(entry.target)) {
                queuedSet.delete(entry.target);
                const idx = revealQueue.indexOf(entry.target);
                if (idx !== -1) revealQueue.splice(idx, 1);
              }
            }
          }
          if (entering.length) enqueueVisible(entering);
        },
        { threshold: 0.06, rootMargin: "0px 0px -6% 0px" }
      );
      animatedNodes.forEach((node) => observer.observe(node));
    }

    // Lightweight scroll listener ensures fast flings & resets always catch cleanly
    let scrollTicking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (!scrollTicking) {
          scrollTicking = true;
          requestAnimationFrame(() => {
            scanViewportAnimations();
            scrollTicking = false;
          });
        }
      },
      { passive: true }
    );

    scanViewportAnimations();
  }

  /* ========================================================================
     5. COUNTDOWN TO RESEPSI: MINGGU, 17 JANUARI 2027 10:00 WIB (+07:00)
     ======================================================================== */
  const targetMs = Date.parse("2027-01-17T10:00:00+07:00");
  const cdDays = document.getElementById("cdDays");
  const cdHours = document.getElementById("cdHours");
  const cdMinutes = document.getElementById("cdMinutes");
  const cdSeconds = document.getElementById("cdSeconds");

  function pad2(n) {
    return String(Math.max(0, n)).padStart(2, "0");
  }

  function updateCountdown() {
    const diff = targetMs - Date.now();
    if (diff <= 0) {
      if (cdDays) cdDays.textContent = "00";
      if (cdHours) cdHours.textContent = "00";
      if (cdMinutes) cdMinutes.textContent = "00";
      if (cdSeconds) cdSeconds.textContent = "00";
      return;
    }
    const sec = Math.floor(diff / 1000);
    const days = Math.floor(sec / 86400);
    const hours = Math.floor((sec % 86400) / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const seconds = sec % 60;
    if (cdDays) cdDays.textContent = String(days);
    if (cdHours) cdHours.textContent = pad2(hours);
    if (cdMinutes) cdMinutes.textContent = pad2(minutes);
    if (cdSeconds) cdSeconds.textContent = pad2(seconds);
  }
  updateCountdown();
  window.setInterval(updateCountdown, 1000);

  /* ========================================================================
     5B. ONE-TAP COPY FOR BANK ACCOUNTS & WEDDING HASHTAG
     ======================================================================== */
  async function copyTextSafe(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fall through to textarea fallback
      }
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    let resetTimer = null;
    btn.addEventListener("click", async () => {
      const val = btn.getAttribute("data-copy") || "";
      const defaultLabel = btn.getAttribute("data-copy-label") || "Salin";
      const labelEl = btn.querySelector("span") || btn;
      const ok = await copyTextSafe(val);
      if (resetTimer) window.clearTimeout(resetTimer);
      if (ok) {
        btn.classList.add("is-copied");
        labelEl.textContent = "Berhasil Disalin";
      } else {
        labelEl.textContent = val;
      }
      resetTimer = window.setTimeout(() => {
        btn.classList.remove("is-copied");
        labelEl.textContent = defaultLabel;
      }, 2400);
    });
  });

  /* ========================================================================
     6. GALLERY LIGHTBOX
     ======================================================================== */
  const galleryButtons = [...document.querySelectorAll(".gallery-item")];
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lbClose = document.getElementById("lbClose");
  const lbPrev = document.getElementById("lbPrev");
  const lbNext = document.getElementById("lbNext");
  let currentIndex = 0;

  function showLightbox(index) {
    if (!lightbox || !lightboxImg || !galleryButtons.length) return;
    currentIndex = (index + galleryButtons.length) % galleryButtons.length;
    const img = galleryButtons[currentIndex].querySelector("img");
    if (!img) return;
    lightboxImg.src = img.currentSrc || img.src;
    lightboxImg.alt = img.alt || "Galeri Foto Raju & Deva";
    lightbox.hidden = false;
  }

  function closeLightbox() {
    if (lightbox) lightbox.hidden = true;
  }

  galleryButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => showLightbox(idx));
  });
  if (lbClose) lbClose.addEventListener("click", closeLightbox);
  if (lbPrev) lbPrev.addEventListener("click", () => showLightbox(currentIndex - 1));
  if (lbNext) lbNext.addEventListener("click", () => showLightbox(currentIndex + 1));
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") showLightbox(currentIndex - 1);
    if (e.key === "ArrowRight") showLightbox(currentIndex + 1);
  });

  /* ========================================================================
     7. LIVE CROSS-DEVICE GUESTBOOK (DOA & UCAPAN — ZERO DUMMY DATA)
     ======================================================================== */
  const guestbook = document.querySelector(".guestbook");
  const form = document.getElementById("wishForm");
  const sendBtn = document.getElementById("wishSubmit");
  const statusEl = document.getElementById("statusUcapan");
  const listEl = document.getElementById("daftarUcapan");
  const countEl = document.getElementById("jumlahUcapan");
  const loadErrorEl = document.getElementById("gagalMuatUcapan");
  const moreBtn = document.getElementById("ucapanLama");
  const endpoint = guestbook ? new URL(guestbook.dataset.endpoint) : null;

  const dateFmt = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });

  const wishes = new Map();
  let nextBefore = null;
  let loadedOlder = false;
  let loading = false;
  let pendingSubmission;

  function attendanceLabel(val) {
    if (val === "hadir") return "Hadir";
    if (val === "tidak-hadir") return "Tidak Hadir";
    return "Masih Ragu";
  }

  function buildWishCard(wish) {
    const li = document.createElement("li");
    const header = document.createElement("div");
    header.className = "wish-header";

    const name = document.createElement("strong");
    name.textContent = wish.name;

    const badge = document.createElement("span");
    badge.className = "wish-attendance";
    badge.dataset.attendance = wish.attendance;
    badge.textContent = attendanceLabel(wish.attendance);

    header.append(name, badge);

    const date = new Date(wish.submitted_at * 1000);
    const timeEl = document.createElement("time");
    timeEl.dateTime = date.toISOString();
    timeEl.textContent = dateFmt.format(date) + " WIB";

    const msg = document.createElement("p");
    msg.textContent = wish.message;

    li.append(header, timeEl, msg);
    return li;
  }

  function renderWishes() {
    if (!listEl) return;
    const ordered = [...wishes.values()].sort((a, b) => b.id - a.id);
    listEl.replaceChildren(...ordered.map(buildWishCard));
    listEl.hidden = ordered.length === 0;
    if (countEl) {
      countEl.textContent = `${ordered.length} Ucapan & Doa Restu`;
    }
    if (moreBtn) moreBtn.hidden = !nextBefore;
  }

  async function loadWishes(older = false) {
    if (!endpoint || loading) return;
    loading = true;
    if (moreBtn) moreBtn.disabled = true;
    const url = new URL(endpoint);
    if (older && nextBefore) url.searchParams.set("before", nextBefore);
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error("fetch_failed");
      const data = await res.json();
      if (!data || data.error) throw new Error(data?.error || "fetch_failed");
      const incoming = data.wishes || [];
      if (!older && !loadedOlder) {
        const nextMap = new Map();
        for (const w of incoming) nextMap.set(w.id, w);
        const same =
          nextMap.size === wishes.size &&
          [...nextMap.entries()].every(([id, w]) => {
            const old = wishes.get(id);
            return (
              old &&
              old.name === w.name &&
              old.message === w.message &&
              old.attendance === w.attendance &&
              old.submitted_at === w.submitted_at
            );
          });
        wishes.clear();
        for (const [id, w] of nextMap) wishes.set(id, w);
        nextBefore = data.nextBefore || null;
        if (!same || wishes.size === 0) renderWishes();
      } else {
        const prevSize = wishes.size;
        for (const w of incoming) wishes.set(w.id, w);
        if (older) {
          nextBefore = data.nextBefore || null;
          loadedOlder = true;
        }
        if (wishes.size !== prevSize || older) renderWishes();
      }
      if (loadErrorEl) loadErrorEl.hidden = true;
    } catch {
      if (loadErrorEl) {
        loadErrorEl.textContent = "Ucapan belum bisa dimuat. Coba muat ulang halaman.";
        loadErrorEl.hidden = false;
      }
    } finally {
      loading = false;
      if (moreBtn) moreBtn.disabled = false;
    }
  }

  if (moreBtn) {
    moreBtn.addEventListener("click", () => loadWishes(true));
  }

  if (form && endpoint) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (sendBtn && sendBtn.disabled) return;
      const fd = new FormData(form);
      const details = {
        name: String(fd.get("name") || "").trim(),
        message: String(fd.get("message") || "").trim(),
        attendance: String(fd.get("attendance") || "hadir"),
        website: String(fd.get("website") || ""),
      };
      if (!details.name || !details.message) {
        if (statusEl) statusEl.textContent = "Mohon isi nama dan ucapan terlebih dahulu.";
        return;
      }
      const sig = JSON.stringify(details);
      if (pendingSubmission?.signature !== sig) {
        pendingSubmission = { signature: sig, id: crypto.randomUUID() };
      }
      if (sendBtn) sendBtn.disabled = true;
      if (statusEl) statusEl.textContent = "Mengirim ucapan…";

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ ...details, submission: pendingSubmission.id }),
        });
        if (!res.ok) throw new Error("send_failed");
        const payload = await res.json();
        if (!payload || payload.error || !payload.wish) {
          throw new Error(payload?.error || "send_failed");
        }
        const { wish } = payload;
        wishes.set(wish.id, wish);
        pendingSubmission = undefined;
        form.reset();
        if (wishNameInput) wishNameInput.value = details.name;
        renderWishes();
        if (statusEl) statusEl.textContent = "Terima kasih, ucapan & doa restu sudah terkirim.";
      } catch {
        if (statusEl) statusEl.textContent = "Ucapan belum bisa dikirim. Silakan coba lagi sebentar.";
      } finally {
        if (sendBtn) sendBtn.disabled = false;
      }
    });
  }

  /* ========================================================================
     8. SHARE HELPER MODAL (?to=Nama+Tamu GENERATOR)
     ======================================================================== */
  const openShareBtn = document.getElementById("openShareModal");
  const shareModal = document.getElementById("shareModal");
  const closeShareBtn = document.getElementById("closeShareModal");
  const shareInput = document.getElementById("shareGuestInput");
  const sharePreview = document.getElementById("sharePreviewUrl");
  const copyShareBtn = document.getElementById("copyShareLink");
  const waShareBtn = document.getElementById("sendWaShare");
  const shareNotice = document.getElementById("shareNotice");

  function buildInviteUrl(guestName) {
    const base = window.location.origin + window.location.pathname;
    const clean = (guestName || "").trim();
    if (!clean) return base;
    return `${base}?to=${encodeURIComponent(clean).replace(/%20/g, "+")}`;
  }

  function updateSharePreview() {
    const guest = shareInput ? shareInput.value : "";
    const url = buildInviteUrl(guest);
    if (sharePreview) sharePreview.textContent = url;
    if (waShareBtn) {
      const greeting = guest.trim()
        ? `Kepada Yth. Bapak/Ibu/Saudara/i *${guest.trim()}*,\n\n`
        : "Kepada Yth. Bapak/Ibu/Saudara/i,\n\n";
      const text =
        `${greeting}Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\n` +
        `Dengan memohon Rahmat dan Ridho Allah SWT, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri Resepsi Pernikahan *Raju & Deva* pada Minggu, 17 Januari 2027 pukul 10.00 - 13.00 WIB di The Sultan Convention Center Palembang.\n\n` +
        `Buka undangan digital:\n${url}\n\n` +
        `Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.\n\n#jadimasaDEVAnRAJU\n\nWassalamu'alaikum Warahmatullahi Wabarakatuh.`;
      waShareBtn.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
    }
  }

  if (openShareBtn && shareModal) {
    openShareBtn.addEventListener("click", () => {
      updateSharePreview();
      if (shareNotice) shareNotice.textContent = "";
      shareModal.hidden = false;
    });
  }
  if (closeShareBtn && shareModal) {
    closeShareBtn.addEventListener("click", () => {
      shareModal.hidden = true;
    });
  }
  if (shareModal) {
    shareModal.addEventListener("click", (e) => {
      if (e.target === shareModal) shareModal.hidden = true;
    });
  }
  if (shareInput) {
    shareInput.addEventListener("input", updateSharePreview);
  }
  if (copyShareBtn) {
    copyShareBtn.addEventListener("click", async () => {
      const url = buildInviteUrl(shareInput ? shareInput.value : "");
      try {
        await navigator.clipboard.writeText(url);
        if (shareNotice) shareNotice.textContent = "Link undangan berhasil disalin.";
      } catch {
        if (shareNotice) shareNotice.textContent = "Salin manual link di atas.";
      }
    });
  }
})();
