/* ------------------------------------------------------------------ */
/* Custom cursor (magenta, mix-blend difference)                        */
/* Idle: a single circle that follows the mouse. On a gallery work     */
/* cell it is replaced by the words "check me out" — each word sits at */
/* its own spot next to the pointer and trails with its own delay, so  */
/* they scatter while moving and settle back in line when still.       */
/* ------------------------------------------------------------------ */
(function () {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!fine) return;

  const circle = document.getElementById("cursor");
  const wordEls = [
    document.getElementById("word-check"),
    document.getElementById("word-me"),
    document.getElementById("word-out"),
  ];

  let mx = -100;
  let my = -100;
  const circlePos = { x: -100, y: -100 };
  let shown = false;

  // Resting spot of each word around the pointer, and how many frames of
  // delay it carries behind the pointer: "check" is nearly instant, "me"
  // trails a beat, "out" is the slowest. The words read their position
  // from a trail that is appended once per animation frame (not per
  // mousemove), so a different index into the trail is a different length
  // of look-back into the pointer's history — a real per-word delay.
  // At rest the three words form one line — "check me out" — with the
  // middle of the sentence sitting on the pointer. The offsets below
  // centre each word's image box around its spot in that line, spaced
  // letter-tight: each word's box centre is offset by half its neighbour's
  // width plus a small kern gap (~10px between words).
  const wordSpots = [
    { ox: -96, oy: 0, lag: 2 },
    { ox: 0, oy: 0, lag: 6 },
    { ox: 70, oy: 0, lag: 11 },
  ];
  const trail = [];

  document.addEventListener("mousemove", (e) => {
    mx = e.clientX;
    my = e.clientY;
    if (!shown) {
      shown = true;
      if (circle) circle.style.opacity = "1";
    }
  });

  document.addEventListener("mouseleave", () => {
    shown = false;
    if (circle) circle.style.opacity = "0";
  });

  // Swap to the words cursor only over work cells linked to a real page.
  // href="#" (no page yet) and same-page anchors like "#footer" don't count.
  const isProjectLink = function (el) {
    const href = el.getAttribute("href") || "";
    return href !== "" && href !== "#" && href.charAt(0) !== "#";
  };

  // Crossing a small gap between two cells shouldn't blink back to the
  // circle, so leaving a cell only starts a 0.3s countdown — re-entering a
  // cell within that window cancels it and keeps the words showing.
  let hoverTimer = null;
  document.addEventListener("mouseover", (e) => {
    const cell = e.target.closest(".work");
    // The sound toggle isn't a navigation cue — hovering it keeps the
    // circle cursor.
    const on = Boolean(
      cell &&
      isProjectLink(cell) &&
      !e.target.closest(".sound-pill")
    );
    if (on) {
      if (hoverTimer) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
      }
      // Re-entered a cell mid-fold: stop the collapse, keep the words.
      if (cancelCollapse) cancelCollapse();
      const showing = document.body.classList.contains("cursor-words");
      document.body.classList.add("cursor-words");
      // Words were hidden (crossed the gap for real): glide them out.
      // Already showing (crossing the gap to the next cell): leave them.
      if (!showing) glideWordsOut();
    } else if (!hoverTimer) {
      // Only fold back when the words were actually showing — hovering
      // plain buttons or unlinked areas shouldn't trigger a circle pop.
      if (!document.body.classList.contains("cursor-words")) return;
      hoverTimer = setTimeout(() => {
        hoverTimer = null;
        if (!document.body.classList.contains("cursor-words")) return;
        // Words converge on the cursor first (the reverse of the pop-in),
        // then the circle bounces in right under the pointer.
        collapseWords(() => {
          circlePos.x = mx;
          circlePos.y = my;
          if (circle) {
            // Position via the individual `translate` property, not
            // `transform`: keyframe scale composes *inside* translate, so
            // the circle scales around its own centre instead of orbiting
            // the viewport origin. Park at scale 0 until the pop starts.
            circle.style.translate = mx + "px " + my + "px";
            circle.style.scale = "0";
            document.body.classList.remove("cursor-words");
            circle.classList.remove("pop");
            requestAnimationFrame(() => {
              circle.classList.add("pop");
              circle.style.scale = ""; // keyframes own the scale now
              circle.addEventListener("animationend", function done() {
                circle.removeEventListener("animationend", done);
                circle.classList.remove("pop");
                circle.style.scale = "";
              });
            });
          }
        });
      }, 300);
    }
  });

  // Where each word is right now; chases the delayed pointer position so
  // the scatter shows while moving and resolves when the pointer pauses.
  const wordAt = [{ x: -100, y: -100 }, { x: -100, y: -100 }, { x: -100, y: -100 }];
  let gliding = false;
  // True while the words are folding into the cursor on hover-out; tick()
  // must not fight the CSS transition it plays.
  let collapsing = false;
  let cancelCollapse = null;

  // Reverse of the pop-in: all three words glide into the cursor and fade
  // out, then done() brings the circle back. Re-entering a cell mid-fold
  // calls cancelCollapse() so the words just resume following.
  function collapseWords(done) {
    let finished = false;
    const end = () => {
      finished = true;
      collapsing = false;
      wordEls.forEach((el) => {
        if (!el) return;
        el.style.transition = "none";
        el.style.opacity = "";
      });
    };
    collapseWords.cancel = () => {
      if (!finished) end();
    };
    cancelCollapse = collapseWords.cancel;
    collapsing = true;
    wordEls.forEach((el) => {
      if (!el) return;
      // Convergence only — no fade. The words slide into the cursor and
      // then vanish instantly when the class comes off.
      el.style.transition = "transform 0.18s ease-in";
      el.style.opacity = "";
      el.style.transform = "translate3d(" + mx + "px," + my + "px,0)";
    });
    setTimeout(() => {
      if (finished) return; // re-entered a cell mid-fold: hover took over
      end();
      done();
    }, 200);
  }

  function glideWordsOut() {
    gliding = true;
    wordEls.forEach((el, i) => {
      if (!el) return;
      wordAt[i].x = mx;
      wordAt[i].y = my;
      el.style.transition = "none";
      el.style.transform =
        "translate3d(" + mx + "px," + my + "px,0)";
    });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        gliding = false;
        wordEls.forEach((el, i) => {
          if (!el) return;
          el.style.transition = "none";
        });
      })
    );
  }

  function tick() {
    // One trail entry per frame = one frame of time per entry.
    trail.unshift({ x: mx, y: my });
    if (trail.length > 24) trail.pop();

    if (!document.body.classList.contains("cursor-words")) {
      circlePos.x += (mx - circlePos.x) * 0.35;
      circlePos.y += (my - circlePos.y) * 0.35;
      if (circle) {
        circle.style.translate = circlePos.x + "px " + circlePos.y + "px";
      }
    }
    if (gliding || collapsing) {
      // Words are being placed/folded by glideWordsOut()/collapseWords();
      // tracking resumes once the flag clears.
      requestAnimationFrame(tick);
      return;
    }
    wordEls.forEach((el, i) => {
      if (!el) return;
      const spot = wordSpots[i];
      // The trail is appended per animation frame, so reading it a few
      // entries further back gives a real, frame-accurate delay of the
      // pointer position. Near the first movement the older entries are
      // all close enough to the current spot that nothing jumps.
      const past = trail[Math.min(spot.lag, trail.length - 1)] || { x: mx, y: my };
      const tx = past.x + spot.ox;
      const ty = past.y + spot.oy;
      // Even easing on all three words — the only difference between them
      // is the look-back in the trail (the lag above).
      const ease = 0.15;
      wordAt[i].x += (tx - wordAt[i].x) * ease;
      wordAt[i].y += (ty - wordAt[i].y) * ease;
      el.style.transform =
        "translate3d(" + wordAt[i].x + "px," + wordAt[i].y + "px,0)";
    });
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

/* ------------------------------------------------------------------ */
/* Fluid gallery layout                                                 */
/* Items pack into rows; every item in a row shares one height, keeps  */
/* its natural aspect ratio, and the row fills 100% of the width.      */
/*                                                                      */
/* Scattered buttons (pills inside the gallery) stack in the same      */
/* column as the work cell that follows them — above it with           */
/* data-align="top", below it by default — and the cell scales down so */
/* the column still matches the row height.                             */
/* ------------------------------------------------------------------ */
(function () {
  const gallery = document.getElementById("gallery");
  if (!gallery) return;

  const isPill = function (el) {
    return el.classList && el.classList.contains("pill");
  };

  // Layout units. A scattered button attaches to the work item that
  // follows it and stacks in the same column — above the cell with
  // data-align="top", below it by default — while the cell shrinks to
  // make room for the button.
  const originalOrder = Array.from(gallery.children);
  const units = [];
  originalOrder.forEach(function (el) {
    const last = units[units.length - 1];
    if (isPill(el)) {
      if (last && last.pills && !last.cell) last.pills.push(el);
      else units.push({ pills: [el] });
    } else if (last && last.pills && !last.cell) {
      last.cell = el;
    } else {
      units.push({ cell: el });
    }
  });

  // Cache natural aspect ratios of each item's media
  const ratios = new Map();
  units.forEach(function (u) {
    if (!u.cell) return;
    const media = u.cell.matches("img, video")
      ? u.cell
      : u.cell.querySelector("img, video");
    if (media) {
      const w = parseFloat(media.dataset.nw || media.naturalWidth) || 4;
      const h = parseFloat(media.dataset.nh || media.naturalHeight) || 3;
      ratios.set(u.cell, w / h);
    } else {
      ratios.set(u.cell, 4 / 3);
    }
  });

  // Natural rendered height of a scattered button (its font-size is
  // clamp()-based, so re-measure on every layout)
  function measurePillHeight(el) {
    const prev = el.style.width;
    el.style.width = "auto";
    const h = el.offsetHeight;
    el.style.width = prev;
    return h;
  }

  function cssPx(name, fallback) {
    const root = getComputedStyle(document.documentElement);
    const v = root.getPropertyValue(name).trim();
    const num = parseFloat(v);
    if (isNaN(num)) return fallback;
    if (v.endsWith("rem")) {
      return num * parseFloat(root.fontSize);
    }
    return num;
  }

  function layout() {
    const gutter = cssPx("--gutter", 19.2);
    const rowTarget = (window.innerHeight * cssPx("--row-target", 40)) / 100;

    const galleryWidth = gallery.getBoundingClientRect().width;
    if (!galleryWidth) return;

    // Remove previously generated rows, then re-attach the original
    // children so pills can be measured against the live layout
    gallery.querySelectorAll(".gallery-row").forEach(function (r) {
      r.remove();
    });
    originalOrder.forEach(function (el) {
      gallery.appendChild(el);
    });

    // Measure stacked pills up front (their height shrinks the cell)
    units.forEach(function (u) {
      if (!u.pills) return;
      u.stackH = 0;
      u.pills.forEach(function (p) {
        u.stackH += measurePillHeight(p) + gutter;
      });
    });

    // Greedily pack units into rows. A pill unit's column is as tall as
    // the row; the cell inside it scales down by the pills' stacked height.
    const minTarget = rowTarget * 0.72;
    const rows = [];
    let i = 0;
    let pendingPills = null; // pills with no following cell get their own row

    function rowHeightFor(list) {
      const gaps = (list.length - 1) * gutter;
      let sumR = 0;
      let pillAdj = 0;
      list.forEach(function (u) {
        if (!u.cell) return;
        const r = ratios.get(u.cell);
        sumR += r;
        if (u.stackH) pillAdj += u.stackH * r;
      });
      if (!sumR) return 0;
      return (galleryWidth - gaps + pillAdj) / sumR;
    }

    while (i < units.length || pendingPills) {
      if (pendingPills) {
        rows.push({ pills: pendingPills });
        pendingPills = null;
        continue;
      }
      if (i >= units.length) break;

      const u = units[i];
      if (!u.cell) {
        // pill(s) without a cell to stack against: own row
        pendingPills = u.pills;
        i++;
        continue;
      }

      const current = rows.length && rows[rows.length - 1].units
        ? rows[rows.length - 1].units
        : [];
      const next = current.concat([u]);
      const h = rowHeightFor(next);

      if (current.length && h < minTarget) {
        rows.push({ units: [u] });
      } else if (current.length) {
        rows[rows.length - 1].units = next;
      } else {
        rows.push({ units: [u] });
      }
      i++;
    }

    rows.forEach(function (row) {
      const rowEl = document.createElement("div");
      rowEl.className = "gallery-row";

      if (row.pills) {
        // Standalone pill row: natural pill height, left aligned
        row.pills.forEach(function (p) {
          p.style.width = "auto";
          p.style.height = "auto";
          rowEl.appendChild(p);
        });
        gallery.appendChild(rowEl);
        return;
      }

      const rowHeight = rowHeightFor(row.units);
      rowEl.style.height = rowHeight + "px";

      row.units.forEach(function (u) {
        if (!u.pills) {
          u.cell.style.width = rowHeight * ratios.get(u.cell) + "px";
          u.cell.style.height = rowHeight + "px";
          rowEl.appendChild(u.cell);
          return;
        }

        // Cell + pills share one column: the cell scales down evenly
        const cellH = Math.max(rowHeight - u.stackH, 0);
        const cellW = cellH * ratios.get(u.cell);

        const col = document.createElement("div");
        col.className = "gallery-cell";
        col.style.width = cellW + "px";

        u.cell.style.width = cellW + "px";
        u.cell.style.height = cellH + "px";

        const topAligned = u.pills.some(function (p) {
          return p.dataset.align === "top";
        });

        u.pills.forEach(function (p) {
          p.style.width = "auto";
          p.style.height = "auto";
          if (topAligned) col.appendChild(p);
        });
        col.appendChild(u.cell);
        u.pills.forEach(function (p) {
          if (!topAligned) col.appendChild(p);
        });

        rowEl.appendChild(col);
      });
      gallery.appendChild(rowEl);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", layout);
  } else {
    layout();
  }

  // Cache natural sizes once media has loaded, then lay out
  const media = Array.from(gallery.querySelectorAll("img, video"));
  let pending = media.length;
  if (!pending) layout();
  media.forEach(function (m) {
    const done = function () {
      if (m.dataset.nw) return;
      m.dataset.nw = m.naturalWidth || m.videoWidth;
      m.dataset.nh = m.naturalHeight || m.videoHeight;
      if (--pending === 0) layout();
    };
    if (m.complete || m.readyState >= 2) done();
    else {
      m.addEventListener("load", done);
      m.addEventListener("error", done);
    }
  });

  let resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layout, 120);
  });

  // Fonts can shift sizes slightly; re-layout when they finish loading
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(layout);
  }
})();

