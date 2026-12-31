import {
  pad,
  clock,
  marketState,
  marketEvents,
  newsState,
  newsEvents,
  sources,
  flightPosition,
  flightTracks,
  flightReading,
} from "./replays.js";

function player(root, prefix, total, initial, render, onStop = () => {}) {
  const find = (id) => root.querySelector("#" + prefix + "-" + id);
  const play = find("play"),
    seek = find("seek"),
    counter = find("counter");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let timer = null,
    visible = false,
    manual = false,
    index = initial;
  seek.max = total;
  function stop() {
    if (timer) onStop();
    clearInterval(timer);
    timer = null;
    play.textContent = index === total ? "↻ Replay" : "▶ Play";
    play.setAttribute("aria-pressed", "false");
  }
  function pause() {
    manual = true;
    stop();
  }
  function draw(n, animate = false) {
    index = n;
    seek.value = n;
    counter.textContent = pad(n) + " / " + total;
    seek.setAttribute("aria-valuetext", n + " of " + total);
    render(n, animate && !motion.matches);
    if (!timer) stop();
  }
  function inspect(n) {
    pause();
    draw(n);
  }
  function start() {
    if (timer) return;
    if (index === total) draw(1);
    timer = setInterval(
      () => (index === total ? pause() : draw(index + 1, true)),
      2000,
    );
    play.setAttribute("aria-pressed", "true");
    play.textContent = "Ⅱ Pause";
  }
  play.onclick = () => {
    manual = true;
    timer ? stop() : start();
  };
  seek.oninput = () => inspect(+seek.value);
  find("step").onclick = () => inspect((index % total) + 1);
  find("reset").onclick = () => inspect(1);
  function sync() {
    if (!visible || document.hidden) stop();
    else if (!manual && !motion.matches) start();
  }
  if ("IntersectionObserver" in window)
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.22;
        sync();
      },
      { threshold: 0.22 },
    ).observe(root);
  motion.addEventListener("change", () => (motion.matches ? stop() : sync()));
  document.addEventListener("visibilitychange", sync);
  root.addEventListener("focusin", (e) => {
    if (!e.target.closest(".deck")) pause();
  });
  draw(initial);
  return { pause, inspect, redraw: () => draw(index) };
}

function initMarket(root) {
  const $ = (s) => root.querySelector("#m-" + s);
  const text = (id, t) => ($(id).textContent = t);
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
    const { rows, accepted, queue, late, duplicates } = marketState(n);
    const row = rows.at(-1);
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
    text("index", accepted.at(-1).value.toFixed(1));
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
    $("trend").innerHTML =
      `<polyline points="${path(trend)}" fill="none" stroke="#70e2bd" stroke-width="3"/><circle cx="${trend.at(-1)[0]}" cy="${trend.at(-1)[1]}" r="4" fill="#70e2bd"/>`;
    text("badge", row.status);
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
          `<button data-tick="${r.tick}"><span>${pad(r.tick)} · ${r.id}</span><b>${r.status}</b><span>${r.latency} ms</span></button>`,
      )
      .join("");
  }
  const replay = player(root, "m", marketEvents.length, 16, render);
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
  const source = $("source");
  sources.forEach((s) => source.add(new Option(s, s)));
  function detail(row) {
    text(
      "title",
      row ? pad(row.tick) + " · " + row.status : "No matching receipts",
    );
    text(
      "meta",
      row
        ? row.source +
            " · Published " +
            clock(row.published) +
            " · Received " +
            clock(row.at)
        : "",
    );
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
    const rows = all.filter((r) => !source.value || source.value === r.source);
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
            `<button class="chat-message" data-receipt="${r.tick}"><span class="chat-icon" aria-hidden="true">✦</span><span><span class="chat-author">Event Monitor <small>APP</small> <time>${clock(r.at)}</time></span><span class="chat-embed"><b>${r.title}</b><span>${r.kind} · ${r.source} · Preview</span></span></span></button>`,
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
            `<button class="receipt" data-receipt="${r.tick}">${clock(r.at)} · ${r.source}<b>${r.status}</b></button>`,
        )
        .join("");
    }
    if (!chat.children.length) chat.textContent = "No matching updates yet.";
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
          `<button class="receipt news-row" data-receipt="${r.tick}"><span>${pad(r.tick)} · ${r.title}</span><b>${r.status}</b></button>`,
      )
      .join("");
    $("feed").scrollTop = 0;
    detail(matches[0]);
  }
  const replay = player(root, "n", newsEvents.length, 8, render);
  function update() {
    replay.pause();
    replay.redraw();
  }
  source.onchange = update;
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

function initAviation(root) {
  const $ = (id) => root.querySelector("#a-" + id);
  let selected = 0,
    frame,
    shown = 5;
  const routes = ["Cedar coast", "North Bay", "Outer Sound"];
  const marks = flightTracks.map((track, i) => {
    const trace = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "polyline",
    );
    trace.setAttribute("stroke", track.color);
    $("traces").append(trace);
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
    return { group, trace, button };
  });
  const history = Array.from({ length: 12 }, (_, i) => {
    const b = document.createElement("button");
    b.onclick = () => replay.inspect(i + 1);
    $("history").append(b);
    return b;
  });
  function plot(t) {
    shown = t;
    flightTracks.forEach((track, i) => {
      const { group, trace } = marks[i],
        pos = flightPosition(track, t);
      group.setAttribute("transform", `translate(${pos.x} ${pos.y})`);
      group
        .querySelector("path")
        .setAttribute("transform", "rotate(" + pos.heading + ")");
      const points = Array.from({ length: Math.ceil(t) }, (_, j) =>
        flightPosition(track, Math.min(j + 1, t)),
      );
      trace.setAttribute(
        "points",
        points.map((v) => v.x + "," + v.y).join(" "),
      );
    });
  }
  function render(n, animate) {
    cancelAnimationFrame(frame);
    $("tick").textContent = pad(n) + " / 12";
    const track = flightTracks[selected],
      r = flightReading(selected, n);
    $("flight-id").textContent = track.id + " · " + r.time;
    $("height").textContent = r.height.toLocaleString("en-US") + " ft";
    $("detail").textContent = r.phase + " · Report " + pad(n);
    marks.forEach(({ button, group, trace }, i) => {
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
    if (!animate) return plot(n);
    const start = performance.now(),
      from = shown;
    function move(time) {
      const progress = Math.max(0, Math.min(1, (time - start) / 1500));
      plot(from + (n - from) * progress);
      if (progress < 1) frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
  }
  const replay = player(root, "a", 12, 5, render, () => {
    cancelAnimationFrame(frame);
    plot(+$("seek").value);
  });
}
export function initSystems() {
  initAviation(document.querySelector("#aviation-demo"));
  initMarket(document.querySelector("#market-demo"));
  initNews(document.querySelector("#news-demo"));
}
