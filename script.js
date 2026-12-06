(function () {
  "use strict";

  // Filter and search for the entry cards.
  var search = document.getElementById("search");
  var chips = document.querySelectorAll(".chip");
  var cards = document.querySelectorAll(".card");
  var count = document.getElementById("count");
  var activeFilter = "all";

  function applyFilters() {
    var q = (search.value || "").trim().toLowerCase();
    var shown = 0;

    cards.forEach(function (card) {
      var type = card.getAttribute("data-type");
      var haystack = (card.getAttribute("data-tags") + " " + card.textContent).toLowerCase();
      var matchType = activeFilter === "all" || type === activeFilter;
      var matchText = q === "" || haystack.indexOf(q) !== -1;
      var show = matchType && matchText;
      card.hidden = !show;
      if (show) shown += 1;
    });

    count.textContent = "Showing " + shown + " of " + cards.length + " entries.";
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      activeFilter = chip.getAttribute("data-filter");
      chips.forEach(function (c) {
        c.classList.toggle("is-on", c === chip);
        c.setAttribute("aria-pressed", c === chip ? "true" : "false");
      });
      applyFilters();
    });
  });

  search.addEventListener("input", applyFilters);
  applyFilters();

  // Quiet hour: a soft noise that fades as the wind slows.
  var hissBtn = document.getElementById("hiss-btn");
  var meterFill = document.getElementById("meter-fill");
  var hissStatus = document.getElementById("hiss-status");
  var audioCtx = null;
  var running = false;
  var timer = null;
  var raf = null;

  function stopHiss(message) {
    running = false;
    if (timer) clearTimeout(timer);
    if (raf) cancelAnimationFrame(raf);
    if (audioCtx) {
      try { audioCtx.close(); } catch (e) { /* ignore */ }
      audioCtx = null;
    }
    meterFill.style.width = "0%";
    hissBtn.textContent = "Play the pine hiss";
    hissStatus.textContent = message || "Wind: calm. Press play when you are ready.";
  }

  function startHiss() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      hissStatus.textContent = "Your browser cannot make sound here, but the quiet hour still happens.";
      return;
    }

    audioCtx = new AC();
    var duration = 20;
    var length = audioCtx.sampleRate * duration;
    var buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    var last = 0;
    for (var i = 0; i < length; i++) {
      // Soft brown-ish noise, a little like needles brushing each other.
      var white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5 * 0.6 + white * 0.04;
    }

    var source = audioCtx.createBufferSource();
    source.buffer = buffer;

    var filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(3200, audioCtx.currentTime);
    filter.frequency.linearRampToValueAtTime(900, audioCtx.currentTime + duration);
    filter.Q.value = 0.8;

    var gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.35, audioCtx.currentTime + 1.5);
    gain.gain.setValueAtTime(0.35, audioCtx.currentTime + duration - 6);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    source.start();

    running = true;
    var startedAt = performance.now();
    hissBtn.textContent = "Stop the hiss";
    hissStatus.textContent = "Wind: picking up... then slowing down.";

    function tick() {
      if (!running) return;
      var t = (performance.now() - startedAt) / 1000;
      var pct = Math.min(100, (t / duration) * 100);
      meterFill.style.width = pct + "%";
      if (t < duration) {
        if (t > duration * 0.6) {
          hissStatus.textContent = "Wind: slowing. The hiss is turning soft.";
        }
        raf = requestAnimationFrame(tick);
      }
    }
    tick();

    timer = setTimeout(function () {
      stopHiss("Quiet hour. Nothing but frogs now.");
    }, duration * 1000 + 300);
  }

  hissBtn.addEventListener("click", function () {
    if (running) {
      stopHiss("Stopped. The wind is still out there somewhere.");
    } else {
      startHiss();
    }
  });

  // Resin sketch: tap to drop amber beads on a pine trunk.
  var canvas = document.getElementById("trunk");
  var ctx = canvas.getContext("2d");
  var beadCountEl = document.getElementById("bead-count");
  var resetBtn = document.getElementById("reset-btn");
  var beads = [];

  function drawTrunk() {
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // background dusk
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0a0912");
    bg.addColorStop(1, "#16102a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // trunk
    var tx = w * 0.36;
    var tw = w * 0.28;
    var trunk = ctx.createLinearGradient(tx, 0, tx + tw, 0);
    trunk.addColorStop(0, "#3a2418");
    trunk.addColorStop(0.5, "#5b3a25");
    trunk.addColorStop(1, "#2a190f");
    ctx.fillStyle = trunk;
    ctx.fillRect(tx, 0, tw, h);

    // bark lines
    ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
    ctx.lineWidth = 2;
    for (var i = 0; i < 9; i++) {
      var x = tx + 10 + i * (tw / 9);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x - 8, h * 0.3, x + 8, h * 0.6, x - 2, h);
      ctx.stroke();
    }

    // a branch stub
    ctx.fillStyle = "#3a2418";
    ctx.beginPath();
    ctx.moveTo(tx + tw, h * 0.2);
    ctx.lineTo(w * 0.92, h * 0.12);
    ctx.lineTo(w * 0.92, h * 0.16);
    ctx.lineTo(tx + tw, h * 0.27);
    ctx.fill();

    // beads
    beads.forEach(function (b) {
      drawBead(b.x, b.y, b.r);
    });
  }

  function drawBead(x, y, r) {
    // a little trail of sap above the bead
    ctx.strokeStyle = "rgba(255, 200, 87, 0.35)";
    ctx.lineWidth = Math.max(1, r * 0.5);
    ctx.beginPath();
    ctx.moveTo(x, Math.max(0, y - r * 4));
    ctx.lineTo(x, y);
    ctx.stroke();

    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, "#fff3b0");
    g.addColorStop(0.45, "#ffc857");
    g.addColorStop(1, "rgba(160, 80, 10, 0.9)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // a small highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function pointFromEvent(evt) {
    var rect = canvas.getBoundingClientRect();
    var clientX = evt.clientX;
    var clientY = evt.clientY;
    if (evt.touches && evt.touches[0]) {
      clientX = evt.touches[0].clientX;
      clientY = evt.touches[0].clientY;
    }
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  canvas.addEventListener("click", function (evt) {
    var p = pointFromEvent(evt);
    var r = 6 + Math.random() * 6;
    beads.push({ x: p.x, y: p.y, r: r });
    if (beads.length > 60) beads.shift();
    beadCountEl.textContent = "Beads on trunk: " + beads.length;
    drawTrunk();
  });

  resetBtn.addEventListener("click", function () {
    beads = [];
    beadCountEl.textContent = "Beads on trunk: 0";
    drawTrunk();
  });

  drawTrunk();
})();