/* ------------------------------------------------------------------ */
/* Linked-work marking                                                  */
/* ------------------------------------------------------------------ */
/* Marks work blocks that link to a real project page so the CSS can    */
/* scope the hover label + blur to exactly those blocks. href="#" and    */
/* same-page anchors don't count. Blocks with a sound toggle are always */
/* inert so the button never navigates.                                  */

/* Shared qualification (used by both passes below): does this video
   actually have a soundtrack? A video qualifies when it carries
   data-soundable or a captions track, or when it was NOT explicitly
   marked with the muted attribute (elements marked muted are silent
   autoplay loops and get excluded). */
function hasSoundtrack(video) {
  if (video.hasAttribute("data-soundable")) return true;
  if (video.querySelector('track[kind="captions"]')) return true;
  return !(
    video.hasAttribute("muted") ||
    Array.from(video.querySelectorAll("source")).some((s) =>
      s.hasAttribute("muted")
    )
  );
}

(function () {
  document.querySelectorAll("a.work").forEach((work) => {
    const href = work.getAttribute("href") || "";
    const v = work.querySelector("video");
    // Blocks with a sound toggle stay untouchable — no hover label, no
    // navigation. The marking pass runs before the toggle is created,
    // so we check the video's qualification directly.
    if (v && hasSoundtrack(v)) return;
    if (href !== "" && href !== "#" && href.charAt(0) !== "#") {
      work.classList.add("work-linked");
    }
  });
})();

