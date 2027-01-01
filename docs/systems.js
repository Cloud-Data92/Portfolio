import {
  pad,
  clock,
  marketState,
  setWriter,
  marketEvents,
  newsState,
  newsEvents,
  sources,
  flightPosition,
  flightTracks,
  flightReading,
} from "./replays.js";

// Start only on request. Scrolling away pauses without resuming on return.
function player(root, prefix, total, initial, render, interpolate) {
  const find = (id) => root.querySelector("#" + prefix + "-" + id);
  const play = find("play"),
    seek = find("seek"),
    counter = find("counter");
  const speed = find("speed");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let timer = null,
    frame = null,
    visible = true;
  let index = initial,
    position = initial;
  seek.max = total;
  const running = () => frame !== null || timer !== null;
  function stop() {
    cancelAnimationFrame(frame);
    clearInterval(timer);
    frame = timer = null;
    play.textContent = index === total ? "↻ Replay" : "▶ Play";
    play.setAttribute("aria-pressed", "false");
    root.removeAttribute("data-playing");
  }
  function pause() {
    stop();
  }
  function draw(n) {
    index = n;
    seek.value = n;
    counter.textContent = pad(n) + " / " + total;
    seek.setAttribute("aria-valuetext", n + " of " + total);
    render(n);
    if (!running()) stop();
  }
  function inspect(n) {
    pause();
    position = n;
    draw(n);
  }
  function start() {
    if (running()) return;
    if (index === total) {
      position = 1;
      draw(1);
    }
    const end = total;
    const interval = 2000 / Number(speed?.value ?? 1);
    if (interpolate && !motion.matches) {
      // Keep fractional position on pause. Only observations update the history.
      const from = position,
        startTime = performance.now();
      function tick(now) {
        position = Math.min(
          end,
          from + Math.max(0, now - startTime) / interval,
        );
        if (Math.floor(position) !== index) draw(Math.floor(position));
        interpolate(position);
        if (position === end) pause();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    } else {
      timer = setInterval(() => {
        position = index + 1;
        draw(position);
        if (index >= end) pause();
      }, interval);
    }
    root.setAttribute("data-playing", "");
    play.setAttribute("aria-pressed", "true");
    play.textContent = "Ⅱ Pause";
  }
  if (speed)
    speed.onchange = () => {
      if (running()) {
        stop();
        start();
      }
    };
  play.onclick = () => {
    running() ? stop() : start();
  };
  seek.oninput = () => inspect(+seek.value);
  find("step").onclick = () => inspect((index % total) + 1);
  find("reset").onclick = () => inspect(1);
  function sync() {
    if (!visible || document.hidden) stop();
  }
  if ("IntersectionObserver" in window)
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.22;
        sync();
      },
      { threshold: 0.22 },
    ).observe(root);
  motion.addEventListener("change", () => {
    stop();
    if (motion.matches && interpolate) {
      position = index;
      interpolate(position);
    }
  });
  document.addEventListener("visibilitychange", sync);
  root.addEventListener("focusin", (e) => {
    if (!e.target.closest(".deck")) pause();
  });
  draw(initial);
  return {
    pause,
    inspect,
    redraw: () => {
      draw(index);
      if (interpolate) interpolate(position);
    },
  };
}

