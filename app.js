const STORAGE_KEY = "bluestream_queue_v5";
const PREFS_KEY = "bluestream_prefs_v2";

const form = document.getElementById("link-form");
const titleInput = document.getElementById("movie-title");
const urlInput = document.getElementById("movie-url");
const qualityInput = document.getElementById("movie-quality");
const useProxyInput = document.getElementById("use-proxy");
const proxyUrlInput = document.getElementById("proxy-url");
const tmdbKeyInput = document.getElementById("tmdb-key");
const queueList = document.getElementById("queue-list");
const countTotal = document.getElementById("count-total");
const countDone = document.getElementById("count-done");
const clearDoneBtn = document.getElementById("clear-done");
const toast = document.getElementById("toast");

const cinemaBackdrop = document.getElementById("cinema-backdrop");
const playerPanel = document.getElementById("player-panel");
const playerTitle = document.getElementById("player-title");
const playerMeta = document.getElementById("player-meta");
const playerNote = document.getElementById("player-note");
const playerExternal = document.getElementById("player-external");
const videoStage = document.getElementById("video-stage");
const playbackRateSelect = document.getElementById("playback-rate");
const rewind10Btn = document.getElementById("rewind-10");
const forward10Btn = document.getElementById("forward-10");
const toggleFitBtn = document.getElementById("toggle-fit");
const toggleCinemaBtn = document.getElementById("toggle-cinema");
const fullscreenBtn = document.getElementById("btn-fullscreen");
const videoPlayer = document.getElementById("video-player");
const iframePlayer = document.getElementById("iframe-player");
const closePlayerBtn = document.getElementById("close-player");
const localFileInput = document.getElementById("local-file-input");

let items = loadItems();
let currentObjectUrl = null;
const downloadedBlobs = new Map();

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY)) || {};
    useProxyInput.checked = Boolean(p.useProxy);
    proxyUrlInput.value = p.proxyUrl || "http://127.0.0.1:3000";
    tmdbKeyInput.value = p.tmdbKey || "";
  } catch {}
}

function savePrefs() {
  localStorage.setItem(
    PREFS_KEY,
    JSON.stringify({
      useProxy: useProxyInput.checked,
      proxyUrl: proxyUrlInput.value.trim() || "http://127.0.0.1:3000",
      tmdbKey: tmdbKeyInput.value.trim(),
    })
  );
}

[useProxyInput, proxyUrlInput, tmdbKeyInput].forEach((el) => {
  el.addEventListener("change", savePrefs);
});

function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatBytes(bytes) {
  if (!bytes) return "0 MB";
  const mb = bytes / (1024 * 1024);
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(1)} MB`;
}

function getYouTubeId(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtu.be")) return u.pathname.replace("/", "").split("?")[0] || null;
    if (u.hostname.includes("youtube.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v");
      const m = u.pathname.match(/\/(embed|shorts|live)\/([^/?]+)/);
      if (m) return m[2];
    }
  } catch {}
  return null;
}

function classifyUrl(rawUrl) {
  if (getYouTubeId(rawUrl)) return "youtube";
  try {
    const pathname = new URL(rawUrl).pathname.toLowerCase();
    if (/\.(mp4|webm|mkv|mov|m4v|avi|ogg)$/.test(pathname)) return "direct";
  } catch {}
  return "web";
}

function guessFileName(title, url, contentType) {
  const safeTitle = title.replace(/[^a-zA-Z0-9 áéíóúÁÉÍÓÚñÑ._-]/g, "").trim() || "pelicula";
  try {
    const pathname = new URL(url).pathname;
    const extMatch = pathname.match(/\.(mp4|webm|mkv|mov|m4v|avi)$/i);
    if (extMatch) return `${safeTitle}${extMatch[0].toLowerCase()}`;
  } catch {}
  if (contentType && contentType.includes("webm")) return `${safeTitle}.webm`;
  if (contentType && contentType.includes("matroska")) return `${safeTitle}.mkv`;
  return `${safeTitle}.mp4`;
}

async function fetchTmdbPoster(title) {
  const key = tmdbKeyInput.value.trim();
  if (!key) return "";
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(title)}&language=es-ES`
    );
    if (!res.ok) return "";
    const data = await res.json();
    const poster = data?.results?.[0]?.poster_path;
    return poster ? `https://image.tmdb.org/t/p/w342${poster}` : "";
  } catch {
    return "";
  }
}

