const DEFAULT_SETTINGS = {
  apiBase: "https://hallovn.de",
  voiceId: "piper:adam_bua",
  speed: 1.15,
  origVol: 25,
  dubVol: 115,
  showCaptions: true,
  showOrig: false,
  autoNextYouTube: false,
};

const MAX_SUB_FILE_BYTES = 2 * 1024 * 1024;

const $ = (id) => document.getElementById(id);
let activeTabId = null;

// Trạng thái tab được hỏi lại mỗi giây → lỗi của thao tác trong popup phải giữ riêng, không để lần hỏi sau xoá mất
let actionError = "";
let tabError = "";

function showError(msg) {
  actionError = msg || "";
  renderError();
}

function showTabError(msg) {
  tabError = msg || "";
  renderError();
}

function renderError() {
  setAlert($("errBox"), actionError || tabError);
}

function setAlert(el, msg) {
  if (!msg) {
    el.classList.add("hidden");
    el.textContent = "";
  } else {
    el.textContent = msg;
    el.classList.remove("hidden");
  }
}

function renderStatus(st) {
  const btn = $("toggleBtn");
  const hint = $("tabHint");
  const dot = $("stateDot");
  dot.className = "dot";

  if (!st || !st.ok) {
    showTabError("");
    btn.disabled = true;
    btn.classList.remove("active");
    btn.textContent = "Mở trang có video để bật";
    hint.textContent = "Chưa phát hiện video trên tab này";
    return;
  }

  showTabError(st.error);

  if (st.loading) {
    dot.classList.add("loading");
    btn.disabled = false;
    btn.classList.add("active");
    btn.textContent = `Đang chuẩn bị (${st.loadingPct || 10}%) · Bấm để huỷ`;
    hint.textContent = st.isYouTube ? "YouTube · Đang mở thuyết minh" : "Video web · Đang mở thuyết minh";
    return;
  }

  if (st.enabled) {
    dot.classList.add("on");
    btn.disabled = false;
    btn.classList.add("active");
    btn.textContent = "Tắt thuyết minh tiếng Việt";
    hint.textContent = st.bgProgress
      ? `Đang phát · Tải thêm ${st.bgProgress.pct}%`
      : st.isYouTube
        ? "Đang thuyết minh trên YouTube"
        : "Đang thuyết minh video hiện tại";
    return;
  }

  btn.classList.remove("active");
  if (st.isYouTube) {
    btn.disabled = false;
    btn.textContent = "Bật thuyết minh tiếng Việt";
    hint.textContent = "Sẵn sàng trên video YouTube này";
  } else if (st.hasVideo) {
    btn.disabled = false;
    btn.textContent = "Bật thuyết minh cho video này";
    hint.textContent = "Phát hiện thẻ video trên trang";
  } else {
    btn.disabled = true;
    btn.textContent = "Không tìm thấy video trên trang";
    hint.textContent = "Hãy mở YouTube hoặc trang có phát video";
  }
}

function isInjectableUrl(url) {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  if (/^https:\/\/(chrome\.google\.com\/webstore|chromewebstore\.google\.com)/i.test(url)) return false;
  return true;
}

async function ensureContentInjected(tab) {
  if (!tab?.id || !isInjectableUrl(tab.url)) return false;
  try {
    await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ["content.css"] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    return true;
  } catch {
    return false;
  }
}

async function queryActiveTabStatus(allowInject = false) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id ?? null;
  if (!activeTabId) {
    renderStatus(null);
    return;
  }
  try {
    const res = await chrome.tabs.sendMessage(activeTabId, { type: "hvn:get-status" });
    renderStatus(res);
    return;
  } catch {
    if (allowInject && (await ensureContentInjected(tab))) {
      try {
        const res = await chrome.tabs.sendMessage(activeTabId, { type: "hvn:get-status" });
        renderStatus(res);
        return;
      } catch {}
    }
    renderStatus(null);
  }
}

function applySettingsToUi(s) {
  document.querySelectorAll(".pill[data-voice]").forEach((el) => {
    el.classList.toggle("active", el.dataset.voice === s.voiceId);
  });
  $("origVol").value = String(s.origVol);
  $("origVolVal").textContent = `${s.origVol}%`;
  $("dubVol").value = String(s.dubVol);
  $("dubVolVal").textContent = `${s.dubVol}%`;
  $("speed").value = String(s.speed);
  $("speedVal").textContent = `${Number(s.speed).toFixed(2)}×`;
  $("showCaptions").checked = Boolean(s.showCaptions);
  $("showOrig").checked = Boolean(s.showOrig);
  $("autoNextYouTube").checked = Boolean(s.autoNextYouTube);
}

