/* ==========================================================================
   Quốc Huy & Thạch Thảo — Wedding Website Interactive Controller
   Reads window.WEDDING_DATA (generated into deploy/data/content.js)
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.WEDDING_DATA;
  if (!DATA) {
    console.error("Thiếu dữ liệu window.WEDDING_DATA.");
    return;
  }

  const STORAGE_WISHES_KEY = "qh_tt_wedding_wishes_v1";
  const STORAGE_RSVP_LIST_KEY = "qh_tt_wedding_rsvp_list_v1";
  const INITIAL_ALBUM_LIMIT = 14;
  const ALBUM_STEP = 13;
  const FEATURE_INDEXES = new Set([0, 7, 18, 29]);

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const state = {
    activeCategory: "all",
    albumLimit: INITIAL_ALBUM_LIMIT,
    filteredPhotos: [],
    lightboxIndex: 0,
    heroIndex: 0,
    heroPlaying: !prefersReducedMotion,
    heroTimer: null,
    toastTimer: null,
    lastFocusedElement: null,
    wishesShowAll: false,
    remoteWishes: [],
    audio: null,
    musicPlaying: false,
  };

  /* ---------- Utilities ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  function createSvg(width, height, viewBox, pathsMarkup) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = pathsMarkup;
    return svg;
  }

  /* ---------- 1. Populate General, Couple, Family, Story & Footer ---------- */
  function renderGeneralAndCouple() {
    const g = DATA.general;
    const f = DATA.family;
    const c = DATA.couple;

    $("#nav-brand-text").textContent = `${g.groomName} & ${g.brideName}`;
    $("#hero-preamble").textContent = g.preamble;
    $("#hero-groom").textContent = g.groomName;
    $("#hero-bride").textContent = g.brideName;
    $("#hero-date").textContent = g.dateDisplay;
    $("#hero-locale").textContent = g.shortLocale;
    $("#drawer-date-note").textContent = g.dateDisplay;

    $("#family-groom-title").textContent = f.groom.title;
    $("#family-groom-father").textContent = f.groom.father;
    $("#family-groom-mother").textContent = f.groom.mother;
    $("#family-groom-location").textContent = f.groom.location;

    $("#family-bride-title").textContent = f.bride.title;
    $("#family-bride-father").textContent = f.bride.father;
    $("#family-bride-mother").textContent = f.bride.mother;
    $("#family-bride-location").textContent = f.bride.location;

    const groomImg = $("#groom-photo");
    groomImg.src = c.groom.photo;
    groomImg.alt = `${c.groom.role} ${c.groom.name}`;
    $("#groom-role").textContent = c.groom.role;
    $("#groom-name").textContent = c.groom.name;
    $("#groom-bio").textContent = c.groom.bio;

    const brideImg = $("#bride-photo");
    brideImg.src = c.bride.photo;
    brideImg.alt = `${c.bride.role} ${c.bride.name}`;
    $("#bride-role").textContent = c.bride.role;
    $("#bride-name").textContent = c.bride.name;
    $("#bride-bio").textContent = c.bride.bio;

    const footerImg = $("#footer-photo");
    if (DATA.footerPhoto && DATA.footerPhoto.thumb) {
      footerImg.src = DATA.footerPhoto.thumb;
      footerImg.alt = `${g.groomName} & ${g.brideName}`;
    }
    $("#footer-quote").textContent = `“${g.thankYouNote}”`;
    $("#footer-names").textContent = `${g.groomName} & ${g.brideName}`;
    $("#footer-date").textContent = g.dateDisplay;
  }

  /* ---------- 2. Hero Crossfade Slider & Countdown ---------- */
  function initHero() {
    const slidesContainer = $("#hero-slides");
    const indicatorsContainer = $("#hero-indicators");
    const playToggle = $("#hero-play-toggle");
    const photos = DATA.heroPhotos && DATA.heroPhotos.length ? DATA.heroPhotos : [];

    if (!photos.length) return;

    const slideImgs = [];
    const dots = [];

    photos.forEach((photo, idx) => {
      const img = document.createElement("img");
      img.className = "hero-slide-img" + (idx === 0 ? " is-active" : "");
      img.src = photo.full || photo.thumb;
      img.alt = `${DATA.general.groomName} & ${DATA.general.brideName} — Ảnh mở đầu ${idx + 1}`;
      img.decoding = idx === 0 ? "sync" : "async";
      if (idx === 0) img.setAttribute("fetchpriority", "high");
      slidesContainer.appendChild(img);
      slideImgs.push(img);

      const dot = el("button", "hero-dot" + (idx === 0 ? " is-active" : ""));
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-selected", idx === 0 ? "true" : "false");
      dot.setAttribute("aria-label", `Ảnh mở đầu ${idx + 1}`);
      dot.addEventListener("click", () => {
        setHeroSlide(idx);
        restartHeroTimer();
      });
      indicatorsContainer.appendChild(dot);
      dots.push(dot);
    });

    function setHeroSlide(nextIndex) {
      state.heroIndex = (nextIndex + slideImgs.length) % slideImgs.length;
      slideImgs.forEach((img, i) => {
        img.classList.toggle("is-active", i === state.heroIndex);
      });
      dots.forEach((dot, i) => {
        const active = i === state.heroIndex;
        dot.classList.toggle("is-active", active);
        dot.setAttribute("aria-selected", active ? "true" : "false");
      });
    }

    function updatePlayBtnUI() {
      const iconPause = $(".icon-pause", playToggle);
      const iconPlay = $(".icon-play", playToggle);
      if (state.heroPlaying) {
        iconPause.toggleAttribute("hidden", false);
        iconPlay.toggleAttribute("hidden", true);
        playToggle.setAttribute("aria-label", "Tạm dừng chuyển ảnh");
        playToggle.setAttribute("aria-pressed", "false");
      } else {
        iconPause.toggleAttribute("hidden", true);
        iconPlay.toggleAttribute("hidden", false);
        playToggle.setAttribute("aria-label", "Tiếp tục chuyển ảnh");
        playToggle.setAttribute("aria-pressed", "true");
      }
    }

    function restartHeroTimer() {
      clearInterval(state.heroTimer);
      if (state.heroPlaying && slideImgs.length > 1) {
        state.heroTimer = setInterval(() => {
          setHeroSlide(state.heroIndex + 1);
        }, 5500);
      }
    }

    playToggle.addEventListener("click", () => {
      state.heroPlaying = !state.heroPlaying;
      updatePlayBtnUI();
      restartHeroTimer();
    });

    if (photos.length <= 1) {
      $("#hero-controls").hidden = true;
    } else {
      updatePlayBtnUI();
      restartHeroTimer();
    }

    // Live Countdown
    const targetTime = new Date(DATA.general.countdownTarget).getTime();
    const grid = $("#countdown-grid");
    const doneEl = $("#countdown-done");
    const dEl = $("#cd-days");
    const hEl = $("#cd-hours");
    const mEl = $("#cd-minutes");
    const sEl = $("#cd-seconds");

    function pad2(num) {
      return String(num).padStart(2, "0");
    }

    function tickCountdown() {
      const diff = targetTime - Date.now();
      if (Number.isNaN(targetTime) || diff <= 0) {
        grid.hidden = true;
        doneEl.hidden = false;
        return false;
      }
      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      dEl.textContent = String(days);
      hEl.textContent = pad2(hours);
      mEl.textContent = pad2(minutes);
      sEl.textContent = pad2(seconds);
      return true;
    }

    if (tickCountdown()) {
      setInterval(tickCountdown, 1000);
    }
  }

  /* ---------- 3. Love Story Timeline ---------- */
  function renderStories() {
    const timeline = $("#story-timeline");
    const stories = DATA.stories || [];
    timeline.innerHTML = "";

    stories.forEach((story, idx) => {
      const item = el("article", "story-item");
      const isLast = idx === stories.length - 1;

      const photoWrap = el("div", "story-photo-wrap");
      const img = document.createElement("img");
      img.src = story.photo;
      img.alt = story.title || "Khoảnh khắc tình yêu";
      img.loading = "lazy";
      img.decoding = "async";
      photoWrap.appendChild(img);

      const node = el("div", "story-node");
      node.setAttribute("aria-hidden", "true");
      if (isLast) {
        const heart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        heart.setAttribute("width", "16");
        heart.setAttribute("height", "15");
        heart.innerHTML = '<use href="#icon-heart-sienna"></use>';
        node.appendChild(heart);
      } else {
        node.appendChild(el("span", "story-dot"));
      }

      const copy = el("div", "story-copy");
      copy.appendChild(el("p", "story-date", story.date));
      copy.appendChild(el("h3", "story-title", story.title));
      copy.appendChild(el("p", "story-text", story.text));

      item.appendChild(photoWrap);
      item.appendChild(node);
      item.appendChild(copy);
      timeline.appendChild(item);
    });
  }

  /* ---------- 4. Album Monograph Grid & Lightbox ---------- */
  function initAlbum() {
    const filtersEl = $("#album-filters");
    const gridEl = $("#album-grid");
    const footerEl = $("#album-footer");
    const progressTextEl = $("#album-progress-text");
    const progressFillEl = $("#album-progress-fill");
    const loadMoreBtn = $("#album-load-more");

    const tabs = DATA.albumTabs || [];
    tabs.forEach((tab) => {
      const btn = el("button", "album-tab" + (tab.id === "all" ? " is-active" : ""));
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", tab.id === "all" ? "true" : "false");
      btn.textContent = `${tab.label} (${tab.count})`;
      btn.addEventListener("click", () => {
        state.activeCategory = tab.id;
        state.albumLimit = INITIAL_ALBUM_LIMIT;
        $$(".album-tab", filtersEl).forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", active ? "true" : "false");
        });
        renderAlbumGrid();
      });
      filtersEl.appendChild(btn);
    });

    function renderAlbumGrid() {
      const allPhotos = DATA.album || [];
      state.filteredPhotos =
        state.activeCategory === "all"
          ? allPhotos
          : allPhotos.filter((p) => p.category === state.activeCategory);

      const visibleCount = Math.min(state.albumLimit, state.filteredPhotos.length);
      const visibleItems = state.filteredPhotos.slice(0, visibleCount);

      gridEl.innerHTML = "";
      visibleItems.forEach((photo, idx) => {
        const isFeature =
          state.activeCategory === "all" && FEATURE_INDEXES.has(idx);
        const tile = el(
          "button",
          "album-tile" + (isFeature ? " album-tile--feature" : "")
        );
        tile.type = "button";
        tile.setAttribute(
          "aria-label",
          `Xem ảnh cưới ${idx + 1} (${photo.categoryLabel})`
        );

        const img = document.createElement("img");
        img.src = photo.thumb;
        img.alt = `Ảnh cưới Quốc Huy & Thạch Thảo — ${photo.categoryLabel} (${idx + 1})`;
        img.loading = idx < 4 ? "eager" : "lazy";
        img.decoding = "async";
        tile.appendChild(img);

        const badge = el("span", "album-tile-badge");
        badge.setAttribute("aria-hidden", "true");
        badge.appendChild(
          createSvg(
            16,
            16,
            "0 0 24 24",
            '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
          )
        );
        tile.appendChild(badge);

        tile.addEventListener("click", () => openLightbox(idx));
        gridEl.appendChild(tile);
      });

      const total = state.filteredPhotos.length;
      const pct = total ? Math.round((visibleCount / total) * 100) : 100;
      progressTextEl.textContent = `Đang hiển thị ${visibleCount} / ${total} ảnh`;
      progressFillEl.style.width = `${pct}%`;

      if (visibleCount >= total) {
        loadMoreBtn.hidden = true;
      } else {
        const remaining = total - visibleCount;
        const nextBatch = Math.min(remaining, ALBUM_STEP);
        loadMoreBtn.hidden = false;
        loadMoreBtn.textContent =
          remaining <= ALBUM_STEP
            ? `Xem thêm ${remaining} ảnh cưới còn lại`
            : `Xem thêm ${nextBatch} ảnh cưới`;
      }
      footerEl.hidden = total === 0;
    }

    loadMoreBtn.addEventListener("click", () => {
      state.albumLimit += ALBUM_STEP;
      renderAlbumGrid();
    });

    renderAlbumGrid();
  }

  /* ---------- Lightbox Controller ---------- */
  const lightboxEl = $("#lightbox");
  const lbImg = $("#lightbox-img");
  const lbCounter = $("#lightbox-counter");
  const lbCaption = $("#lightbox-caption");

  function openLightbox(index) {
    if (!state.filteredPhotos.length) return;
    state.lastFocusedElement = document.activeElement;
    lightboxEl.hidden = false;
    document.body.classList.add("no-scroll");
    showLightboxPhoto(index);
    $("#lightbox-close").focus();
  }

  function showLightboxPhoto(index) {
    const photos = state.filteredPhotos;
    state.lightboxIndex = (index + photos.length) % photos.length;
    const current = photos[state.lightboxIndex];

    lbImg.src = current.full;
    lbImg.alt = `Ảnh cưới Quốc Huy & Thạch Thảo — ${current.categoryLabel}`;
    lbCounter.textContent = `${state.lightboxIndex + 1} / ${photos.length}`;
    lbCaption.textContent = current.categoryLabel || "";

    // Preload adjacent full-resolution images
    const nextPhoto = photos[(state.lightboxIndex + 1) % photos.length];
    const prevPhoto = photos[(state.lightboxIndex - 1 + photos.length) % photos.length];
    if (nextPhoto) new Image().src = nextPhoto.full;
    if (prevPhoto) new Image().src = prevPhoto.full;
  }

  function closeLightbox() {
    if (lightboxEl.hidden) return;
    lightboxEl.hidden = true;
    document.body.classList.remove("no-scroll");
    lbImg.src = "";
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
      state.lastFocusedElement.focus();
    }
  }

  function initLightboxEvents() {
    $("#lightbox-close").addEventListener("click", closeLightbox);
    $("#lightbox-prev").addEventListener("click", () =>
      showLightboxPhoto(state.lightboxIndex - 1)
    );
    $("#lightbox-next").addEventListener("click", () =>
      showLightboxPhoto(state.lightboxIndex + 1)
    );

    lightboxEl.addEventListener("click", (e) => {
      if (e.target === lightboxEl || e.target === $("#lightbox-stage")) {
        closeLightbox();
      }
    });

    let touchStartX = 0;
    lightboxEl.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.changedTouches[0].screenX;
      },
      { passive: true }
    );
    lightboxEl.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(dx) > 48) {
        showLightboxPhoto(state.lightboxIndex + (dx < 0 ? 1 : -1));
      }
    });
  }

  /* ---------- 5. December 2026 Solar + Lunar Calendar & Events ---------- */
  const DEC_2026_LUNAR = [
    23, 24, 25, 26, 27, 28, 29, 30,
    "1/11", 2, 3, 4, 5, 6, 7, 8, 9, 10,
    11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
  ];

  function renderCalendar() {
    const calGrid = $("#calendar-grid");
    calGrid.innerHTML = "";

    const dows = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
    dows.forEach((label, idx) => {
      const cell = el("div", "cal-dow" + (idx === 6 ? " is-sun" : ""), label);
      cell.setAttribute("role", "columnheader");
      calGrid.appendChild(cell);
    });

    // Dec 1, 2026 is Tuesday (index 1 in Mon..Sun) -> 1 leading empty cell
    calGrid.appendChild(el("div", "cal-day cal-day--empty"));

    for (let day = 1; day <= 31; day++) {
      const lunarVal = DEC_2026_LUNAR[day - 1];
      const isWeddingDay = day === 12 || day === 13;
      const isoDate = `2026-12-${String(day).padStart(2, "0")}`;

      const cell = el(
        isWeddingDay ? "button" : "div",
        "cal-day" + (isWeddingDay ? " cal-day--wedding" : "")
      );
      if (isWeddingDay) {
        cell.type = "button";
        cell.setAttribute(
          "aria-label",
          day === 12
            ? "Ngày 12/12/2026: Lễ Vu Quy & Bữa Cơm Thân Mật"
            : "Ngày 13/12/2026: Lễ Thành Hôn"
        );
        const heartSvg = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "svg"
        );
        heartSvg.setAttribute("class", "cal-heart-bg");
        heartSvg.setAttribute("aria-hidden", "true");
        heartSvg.innerHTML = '<use href="#icon-heart-sienna"></use>';
        cell.appendChild(heartSvg);

        cell.addEventListener("click", () => jumpToEventDate(isoDate));
      }

      cell.appendChild(el("span", "cal-solar", String(day)));
      const lunarEl = el(
        "span",
        "cal-lunar" + (lunarVal === "1/11" ? " is-new-month" : ""),
        String(lunarVal)
      );
      cell.appendChild(lunarEl);
      calGrid.appendChild(cell);
    }

    $$("[data-jump-date]").forEach((btn) => {
      btn.addEventListener("click", () =>
        jumpToEventDate(btn.getAttribute("data-jump-date"))
      );
    });
  }

  function jumpToEventDate(isoDate) {
    const cards = $$(".event-card");
    let firstMatch = null;
    cards.forEach((card) => {
      const matches = card.dataset.date === isoDate;
      card.classList.toggle("is-highlighted", matches);
      if (matches && !firstMatch) firstMatch = card;
    });
    if (firstMatch) {
      firstMatch.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "center",
      });
    }
  }

  function downloadEventIcs(ev) {
    const padIso = (d, t) =>
      `${d.replace(/-/g, "")}T${(t || "10:00").replace(":", "")}00`;
    const dtStart = padIso(ev.dateIso, ev.time);
    const dtEnd = padIso(ev.dateIso, ev.endTime || "14:00");
    const uid = `${ev.id}-${ev.dateIso}@quochuy-thachthao`;
    const location = [ev.venue, ev.address].filter(Boolean).join(", ");

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//QuocHuyThachThao//Wedding//VI",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTART;TZID=Asia/Ho_Chi_Minh:${dtStart}`,
      `DTEND;TZID=Asia/Ho_Chi_Minh:${dtEnd}`,
      `SUMMARY:${ev.title} (${DATA.general.groomName} & ${DATA.general.brideName})`,
      `LOCATION:${location}`,
      `DESCRIPTION:${ev.lunarDate} - Trân trọng kính mời bạn tới chung vui cùng Quốc Huy & Thạch Thảo!`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${ev.id}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Đã tải file lịch (.ics) vào thiết bị của bạn.");
  }

  function openGoogleCalendar(ev) {
    const toCompact = (d, t) =>
      `${d.replace(/-/g, "")}T${(t || "10:00").replace(":", "")}00`;
    const dates = `${toCompact(ev.dateIso, ev.time)}/${toCompact(
      ev.dateIso,
      ev.endTime || "14:00"
    )}`;
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `${ev.title} — ${DATA.general.groomName} & ${DATA.general.brideName}`,
      dates,
      ctz: "Asia/Ho_Chi_Minh",
      location: [ev.venue, ev.address].filter(Boolean).join(", "),
      details: `${ev.lunarDate}. Trân trọng đón tiếp bạn tới chung vui cùng gia đình chúng tôi!`,
    });
    window.open(
      `https://calendar.google.com/calendar/render?${params.toString()}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function renderEvents() {
    const list = $("#events-list");
    const events = DATA.events || [];
    list.innerHTML = "";

    events.forEach((ev) => {
      const card = el("article", "event-card");
      card.dataset.date = ev.dateIso;

      const media = el("div", "event-card-media");
      const img = document.createElement("img");
      img.src = ev.photo;
      img.alt = ev.title;
      img.loading = "lazy";
      img.decoding = "async";
      media.appendChild(img);

      const body = el("div", "event-card-body");
      const top = el("div");
      top.appendChild(el("p", "event-group", ev.group));
      top.appendChild(el("h3", "event-title", ev.title));

      const metaList = el("ul", "event-meta-list");

      const timeRow = el("li", "event-meta-row");
      timeRow.appendChild(
        createSvg(
          16,
          16,
          "0 0 24 24",
          '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><polyline points="12 7 12 12 15 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
        )
      );
      timeRow.firstChild.classList.add("event-meta-icon");
      const timeWrap = el("span");
      const strongTime = el("strong", "", `${ev.time} · ${ev.dateDisplay}`);
      timeWrap.appendChild(strongTime);
      if (ev.lunarDate) {
        timeWrap.appendChild(document.createElement("br"));
        timeWrap.appendChild(el("span", "event-lunar", `(${ev.lunarDate})`));
      }
      timeRow.appendChild(timeWrap);
      metaList.appendChild(timeRow);

      const locRow = el("li", "event-meta-row");
      locRow.appendChild(
        createSvg(
          16,
          16,
          "0 0 24 24",
          '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="10" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/>'
        )
      );
      locRow.firstChild.classList.add("event-meta-icon");
      const locWrap = el("span");
      locWrap.appendChild(el("strong", "", ev.venue));
      if (ev.address) {
        locWrap.appendChild(document.createTextNode(` — ${ev.address}`));
      }
      locRow.appendChild(locWrap);
      metaList.appendChild(locRow);
      top.appendChild(metaList);

      const actions = el("div", "event-actions");
      if (ev.mapUrl) {
        const mapLink = el("a", "btn btn-outline", "Xem bản đồ");
        mapLink.href = ev.mapUrl;
        mapLink.target = "_blank";
        mapLink.rel = "noopener noreferrer";
        actions.appendChild(mapLink);
      }

      const calBtn = el("button", "btn btn-mist", "Thêm vào lịch");
      calBtn.type = "button";
      calBtn.setAttribute("aria-expanded", "false");

      const popover = el("div", "cal-popover");
      popover.hidden = true;

      const googleBtn = el(
        "button",
        "cal-popover-item",
        "Google Calendar"
      );
      googleBtn.type = "button";
      googleBtn.addEventListener("click", () => {
        popover.hidden = true;
        calBtn.setAttribute("aria-expanded", "false");
        openGoogleCalendar(ev);
      });

      const icsBtn = el(
        "button",
        "cal-popover-item",
        "Tải file lịch (.ics)"
      );
      icsBtn.type = "button";
      icsBtn.addEventListener("click", () => {
        popover.hidden = true;
        calBtn.setAttribute("aria-expanded", "false");
        downloadEventIcs(ev);
      });

      popover.appendChild(googleBtn);
      popover.appendChild(icsBtn);

      calBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = popover.hidden;
        $$(".cal-popover").forEach((p) => (p.hidden = true));
        $$(".event-actions .btn-mist").forEach((b) =>
          b.setAttribute("aria-expanded", "false")
        );
        popover.hidden = !willOpen;
        calBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });

      actions.appendChild(calBtn);
      actions.appendChild(popover);

      body.appendChild(top);
      body.appendChild(actions);
      card.appendChild(media);
      card.appendChild(body);
      list.appendChild(card);
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".event-actions")) {
        $$(".cal-popover").forEach((p) => (p.hidden = true));
        $$(".event-actions .btn-mist").forEach((b) =>
          b.setAttribute("aria-expanded", "false")
        );
      }
    });
  }

  /* ---------- 6. Guestbook & RSVP (Persistent + Sorted + Smooth Entrance) ---------- */
  const isLocalHttpServer =
    (window.location.protocol === "http:" || window.location.protocol === "https:") &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  function getSavedLocalWishes() {
    try {
      const raw = localStorage.getItem(STORAGE_WISHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return [];
  }

  function saveLocalWish(wish) {
    try {
      const current = getSavedLocalWishes();
      const map = new Map();
      [wish, ...current].forEach((item) => {
        if (item && item.id) map.set(item.id, item);
      });
      const sorted = Array.from(map.values()).sort(
        (a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
      );
      localStorage.setItem(STORAGE_WISHES_KEY, JSON.stringify(sorted));
    } catch (_) {}
  }

  function getMergedSortedWishes() {
    const byId = new Map();
    const seeds = (DATA.starterWishes || []).map((s, idx) => ({
      ...s,
      createdAt: Number(s.createdAt) || 1764000000000 - idx * 60000,
      isSeed: true,
    }));

    // Priority order when merging same ID: starter -> local -> remote
    [...seeds, ...getSavedLocalWishes(), ...(state.remoteWishes || [])].forEach(
      (item, idx) => {
        if (!item || !item.name || !item.message) return;
        const id = item.id || `item-${idx}`;
        const createdAt = Number(item.createdAt) || 0;
        byId.set(id, { ...item, id, createdAt });
      }
    );

    return Array.from(byId.values()).sort(
      (a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
    );
  }

  function formatWishTime(wish) {
    if (wish.isSeed) return wish.timeLabel || "Lời chúc gửi sớm";
    const ts = Number(wish.createdAt);
    if (!ts) return wish.timeLabel || "Vừa gửi";
    const diffMs = Date.now() - ts;
    if (diffMs >= 0 && diffMs < 60000) return "Vừa xong";
    if (diffMs >= 60000 && diffMs < 3600000) {
      return `${Math.floor(diffMs / 60000)} phút trước`;
    }
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(
      d.getMonth() + 1
    )}/${d.getFullYear()}`;
  }

  function createWishElement(wish, isFresh) {
    const shell = el(
      "div",
      "wish-entry-shell" + (isFresh ? " is-entering" : "")
    );
    shell.dataset.wishId = wish.id;

    const inner = el("div", "wish-entry-inner");
    const entry = el("article", "wish-entry" + (isFresh ? " is-fresh" : ""));

    const head = el("div", "wish-entry-head");
    const left = el("div", "wish-author-wrap");
    left.appendChild(el("span", "wish-author", wish.name));
    if (wish.relation) left.appendChild(el("span", "wish-tag", wish.relation));
    if (isFresh) left.appendChild(el("span", "wish-badge-new", "Mới gửi"));
    head.appendChild(left);

    const timeEl = el("span", "wish-time", formatWishTime(wish));
    timeEl.dataset.createdAt = String(wish.createdAt || "");
    timeEl.dataset.isSeed = wish.isSeed ? "1" : "0";
    head.appendChild(timeEl);

    entry.appendChild(head);
    entry.appendChild(el("p", "wish-body", wish.message));
    inner.appendChild(entry);
    shell.appendChild(inner);
    return { shell, entry };
  }

  function updateWishesCountAndMore(totalCount) {
    const countEl = $("#wishes-count");
    const moreBtn = $("#wishes-more-btn");
    countEl.textContent = `${totalCount} lời chúc`;

    const isMobile = window.innerWidth < 768;
    if (isMobile && totalCount > 5 && !state.wishesShowAll) {
      moreBtn.hidden = false;
      moreBtn.textContent = `Xem thêm ${totalCount - 5} lời chúc`;
    } else {
      moreBtn.hidden = true;
    }
  }

  function renderWishes() {
    const listEl = $("#wishes-list");
    const wishes = getMergedSortedWishes();

    listEl.innerHTML = "";
    const isMobile = window.innerWidth < 768;
    const limit =
      isMobile && !state.wishesShowAll ? Math.min(5, wishes.length) : wishes.length;
    const items = wishes.slice(0, limit);

    items.forEach((w) => {
      const { shell } = createWishElement(w, false);
      listEl.appendChild(shell);
    });

    updateWishesCountAndMore(wishes.length);
  }

  function prependWishSmoothly(newWish) {
    const listEl = $("#wishes-list");
    const totalCount = getMergedSortedWishes().length;
    const { shell, entry } = createWishElement(newWish, true);

    listEl.insertBefore(shell, listEl.firstChild);
    listEl.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });

    // Force layout frame so CSS grid-template-rows 0fr -> 1fr animates smoothly
    void shell.offsetHeight;
    requestAnimationFrame(() => {
      shell.classList.remove("is-entering");
    });

    setTimeout(() => {
      entry.classList.remove("is-fresh");
    }, 1800);

    updateWishesCountAndMore(totalCount);
  }

  async function persistGuestSubmission(kind, payload) {
    const webhookUrl = DATA.meta && DATA.meta.webhookUrl;
    if (webhookUrl) {
      try {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ type: kind, ...payload }),
        });
        if (res.ok) return true;
      } catch (_) {}
    }

    if (isLocalHttpServer) {
      try {
        const endpoint = kind === "wish" ? "/api/wishes" : "/api/rsvp";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        return res.ok;
      } catch (_) {}
    }
    return false;
  }

  async function syncRemoteWishes() {
    const webhookUrl = DATA.meta && DATA.meta.webhookUrl;
    let fetchUrl = "";
    if (webhookUrl) {
      fetchUrl =
        webhookUrl + (webhookUrl.includes("?") ? "&" : "?") + "type=wishes";
    } else if (isLocalHttpServer) {
      fetchUrl = "/api/wishes";
    }

    if (!fetchUrl) return;
    try {
      const res = await fetch(fetchUrl, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const items = Array.isArray(json)
        ? json
        : Array.isArray(json.items)
        ? json.items
        : [];
      if (items.length) {
        state.remoteWishes = items;
        renderWishes();
      }
    } catch (_) {
      // Silent fallback to localStorage + starter wishes
    }
  }

  function switchComposerTab(mode) {
    const isWish = mode === "wish";
    const tabWish = $("#tab-wish");
    const tabRsvp = $("#tab-rsvp");
    const panelWish = $("#panel-wish");
    const panelRsvp = $("#panel-rsvp");

    tabWish.classList.toggle("is-active", isWish);
    tabWish.setAttribute("aria-selected", isWish ? "true" : "false");
    tabRsvp.classList.toggle("is-active", !isWish);
    tabRsvp.setAttribute("aria-selected", !isWish ? "true" : "false");

    panelWish.hidden = !isWish;
    panelRsvp.hidden = isWish;
  }

  function initGuestbookAndRsvp() {
    $("#tab-wish").addEventListener("click", () => switchComposerTab("wish"));
    $("#tab-rsvp").addEventListener("click", () => switchComposerTab("rsvp"));

    $$("[data-focus-wish]").forEach((link) => {
      link.addEventListener("click", () => {
        switchComposerTab("wish");
        setTimeout(() => $("#wish-name").focus(), 350);
      });
    });

    $$("[data-focus-rsvp]").forEach((link) => {
      link.addEventListener("click", () => {
        switchComposerTab("rsvp");
        setTimeout(() => $("#rsvp-name").focus(), 350);
      });
    });

    // Suggestion chips
    $$(".wish-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const textarea = $("#wish-message");
        textarea.value = chip.textContent.trim();
        textarea.focus();
      });
    });

    $("#wishes-more-btn").addEventListener("click", () => {
      state.wishesShowAll = true;
      renderWishes();
    });

    // Wish submit
    const wishForm = $("#panel-wish");
    const wishFeedback = $("#wish-feedback");
    wishForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#wish-name").value.trim();
      const message = $("#wish-message").value.trim();
      const relationInput = $('input[name="relation"]:checked', wishForm);
      const relation = relationInput ? relationInput.value : "Khách mời";

      if (!name || !message) {
        wishFeedback.textContent = "Vui lòng nhập tên của bạn và nội dung lời chúc.";
        wishFeedback.className = "form-feedback is-error";
        wishFeedback.hidden = false;
        return;
      }

      const nowMs = Date.now();
      const newWish = {
        id: `wish-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        relation,
        message,
        createdAt: nowMs,
        submittedAt: new Date(nowMs).toISOString(),
        isSeed: false,
      };

      saveLocalWish(newWish);
      wishForm.reset();
      wishFeedback.textContent = "Cảm ơn bạn đã gửi lời chúc tới Quốc Huy & Thạch Thảo!";
      wishFeedback.className = "form-feedback is-success";
      wishFeedback.hidden = false;

      prependWishSmoothly(newWish);
      showToast("Đã gửi và lưu lời chúc vào Sổ Lưu Bút!");

      const remoteSaved = await persistGuestSubmission("wish", newWish);
      if (remoteSaved) {
        state.remoteWishes = [newWish, ...(state.remoteWishes || [])];
      }
    });

    // Populate RSVP event checkboxes
    const rsvpChecks = $("#rsvp-events-check");
    (DATA.events || []).forEach((ev, idx) => {
      const label = el("label", "check-row");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.name = "events";
      cb.value = ev.title;
      if (idx === 0) cb.checked = true;
      const textSpan = el("span", "", `${ev.title} (${ev.time} · ${ev.dateDisplay})`);
      label.appendChild(cb);
      label.appendChild(textSpan);
      rsvpChecks.appendChild(label);
    });

    // Toggle attending details & stepper
    const rsvpDetails = $("#rsvp-details");
    $$('input[name="attending"]', $("#panel-rsvp")).forEach((radio) => {
      radio.addEventListener("change", () => {
        rsvpDetails.hidden = radio.value !== "yes" && radio.checked;
      });
    });

    let guestCount = 1;
    const guestVal = $("#rsvp-guests");
    $("#rsvp-minus").addEventListener("click", () => {
      guestCount = Math.max(1, guestCount - 1);
      guestVal.textContent = String(guestCount);
    });
    $("#rsvp-plus").addEventListener("click", () => {
      guestCount = Math.min(10, guestCount + 1);
      guestVal.textContent = String(guestCount);
    });

    // RSVP submit (persistent array so multiple RSVPs are never overwritten)
    const rsvpForm = $("#panel-rsvp");
    const rsvpFeedback = $("#rsvp-feedback");
    rsvpForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#rsvp-name").value.trim();
      const phone = $("#rsvp-phone").value.trim();
      const attendingRadio = $('input[name="attending"]:checked', rsvpForm);
      const attending = attendingRadio ? attendingRadio.value === "yes" : true;
      const selectedEvents = $$('input[name="events"]:checked', rsvpForm).map(
        (c) => c.value
      );
      const note = $("#rsvp-note").value.trim();

      if (!name) {
        rsvpFeedback.textContent = "Vui lòng nhập họ tên để gia đình tiện đón tiếp.";
        rsvpFeedback.className = "form-feedback is-error";
        rsvpFeedback.hidden = false;
        return;
      }

      if (attending && !selectedEvents.length) {
        rsvpFeedback.textContent = "Hãy chọn ít nhất 1 buổi tiệc bạn dự kiến tham dự.";
        rsvpFeedback.className = "form-feedback is-error";
        rsvpFeedback.hidden = false;
        return;
      }

      const nowMs = Date.now();
      const rsvpPayload = {
        id: `rsvp-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        phone,
        attending,
        events: attending ? selectedEvents : [],
        guests: attending ? guestCount : 0,
        note,
        createdAt: nowMs,
        submittedAt: new Date(nowMs).toISOString(),
      };

      try {
        const existingList = JSON.parse(
          localStorage.getItem(STORAGE_RSVP_LIST_KEY) || "[]"
        );
        const nextList = Array.isArray(existingList)
          ? [rsvpPayload, ...existingList]
          : [rsvpPayload];
        localStorage.setItem(STORAGE_RSVP_LIST_KEY, JSON.stringify(nextList));
      } catch (_) {}

      const savedGuestsCount = guestCount;
      rsvpForm.reset();
      guestCount = 1;
      guestVal.textContent = "1";
      rsvpDetails.hidden = false;

      rsvpFeedback.textContent = attending
        ? `Đã lưu xác nhận tham dự của ${name} (${savedGuestsCount} khách). Rất hân hạnh được đón tiếp!`
        : `Cảm ơn ${name} đã phản hồi. Thông tin của bạn đã được gia đình ghi nhận!`;
      rsvpFeedback.className = "form-feedback is-success";
      rsvpFeedback.hidden = false;
      showToast("Đã lưu xác nhận tham dự!");

      await persistGuestSubmission("rsvp", rsvpPayload);
    });

    // Keep relative wish timestamps ("Vừa xong" -> "X phút trước") fresh
    setInterval(() => {
      $$(".wish-time").forEach((node) => {
        if (node.dataset.isSeed === "1") return;
        const ts = Number(node.dataset.createdAt);
        if (ts) node.textContent = formatWishTime({ createdAt: ts, isSeed: false });
      });
    }, 60000);

    renderWishes();
    syncRemoteWishes();
  }

  /* ---------- 7. Gift Modal ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve) => {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
      } catch (_) {}
      area.remove();
      resolve();
    });
  }

  function initGiftModal() {
    const gift = DATA.gift;
    const modal = $("#gift-modal");
    const grid = $("#gift-cards-grid");

    if (!gift || !gift.enabled) {
      $$("[data-open-gift]").forEach((b) => (b.hidden = true));
      return;
    }

    $("#gift-modal-desc").textContent = gift.message || "";
    grid.innerHTML = "";

    [gift.groom, gift.bride].forEach((person) => {
      const card = el("article", "gift-card");
      card.appendChild(el("p", "gift-card-label", person.label));

      const qrFrame = el("div", "gift-qr-frame");
      if (person.qrImage) {
        const img = document.createElement("img");
        img.src = person.qrImage;
        img.alt = `Mã QR ${person.label}`;
        qrFrame.appendChild(img);
      } else {
        const ph = el("div", "gift-qr-placeholder");
        ph.appendChild(
          createSvg(
            30,
            30,
            "0 0 24 24",
            '<rect x="3" y="3" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="14" y="3" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="14" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M14 14h3v3h-3zM17 17h4v4h-4z" fill="none" stroke="currentColor" stroke-width="1.5"/>'
          )
        );
        ph.appendChild(el("span", "", "Thêm ảnh QR vào thư mục content/ nếu muốn hiển thị mã QR"));
        qrFrame.appendChild(ph);
      }
      card.appendChild(qrFrame);

      card.appendChild(el("p", "gift-bank", `Ngân hàng: ${person.bank}`));
      card.appendChild(el("p", "gift-holder", person.holder));
      card.appendChild(el("p", "gift-account", person.account));

      const copyBtn = el("button", "btn btn-outline gift-copy-btn", "Sao chép số tài khoản");
      copyBtn.type = "button";
      copyBtn.addEventListener("click", async () => {
        if (!person.account || person.account.includes("Cập nhật")) {
          showToast("Hãy cập nhật số tài khoản trong file noi_dung_cuoi!");
          return;
        }
        await copyText(person.account);
        copyBtn.textContent = "Đã sao chép";
        showToast(`Đã sao chép STK: ${person.account}`);
        setTimeout(() => {
          copyBtn.textContent = "Sao chép số tài khoản";
        }, 2000);
      });
      card.appendChild(copyBtn);

      if (person.qrImage) {
        const dl = el("a", "gift-qr-download", "Tải mã QR");
        dl.href = person.qrImage;
        dl.download = person.qrImage.split("/").pop();
        card.appendChild(dl);
      }

      grid.appendChild(card);
    });

    function openGiftModal() {
      state.lastFocusedElement = document.activeElement;
      modal.hidden = false;
      document.body.classList.add("no-scroll");
      $("#gift-modal-close").focus();
    }

    function closeGiftModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      document.body.classList.remove("no-scroll");
      if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
        state.lastFocusedElement.focus();
      }
    }

    $$("[data-open-gift]").forEach((btn) =>
      btn.addEventListener("click", openGiftModal)
    );
    $("#gift-modal-close").addEventListener("click", closeGiftModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeGiftModal();
    });

    modal._closeFn = closeGiftModal;
  }

  /* ---------- 8. Navigation, Scroll-Spy, Mobile Drawer & Utility Dock ---------- */
  function initNavAndDock() {
    const nav = $("#site-nav");
    const topBtn = $("#dock-top-btn");
    const drawer = $("#mobile-drawer");
    const backdrop = $("#drawer-backdrop");
    const toggleBtn = $("#nav-toggle");

    const dock = $(".utility-dock");

    function updateOnScroll() {
      const y = window.scrollY;
      nav.classList.toggle("is-scrolled", y > 40);
      topBtn.classList.toggle("is-visible", y > 520);
      if (dock) dock.classList.toggle("is-scrolled", y > 280);
    }

    window.addEventListener("scroll", updateOnScroll, { passive: true });
    updateOnScroll();

    topBtn.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    });

    // Scroll spy for desktop nav
    const sections = ["couple", "story", "album", "events", "guestbook"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if ("IntersectionObserver" in window && sections.length) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const id = entry.target.id;
              $$(".nav-links a[data-nav]").forEach((link) => {
                link.classList.toggle("is-active", link.dataset.nav === id);
              });
            }
          });
        },
        { rootMargin: "-40% 0px -50% 0px" }
      );
      sections.forEach((sec) => observer.observe(sec));
    }

    // Mobile Drawer
    function openDrawer() {
      backdrop.hidden = false;
      drawer.hidden = false;
      requestAnimationFrame(() => drawer.classList.add("is-open"));
      toggleBtn.setAttribute("aria-expanded", "true");
      document.body.classList.add("no-scroll");
    }

    function closeDrawer() {
      drawer.classList.remove("is-open");
      toggleBtn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("no-scroll");
      setTimeout(() => {
        if (!drawer.classList.contains("is-open")) {
          drawer.hidden = true;
          backdrop.hidden = true;
        }
      }, 280);
    }

    toggleBtn.addEventListener("click", openDrawer);
    $("#drawer-close").addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);
    $$("[data-drawer-link]").forEach((elLink) =>
      elLink.addEventListener("click", closeDrawer)
    );

    // Ambient Background Music (Multi-track playlist + autoplay + real user-activation unlock)
    const musicButtons = [$("#dock-music-btn"), $("#nav-music-btn")].filter(
      Boolean
    );
    const musicHint = $("#music-hint");
    const musicHintPlay = $("#music-hint-play");
    const musicHintClose = $("#music-hint-close");
    const musicHintLabel = $("#music-hint-label");

    const playlist =
      DATA.music && DATA.music.enabled
        ? Array.isArray(DATA.music.tracks) && DATA.music.tracks.length
          ? DATA.music.tracks.map((t) => t.src).filter(Boolean)
          : DATA.music.src
          ? [DATA.music.src]
          : []
        : [];

    if (playlist.length) {
      let trackIndex = 0;
      let consecutiveErrors = 0;
      const audio = new Audio(playlist[0]);
      audio.loop = playlist.length === 1;
      audio.preload = "auto";
      audio.volume = 0.65;
      state.audio = audio;
      state.userPaused = false;
      let waitingAutoplay = false;

      if (musicHintLabel) {
        musicHintLabel.textContent = "Phát/Tắt nhạc";
      }

      musicButtons.forEach((btn) => {
        btn.hidden = false;
        btn.title = "Phát/Tắt nhạc";
        btn.setAttribute("aria-label", "Phát/Tắt nhạc");
      });

      function syncMusicButtons() {
        const playing = state.musicPlaying;
        musicButtons.forEach((btn) => {
          const noteIcon = $(".music-note-icon", btn);
          const bars = $(".music-bars", btn);
          if (noteIcon) noteIcon.toggleAttribute("hidden", playing);
          if (bars) bars.toggleAttribute("hidden", !playing);
          btn.setAttribute("aria-pressed", playing ? "true" : "false");
          btn.setAttribute("aria-label", "Phát/Tắt nhạc");
          btn.title = "Phát/Tắt nhạc";
          btn.classList.toggle("is-waiting-autoplay", !playing && waitingAutoplay);
        });
        if (musicHint) {
          musicHint.hidden = playing || !waitingAutoplay || hintDismissed;
        }
      }

      let hintDismissed = false;
      const unlockEvents = [
        "pointerdown",
        "pointerup",
        "click",
        "touchend",
        "keydown",
      ];

      function teardownUnlockListeners() {
        unlockEvents.forEach((evt) =>
          document.removeEventListener(evt, handleFirstGesture, true)
        );
      }

      function handleFirstGesture(e) {
        if (
          state.userPaused ||
          state.musicPlaying ||
          musicButtons.some((b) => b.contains(e.target)) ||
          (musicHintClose && musicHintClose.contains(e.target))
        ) {
          return;
        }
        startMusic(true);
      }

      function playNextTrack() {
        if (playlist.length <= 1 || state.userPaused) return;
        trackIndex = (trackIndex + 1) % playlist.length;
        audio.src = playlist[trackIndex];
        audio.play().catch(() => {});
      }

      audio.addEventListener("playing", () => {
        consecutiveErrors = 0;
      });

      audio.addEventListener("ended", () => {
        if (playlist.length > 1 && !state.userPaused) {
          playNextTrack();
        }
      });

      audio.addEventListener("error", () => {
        if (
          playlist.length > 1 &&
          !state.userPaused &&
          consecutiveErrors < playlist.length
        ) {
          consecutiveErrors += 1;
          playNextTrack();
        }
      });

      function startMusic(isAutoAttempt) {
        return audio
          .play()
          .then(() => {
            state.musicPlaying = true;
            waitingAutoplay = false;
            teardownUnlockListeners();
            syncMusicButtons();
            return true;
          })
          .catch(() => {
            state.musicPlaying = false;
            if (isAutoAttempt && !state.userPaused) {
              if (!waitingAutoplay) {
                waitingAutoplay = true;
                unlockEvents.forEach((evt) =>
                  document.addEventListener(evt, handleFirstGesture, {
                    capture: true,
                    passive: true,
                  })
                );
              }
              syncMusicButtons();
            } else {
              syncMusicButtons();
            }
            return false;
          });
      }

      musicButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (state.musicPlaying) {
            audio.pause();
            state.musicPlaying = false;
            state.userPaused = true;
            waitingAutoplay = false;
            teardownUnlockListeners();
            syncMusicButtons();
          } else {
            state.userPaused = false;
            startMusic(false);
          }
        });
      });

      if (musicHintPlay) {
        musicHintPlay.addEventListener("click", () => {
          state.userPaused = false;
          startMusic(false);
        });
      }

      if (musicHintClose) {
        musicHintClose.addEventListener("click", (e) => {
          e.stopPropagation();
          hintDismissed = true;
          syncMusicButtons();
        });
      }

      syncMusicButtons();
      if (DATA.music.autoplay !== false) {
        startMusic(true);
      }
    }

    // Global Keyboard shortcuts for Lightbox & Modals
    document.addEventListener("keydown", (e) => {
      if (!lightboxEl.hidden) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") showLightboxPhoto(state.lightboxIndex - 1);
        else if (e.key === "ArrowRight") showLightboxPhoto(state.lightboxIndex + 1);
        return;
      }
      const giftModal = $("#gift-modal");
      if (giftModal && !giftModal.hidden && e.key === "Escape") {
        if (typeof giftModal._closeFn === "function") giftModal._closeFn();
        return;
      }
      if (!drawer.hidden && e.key === "Escape") {
        closeDrawer();
      }
    });
  }

  /* ---------- Boot ---------- */
  renderGeneralAndCouple();
  initHero();
  renderStories();
  initAlbum();
  initLightboxEvents();
  renderCalendar();
  renderEvents();
  initGuestbookAndRsvp();
  initGiftModal();
  initNavAndDock();
})();