function resetPlayers() {
  videoPlayer.pause();
  videoPlayer.removeAttribute("src");
  videoPlayer.load();
  videoPlayer.classList.add("hidden");
  iframePlayer.src = "";
  iframePlayer.classList.add("hidden");
}

function toggleExternal(url) {
  if (url) {
    playerExternal.href = url;
    playerExternal.classList.remove("hidden");
  } else {
    playerExternal.classList.add("hidden");
  }
}

function openVideoPlayer({ title, src, note = "", externalUrl = "", meta = "Video HD" }) {
  resetPlayers();
  playerTitle.textContent = title;
  playerMeta.textContent = meta;
  playerNote.textContent = note;
  videoPlayer.src = src;
  videoPlayer.playbackRate = Number(playbackRateSelect.value || 1);
  videoPlayer.classList.remove("hidden");
  toggleExternal(externalUrl);
  playerPanel.classList.remove("hidden");
  playerPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  videoPlayer.play().catch(() => {});
}

function openEmbedPlayer({ title, embedUrl, note = "", externalUrl = "", meta = "Embed" }) {
  resetPlayers();
  playerTitle.textContent = title;
  playerMeta.textContent = meta;
  playerNote.textContent = note;
  iframePlayer.src = embedUrl;
  iframePlayer.classList.remove("hidden");
  toggleExternal(externalUrl);
  playerPanel.classList.remove("hidden");
  playerPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

videoPlayer.addEventListener("loadedmetadata", () => {
  const { videoWidth: w, videoHeight: h } = videoPlayer;
  if (w && h) {
    const label = h >= 2160 ? "4K UHD" : h >= 1080 ? "1080p Full HD" : h >= 720 ? "720p HD" : `${h}p`;
    playerMeta.textContent = `${label} · ${w}×${h}`;
  }
});

rewind10Btn.addEventListener("click", () => {
  if (!videoPlayer.classList.contains("hidden")) {
    videoPlayer.currentTime = Math.max(0, videoPlayer.currentTime - 10);
    showToast("⏪ -10s");
  }
});

forward10Btn.addEventListener("click", () => {
  if (!videoPlayer.classList.contains("hidden")) {
    videoPlayer.currentTime = Math.min(videoPlayer.duration || Infinity, videoPlayer.currentTime + 10);
    showToast("⏩ +10s");
  }
});

playbackRateSelect.addEventListener("change", () => {
  videoPlayer.playbackRate = Number(playbackRateSelect.value || 1);
});

toggleFitBtn.addEventListener("click", () => {
  const isCover = videoPlayer.classList.toggle("fit-cover");
  toggleFitBtn.setAttribute("aria-pressed", String(isCover));
  toggleFitBtn.textContent = isCover ? "Ajuste: Llenar" : "Ajuste: Nítido";
});

toggleCinemaBtn.addEventListener("click", () => {
  const active = cinemaBackdrop.classList.toggle("hidden") === false;
  document.body.classList.toggle("cinema-active", active);
  toggleCinemaBtn.setAttribute("aria-pressed", String(active));
  toggleCinemaBtn.textContent = active ? "Salir de cine" : "Modo cine";
});

fullscreenBtn.addEventListener("click", async () => {
  const target = !iframePlayer.classList.contains("hidden") ? iframePlayer : videoStage;
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (target.requestFullscreen) {
      await target.requestFullscreen();
    } else if (videoPlayer.webkitEnterFullscreen) {
      videoPlayer.webkitEnterFullscreen();
    }
  } catch {
    showToast("Usa el botón de pantalla completa del reproductor");
  }
});

closePlayerBtn.addEventListener("click", () => {
  resetPlayers();
  cinemaBackdrop.classList.add("hidden");
  document.body.classList.remove("cinema-active");
  toggleCinemaBtn.setAttribute("aria-pressed", "false");
  toggleCinemaBtn.textContent = "Modo cine";
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }
  playerPanel.classList.add("hidden");
});

