(function () {
  "use strict";

  const REPO_OWNER = "09ece09";
  const REPO_NAME = "user-data";
  const DATA_FILE_PATH = "customer-data.json";
  const API_BASE = "https://api.github.com";

  const STORAGE_KEY = "smart_khata_pro_cache_v1";
  const LEGACY_STORAGE_KEY = "khatabook_ledger_v2";
  const SESSION_KEY = "smart_khata_pro_session";
  const THEME_KEY = "smart_khata_pro_theme";

  const VILLAGES = [
    "Belsanda", "Brahmanigram", "Buzrug Debagram", "Chak Sihara", "Dakshin Debagram",
    "Dhamua", "Dhumar Pahar", "Dohali Dangapara", "Ganeshbati Chak", "Jogpur",
    "Jotkamal", "Megha", "Rasbeluria", "Ratanpur", "Seora", "Telangal", "Other"
  ];

  let state = {
    businessName: "Smart Khata Pro",
    activeTab: "customers",
    parties: [],
    ledgers: [],
    activeLedgerId: ""
  };

  let session = {
    username: "",
    token: "",
    remember: true
  };

  let fileSha = null;
  let syncInFlight = null;
  let syncQueued = false;
  let queuedToast = "";
  let isListLoading = false;

  let activePartyId = null;
  let sortMode = "recent";
  let toastTimer = null;
  let pulseTimer = null;
  let pendingTransactionDeleteId = null;
  let pendingImportData = null;

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  const elements = {
    authScreen: $("#auth-screen"),
    authForm: $("#auth-form"),
    authUsername: $("#auth-username"),
    authToken: $("#auth-token"),
    authRemember: $("#auth-remember"),
    authEyeBtn: $("#auth-eye-btn"),
    authSubmit: $("#auth-submit"),
    authError: $("#auth-error"),
    loadingScreen: $("#loading-screen"),
    loadingMessage: $("#loading-message"),
    app: $("#app"),
    businessName: $("#business-name"),
    syncPill: $("#sync-pill"),
    syncLabel: $("#sync-label"),
    sessionUserChip: $("#session-user-chip"),
    summary: $("#summary-card"),
    home: $("#home-screen"),
    detail: $("#detail-screen"),
    listSkeleton: $("#list-skeleton"),
    list: $("#party-list"),
    search: $("#party-search"),
    sortLabel: $("#sort-label"),
    fab: $("#add-party-button"),
    nav: $("#bottom-nav"),
    modal: $("#modal-root"),
    successPulse: $("#success-pulse"),
    toast: $("#toast"),
    importFile: $("#import-file")
  };

  const icons = {
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 6h13M8 3v17"/>',
    phone: '<path d="M7 3h3l1.2 4-2 1.5a15 15 0 0 0 6.3 6.3l1.5-2 4 1.2v3c0 1.1-.9 2-2 2C10 19 5 14 5 5c0-1.1.9-2 2-2z"/>',
    dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    report: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 12h6M9 16h6"/>',
    message: '<path d="M4 5h16v12H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
    sort: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/><text x="12" y="18" text-anchor="middle" font-size="8" fill="currentColor" stroke="none">₹</text>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'
  };

  function svgIcon(name, size) {
    return '<svg aria-hidden="true" width="' + (size || 18) + '" height="' + (size || 18) +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
      (icons[name] || "") + "</svg>";
  }

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function roundMoney(value) { return Math.round((Number(value) || 0) * 100) / 100; }
  function makeId(prefix) {
    return (prefix || "cust") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }
  function money(value) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2
    }).format(Math.abs(Number(value) || 0));
  }
  function balanceOf(party) {
    return (party.transactions || []).reduce((sum, tx) => sum + (tx.type === "GOT" ? tx.amount : -tx.amount), 0);
  }
  function balanceLabel(balance, short) {
    if (balance > 0) return short ? "You'll Give" : "You will give";
    if (balance < 0) return short ? "You'll Get" : "You will get";
    return short ? "Settled" : "Settled up";
  }
  function balanceColor(balance) {
    return balance > 0 ? "text-green" : balance < 0 ? "text-red" : "";
  }
  function activeType() { return state.activeTab === "suppliers" ? "supplier" : "customer"; }
  function initials(name) {
    const words = String(name).trim().split(/\s+/).filter(Boolean);
    if (!words.length) return "?";
    return (words.length === 1 ? words[0].slice(0, 1) : words[0][0] + words[words.length - 1][0]).toUpperCase();
  }
  function relativeTime(value) {
    const time = new Date(value).getTime();
    if (!Number.isFinite(time)) return "No activity yet";
    const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
    if (minutes < 1) return "Just now";
    if (minutes < 60) return minutes + (minutes === 1 ? " min ago" : " mins ago");
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + (hours === 1 ? " hr ago" : " hrs ago");
    const days = Math.floor(hours / 24);
    if (days < 30) return days + (days === 1 ? " day ago" : " days ago");
    return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" });
  }
  function dateTime(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "Date unavailable";
    return date.toLocaleString("en-IN", {
      day: "2-digit", month: "short", year: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: true
    }).replace(",", " •").replace(/\b(am|pm)\b/i, (meridiem) => meridiem.toUpperCase());
  }
  function localDateTimeValue(value) {
    const date = value ? new Date(value) : new Date();
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
  }
  function phoneDigits(phone) { return String(phone || "").replace(/[^\d+]/g, ""); }

  /* ===================== THEME MANAGEMENT ===================== */
  function applyTheme(dark) {
    document.body.classList.toggle("dark", Boolean(dark));
    const icon = svgIcon(dark ? "sun" : "moon", 19);
    $$(".theme-toggle-btn, #theme-toggle").forEach((btn) => {
      btn.innerHTML = icon;
      btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    });
    const themeMeta = $('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", dark ? "#07142b" : "#0b3b8c");
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (error) { saved = null; }
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved ? saved === "dark" : prefersDark);
  }

  function toggleTheme() {
    const nextDark = !document.body.classList.contains("dark");
    applyTheme(nextDark);
    try { localStorage.setItem(THEME_KEY, nextDark ? "dark" : "light"); } catch (error) {}
  }

  /* ===================== BASE64 UTF-8 HELPERS ===================== */
  function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToUtf8(base64) {
    const binary = atob(base64.replace(/\s+/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  /* ===================== DATA NORMALIZATION & SCHEMA ===================== */
  function normalizeParty(raw) {
    if (!raw || typeof raw.name !== "string") return null;
    const now = new Date().toISOString();
    const createdAt = raw.createdAt || raw.updatedAt || now;
    const updatedAt = raw.updatedAt || createdAt;
    const address = String(raw.address != null ? raw.address : (raw.village || "")).trim();
    const notes = String(raw.notes != null ? raw.notes : (raw.note || "")).trim();

    let transactions = [];
    if (Array.isArray(raw.transactions) && raw.transactions.length) {
      transactions = raw.transactions.reduce((list, tx) => {
        const amount = Number(tx && tx.amount);
        if (tx && Number.isFinite(amount) && amount > 0 && (tx.type === "GOT" || tx.type === "GAVE")) {
          list.push({
            id: String(tx.id || makeId("tx")),
            type: tx.type,
            amount: roundMoney(amount),
            note: typeof tx.note === "string" ? tx.note : "",
            timestamp: tx.timestamp || updatedAt
          });
        }
        return list;
      }, []);
    } else {
      const give = roundMoney(raw.youWillGive);
      const get = roundMoney(raw.youWillGet);
      if (give > 0) {
        transactions.push({ id: makeId("tx"), type: "GOT", amount: give, note: "Opening balance", timestamp: createdAt });
      }
      if (get > 0) {
        transactions.push({ id: makeId("tx"), type: "GAVE", amount: get, note: "Opening balance", timestamp: createdAt });
      }
    }

    return {
      id: String(raw.id || makeId("cust")),
      type: raw.type === "supplier" ? "supplier" : "customer",
      name: raw.name.trim() || "Unnamed",
      phone: typeof raw.phone === "string" ? raw.phone.trim() : "",
      address,
      village: address,
      notes,
      createdAt,
      updatedAt,
      transactions
    };
  }

  function normalizeState(data) {
    if (!data || typeof data !== "object") throw new Error("Invalid ledger data");
    const rawList = Array.isArray(data.customers) ? data.customers
      : Array.isArray(data.parties) ? data.parties
      : Array.isArray(data) ? data : null;
    if (!rawList) throw new Error("Invalid ledger data");
    const parties = rawList.map(normalizeParty).filter(Boolean);
    return {
      businessName: typeof data.businessName === "string" && data.businessName.trim()
        ? data.businessName.trim() : "Smart Khata Pro",
      activeTab: data.activeTab === "supplier" || data.activeTab === "suppliers" ? "suppliers" : "customers",
      parties,
      ledgers: Array.isArray(data.ledgers) ? data.ledgers : [],
      activeLedgerId: typeof data.activeLedgerId === "string" ? data.activeLedgerId : ""
    };
  }

  function buildRemotePayload() {
    return {
      customers: state.parties.map((party) => {
        const balance = balanceOf(party);
        return {
          id: party.id,
          name: party.name,
          phone: party.phone || "",
          address: party.address || party.village || "",
          youWillGive: balance > 0 ? roundMoney(balance) : 0,
          youWillGet: balance < 0 ? roundMoney(Math.abs(balance)) : 0,
          notes: party.notes || "",
          createdAt: party.createdAt || party.updatedAt || new Date().toISOString(),
          updatedAt: party.updatedAt || new Date().toISOString(),
          type: party.type || "customer",
          transactions: Array.isArray(party.transactions) ? party.transactions : []
        };
      })
    };
  }

  function persistLocal() {
    try {
      syncActiveLedger();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {}
  }

  function syncActiveLedger() {
    if (!state.activeLedgerId || !Array.isArray(state.ledgers)) return;
    const current = state.ledgers.find((ledger) => ledger.id === state.activeLedgerId);
    if (current) {
      current.businessName = state.businessName;
      current.parties = clone(state.parties);
    }
  }

  /* ===================== API & AUTO-SYNC ENGINE ===================== */
  function apiHeaders(token) {
    return {
      Authorization: "Bearer " + (token || session.token),
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }

  function contentsUrl() {
    return API_BASE + "/repos/" + encodeURIComponent(REPO_OWNER) + "/" +
      encodeURIComponent(REPO_NAME) + "/contents/" + DATA_FILE_PATH;
  }

  function setSyncState(status, label) {
    if (!elements.syncPill || !elements.syncLabel) return;
    elements.syncPill.classList.remove("is-syncing", "is-error");
    if (status === "syncing") elements.syncPill.classList.add("is-syncing");
    if (status === "error") elements.syncPill.classList.add("is-error");
    elements.syncLabel.textContent = label;
  }

  async function verifyRepoAccess(token) {
    let response;
    try {
      response = await fetch(API_BASE + "/repos/" + encodeURIComponent(REPO_OWNER) + "/" + encodeURIComponent(REPO_NAME), {
        headers: apiHeaders(token)
      });
    } catch (error) {
      throw new Error("Unable to reach secure storage. Check your internet connection.");
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error("Invalid access token or permission denied.");
    }
    if (response.status === 404) {
      throw new Error("Private storage space could not be found or access is restricted.");
    }
    if (!response.ok) {
      throw new Error("Unable to verify account access right now. Please try again.");
    }
    const repo = await response.json();
    if (repo && repo.private !== true) {
      throw new Error("Storage repository must be private for customer protection.");
    }
    return repo;
  }

  async function fetchRemoteCustomers(token) {
    const response = await fetch(contentsUrl() + "?t=" + Date.now(), {
      headers: apiHeaders(token)
    });
    if (response.status === 404) {
      fileSha = null;
      return { exists: false, customers: [] };
    }
    if (!response.ok) {
      throw new Error("Could not load customer records. Please verify your token permissions.");
    }
    const data = await response.json();
    fileSha = data.sha || null;
    if (!data.content) return { exists: true, customers: [] };
    const decoded = base64ToUtf8(data.content);
    const parsed = JSON.parse(decoded);
    const normalized = normalizeState(parsed);
    return { exists: true, customers: normalized.parties };
  }

  async function putRemoteCustomers(commitMessage) {
    const payloadJson = JSON.stringify(buildRemotePayload(), null, 2);
    const body = {
      message: commitMessage || ("Sync customer records " + new Date().toISOString()),
      content: utf8ToBase64(payloadJson)
    };
    if (fileSha) body.sha = fileSha;

    const response = await fetch(contentsUrl(), {
      method: "PUT",
      headers: Object.assign({}, apiHeaders(), { "Content-Type": "application/json" }),
      body: JSON.stringify(body)
    });

    if (response.status === 409 || response.status === 422) {
      const latest = await fetch(contentsUrl() + "?t=" + Date.now(), { headers: apiHeaders() });
      if (latest.ok) {
        const latestData = await latest.json();
        fileSha = latestData.sha || null;
        if (fileSha) body.sha = fileSha;
        else delete body.sha;
        const retry = await fetch(contentsUrl(), {
          method: "PUT",
          headers: Object.assign({}, apiHeaders(), { "Content-Type": "application/json" }),
          body: JSON.stringify(body)
        });
        if (!retry.ok) throw new Error("Sync conflict could not be resolved.");
        const retryResult = await retry.json();
        fileSha = (retryResult.content && retryResult.content.sha) || fileSha;
        return retryResult;
      }
    }

    if (!response.ok) {
      throw new Error("Could not upload updated customer records.");
    }
    const result = await response.json();
    fileSha = (result.content && result.content.sha) || fileSha;
    return result;
  }

  function syncCustomerData(toastMessage) {
    if (!session.token) return Promise.resolve();
    if (syncInFlight) {
      syncQueued = true;
      queuedToast = toastMessage || queuedToast;
      return syncInFlight;
    }

    setSyncState("syncing", "Syncing…");
    syncInFlight = putRemoteCustomers("Auto-sync customer-data.json")
      .then(() => {
        setSyncState("ok", "Synced");
        notify(toastMessage || "Customer data synced.", "success");
      })
      .catch((error) => {
        console.error(error);
        setSyncState("error", "Sync failed");
        notify("Saved locally, but cloud sync failed.", "warning");
      })
      .finally(() => {
        syncInFlight = null;
        if (syncQueued) {
          const nextMsg = queuedToast;
          syncQueued = false;
          queuedToast = "";
          syncCustomerData(nextMsg);
        }
      });

    return syncInFlight;
  }

  function commitChange(toastMessage) {
    persistLocal();
    render();
    triggerSuccessPulse();
    syncCustomerData(toastMessage);
  }

  /* ===================== AUTHENTICATION FLOW ===================== */
  function saveSessionCredentials() {
    try {
      if (session.remember && session.username && session.token) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({
          username: session.username,
          token: session.token
        }));
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch (error) {}
  }

  function clearSessionCredentials() {
    session.username = "";
    session.token = "";
    fileSha = null;
    try { sessionStorage.removeItem(SESSION_KEY); } catch (error) {}
  }

  function setAuthError(message) {
    elements.authError.textContent = message || "";
    elements.authError.hidden = !message;
  }

  function showLoading(message) {
    elements.loadingMessage.textContent = message || "Verifying access and loading customer records…";
    elements.loadingScreen.hidden = false;
  }

  function hideLoading() {
    elements.loadingScreen.hidden = true;
  }

  async function completeLogin(username, token, remember) {
    session.username = username;
    session.token = token;
    session.remember = remember;

    isListLoading = true;
    showLoading("Checking secure storage access…");
    try {
      await verifyRepoAccess(token);
      showLoading("Loading customer records…");
      const remote = await fetchRemoteCustomers(token);
      state.parties = remote.customers;
      if (!remote.exists) {
        showLoading("Preparing customer ledger file…");
        await putRemoteCustomers("Initialize customer-data.json");
      }
      saveSessionCredentials();
      persistLocal();

      elements.authScreen.hidden = true;
      elements.app.hidden = false;
      isListLoading = false;
      render();
      triggerSuccessPulse();
      notify("Signed in as " + username + ".", "success");
    } catch (error) {
      isListLoading = false;
      clearSessionCredentials();
      throw error;
    } finally {
      hideLoading();
    }
  }

  function signOut() {
    clearSessionCredentials();
    state.parties = [];
    activePartyId = null;
    closeModal();
    elements.app.hidden = true;
    elements.authScreen.hidden = false;
    elements.authToken.value = "";
    setAuthError("");
    notify("Signed out of session.");
  }

  /* ===================== UI FEEDBACK ===================== */
  function notify(message, variant) {
    elements.toast.textContent = message;
    elements.toast.classList.remove("warning", "success");
    if (variant === "warning" || variant === true) elements.toast.classList.add("warning");
    else if (variant === "success") elements.toast.classList.add("success");
    elements.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2800);
  }

  function triggerSuccessPulse() {
    if (!elements.successPulse) return;
    elements.successPulse.hidden = false;
    clearTimeout(pulseTimer);
    pulseTimer = setTimeout(() => {
      elements.successPulse.hidden = true;
    }, 680);
  }

  /* ===================== RENDERING ===================== */
  function render() {
    elements.businessName.textContent = state.businessName;
    elements.sessionUserChip.textContent = session.username ? ("Account: " + session.username) : "";

    const cashbookBtn = $('#home-header [data-action="cashbook"]');
    const signOutBtn = $('#home-header [data-action="sign-out"]');
    if (cashbookBtn) cashbookBtn.innerHTML = svgIcon("calendar", 20);
    if (signOutBtn) signOutBtn.innerHTML = svgIcon("logout", 19);
    const sortBtn = $('.tool-button[data-action="sort"]');
    if (sortBtn) sortBtn.innerHTML = svgIcon("sort", 19);

    $$(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === state.activeTab));
    elements.fab.textContent = "";
    elements.fab.append(document.createTextNode(" " + (activeType() === "customer" ? "Add Customer" : "Add Supplier")));
    elements.search.placeholder = "Search " + (activeType() === "customer" ? "customer" : "supplier") + " by name, phone, or address";

    renderSummary();
    renderList();
    if (activePartyId) renderDetail();

    const isDetail = Boolean(activePartyId);
    elements.home.hidden = isDetail;
    $("#home-header").hidden = isDetail;
    elements.fab.hidden = isDetail;
    elements.nav.hidden = isDetail;
    elements.detail.hidden = !isDetail;
  }

  function renderSummary() {
    let give = 0;
    let get = 0;
    let count = 0;
    state.parties.forEach((party) => {
      if (party.type === activeType()) count += 1;
      const balance = balanceOf(party);
      if (balance > 0) give += balance;
      else if (balance < 0) get += Math.abs(balance);
    });
    elements.summary.innerHTML =
      '<div class="summary-totals">' +
        '<div class="summary-total"><span class="summary-label">Total You Will Give</span><strong class="summary-amount text-green">' + money(give) + '</strong></div>' +
        '<div class="summary-total"><span class="summary-label">Total You Will Get</span><strong class="summary-amount text-red">' + money(get) + '</strong></div>' +
        '<div class="summary-total"><span class="summary-label">' + (activeType() === "customer" ? "Customers" : "Suppliers") + '</span><strong class="summary-amount text-blue">' + count + '</strong></div>' +
      '</div><div class="summary-actions">' +
        '<button class="summary-action" type="button" data-action="report"><span class="action-glyph">' + svgIcon("report", 16) + '</span>VIEW REPORT</button>' +
        '<button class="summary-action" type="button" data-action="cashbook"><span class="action-glyph">' + svgIcon("book", 16) + '</span>OPEN CASHBOOK</button>' +
      '</div>';
  }

  function renderList() {
    elements.listSkeleton.hidden = !isListLoading;
    elements.list.hidden = isListLoading;
    if (isListLoading) return;

    const query = elements.search.value.trim().toLowerCase();
    let parties = state.parties.filter((party) => party.type === activeType() &&
      (party.name.toLowerCase().includes(query) ||
        (party.phone || "").toLowerCase().includes(query) ||
        (party.address || party.village || "").toLowerCase().includes(query) ||
        (party.notes || "").toLowerCase().includes(query)));

    if (sortMode === "amount") parties.sort((a, b) => Math.abs(balanceOf(b)) - Math.abs(balanceOf(a)));
    else if (sortMode === "name") parties.sort((a, b) => a.name.localeCompare(b.name));
    else parties.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    elements.sortLabel.textContent = "Sorted by " + ({ recent: "Recent", amount: "Highest Balance", name: "Name A–Z" }[sortMode]);

    if (!parties.length) {
      const entityLabel = activeType() === "customer" ? "customers" : "suppliers";
      elements.list.innerHTML =
        '<div class="empty-state">' +
          '<svg class="empty-illustration" viewBox="0 0 96 96" fill="none" aria-hidden="true">' +
            '<circle cx="48" cy="48" r="42" fill="currentColor" opacity="0.1"/>' +
            '<rect x="26" y="24" width="44" height="50" rx="10" stroke="currentColor" stroke-width="2.5"/>' +
            '<path d="M36 38h24M36 48h18M36 58h12" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>' +
            '<circle cx="64" cy="64" r="13" fill="currentColor"/>' +
            '<path d="M64 59v10M59 64h10" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>' +
          '</svg>' +
          '<strong>' + (query ? "No matching " + entityLabel + " found" : "No " + entityLabel + " yet") + '</strong>' +
          '<p>' + (query ? "Try searching with a different name, phone number, or address." : "Add your first " + activeType() + " to track dues, payments, and history.") + '</p>' +
          (query ? "" : '<button class="empty-cta" type="button" data-action="add-party">+ Add ' + (activeType() === "customer" ? "Customer" : "Supplier") + '</button>') +
        '</div>';
      return;
    }

    elements.list.innerHTML = parties.map((party, index) => {
      const balance = balanceOf(party);
      const badgeClass = balance > 0 ? "badge-give" : balance < 0 ? "badge-get" : "";
      const addr = party.address || party.village || "";
      return '<article class="party-row" data-action="open-party" data-id="' + esc(party.id) + '" tabindex="0" role="button" aria-label="Open ' + esc(party.name) + '">' +
        '<span class="avatar ' + (index % 2 ? "alt" : "") + '">' + esc(initials(party.name)) + '</span>' +
        '<span class="party-main"><span class="party-name">' + esc(party.name) + '</span><span class="party-time">' +
          (addr ? esc(addr) + " · " : "") + esc(relativeTime(party.updatedAt)) + '</span></span>' +
        '<span class="party-balance"><strong class="' + balanceColor(balance) + '">' + money(balance) + '</strong><span class="' + badgeClass + '">' + balanceLabel(balance, true) + '</span></span>' +
      "</article>";
    }).join("");
  }

  function getParty() { return state.parties.find((party) => party.id === activePartyId); }

  function renderDetail() {
    const party = getParty();
    if (!party) { activePartyId = null; return; }
    const balance = balanceOf(party);
    const sorted = (party.transactions || []).slice().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    let running = 0;
    const runningBalances = new Map();
    (party.transactions || []).slice().sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      .forEach((tx) => {
        running += tx.type === "GOT" ? tx.amount : -tx.amount;
        runningBalances.set(tx.id, running);
      });

    const txCards = sorted.length ? sorted.map((tx) => {
      const txBalance = runningBalances.get(tx.id) || 0;
      const gave = tx.type === "GAVE" ? money(tx.amount) : "—";
      const got = tx.type === "GOT" ? money(tx.amount) : "—";
      return '<article class="transaction-card" data-action="edit-transaction" data-id="' + esc(tx.id) + '" tabindex="0" role="button" aria-label="Edit transaction ' + esc(money(tx.amount)) + '">' +
        '<div class="transaction-details"><div class="transaction-time">' + esc(dateTime(tx.timestamp)) + '</div>' +
          (tx.note ? '<div class="transaction-note">' + esc(tx.note) + '</div>' : "") +
          '<span class="running-balance">Bal. ' + money(txBalance) + '</span></div>' +
        '<div class="transaction-amount">' + (tx.type === "GAVE" ? '<span class="text-red">' + gave + "</span>" : "—") + '</div>' +
        '<div class="transaction-amount got">' + (tx.type === "GOT" ? '<span class="text-green">' + got + "</span>" : "—") + '</div>' +
      "</article>";
    }).join("") : '<div class="detail-empty">No entries yet.<br>Tap Payment Update or use the buttons below to record an amount.</div>';

    const addr = party.address || party.village || "Not added";
    const phoneText = party.phone || "Not added";
    const notesText = party.notes || "No notes added";

    elements.detail.innerHTML =
      '<header class="detail-header"><div class="detail-top">' +
        '<button class="back-button" type="button" data-action="back" aria-label="Back">←</button>' +
        '<div class="detail-person"><span class="avatar">' + esc(initials(party.name)) + '</span><span class="detail-person-copy"><strong>' + esc(party.name) + '</strong>' +
          '<span>Updated ' + esc(relativeTime(party.updatedAt)) + '</span></span></div>' +
        '<div class="detail-header-actions"><button class="detail-icon-button" type="button" data-action="call" aria-label="Call" title="Call">' + svgIcon("phone", 18) + '</button>' +
          '<button class="detail-icon-button" type="button" data-action="party-menu" aria-label="More options" title="Options">' + svgIcon("dots", 19) + '</button></div>' +
      '</div><div class="balance-card"><span>' + balanceLabel(balance, false) + '</span><strong class="' + balanceColor(balance) + '">' + money(balance) + '</strong></div></header>' +
      '<div class="detail-content-wrap">' +
        '<section class="detail-info-card" aria-label="Customer information">' +
          '<div class="detail-info-grid">' +
            '<div class="detail-info-item"><small>Phone Number</small><span>' + esc(phoneText) + '</span></div>' +
            '<div class="detail-info-item"><small>Address / Village</small><span>' + esc(addr) + '</span></div>' +
            '<div class="detail-info-item"><small>Created Date</small><span>' + esc(dateTime(party.createdAt || party.updatedAt)) + '</span></div>' +
            '<div class="detail-info-item"><small>Last Updated</small><span>' + esc(dateTime(party.updatedAt)) + '</span></div>' +
            '<div class="detail-info-item" style="grid-column:1/-1"><small>Notes</small><span>' + esc(notesText) + '</span></div>' +
          '</div>' +
          '<div class="detail-action-buttons">' +
            '<button class="detail-btn primary" type="button" data-action="payment-update">' + svgIcon("wallet", 15) + '<span>Payment</span></button>' +
            '<button class="detail-btn" type="button" data-action="edit-party">' + svgIcon("edit", 15) + '<span>Edit</span></button>' +
            '<button class="detail-btn danger" type="button" data-action="delete-party">' + svgIcon("trash", 15) + '<span>Delete</span></button>' +
          '</div>' +
        '</section>' +
        '<div class="quick-actions">' +
          '<button class="quick-action" type="button" data-action="party-report"><b>' + svgIcon("report", 17) + '</b>Report</button>' +
          '<button class="quick-action" type="button" data-action="reminder"><b>◉</b>Reminder</button>' +
          '<button class="quick-action" type="button" data-action="sms"><b>' + svgIcon("message", 17) + '</b>SMS</button>' +
        '</div>' +
        '<div class="transactions-wrap"><div class="transaction-head"><span>TRANSACTION HISTORY</span><span>YOU GAVE</span><span>YOU GOT</span></div>' + txCards + '</div>' +
      '</div>' +
      '<div class="fixed-actions"><button class="gave-button" type="button" data-action="new-transaction" data-type="GAVE">YOU GAVE ₹</button>' +
        '<button class="got-button" type="button" data-action="new-transaction" data-type="GOT">YOU GOT ₹</button></div>';
  }

  /* ===================== MODALS & PARTY / VILLAGE FORM ===================== */
  function modal(title, content, centered) {
    elements.modal.innerHTML = '<div class="modal-backdrop" data-action="close-modal"><section class="modal-sheet ' +
      (centered ? "centered" : "") + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="modal-heading"><h2>' + esc(title) + '</h2><button class="close-modal" type="button" data-action="close-modal" aria-label="Close">×</button></div>' +
      content + "</section></div>";
    const first = $("input, select, textarea", elements.modal);
    if (first && first.tagName === "INPUT") setTimeout(() => first.focus(), 30);
  }

  function closeModal() {
    elements.modal.innerHTML = "";
    elements.app.classList.remove("printing-report");
    pendingTransactionDeleteId = null;
    pendingImportData = null;
  }

  function openConfirmation(title, message, action, confirmLabel) {
    modal(title,
      '<p class="modal-copy">' + esc(message) + '</p>' +
      '<button class="modal-danger" type="button" data-action="' + esc(action) + '">' + esc(confirmLabel) + '</button>' +
      '<button class="modal-secondary" type="button" data-action="close-modal">CANCEL</button>');
  }

  function openPartyForm(party) {
    const isEdit = Boolean(party);
    const savedAddress = party ? String(party.address || party.village || "") : "";
    const isPresetVillage = VILLAGES.includes(savedAddress) && savedAddress !== "Other";
    const selectedVillage = isPresetVillage ? savedAddress : (savedAddress ? "Other" : "");
    const currentBal = party ? balanceOf(party) : 0;
    const initGive = currentBal > 0 ? roundMoney(currentBal) : 0;
    const initGet = currentBal < 0 ? roundMoney(Math.abs(currentBal)) : 0;

    modal(isEdit ? "Edit " + activeType() : "Add " + activeType(),
      '<form id="party-form" novalidate data-edit-id="' + (party ? esc(party.id) : "") + '">' +
        '<label class="field">Customer name <span class="required-mark">*</span><input name="name" maxlength="80" required value="' + esc(party ? party.name : "") + '" placeholder="e.g. Ramesh Kumar"></label>' +
        '<div class="party-contact-grid">' +
          '<div class="field village-field"><label class="field-label" for="village-search">Address / Village <span>Optional</span></label>' +
            '<div class="village-picker" id="village-picker"><div class="village-input-wrap">' +
              '<input id="village-search" name="villageSearch" type="text" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="village-options" ' +
                'placeholder="Search or choose a village" value="' + esc(selectedVillage) + '">' +
              '<button class="village-chevron" type="button" data-action="toggle-villages" aria-label="Show villages" aria-expanded="false">' +
                '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>' +
              '</button>' +
              '<input type="hidden" name="village" value="' + esc(selectedVillage) + '">' +
            '</div><div class="village-options" id="village-options" role="listbox" hidden></div></div>' +
            '<label class="field custom-village"' + (selectedVillage === "Other" ? "" : " hidden") + '>Enter address / village name <span class="required-mark">*</span>' +
              '<input name="customVillage" maxlength="120" value="' +
              esc(selectedVillage === "Other" && savedAddress !== "Other" ? savedAddress : "") + '" placeholder="Type village, city, or full address"' +
              (selectedVillage === "Other" ? " required" : "") + ' aria-describedby="party-form-error"></label>' +
          '</div>' +
          '<div class="field phone-field"><label class="field-label" for="party-phone">Phone number <span>Optional</span></label>' +
            '<input id="party-phone" name="phone" type="tel" inputmode="tel" maxlength="24" value="' + esc(party ? party.phone : "") + '" placeholder="10-digit mobile number">' +
            '<small class="field-hint">Used for quick call, SMS, and payment reminders.</small>' +
          '</div>' +
        '</div>' +
        '<div class="party-amount-grid">' +
          '<label class="field">Amount you will give (₹)<input name="youWillGive" type="number" inputmode="decimal" min="0" step="0.01" value="' + esc(initGive) + '" placeholder="0"></label>' +
          '<label class="field">Amount you will get (₹)<input name="youWillGet" type="number" inputmode="decimal" min="0" step="0.01" value="' + esc(initGet) + '" placeholder="0"></label>' +
        '</div>' +
        '<label class="field">Notes <span>Optional</span><textarea name="notes" maxlength="300" placeholder="Add notes or item details…">' + esc(party ? (party.notes || "") : "") + '</textarea></label>' +
        '<p class="form-error" id="party-form-error" role="alert" hidden></p>' +
        '<button class="modal-primary magenta" type="submit">' + (isEdit ? "SAVE CHANGES" : "ADD " + activeType().toUpperCase()) + '</button>' +
        (isEdit ? '<button class="modal-danger" type="button" data-action="delete-party">DELETE ' + activeType().toUpperCase() + '</button>' : "") +
      "</form>");
    renderVillageOptions("");
  }

  function villageOptionMarkup(village, selected, pinIcon) {
    return '<button class="village-option" type="button" role="option" aria-selected="' + (selected ? "true" : "false") +
      '" data-action="select-village" data-value="' + esc(village) + '"><span class="village-pin" aria-hidden="true">' + pinIcon + '</span>' +
      '<span class="village-option-name">' + esc(village) + '</span>' + (selected ? '<span class="village-check" aria-hidden="true">✓</span>' : "") + "</button>";
  }

  function renderVillageOptions(query) {
    const form = $("#party-form", elements.modal);
    if (!form) return;
    const list = $("#village-options", form);
    const selected = $('input[name="village"]', form).value;
    const normalizedQuery = String(query || "").trim().toLowerCase();
    const options = VILLAGES.filter((village) => village !== "Other" && village.toLowerCase().includes(normalizedQuery));
    const pinIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="10" r="2.2" stroke="currentColor" stroke-width="1.7"/></svg>';
    const otherIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" stroke="currentColor" stroke-width="1.8"/><path d="M12 6.5v5M9.5 9h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const arrowIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const otherOption = '<button class="village-option other-village-option" type="button" role="option" aria-selected="' +
      (selected === "Other" ? "true" : "false") + '" data-action="select-village" data-value="Other">' +
      '<span class="village-pin other-pin" aria-hidden="true">' + otherIcon + '</span><span class="village-option-copy"><strong>Other</strong>' +
      '<small>Add a village, city, or address not listed</small></span><span class="village-option-arrow" aria-hidden="true">' + arrowIcon + '</span></button>';
    list.innerHTML = otherOption + options.map((village) => villageOptionMarkup(village, selected === village, pinIcon)).join("") +
      (options.length ? "" : '<p class="village-no-results">No matching villages. Choose Other to enter one.</p>');
    list.scrollTop = 0;
  }

  function setVillage(value) {
    const form = $("#party-form", elements.modal);
    if (!form) return;
    const search = $("#village-search", form);
    const selected = $('input[name="village"]', form);
    const customField = $(".custom-village", form);
    const customInput = $('input[name="customVillage"]', form);
    const isCustomVillage = value === "Other";
    selected.value = value;
    search.value = value;
    search.setAttribute("aria-expanded", "false");
    $("#village-picker button[data-action='toggle-villages']", form).setAttribute("aria-expanded", "false");
    $("#village-options", form).hidden = true;
    customField.hidden = !isCustomVillage;
    customInput.required = isCustomVillage;
    if (!isCustomVillage) customInput.value = "";
    showPartyFormError("", null);
    if (isCustomVillage) {
      customField.scrollIntoView({ block: "nearest", behavior: "smooth" });
      setTimeout(() => customInput.focus(), 20);
    }
  }

  function closeVillageOptions() {
    const picker = $("#village-picker", elements.modal);
    if (!picker) return false;
    const options = $("#village-options", picker);
    const search = $("#village-search", picker);
    const toggle = $(".village-chevron", picker);
    if (options.hidden) return false;
    options.hidden = true;
    search.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-expanded", "false");
    return true;
  }

  function openVillageOptions(query) {
    const picker = $("#village-picker", elements.modal);
    if (!picker) return;
    const options = $("#village-options", picker);
    options.hidden = false;
    renderVillageOptions(query == null ? "" : query);
    $("#village-search", picker).setAttribute("aria-expanded", "true");
    $(".village-chevron", picker).setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => {
      const sheet = $(".modal-sheet", elements.modal);
      if (!sheet || options.hidden) return;
      const sheetRect = sheet.getBoundingClientRect();
      const optionsRect = options.getBoundingClientRect();
      if (optionsRect.bottom > sheetRect.bottom - 12) {
        sheet.scrollBy({ top: optionsRect.bottom - sheetRect.bottom + 16, behavior: "smooth" });
      }
    });
  }

  function showPartyFormError(message, invalidField) {
    const error = $("#party-form-error", elements.modal);
    if (error) {
      error.textContent = message;
      error.hidden = !message;
    }
    $$(".field [aria-invalid='true']", elements.modal).forEach((field) => field.removeAttribute("aria-invalid"));
    if (invalidField) {
      invalidField.setAttribute("aria-invalid", "true");
      invalidField.focus();
    }
  }

  function openTransactionForm(type, transaction, allowTypeToggle) {
    const editing = Boolean(transaction);
    const txType = transaction ? transaction.type : (type || "GOT");
    const toggleMarkup = allowTypeToggle && !editing
      ? '<div class="tx-type-toggle" role="group" aria-label="Payment direction">' +
          '<button class="tx-type-btn got ' + (txType === "GOT" ? "active" : "") + '" type="button" data-action="set-tx-type" data-tx-type="GOT">You Got (+ Give)</button>' +
          '<button class="tx-type-btn gave ' + (txType === "GAVE" ? "active" : "") + '" type="button" data-action="set-tx-type" data-tx-type="GAVE">You Gave (+ Get)</button>' +
        '</div>'
      : "";
    modal(editing ? "Edit entry" : (allowTypeToggle ? "Payment update" : (txType === "GOT" ? "You got" : "You gave")),
      '<form id="transaction-form" data-edit-id="' + (transaction ? esc(transaction.id) : "") + '" data-type="' + txType + '">' +
        toggleMarkup +
        '<label class="field">Amount (₹) <span class="required-mark">*</span><input class="amount-input" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="' +
          (transaction ? esc(transaction.amount) : "") + '" placeholder="0.00"></label>' +
        '<label class="field">Note / details <input name="note" maxlength="160" value="' + esc(transaction ? transaction.note : "") + '" placeholder="What was this for?"></label>' +
        '<label class="field">Date &amp; time<input name="timestamp" type="datetime-local" required value="' + localDateTimeValue(transaction && transaction.timestamp) + '"></label>' +
        '<button class="modal-primary ' + (txType === "GOT" ? "" : "magenta") + '" type="submit">SAVE PAYMENT</button>' +
        (editing ? '<button class="modal-danger" type="button" data-action="delete-transaction">DELETE ENTRY</button>' : "") +
      "</form>");
  }

  function ensureLedgerList() {
    if (!Array.isArray(state.ledgers)) state.ledgers = [];
    if (!state.activeLedgerId) state.activeLedgerId = makeId("ledger");
    if (!state.ledgers.some((ledger) => ledger.id === state.activeLedgerId)) {
      state.ledgers.push({ id: state.activeLedgerId, businessName: state.businessName, parties: clone(state.parties) });
    }
    syncActiveLedger();
  }

  function openLedgerManager() {
    ensureLedgerList();
    const rows = state.ledgers.map((ledger) =>
      '<button class="option-row ' + (ledger.id === state.activeLedgerId ? "selected" : "") + '" type="button" data-action="switch-ledger" data-id="' +
      esc(ledger.id) + '"><span>' + esc(ledger.businessName) + '</span><span>' + (ledger.id === state.activeLedgerId ? "✓" : "") + "</span></button>"
    ).join("");
    modal("Business & ledgers",
      '<form id="business-form"><label class="field">Business name<input name="businessName" maxlength="80" required value="' +
      esc(state.businessName) + '"></label><button class="modal-primary" type="submit">SAVE BUSINESS NAME</button></form>' +
      '<h3 class="modal-copy" style="margin:18px 0 7px">Your ledgers</h3><div class="option-list">' + rows +
      '</div><button class="modal-secondary" type="button" data-action="new-ledger">+ ADD ANOTHER LEDGER</button>');
  }

  function openReport(party) {
    const parties = party ? [party] : state.parties;
    const allTransactions = [];
    parties.forEach((item) => (item.transactions || []).forEach((tx) => allTransactions.push({ party: item, tx })));
    allTransactions.sort((a, b) => new Date(b.tx.timestamp) - new Date(a.tx.timestamp));
    const totals = parties.reduce((sum, item) => {
      (item.transactions || []).forEach((tx) => {
        if (tx.type === "GOT") sum.got += tx.amount;
        else sum.gave += tx.amount;
      });
      return sum;
    }, { got: 0, gave: 0 });
    const rows = allTransactions.length ? allTransactions.map(({ party: item, tx }) =>
      '<div class="report-line"><span>' + esc(dateTime(tx.timestamp)) + '<br>' + esc(item.name) +
        (tx.note ? ' · ' + esc(tx.note) : "") + '</span><strong class="' + (tx.type === "GOT" ? "text-green" : "text-red") +
        '">' + (tx.type === "GOT" ? "+" : "−") + money(tx.amount) + "</strong></div>"
    ).join("") : '<p class="modal-copy">No transactions recorded yet.</p>';
    modal(party ? party.name + " — statement" : "Ledger report",
      '<div class="report-block"><p class="modal-copy">' + esc(state.businessName) + " · " + (party ? "Customer statement" : "All records") +
      '</p><div class="report-line"><span>Total you got</span><strong class="text-green">' + money(totals.got) +
      '</strong></div><div class="report-line"><span>Total you gave</span><strong class="text-red">' + money(totals.gave) +
      '</strong></div><h3>Entries</h3>' + rows + '</div><button class="modal-primary" type="button" data-action="print">PRINT / SAVE PDF</button>', true);
    elements.modal.querySelector(".modal-backdrop").classList.add("print-modal");
    elements.app.classList.add("printing-report");
  }

  function openCashbook() {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const end = start + 86400000;
    const todayTx = [];
    state.parties.forEach((party) => (party.transactions || []).forEach((tx) => {
      const time = new Date(tx.timestamp).getTime();
      if (time >= start && time < end) todayTx.push({ party, tx });
    }));
    const totals = todayTx.reduce((sum, item) => {
      sum[item.tx.type === "GOT" ? "got" : "gave"] += item.tx.amount;
      return sum;
    }, { got: 0, gave: 0 });
    const rows = todayTx.length ? todayTx.sort((a, b) => new Date(b.tx.timestamp) - new Date(a.tx.timestamp)).map(({ party, tx }) =>
      '<div class="report-line"><span>' + esc(party.name) + '<br>' + esc(dateTime(tx.timestamp)) +
      '</span><strong class="' + (tx.type === "GOT" ? "text-green" : "text-red") + '">' +
      (tx.type === "GOT" ? "+" : "−") + money(tx.amount) + "</strong></div>"
    ).join("") : '<p class="modal-copy">No cash entries recorded today.</p>';
    modal("Cashbook · " + today.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      '<div class="report-block"><div class="report-line"><span>Cash in (you got)</span><strong class="text-green">' + money(totals.got) +
      '</strong></div><div class="report-line"><span>Cash out (you gave)</span><strong class="text-red">' + money(totals.gave) +
      '</strong></div><h3>Today’s entries</h3>' + rows + '</div>');
  }

  function openMore() {
    modal("More options",
      '<p class="modal-copy">Signed in as <strong>' + esc(session.username || "User") + '</strong>. Export a backup, import records, or sign out of your session.</p>' +
      '<button class="modal-primary" type="button" data-action="export">EXPORT BACKUP (JSON)</button>' +
      '<button class="modal-secondary" type="button" data-action="import">IMPORT BACKUP (JSON)</button>' +
      '<button class="modal-secondary" type="button" data-action="toggle-theme">SWITCH LIGHT / DARK MODE</button>' +
      '<button class="modal-danger" type="button" data-action="sign-out">SIGN OUT</button>');
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(buildRemotePayload(), null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "customer-data-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    URL.revokeObjectURL(link.href);
    notify("Backup downloaded.", "success");
  }

  function reminderText(party) {
    const balance = balanceOf(party);
    if (!balance) return "Hello " + party.name + ", our account is settled. Thank you!";
    return "Hello " + party.name + ", a gentle reminder regarding the balance of " + money(balance) +
      " (" + balanceLabel(balance, false) + ") at " + state.businessName + ". Please let me know when convenient. Thank you!";
  }

  /* ===================== ACTIONS & EVENTS ===================== */
  function handleAction(action, target) {
    const party = getParty();
    switch (action) {
      case "toggle-theme": toggleTheme(); break;
      case "toggle-remember": {
        const next = elements.authRemember.getAttribute("aria-pressed") !== "true";
        elements.authRemember.setAttribute("aria-pressed", String(next));
        session.remember = next;
        break;
      }
      case "toggle-token-visibility": {
        const isPwd = elements.authToken.type === "password";
        elements.authToken.type = isPwd ? "text" : "password";
        elements.authEyeBtn.setAttribute("aria-pressed", String(isPwd));
        elements.authEyeBtn.setAttribute("aria-label", isPwd ? "Hide access token" : "Show access token");
        elements.authEyeBtn.innerHTML = svgIcon(isPwd ? "eyeOff" : "eye", 18);
        break;
      }
      case "sign-out": signOut(); break;
      case "open-ledgers": openLedgerManager(); break;
      case "cashbook": openCashbook(); break;
      case "report": openReport(null); break;
      case "party-report": if (party) openReport(party); break;
      case "print": window.print(); break;
      case "sort":
        sortMode = ({ recent: "amount", amount: "name", name: "recent" })[sortMode];
        renderList();
        break;
      case "add-party": openPartyForm(null); break;
      case "toggle-villages":
        if ($("#village-options", elements.modal).hidden) openVillageOptions("");
        else closeVillageOptions();
        break;
      case "select-village": setVillage(target.dataset.value); break;
      case "open-party": activePartyId = target.dataset.id; render(); break;
      case "back": activePartyId = null; render(); break;
      case "edit-party": if (party) openPartyForm(party); break;
      case "payment-update": openTransactionForm("GOT", null, true); break;
      case "set-tx-type": {
        const form = $("#transaction-form", elements.modal);
        if (!form) break;
        const txType = target.dataset.txType === "GAVE" ? "GAVE" : "GOT";
        form.dataset.type = txType;
        $$(".tx-type-btn", form).forEach((btn) => btn.classList.toggle("active", btn.dataset.txType === txType));
        const submitBtn = $('button[type="submit"]', form);
        if (submitBtn) submitBtn.classList.toggle("magenta", txType === "GAVE");
        break;
      }
      case "party-menu":
        modal("Customer options", '<button class="modal-primary" type="button" data-action="edit-party">EDIT CUSTOMER DETAILS</button>' +
          '<button class="modal-secondary" type="button" data-action="party-report">VIEW STATEMENT</button>' +
          '<button class="modal-danger" type="button" data-action="delete-party">DELETE CUSTOMER</button>');
        break;
      case "call":
        if (party && phoneDigits(party.phone)) window.location.href = "tel:" + encodeURIComponent(phoneDigits(party.phone));
        else if (party) { openPartyForm(party); notify("Add a phone number to call."); }
        break;
      case "reminder":
        if (party) {
          const number = phoneDigits(party.phone).replace(/^\+/, "");
          window.open("https://wa.me/" + number + "?text=" + encodeURIComponent(reminderText(party)), "_blank", "noopener,noreferrer");
        }
        break;
      case "sms":
        if (party) {
          if (!phoneDigits(party.phone)) { openPartyForm(party); notify("Add a phone number to send an SMS."); }
          else window.location.href = "sms:" + encodeURIComponent(phoneDigits(party.phone)) + "?body=" + encodeURIComponent(reminderText(party));
        }
        break;
      case "new-transaction": openTransactionForm(target.dataset.type, null, false); break;
      case "edit-transaction":
        if (party) {
          const tx = party.transactions.find((item) => item.id === target.dataset.id);
          if (tx) openTransactionForm(null, tx, false);
        }
        break;
      case "delete-transaction": deleteTransaction(); break;
      case "delete-party": deleteParty(); break;
      case "home": activePartyId = null; closeModal(); render(); break;
      case "more": openMore(); break;
      case "export": exportData(); break;
      case "import": closeModal(); elements.importFile.click(); break;
      case "confirm-delete-transaction": confirmDeleteTransaction(); break;
      case "confirm-delete-party": confirmDeleteParty(); break;
      case "confirm-import":
        if (pendingImportData) {
          state.parties = pendingImportData.parties;
          pendingImportData = null;
          activePartyId = null;
          closeModal();
          commitChange("Backup imported and synced.");
        }
        break;
      case "new-ledger": openNewLedgerForm(); break;
      case "switch-ledger": switchLedger(target.dataset.id); break;
      case "close-modal": closeModal(); break;
      default: break;
    }
  }

  function deleteTransaction() {
    const form = $("#transaction-form", elements.modal);
    const party = getParty();
    if (!form || !party) return;
    pendingTransactionDeleteId = form.dataset.editId;
    openConfirmation("Delete entry", "This transaction will be permanently removed and synced.", "confirm-delete-transaction", "DELETE ENTRY");
  }

  function confirmDeleteTransaction() {
    const party = getParty();
    if (!party || !pendingTransactionDeleteId) return;
    party.transactions = party.transactions.filter((tx) => tx.id !== pendingTransactionDeleteId);
    pendingTransactionDeleteId = null;
    party.updatedAt = new Date().toISOString();
    closeModal();
    commitChange("Entry deleted and synced.");
  }

  function deleteParty() {
    if (!activePartyId) return;
    openConfirmation("Delete customer", "This customer record and all of its transactions will be removed and synced.", "confirm-delete-party", "DELETE CUSTOMER");
  }

  function confirmDeleteParty() {
    if (!activePartyId) return;
    state.parties = state.parties.filter((item) => item.id !== activePartyId);
    activePartyId = null;
    closeModal();
    commitChange("Customer deleted and synced.");
  }

  function openNewLedgerForm() {
    modal("Add a ledger",
      '<form id="new-ledger-form"><label class="field">Ledger name<input name="name" maxlength="80" required placeholder="Enter business name"></label>' +
      '<button class="modal-primary" type="submit">CREATE LEDGER</button></form>');
  }

  function createLedger(name) {
    if (!name || !name.trim()) return;
    ensureLedgerList();
    syncActiveLedger();
    const ledger = { id: makeId("ledger"), businessName: name.trim(), parties: [] };
    state.ledgers.push(ledger);
    state.activeLedgerId = ledger.id;
    state.businessName = ledger.businessName;
    state.parties = [];
    state.activeTab = "customers";
    activePartyId = null;
    closeModal();
    commitChange("Ledger created and synced.");
  }

  function switchLedger(id) {
    ensureLedgerList();
    syncActiveLedger();
    const ledger = state.ledgers.find((item) => item.id === id);
    if (!ledger) return;
    state.activeLedgerId = ledger.id;
    state.businessName = ledger.businessName;
    state.parties = clone(ledger.parties || []);
    activePartyId = null;
    persistLocal();
    closeModal();
    render();
  }

  /* ===================== EVENT LISTENERS ===================== */
  elements.authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = elements.authUsername.value.trim();
    const token = elements.authToken.value.trim();
    const remember = elements.authRemember.getAttribute("aria-pressed") === "true";

    if (!username) {
      setAuthError("Username is required.");
      elements.authUsername.focus();
      return;
    }
    if (!token) {
      setAuthError("Access token is required.");
      elements.authToken.focus();
      return;
    }

    setAuthError("");
    elements.authSubmit.disabled = true;
    try {
      await completeLogin(username, token, remember);
    } catch (error) {
      setAuthError(error.message || "Sign in failed. Please check your credentials.");
    } finally {
      elements.authSubmit.disabled = false;
    }
  });

  document.addEventListener("click", (event) => {
    const villagePicker = $("#village-picker", elements.modal);
    if (villagePicker && !villagePicker.contains(event.target)) closeVillageOptions();

    const tab = event.target.closest("[data-tab]");
    if (tab) {
      state.activeTab = tab.dataset.tab;
      persistLocal();
      render();
      return;
    }

    const target = event.target.closest("[data-action]");
    if (target) {
      if (target.classList.contains("modal-backdrop") && event.target !== target) return;
      handleAction(target.dataset.action, target);
    }
  });

  document.addEventListener("keydown", (event) => {
    if ((event.key === "Enter" || event.key === " ") && event.target.matches('[role="button"][data-action]')) {
      event.preventDefault();
      handleAction(event.target.dataset.action, event.target);
    }
    if (event.key === "Escape" && !closeVillageOptions()) closeModal();
  });

  elements.search.addEventListener("input", renderList);

  elements.modal.addEventListener("input", (event) => {
    const form = event.target.closest("#party-form");
    if (!form) return;
    if (event.target.id === "village-search") {
      $('input[name="village"]', form).value = "";
      const customField = $(".custom-village", form);
      const customInput = $('input[name="customVillage"]', form);
      customField.hidden = true;
      customInput.required = false;
      customInput.value = "";
      openVillageOptions(event.target.value);
    }
    showPartyFormError("", null);
  });

  elements.modal.addEventListener("focusin", (event) => {
    if (event.target.id === "village-search") openVillageOptions("");
  });

  elements.modal.addEventListener("click", (event) => {
    if (event.target.id === "village-search") {
      const options = $("#village-options", elements.modal);
      if (options && options.hidden) openVillageOptions("");
    }
  });

  elements.modal.addEventListener("keydown", (event) => {
    const options = $("#village-options", elements.modal);
    if (event.target.id === "village-search") {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (options.hidden) openVillageOptions("");
        const first = $(".village-option", options);
        if (first) first.focus();
      } else if (event.key === "Enter" && !options.hidden) {
        event.preventDefault();
        const first = $(".village-option", options);
        if (first) first.click();
      }
      return;
    }
    const option = event.target.closest(".village-option");
    if (!option || !options) return;
    const items = $$(".village-option", options);
    const index = items.indexOf(option);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (index >= 0 && index + 1 < items.length) items[index + 1].focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (index > 0) items[index - 1].focus();
      else $("#village-search", elements.modal).focus();
    }
  });

  elements.modal.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;

    if (form.id === "party-form") {
      const data = new FormData(form);
      const nameInput = $('input[name="name"]', form);
      const villageSearch = $("#village-search", form);
      const villageInput = $('input[name="village"]', form);
      const customVillageInput = $('input[name="customVillage"]', form);
      const name = nameInput.value.trim();
      const customVillage = customVillageInput.value.trim();

      if (!name) {
        showPartyFormError("Enter a customer name to continue.", nameInput);
        return;
      }
      if (villageInput.value === "Other" && !customVillage) {
        showPartyFormError("Enter the address or village name to continue.", customVillageInput);
        return;
      }

      const address = villageInput.value === "Other"
        ? customVillage
        : (villageInput.value || villageSearch.value.trim());

      const giveAmount = roundMoney(data.get("youWillGive"));
      const getAmount = roundMoney(data.get("youWillGet"));
      if (giveAmount < 0 || getAmount < 0) {
        showPartyFormError("Amounts cannot be negative.", $('input[name="youWillGive"]', form));
        return;
      }

      const phone = String(data.get("phone") || "").trim();
      const notes = String(data.get("notes") || "").trim();
      const now = new Date().toISOString();
      const editing = Boolean(form.dataset.editId);

      if (editing) {
        const party = state.parties.find((item) => item.id === form.dataset.editId);
        if (!party) return;
        party.name = name;
        party.phone = phone;
        party.address = address;
        party.village = address;
        party.notes = notes;
        party.updatedAt = now;

        const targetNet = roundMoney(giveAmount - getAmount);
        const currentNet = roundMoney(balanceOf(party));
        const delta = roundMoney(targetNet - currentNet);
        if (delta !== 0) {
          party.transactions.push({
            id: makeId("tx"),
            type: delta > 0 ? "GOT" : "GAVE",
            amount: Math.abs(delta),
            note: "Balance adjustment",
            timestamp: now
          });
        }
        closeModal();
        commitChange("Customer updated and synced.");
      } else {
        const transactions = [];
        if (giveAmount > 0) {
          transactions.push({ id: makeId("tx"), type: "GOT", amount: giveAmount, note: "Opening balance", timestamp: now });
        }
        if (getAmount > 0) {
          transactions.push({ id: makeId("tx"), type: "GAVE", amount: getAmount, note: "Opening balance", timestamp: now });
        }
        const party = {
          id: makeId("cust"),
          type: activeType(),
          name,
          phone,
          address,
          village: address,
          notes,
          createdAt: now,
          updatedAt: now,
          transactions
        };
        state.parties.push(party);
        closeModal();
        commitChange("Customer added and synced.");
      }
    } else if (form.id === "transaction-form") {
      const data = new FormData(form);
      const amount = roundMoney(data.get("amount"));
      const timestamp = new Date(String(data.get("timestamp"))).toISOString();
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(new Date(timestamp).getTime())) {
        notify("Enter a valid amount and date.", "warning");
        return;
      }
      const party = getParty();
      if (!party) return;
      const editing = Boolean(form.dataset.editId);
      const tx = {
        id: editing ? form.dataset.editId : makeId("tx"),
        type: form.dataset.type === "GAVE" ? "GAVE" : "GOT",
        amount,
        note: String(data.get("note") || "").trim(),
        timestamp
      };
      if (editing) {
        const index = party.transactions.findIndex((item) => item.id === tx.id);
        if (index < 0) return;
        party.transactions[index] = tx;
      } else {
        party.transactions.push(tx);
      }
      party.updatedAt = new Date().toISOString();
      closeModal();
      commitChange(editing ? "Payment updated and synced." : "Payment recorded and synced.");
    } else if (form.id === "business-form") {
      const name = String(new FormData(form).get("businessName") || "").trim();
      if (!name) return;
      state.businessName = name;
      persistLocal();
      closeModal();
      render();
      notify("Business name updated.", "success");
    } else if (form.id === "new-ledger-form") {
      const name = String(new FormData(form).get("name") || "").trim();
      if (name) createLedger(name);
    }
  });

  elements.importFile.addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const imported = normalizeState(JSON.parse(await file.text()));
      pendingImportData = imported;
      openConfirmation("Import backup", "Replace current customer records with this backup and sync?", "confirm-import", "REPLACE & SYNC");
    } catch (error) {
      notify("Import failed: choose a valid JSON backup file.", "warning");
    } finally {
      event.target.value = "";
    }
  });

  /* ===================== STARTUP ===================== */
  function registerServiceWorker() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  async function init() {
    initTheme();
    elements.authEyeBtn.innerHTML = svgIcon("eye", 18);
    registerServiceWorker();

    try {
      const rawSession = sessionStorage.getItem(SESSION_KEY);
      if (rawSession) {
        const saved = JSON.parse(rawSession);
        if (saved && saved.username && saved.token) {
          await completeLogin(saved.username, saved.token, true);
          return;
        }
      }
    } catch (error) {
      clearSessionCredentials();
    }

    elements.authScreen.hidden = false;
    elements.app.hidden = true;
  }

  init();
})();