function renderAuth(user) {
  if (user && (user.email || user.name)) {
    $("authSignedIn").classList.remove("hidden");
    $("loginForm").classList.add("hidden");
    $("authName").textContent = `Đã đăng nhập: ${user.name || user.email}`;
  } else {
    $("authSignedIn").classList.add("hidden");
    $("loginForm").classList.remove("hidden");
  }
}

// chrome.storage.sync chỉ cho ~120 lần ghi/phút: kéo thanh trượt bắn `input` liên tục → gom lại, ghi 1 lần sau khi dừng tay
let pendingPatch = {};
let saveTimer = null;
function flushSettings() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const patch = pendingPatch;
  pendingPatch = {};
  if (Object.keys(patch).length) void chrome.storage.sync.set(patch).catch(() => {});
}
function saveSetting(patch, immediate = false) {
  Object.assign(pendingPatch, patch);
  if (immediate) {
    flushSettings();
    return;
  }
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSettings, 200);
}
window.addEventListener("pagehide", flushSettings);

async function init() {
  const cfg = await chrome.runtime.sendMessage({ type: "hvn:get-config" });
  if (cfg?.ok) {
    applySettingsToUi(cfg.settings);
    renderAuth(cfg.authUser);
  } else {
    applySettingsToUi(DEFAULT_SETTINGS);
  }

  await queryActiveTabStatus(true);
  const poll = setInterval(() => void queryActiveTabStatus(false), 1000);
  window.addEventListener("unload", () => clearInterval(poll));

  $("toggleBtn").addEventListener("click", async () => {
    if (!activeTabId) return;
    showError("");
    try {
      const res = await chrome.tabs.sendMessage(activeTabId, { type: "hvn:toggle" });
      if (res && res.ok === false && res.error) showError(res.error);
      await queryActiveTabStatus(false);
    } catch {
      showError("Hãy tải lại trang video rồi thử bật lại tiện ích nhé.");
    }
  });

  document.querySelectorAll(".pill[data-voice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const voiceId = btn.dataset.voice;
      document.querySelectorAll(".pill[data-voice]").forEach((b) => b.classList.toggle("active", b === btn));
      saveSetting({ voiceId }, true);
    });
  });

  $("origVol").addEventListener("input", (e) => {
    const origVol = Number(e.target.value);
    $("origVolVal").textContent = `${origVol}%`;
    saveSetting({ origVol });
  });

  $("dubVol").addEventListener("input", (e) => {
    const dubVol = Number(e.target.value);
    $("dubVolVal").textContent = `${dubVol}%`;
    saveSetting({ dubVol });
  });

  $("speed").addEventListener("input", (e) => {
    const speed = Number(e.target.value);
    $("speedVal").textContent = `${speed.toFixed(2)}×`;
    saveSetting({ speed });
  });

  $("showCaptions").addEventListener("change", (e) => saveSetting({ showCaptions: e.target.checked }, true));
  $("showOrig").addEventListener("change", (e) => saveSetting({ showOrig: e.target.checked }, true));
  $("autoNextYouTube").addEventListener("change", (e) => saveSetting({ autoNextYouTube: e.target.checked }, true));

  $("uploadSubBtn").addEventListener("click", () => $("subFileInput").click());
  $("subFileInput").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeTabId) return;
    showError("");
    if (file.size > MAX_SUB_FILE_BYTES) {
      showError("File phụ đề quá lớn (tối đa 2 MB).");
      return;
    }
    const text = await file.text();
    try {
      const res = await chrome.tabs.sendMessage(activeTabId, { type: "hvn:dub-custom-sub", subtitleText: text });
      if (res && res.ok === false && res.error) showError(res.error);
      await queryActiveTabStatus();
    } catch {
      showError("Không gửi được phụ đề tới trang hiện tại. Hãy tải lại trang video.");
    }
  });

  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    setAlert($("loginErr"), "");
    const email = $("loginEmail").value.trim();
    const password = $("loginPass").value;
    const res = await chrome.runtime.sendMessage({ type: "hvn:login", email, password });
    if (!res?.ok) {
      setAlert($("loginErr"), res?.error || "Đăng nhập thất bại.");
      return;
    }
    $("loginPass").value = "";
    renderAuth(res.user);
  });

  $("logoutBtn").addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ type: "hvn:logout" });
    renderAuth(null);
  });
}

void init();