function initMarket(root) {
  const $ = (s) => root.querySelector("#m-" + s);
  const text = (id, t) => ($(id).textContent = t);
  let schedule = new Map();
  const chart = $("chart");
  chart.addEventListener("click", (e) => {
    const rect = chart.getBoundingClientRect();
    const value = (((e.clientX - rect.left) * 620) / rect.width - 48) / 558;
    replay.inspect(
      1 +
        Math.round(Math.max(0, Math.min(1, value)) * (marketEvents.length - 1)),
    );
  });
  const x = (t) => 48 + ((t - 1) * 558) / (marketEvents.length - 1);
  const y = (v) => 192 - v * 0.344;
  const path = (points) => points.map((p) => p.join(",")).join(" ");
  function render(n) {
    const { rows, accepted, queue, late, duplicates, p95 } = marketState(
      n,
      schedule,
    );
    const row = rows.at(-1);
    $("queue").dataset.pending = String(queue.length > 0);
    text("normalized", n - late - duplicates);
    text("p95", p95 + " ms");
    text("summary", "(" + duplicates + " repeated · " + late + " late)");
    text("time", clock(row.tick));
    text("writer", row.writer ? "Hold writes" : "Resume writes");
    $("writer").setAttribute("aria-pressed", String(!row.writer));
    text(
      "instruction",
      !row.writer
        ? "Writer paused · " +
            queue.length +
            " waiting. Resume to process up to two per tick."
        : queue.length
          ? "Writer draining · " +
            queue.length +
            " waiting. Advance to process the next records."
          : "Queue clear. Hold writes to simulate a backlog.",
    );
    text("received", n);
    text("persisted", accepted.length);
    text("queue", queue.length);
    text("excluded", late + duplicates);
    text("latency", row.latency + " ms");
    text("peak", "Peak " + Math.max(...rows.map((r) => r.latency)) + " ms");
    text(
      "health",
      (row.latency > 250 ? "Slow response" : "Responding") +
        " · Writer " +
        (row.writer ? "ready" : "paused"),
    );
    text("index", accepted.at(-1)?.value.toFixed(1) ?? "No writes");
    const pts = rows.map((r) => [x(r.tick), y(r.latency)]);
    // All chart and history markup comes from the fixed numeric fixtures.
    chart.innerHTML = `
  <defs><linearGradient id="latency-fill" x2="0%" y2="100%"><stop stop-color="#74d6ff" stop-opacity=".35"/><stop offset="1" stop-color="#74d6ff" stop-opacity=".02"/></linearGradient></defs>
  ${[0, 125, 250, 375, 500].map((v) => `<text x="34" y="${y(v) + 5}" text-anchor="end">${v}</text><path d="M48 ${y(v)}H606" stroke="${v === 250 ? "#c79861" : "#29445b"}" stroke-dasharray="${v === 250 ? "5 5" : "0"}"/>`).join("")}
  ${[1, 6, 12, 18, 24, 30, 36].map((t) => `<text x="${x(t)}" y="219" text-anchor="middle">${pad(t)}</text>`).join("")}
  <polygon points="48,192 ${path(pts)} ${x(n)},192" fill="url(#latency-fill)"/>
  <polyline points="${path(pts)}" fill="none" stroke="#7cdfff" stroke-width="3" stroke-linejoin="round"/>
  <path d="M${x(n)} 10V192" stroke="#b5deeb" stroke-dasharray="3 4"/>
  ${rows.map((r) => `<circle cx="${x(r.tick)}" cy="${y(r.latency)}" r="${r.tick === n ? 6 : 3.5}" fill="${r.latency > 250 ? "#ffcd82" : "#8deaff"}"><title>Receipt ${r.tick} · ${r.latency} ms</title></circle>`).join("")}`;
    chart.setAttribute(
      "aria-label",
      "API response time by receipt, " +
        n +
        " of 36. Latest " +
        row.latency +
        " milliseconds. Dashed line marks 250 milliseconds.",
    );
    const trend = accepted.map((r) => [x(r.tick), 54 - (r.value - 100) * 15]);
    $("trend").innerHTML = !trend.length
      ? ""
      : `<polyline points="${path(trend)}" fill="none" stroke="#70e2bd" stroke-width="3"/><circle cx="${trend.at(-1)[0]}" cy="${trend.at(-1)[1]}" r="4" fill="#70e2bd"/>`;
    text("badge", row.status);
    $("badge").dataset.outcome = row.status;
    const reason = {
      Stored:
        "Written in arrival order. The stored index includes this sample.",
      Duplicate: "This ID was already received. No second write was queued.",
      Late: "Four seconds old at receipt. Held outside the two-second window.",
      Queued: row.writer
        ? "Older records were written first. This sample is waiting."
        : "Writer paused. The API still accepts new records.",
    };
    $("record").innerHTML =
      `<strong>${row.id}</strong><div>Created ${clock(row.created)} · Received ${clock(row.tick)}</div><p>${reason[row.status]}</p>`;
    $("log").innerHTML = rows
      .slice(-4)
      .reverse()
      .map(
        (r) =>
          `<button data-tick="${r.tick}"><span>${pad(r.tick)} · ${r.id}</span><b data-outcome="${r.status}">${r.status}</b><span>${r.latency} ms</span></button>`,
      )
      .join("");
  }
  $("reset").addEventListener("click", () => schedule.clear());
  const replay = player(root, "m", marketEvents.length, 16, render);
  $("writer").onclick = () => {
    replay.pause();
    schedule = setWriter(
      schedule,
      +$("seek").value,
      $("writer").getAttribute("aria-pressed") === "true",
    );
    replay.redraw();
  };
  root.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tick]");
    if (!btn) return;
    const fromLog = $("log").contains(btn);
    replay.inspect(+btn.dataset.tick);
    if (fromLog) $("log").firstElementChild.focus({ preventScroll: true });
  });
}

function initNews(root) {
  const $ = (id) => root.querySelector("#n-" + id);
  const text = (id, t) => ($(id).textContent = t);
  const modes = {
    alerts: "# alert-feed",
    log: "# system-log",
    sources: "# source-status",
  };
  let channel = "alerts",
    filter = "all";
  const source = $("source"),
    category = $("category");
  for (const kind of new Set(newsEvents.map((row) => row.kind)))
    category.add(new Option(kind, kind));
  sources.forEach((s) => source.add(new Option(s, s)));
  function detail(row) {
    text(
      "title",
      row ? pad(row.tick) + " · " + row.status : "No matching receipts",
    );
    $("meta").innerHTML = row
      ? `<span>Published<b>${clock(row.published)}</b></span><span>Received<b>${clock(row.at)}</b></span><span>Age<b>${row.at - row.published} s</b></span>`
      : "";
    $("preview").dataset.outcome = row?.status ?? "Empty";
    const stage = { Preview: 5, Duplicate: 3, Throttled: 4, Stale: 2 }[
      row?.status
    ];
    root.querySelectorAll(".news-path li").forEach((li, i) => {
      li.toggleAttribute("data-active", i === stage);
      li.toggleAttribute("data-pending", i > stage);
    });
    text("stage", row ? row.source + " · " + row.kind : "");
    text(
      "detail",
      row
        ? "Normalized to “" + row.key + "”. " + row.detail
        : "Advance the replay or change the filter.",
    );
    root
      .querySelectorAll("[data-receipt]")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          String(+b.dataset.receipt === row?.tick),
        ),
      );
  }
  function render(n) {
    const all = newsState(n);
    const rows = all.filter(
      (r) =>
        (!source.value || source.value === r.source) &&
        (!category.value || category.value === r.kind),
    );
    const previews = rows.filter((r) => r.status === "Preview");
    text("received", rows.length);
    text(
      "unique",
      rows.filter((r) => ["Preview", "Throttled"].includes(r.status)).length,
    );
    text("alerts", previews.length);
    text("heading", modes[channel]);
    root
      .querySelectorAll("[data-channel]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.channel === channel)),
      );
    root
      .querySelectorAll("[data-feed-filter]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.feedFilter === filter)),
      );
    const chat = $("chat");
    if (channel === "alerts") {
      chat.innerHTML = previews
        .slice(-3)
        .reverse()
        .map(
          (r) =>
            `<button class="chat-message" data-receipt="${r.tick}">
              <span class="chat-icon" aria-hidden="true">✦</span>
              <span><span class="chat-author">Event Monitor <small>APP</small> <time>${clock(r.at)}</time></span>
                <span class="chat-embed"><b>${r.title}</b>
                <span class="embed-fields"><span>Source<strong>${r.source}</strong></span><span>Category<strong>${r.kind}</strong></span><span>Delay<strong>${r.at - r.published} s</strong></span></span>
                <span class="embed-stamp"><span>Preview #${pad(r.tick)}</span>Published ${clock(r.published)}</span></span>
              </span></button>`,
        )
        .join("");
    } else if (channel === "sources") {
      chat.innerHTML = sources
        .filter((s) => !source.value || s === source.value)
        .map((s) => {
          const hits = rows.filter((r) => r.source === s);
          const last = hits.at(-1);
          return `<div class="source-line"><b>${s} · ${!last ? "Waiting" : all.at(-1).at - last.at > 25 ? "Quiet" : "Recent"}</b><span>${hits.length} receipts · ${last ? "Last seen " + clock(last.at) : "No update yet"}</span></div>`;
        })
        .join("");
    } else {
      chat.innerHTML = rows
        .slice(-7)
        .reverse()
        .map(
          (r) =>
            `<button class="receipt" data-receipt="${r.tick}">${clock(r.at)} · ${r.source}<b data-outcome="${r.status}">${r.status}</b></button>`,
        )
        .join("");
    }
    if (!chat.children.length)
      chat.innerHTML =
        '<div class="empty-feed"><b>No updates in this view</b><p>Advance the replay or change the source or category.</p></div>';
    const matches = rows
      .filter(
        (r) =>
          filter === "all" ||
          (filter === "preview") === (r.status === "Preview"),
      )
      .reverse();
    text("match", matches.length + " of " + rows.length);
    $("feed").innerHTML = matches
      .map(
        (r) =>
          `<button class="receipt news-row" data-receipt="${r.tick}"><span>${pad(r.tick)} · ${r.title}</span><b data-outcome="${r.status}">${r.status}</b></button>`,
      )
      .join("");
    if (!matches.length)
      $("feed").textContent = "No receipts match these filters.";
    $("feed").scrollTop = 0;
    detail(matches[0]);
  }
  const replay = player(root, "n", newsEvents.length, 8, render);
  function update() {
    replay.pause();
    replay.redraw();
  }
  source.onchange = category.onchange = update;
  root.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const d = btn.dataset;
    if (d.channel) {
      channel = d.channel;
      update();
    }
    if (d.feedFilter) {
      filter = d.feedFilter;
      update();
    }
    if (d.receipt) {
      replay.pause();

      detail(newsState(+d.receipt).at(-1));
    }
  });
}

function positionTracks(marks, positions, t) {
  positions.forEach((pos, i) => {
      const { group, trace, casing, history, symbol } = marks[i];
      group.setAttribute("transform", `translate(${pos.x} ${pos.y})`);
      symbol.setAttribute("transform", "rotate(" + pos.heading + ")");
      const points = history
        .slice(0, Math.floor(t))
        .concat(pos.x + "," + pos.y)
        .join(" ");
      trace.setAttribute("points", points);
      casing.setAttribute("points", points);
    });
}

function initAviation(root) {
  const $ = (id) => root.querySelector("#a-" + id);
  let selected = 0,
    shown = 5;
  const routes = ["Outbound", "Inbound", "Coastal"];
  const marks = flightTracks.map((track, i) => {
    const trace = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "polyline",
    );
    trace.setAttribute("stroke", track.color);
    const casing = trace.cloneNode();
    casing.setAttribute("stroke", "#fff");
    casing.setAttribute("stroke-opacity", ".9");
    casing.setAttribute("stroke-width", "5");
    const fixes = document.createElementNS(trace.namespaceURI, "g");
    fixes.setAttribute("stroke", "#fff");
    fixes.setAttribute("fill", track.color);
    fixes.setAttribute("stroke-width", "1.2");
    const history = Array.from({ length: 12 }, (_, j) => {
      const point = flightPosition(track, j + 1);
      const circle = document.createElementNS(trace.namespaceURI, "circle");
      circle.setAttribute("cx", point.x);
      circle.setAttribute("cy", point.y);
      circle.setAttribute("r", "3.3");
      fixes.append(circle);
      return point.x + "," + point.y;
    });
    $("traces").append(casing, trace, fixes);
    const group = document.createElementNS(trace.namespaceURI, "g");
    const side = i === 2 ? -1 : 1;
    group.innerHTML = `<circle r="17" fill="#ffffff" stroke="${track.color}" filter="url(#map-shadow)"/>
    <path d="M0 -12L2 -3 11 3 11 5 2 3 2 8 5 11 5 12 0 10 -5 12 -5 11 -2 8 -2 3 -11 5 -11 3 -2 -3Z" fill="${track.color}"/>
    <text x="${side * 23}" y="5" text-anchor="${side === 1 ? "start" : "end"}" font-size="14" font-weight="750" fill="${track.color}" stroke="#fff" stroke-width="4" paint-order="stroke">${track.id}</text>`;
    $("planes").append(group);
    const button = document.createElement("button");
    button.className = "flight-button";
    button.innerHTML = `<i style="background:${track.color}"></i><b>${track.id}</b><small>${routes[i]}</small>`;
    $("flight-list").append(button);
    button.onclick = group.onclick = () => {
      selected = i;
      replay.pause();
      replay.redraw();
    };
    return {
      group,
      trace,
      button,
      casing,
      fixes,
      history,
      symbol: group.querySelector("path"),
    };
  });
  const history = Array.from({ length: 12 }, (_, i) => {
    const b = document.createElement("button");
    b.onclick = () => replay.inspect(i + 1);
    $("history").append(b);
    return b;
  });
  // Measure labels only after font or viewport changes. Compare in SVG units
  // so following an aircraft does not trigger layout reads on each frame.
  const placeNames = [...$("places").querySelectorAll("text")];
  const measurePlaces = () =>
    placeNames.map((label) => ({ label, box: label.getBBox() }));
  let places = measurePlaces();
  function relabel() {
    if ($("places").style.display === "none") return;
    places = measurePlaces();
    plot(shown);
  }
  document.fonts.ready.then(relabel);
  root.closest("details")?.addEventListener("toggle", relabel);
  window.addEventListener("resize", relabel);
  function plot(t) {
    shown = t;
    if ($("zoom").getAttribute("aria-pressed") === "true") {
      const { x, y } = flightPosition(flightTracks[selected], t);
      $("map").setAttribute(
        "viewBox",
        [
          Math.max(0, Math.min(x - 216, 288)),
          Math.max(0, Math.min(y - 113.4, 151.2)),
          432,
          226.8,
        ].join(" "),
      );
    } else if ($("map").getAttribute("viewBox") !== "0 0 720 378")
      $("map").setAttribute("viewBox", "0 0 720 378");
    const positions = flightTracks.map((track) => flightPosition(track, t));
    for (const { label, box } of places) {
      const covered = positions.some(
        ({ x, y }, i) =>
          x + (i === 2 ? 24 : 125) > box.x &&
          x - (i === 2 ? 125 : 24) < box.x + box.width &&
          y + 22 > box.y &&
          y - 22 < box.y + box.height,
      );
      const opacity = covered ? "0" : "1";
      if (label.style.opacity !== opacity) label.style.opacity = opacity;
    }
    positionTracks(marks, positions, t);
  }
  function render(n) {
    $("tick").textContent = pad(n) + " / 12";
    const track = flightTracks[selected],
      r = flightReading(selected, n);
    $("flight-id").textContent = track.id + " · " + r.time;
    $("height").textContent = r.height.toLocaleString("en-US") + " ft";
    $("detail").textContent = r.phase + " · Report " + pad(n);
    marks.forEach(({ button, group, trace, fixes, casing }, i) => {
      [...fixes.children].forEach(
        (circle, j) =>
          (circle.style.display = i === selected && j < n ? "" : "none"),
      );
      casing.style.display = i === selected ? "" : "none";
      trace.setAttribute("stroke-width", i === selected ? 3 : 2);
      group.classList.toggle("tracking", i === selected);
      button.setAttribute("aria-pressed", String(selected === i));
      group.firstElementChild.setAttribute(
        "stroke-width",
        selected === i ? 3 : 1,
      );
      trace.setAttribute("stroke-dasharray", selected === i ? "none" : "5 6");
    });
    history.forEach((b, i) => {
      const sample = flightReading(selected, i + 1);
      b.innerHTML = `<i style="height:${sample.height / 270}px;background:${track.color}"></i>${pad(i + 1)}`;
      b.setAttribute("aria-pressed", String(i + 1 === n));
      b.title =
        "Report " +
        pad(i + 1) +
        ", " +
        sample.time +
        ", " +
        sample.height +
        " feet, " +
        sample.phase;
      b.setAttribute("aria-label", b.title);
    });
    plot(n);
  }
  const replay = player(root, "a", 12, 5, render, plot);
  for (const [button, layer] of [
    ["trails", "traces"],
    ["labels", "places"],
    ["zoom", null],
  ]) {
    $(button).onclick = () => {
      replay.pause();
      const active = $(button).getAttribute("aria-pressed") !== "true";
      $(button).setAttribute("aria-pressed", String(active));
      if (layer) {
        $(layer).style.display = active ? "" : "none";
        if (active && layer === "places") relabel();
      } else plot(shown);
    };
  }
}
export function initSystems() {
  initAviation(document.querySelector("#aviation-demo"));
  initMarket(document.querySelector("#market-demo"));
  initNews(document.querySelector("#news-demo"));
  initReplayTiles();
}

// A short, silent preview uses the initial replay frames. It never operates a player.
function initReplayTiles() {
  const buttons = [...document.querySelectorAll(".replay-tile")];
  const panels = buttons.map((b) => document.getElementById(b.getAttribute("aria-controls")));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  buttons.forEach((button, i) => {
    const panel = panels[i];
    const summary = panel.querySelector("summary");
    function sync() {
      button.setAttribute("aria-expanded", String(panel.open));
      button.querySelector(".tile-action").textContent = panel.open ? "Close replay" : "Open replay";
    }
    panel.addEventListener("toggle", sync);
    summary.addEventListener("click", () => button.focus({ preventScroll: true }));
    button.addEventListener("click", () => {
      const opening = !panel.open;
      panels.forEach((p) => (p.open = false));
      panel.open = opening;
      sync();
      if (opening) {
        summary.focus({ preventScroll: true });
        panel.scrollIntoView({ block: "nearest" });
      }
    });
  });

  const message = document.createElement("span");
  message.className = "chat-message";
  const first = document.querySelector("#n-chat .chat-message");
  message.append(...Array.from(first.children, (el) => el.cloneNode(true)));
  document.querySelector(".mini-chat").append(message);

  const map = document.querySelector("#a-map").cloneNode(true);
  const planes = map.querySelector("#a-planes");
  const paths = map.querySelector("#a-traces").children;
  const marks = flightTracks.map((track, i) => {
    const group = planes.children[i];
    group.querySelector("circle").removeAttribute("filter");
    return {
      group,
      symbol: group.querySelector("path"),
      casing: paths[3 * i],
      trace: paths[3 * i + 1],
      history: Array.from({ length: 6 }, (_, n) => {
        const point = flightPosition(track, n + 1);
        return point.x + "," + point.y;
      }),
    };
  });
  // Keep the full map's SVG identifiers and layer controls unique.
  map.removeAttribute("id");
  map.setAttribute("preserveAspectRatio", "xMidYMid slice");
  map.querySelector("defs").remove();
  map.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  map.querySelectorAll("text").forEach((el) => el.remove());
  document.querySelector(".mini-map").append(map);

  if (!("IntersectionObserver" in window) || motion.matches) return;
  let frame, animation;
  function stop() {
    cancelAnimationFrame(frame);
    animation?.finish();
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const tile = entry.target;
      if (entry.intersectionRatio < 0.35 || document.hidden || motion.matches) {
        if (tile === buttons[1]) cancelAnimationFrame(frame);
        else animation?.finish();
        continue;
      }
      if (tile.dataset.viewed) continue;
      tile.dataset.viewed = "true";
      if (tile === buttons[0]) {
        animation = message.animate(
          [{ transform: "translateY(14px)", opacity: 0.55 }, { transform: "none", opacity: 1 }],
          { duration: 700, easing: "ease-out" },
        );
      } else {
        const start = performance.now();
        function move(now) {
          const progress = Math.max(0, Math.min(1, (now - start) / 3100));
          const t = 5 + 1.6 * (1 - (1 - progress) ** 2);
          positionTracks(marks, flightTracks.map((track) => flightPosition(track, t)), t);
          if (progress < 1) frame = requestAnimationFrame(move);
        }
        frame = requestAnimationFrame(move);
      }
    }
  }, { threshold: 0.35 });
  buttons.forEach((button) => observer.observe(button));
  document.addEventListener("visibilitychange", stop);
  motion.addEventListener("change", stop);
}