localFileInput.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
  currentObjectUrl = URL.createObjectURL(file);
  openVideoPlayer({
    title: file.name,
    src: currentObjectUrl,
    meta: `Local · ${formatBytes(file.size)}`,
    note: "Renderizando desde almacenamiento local. Nota: si un MKV usa códec AC3/DTS, el navegador puede mostrar video sin audio.",
  });
  localFileInput.value = "";
});

function render() {
  countTotal.textContent = items.length;
  countDone.textContent = items.filter((i) => i.status === "done").length;

  if (!items.length) {
    queueList.innerHTML = `<div class="empty">No hay películas en cola. Toca <strong>🎬 Abrir película desde mi celular</strong> o agrega un enlace.</div>`;
    return;
  }

  queueList.innerHTML = items
    .map((item) => {
      const kind = item.kind || classifyUrl(item.url);
      let badges = `<span class="tag">${escapeHtml(item.quality)}</span>`;
      if (kind === "youtube") badges += `<span class="tag tag-youtube">YouTube</span>`;
      else if (kind === "web") badges += `<span class="tag tag-web">Página web</span>`;

      let statusLabel = kind === "direct" ? "Enlace directo" : "Página externa";
      let statusClass = "status-text";
      if (item.status === "downloading") statusLabel = item.statusText || "Descargando...";
      if (item.status === "done") statusLabel = item.statusText || "Descargado";
      if (item.status === "cors") {
        statusLabel = "Bloqueado / usa web o proxy";
        statusClass = "status-text status-error";
      }

      let primaryButtons = "";
      if (kind === "direct") {
        primaryButtons = `
          <button class="btn btn-primary btn-sm shine" data-action="download">⬇ Descargar</button>
          <button class="btn btn-chip btn-sm" data-action="play">▶ Ver HD</button>
        `;
      } else if (kind === "youtube") {
        primaryButtons = `
          <button class="btn btn-primary btn-sm shine" data-action="play">▶ Ver HD</button>
          <button class="btn btn-chip btn-sm" data-action="open">↗ YouTube</button>
        `;
      } else {
        primaryButtons = `
          <button class="btn btn-primary btn-sm shine" data-action="open">↗ Abrir web</button>
          <button class="btn btn-chip btn-sm" data-action="embed">⛶ Embed</button>
        `;
      }

      const posterHtml = item.poster
        ? `<img class="poster" src="${escapeHtml(item.poster)}" alt="${escapeHtml(item.title)}" />`
        : `<div class="poster"></div>`;

      return `
      <article class="item" data-id="${item.id}">
        ${posterHtml}
        <div class="item-body">
          <div class="item-top">
            <div>
              <span class="item-title">${escapeHtml(item.title)}</span>
              ${badges}
            </div>
            <small class="${statusClass}">${escapeHtml(statusLabel)}</small>
          </div>
          <div class="item-url">${escapeHtml(item.url)}</div>
          ${
            kind === "direct"
              ? `<div class="progress-wrap"><div class="progress-bar" style="width:${item.progress || 0}%"></div></div>`
              : ""
          }
          <div class="item-actions">
            ${primaryButtons}
            <button class="btn btn-ghost btn-sm" data-action="copy">📋 Copiar</button>
            <button class="btn btn-danger btn-sm" data-action="delete">🗑 Quitar</button>
          </div>
        </div>
      </article>
    `;
    })
    .join("");
}

function buildDownloadUrl(rawUrl) {
  if (!useProxyInput.checked) return rawUrl;
  const base = (proxyUrlInput.value.trim() || "http://127.0.0.1:3000").replace(/\/+$/, "");
  return `${base}/api/proxy-download?url=${encodeURIComponent(rawUrl)}`;
}