/* ------------------------------------------------------------------ */
/* Sound toggle                                                         */
/* ------------------------------------------------------------------ */
/* A block qualifies when its video actually has a soundtrack:          */
/* data-soundable, <video><track kind="captions">, or a source that     */
/* wasn't explicitly marked mute. Qualifying videos start playing       */
/* muted; the button unmutes — and unmuting one video mutes any others. */
(function () {
  const ICON_MUTED =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  const ICON_UNMUTED =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9.5 9.5 0 0 1 0 13"/></svg>';

  const videos = Array.from(document.querySelectorAll("video"));
  if (!videos.length) return;

  const players = [];

  videos.forEach(function (video) {
    if (!hasSoundtrack(video)) return;

    // Ensure playback exists; browsers only allow starting muted.
    video.muted = true;
    video.loop = video.loop || video.hasAttribute("loop");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sound-pill";
    btn.setAttribute("aria-label", "Unmute sound");
    btn.innerHTML =
      '<span class="icon-muted">' + ICON_MUTED + "</span>" +
      '<span class="icon-unmuted">' + ICON_UNMUTED + "</span>";

    // Single source of truth for the button state; mirrors it onto
    // the video, the icon swap (via class) and the aria-label.
    function applySound(muted) {
      video.muted = muted;
      btn.classList.toggle("sound-on", !muted);
      btn.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    }

    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      const on = !btn.classList.contains("sound-on");
      players.forEach(function (p) {
        p.setSound(false);
      });
      applySound(!on);
      if (on) {
        const p = video.play();
        if (p && p.catch) p.catch(function () {});
      }
    });

    // The block the toggle lives in: the nearest .work element that is
    // not the video itself — a video has no rendered children, so the
    // pill was invisible/unstyled inside one.
    let block = video.closest(".work:not(video)");
    if (block) {
      const wasAnchor = block.tagName === "A";
      block.appendChild(btn);
      // Blocks wrapped in an anchor become project links only when
      // they have no sound toggle (see the marking pass above); sound
      // blocks stay inert, so drop the href.
      if (wasAnchor) block.removeAttribute("href");
      btn.style.display = "inline-flex";
      players.push({ setSound: applySound });
    }
  });
})();

/* ------------------------------------------------------------------ */
/* Scroll reveal                                                        */
/* ------------------------------------------------------------------ */
/* The hover label is deliberately excluded: reveal would force it      */
/* fully visible instead of only on hover of a linked block.            */
(function () {
  const targets = document.querySelectorAll(
    ".menu .pill, .gallery .pill:not(.work-label), .work, .footer .pill"
  );
  targets.forEach((el) => el.classList.add("reveal"));

  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("visible"));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  targets.forEach((el) => io.observe(el));
})();