async function downloadFileReal(item) {
  item.status = "downloading";
  item.progress = 3;
  item.statusText = useProxyInput.checked ? "Conectando vía proxy..." : "Conectando...";
  saveItems();
  render();

  try {
    const response = await fetch(buildDownloadUrl(item.url), { mode: "cors" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const contentType = response.headers.get("content-type") || "video/mp4";
    if (contentType.includes("text/html")) {
      item.status = "cors";
      item.progress = 0;
      saveItems();
      render();
      showToast("El enlace devuelve HTML, no un archivo directo.");
      return;
    }

    const totalBytes = Number(response.headers.get("content-length") || 0);
    const reader = response.body?.getReader();
    const chunks = [];
    let received = 0;

    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (totalBytes > 0) {
          const pct = Math.min(99, Math.round((received / totalBytes) * 100));
          item.progress = pct;
          item.statusText = `${pct}% (${formatBytes(received)} / ${formatBytes(totalBytes)})`;
        } else {
          item.progress = Math.min(95, item.progress + 3);
          item.statusText = `Descargando... ${formatBytes(received)}`;
        }
        render();
      }
    } else {
      const buf = await response.arrayBuffer();
      chunks.push(new Uint8Array(buf));
      received = buf.byteLength;
    }

    const blob = new Blob(chunks, { type: contentType });
    const fileName = guessFileName(item.title, item.url, contentType);
    const blobUrl = URL.createObjectURL(blob);
    downloadedBlobs.set(item.id, blobUrl);

    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();

    item.progress = 100;
    item.status = "done";
    item.statusText = `Descargado (${formatBytes(received)})`;
    saveItems();
    render();
    showToast(`Descargado: ${fileName}`);
  } catch {
    item.status = "cors";
    item.progress = 0;
    saveItems();
    render();
    showToast("No se pudo descargar directo. Revisa el proxy o abre la web.");
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  const url = urlInput.value.trim();
  const quality = qualityInput.value;
  if (!title || !url) return;

  const poster = await fetchTmdbPoster(title);
  const kind = classifyUrl(url);

  items.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title,
    url,
    quality,
    kind,
    poster,
    progress: 0,
    status: "pending",
    statusText: "",
  });

  saveItems();
  render();
  form.reset();
  showToast("Película añadida a la cola");
});

queueList.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const item = items.find((i) => i.id === btn.closest(".item").dataset.id);
  if (!item) return;

  const action = btn.dataset.action;
  if (action === "download") downloadFileReal(item);
  else if (action === "play") {
    const ytId = getYouTubeId(item.url);
    if (ytId) {
      openEmbedPlayer({
        title: item.title,
        embedUrl: `https://www.youtube.com/embed/${ytId}?playsinline=1&vq=hd1080`,
        externalUrl: item.url,
        meta: "YouTube HD",
        note: "Reproduciendo en embed. Si el servidor lo permite, ajusta calidad en el engrane del reproductor.",
      });
      return;
    }
    const cached = downloadedBlobs.get(item.id);
    openVideoPlayer({
      title: item.title,
      src: cached || item.url,
      externalUrl: cached ? "" : item.url,
      meta: cached ? "Copia local" : item.quality,
      note: cached ? "Reproduciendo copia descargada en sesión." : "Reproduciendo enlace directo.",
    });
  } else if (action === "embed") {
    openEmbedPlayer({
      title: item.title,
      embedUrl: item.url,
      externalUrl: item.url,
      meta: "Embed externo",
      note: "Si queda en blanco, el sitio bloquea iframes; usa 'Abrir web'.",
    });
  } else if (action === "open") {
    window.open(item.url, "_blank", "noopener,noreferrer");
  } else if (action === "copy") {
    try {
      await navigator.clipboard.writeText(item.url);
      showToast("Enlace copiado");
    } catch {
      showToast("No se pudo copiar");
    }
  } else if (action === "delete") {
    if (downloadedBlobs.has(item.id)) {
      URL.revokeObjectURL(downloadedBlobs.get(item.id));
      downloadedBlobs.delete(item.id);
    }
    items = items.filter((i) => i.id !== item.id);
    saveItems();
    render();
    showToast("Eliminado");
  }
});

clearDoneBtn.addEventListener("click", () => {
  items = items.filter((i) => i.status !== "done");
  saveItems();
  render();
  showToast("Listos eliminados");
});

loadPrefs();
render();
