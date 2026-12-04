(function () {
  "use strict";

  const STORAGE_KEY = "khatabook_ledger_data";
  const initialData = {
    businessName: "Crochet Petal Craft",
    activeTab: "customers",
    parties: [
      {
        id: "cust_1", type: "customer", name: "Hajrat Saudi", phone: "",
        updatedAt: "2026-12-04T21:55:00",
        transactions: [
          { id: "tx_1", type: "GOT", amount: 600, note: "", timestamp: "2026-12-04T21:53:00" },
          { id: "tx_2", type: "GAVE", amount: 200, note: "", timestamp: "2026-12-04T21:55:00" }
        ]
      },
      {
        id: "cust_2", type: "customer", name: "md", phone: "",
        updatedAt: "2026-12-04T21:54:00",
        transactions: [
          { id: "tx_3", type: "GAVE", amount: 450, note: "", timestamp: "2026-12-04T21:54:00" }
        ]
      }
    ]
  };

  let state = loadState();
  let activePartyId = null;
  let sortMode = "recent";
  let toastTimer;
  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  const elements = {
    businessName: $("#business-name"),
    summary: $("#summary-card"),
    home: $("#home-screen"),
    detail: $("#detail-screen"),
    list: $("#party-list"),
    search: $("#party-search"),
    sortLabel: $("#sort-label"),
    fab: $("#add-party-button"),
    nav: $("#bottom-nav"),
    modal: $("#modal-root"),
    toast: $("#toast"),
    importFile: $("#import-file")
  };

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const starter = clone(initialData);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(starter));
        return starter;
      }
      return normalizeState(JSON.parse(saved));
    } catch (error) {
      setTimeout(() => notify("Saved data could not be read. Showing the starter ledger.", true), 0);
      return clone(initialData);
    }
  }

  function normalizeState(data) {
    if (!data || typeof data !== "object" || !Array.isArray(data.parties)) {
      throw new Error("Invalid ledger data");
    }
    const parties = data.parties.map((party) => {
      if (!party || typeof party.name !== "string" || !Array.isArray(party.transactions)) {
        throw new Error("Invalid party data");
      }
      return {
        id: String(party.id || makeId("party")),
        type: party.type === "supplier" ? "supplier" : "customer",
        name: party.name.trim() || "Unnamed",
        phone: typeof party.phone === "string" ? party.phone : "",
        updatedAt: party.updatedAt || new Date().toISOString(),
        transactions: party.transactions.map((transaction) => {
          const amount = Number(transaction.amount);
          if (!Number.isFinite(amount) || amount <= 0 ||
            (transaction.type !== "GOT" && transaction.type !== "GAVE")) {
            throw new Error("Invalid transaction");
          }
          return {
            id: String(transaction.id || makeId("tx")),
            type: transaction.type,
            amount,
            note: typeof transaction.note === "string" ? transaction.note : "",
            timestamp: transaction.timestamp || new Date().toISOString()
          };
        })
      };
    });
    const normalized = {
      businessName: typeof data.businessName === "string" && data.businessName.trim()
        ? data.businessName.trim() : "My Business",
      activeTab: data.activeTab === "supplier" || data.activeTab === "suppliers" ? "suppliers" : "customers",
      parties
    };
    if (Array.isArray(data.ledgers)) normalized.ledgers = data.ledgers;
    if (typeof data.activeLedgerId === "string") normalized.activeLedgerId = data.activeLedgerId;
    return normalized;
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      syncActiveLedger();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      notify("Changes are only in this session: browser storage is unavailable.", true);
    }
  }

  function syncActiveLedger() {
    if (!state.activeLedgerId || !Array.isArray(state.ledgers)) return;
    const current = state.ledgers.find((ledger) => ledger.id === state.activeLedgerId);
    if (current) {
      current.businessName = state.businessName;
      current.parties = clone(state.parties);
    }
  }

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function makeId(prefix) {
    return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }
  function money(value) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2
    }).format(Math.abs(value));
  }
  function balanceOf(party) {
    return party.transactions.reduce((sum, tx) => sum + (tx.type === "GOT" ? tx.amount : -tx.amount), 0);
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
    if (minutes < 60) return minutes + (minutes === 1 ? " minute ago" : " minutes ago");
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + (hours === 1 ? " hour ago" : " hours ago");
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
    }).replace(",", " •");
  }
  function localDateTimeValue(value) {
    const date = value ? new Date(value) : new Date();
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
  }
  function phoneDigits(phone) { return String(phone || "").replace(/[^\d+]/g, ""); }

  const icons = {
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 6h13M8 3v17"/>',
    phone: '<path d="M7 3h3l1.2 4-2 1.5a15 15 0 0 0 6.3 6.3l1.5-2 4 1.2v3c0 1.1-.9 2-2 2C10 19 5 14 5 5c0-1.1.9-2 2-2z"/>',
    dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    report: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 12h6M9 16h6"/>',
    message: '<path d="M4 5h16v12H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
    sort: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>'
  };
  function svgIcon(name, size) {
    return '<svg aria-hidden="true" width="' + (size || 18) + '" height="' + (size || 18) +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      (icons[name] || "") + "</svg>";
  }

  function render() {
    elements.businessName.textContent = state.businessName;
    $("#home-header .header-icon").innerHTML = svgIcon("calendar", 20);
    $$(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === state.activeTab));
    elements.fab.textContent = "";
    elements.fab.append(document.createTextNode(" " + (activeType() === "customer" ? "Add Customer" : "Add Supplier")));
    elements.search.placeholder = "Search " + (activeType() === "customer" ? "Customer" : "Supplier");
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
    state.parties.forEach((party) => {
      const balance = balanceOf(party);
      if (balance > 0) give += balance;
      else if (balance < 0) get += Math.abs(balance);
    });
    elements.summary.innerHTML =
      '<div class="summary-totals">' +
        '<div class="summary-total"><span class="summary-label">You will give</span><strong class="summary-amount text-green">' + money(give) + '</strong></div>' +
        '<div class="summary-total"><span class="summary-label">You will get</span><strong class="summary-amount text-red">' + money(get) + '</strong></div>' +
      '</div><div class="summary-actions">' +
        '<button class="summary-action" data-action="report"><span class="action-glyph">' + svgIcon("report", 16) + '</span>VIEW REPORT</button>' +
        '<button class="summary-action" data-action="cashbook"><span class="action-glyph">' + svgIcon("book", 16) + '</span>OPEN CASHBOOK</button>' +
      '</div>';
  }

  function renderList() {
    const query = elements.search.value.trim().toLowerCase();
    let parties = state.parties.filter((party) => party.type === activeType() &&
      (party.name.toLowerCase().includes(query) || party.phone.toLowerCase().includes(query)));
    if (sortMode === "amount") parties.sort((a, b) => Math.abs(balanceOf(b)) - Math.abs(balanceOf(a)));
    else if (sortMode === "name") parties.sort((a, b) => a.name.localeCompare(b.name));
    else parties.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    elements.sortLabel.textContent = "Sorted by " + ({ recent: "Recent", amount: "Highest Amount", name: "Name A–Z" }[sortMode]);
    if (!parties.length) {
      elements.list.innerHTML = '<div class="empty-state">' +
        (query ? "No matching " + (activeType() === "customer" ? "customers" : "suppliers") + " found." :
          "No " + (activeType() === "customer" ? "customers" : "suppliers") + " yet.<br>Add one to start keeping track.") +
        "</div>";
      return;
    }
    elements.list.innerHTML = parties.map((party, index) => {
      const balance = balanceOf(party);
      return '<article class="party-row" data-action="open-party" data-id="' + esc(party.id) + '" tabindex="0" role="button" aria-label="Open ' + esc(party.name) + '">' +
        '<span class="avatar ' + (index % 2 ? "alt" : "") + '">' + esc(initials(party.name)) + '</span>' +
        '<span class="party-main"><span class="party-name">' + esc(party.name) + '</span><span class="party-time">' + esc(relativeTime(party.updatedAt)) + '</span></span>' +
        '<span class="party-balance"><strong class="' + balanceColor(balance) + '">' + money(balance) + '</strong><span>' + balanceLabel(balance, true) + '</span></span>' +
      "</article>";
    }).join("");
  }

  function getParty() { return state.parties.find((party) => party.id === activePartyId); }
  function renderDetail() {
    const party = getParty();
    if (!party) { activePartyId = null; return; }
    const balance = balanceOf(party);
    const sorted = party.transactions.slice().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    let running = 0;
    const runningBalances = new Map();
    party.transactions.slice().sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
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
    }).join("") : '<div class="detail-empty">No entries yet.<br>Add the first amount using the buttons below.</div>';
    elements.detail.innerHTML =
      '<header class="detail-header"><div class="detail-top">' +
        '<button class="back-button" data-action="back" aria-label="Back">←</button>' +
        '<div class="detail-person"><span class="avatar">' + esc(initials(party.name)) + '</span><span class="detail-person-copy"><strong>' + esc(party.name) + '</strong>' +
          '<button data-action="edit-party">Click here to view settings</button></span></div>' +
        '<div class="detail-header-actions"><button class="detail-icon-button" data-action="call" aria-label="Call">' + svgIcon("phone", 19) + '</button>' +
          '<button class="detail-icon-button" data-action="party-menu" aria-label="More options">' + svgIcon("dots", 20) + '</button></div>' +
      '</div><div class="balance-card"><span>' + balanceLabel(balance, false) + '</span><strong class="' + balanceColor(balance) + '">' + money(balance) + '</strong></div></header>' +
      '<div class="quick-actions"><button class="quick-action" data-action="party-report"><b>' + svgIcon("report", 17) + '</b>Report</button>' +
        '<button class="quick-action" data-action="reminder"><b>◉</b>Reminders</button><button class="quick-action" data-action="sms"><b>' + svgIcon("message", 17) + '</b>SMS</button></div>' +
      '<div class="transactions-wrap"><div class="transaction-head"><span>ENTRIES</span><span>YOU GAVE</span><span>YOU GOT</span></div>' + txCards + '</div>' +
      '<div class="fixed-actions"><button class="gave-button" data-action="new-transaction" data-type="GAVE">YOU GAVE ₹</button>' +
        '<button class="got-button" data-action="new-transaction" data-type="GOT">YOU GOT ₹</button></div>';
  }

  function modal(title, content, centered) {
    elements.modal.innerHTML = '<div class="modal-backdrop" data-action="close-modal"><section class="modal-sheet ' +
      (centered ? "centered" : "") + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      (centered ? "" : '<div class="sheet-grabber"></div>') +
      '<div class="modal-heading"><h2>' + esc(title) + '</h2><button class="close-modal" data-action="close-modal" aria-label="Close">×</button></div>' +
      content + "</section></div>";
    const first = $("input, select, button", elements.modal);
    if (first && first.tagName === "INPUT") setTimeout(() => first.focus(), 30);
  }

  function closeModal() {
    elements.modal.innerHTML = "";
    $("#app").classList.remove("printing-report");
  }
  function notify(message, warning) {
    elements.toast.textContent = message;
    elements.toast.classList.toggle("warning", Boolean(warning));
    elements.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2600);
  }
  function openPartyForm(party) {
    const isEdit = Boolean(party);
    modal(isEdit ? "Party settings" : "Add " + activeType(),
      '<form id="party-form" data-edit-id="' + (party ? esc(party.id) : "") + '">' +
        '<label class="field">Name<input name="name" maxlength="80" required value="' + esc(party ? party.name : "") + '" placeholder="Enter name"></label>' +
        '<label class="field">Phone number <span>(optional)</span><input name="phone" type="tel" maxlength="24" value="' + esc(party ? party.phone : "") + '" placeholder="Enter phone number"></label>' +
        '<button class="modal-primary magenta" type="submit">' + (isEdit ? "SAVE CHANGES" : "ADD " + activeType().toUpperCase()) + '</button>' +
        (isEdit ? '<button class="modal-danger" type="button" data-action="delete-party">DELETE PARTY</button>' : "") +
      "</form>");
  }

  function openTransactionForm(type, transaction) {
    const editing = Boolean(transaction);
    const txType = transaction ? transaction.type : type;
    modal(editing ? "Edit entry" : (txType === "GOT" ? "You got" : "You gave"),
      '<form id="transaction-form" data-edit-id="' + (transaction ? esc(transaction.id) : "") + '" data-type="' + txType + '">' +
        '<label class="field">Amount (₹)<input class="amount-input" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="' +
          (transaction ? esc(transaction.amount) : "") + '" placeholder="0.00"></label>' +
        '<label class="field">Note / details <input name="note" maxlength="160" value="' + esc(transaction ? transaction.note : "") + '" placeholder="What was this for?"></label>' +
        '<label class="field">Date &amp; time<input name="timestamp" type="datetime-local" required value="' + localDateTimeValue(transaction && transaction.timestamp) + '"></label>' +
        '<button class="modal-primary ' + (txType === "GOT" ? "" : "magenta") + '" type="submit">SAVE</button>' +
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
      '<button class="option-row ' + (ledger.id === state.activeLedgerId ? "selected" : "") + '" data-action="switch-ledger" data-id="' +
      esc(ledger.id) + '"><span>' + esc(ledger.businessName) + '</span><span>' + (ledger.id === state.activeLedgerId ? "✓" : "") + "</span></button>"
    ).join("");
    modal("Business & ledgers",
      '<form id="business-form"><label class="field">Business name<input name="businessName" maxlength="80" required value="' +
      esc(state.businessName) + '"></label><button class="modal-primary" type="submit">SAVE BUSINESS NAME</button></form>' +
      '<h3 class="modal-copy" style="margin:18px 0 7px">Your ledgers</h3><div class="option-list">' + rows +
      '</div><button class="modal-secondary" data-action="new-ledger">+ ADD ANOTHER LEDGER</button>');
  }

  function openReport(party) {
    const parties = party ? [party] : state.parties;
    const allTransactions = [];
    parties.forEach((item) => item.transactions.forEach((tx) => allTransactions.push({ party: item, tx })));
    allTransactions.sort((a, b) => new Date(b.tx.timestamp) - new Date(a.tx.timestamp));
    const totals = parties.reduce((sum, item) => {
      item.transactions.forEach((tx) => {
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
      '<div class="report-block"><p class="modal-copy">' + esc(state.businessName) + " · " + (party ? "Party statement" : "All parties") +
      '</p><div class="report-line"><span>Total you got</span><strong class="text-green">' + money(totals.got) +
      '</strong></div><div class="report-line"><span>Total you gave</span><strong class="text-red">' + money(totals.gave) +
      '</strong></div><h3>Entries</h3>' + rows + '</div><button class="modal-primary" data-action="print">PRINT / SAVE PDF</button>', true);
    elements.modal.querySelector(".modal-backdrop").classList.add("print-modal");
    $("#app").classList.add("printing-report");
  }

  function openCashbook() {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const end = start + 86400000;
    const todayTx = [];
    state.parties.forEach((party) => party.transactions.forEach((tx) => {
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
      '<p class="modal-copy">Back up your ledger, restore a saved file, or start over.</p>' +
      '<button class="modal-primary" data-action="export">EXPORT BACKUP (JSON)</button>' +
      '<button class="modal-secondary" data-action="import">IMPORT BACKUP (JSON)</button>' +
      '<button class="modal-danger" data-action="reset">RESET ALL DATA</button>');
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "khatabook-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    URL.revokeObjectURL(link.href);
    notify("Ledger backup downloaded.");
  }

  function reminderText(party) {
    const balance = balanceOf(party);
    if (!balance) return "Hello " + party.name + ", our account is settled. Thank you!";
    return "Hello " + party.name + ", a gentle reminder regarding the balance of " + money(balance) +
      " (" + balanceLabel(balance, false) + ") at " + state.businessName + ". Please let me know when convenient. Thank you!";
  }

  function handleAction(action, target) {
    const party = getParty();
    switch (action) {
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
      case "open-party": activePartyId = target.dataset.id; render(); break;
      case "back": activePartyId = null; render(); break;
      case "edit-party": if (party) openPartyForm(party); break;
      case "party-menu":
        modal("Party options", '<button class="modal-primary" data-action="edit-party">EDIT PARTY DETAILS</button>' +
          '<button class="modal-secondary" data-action="party-report">VIEW STATEMENT</button>' +
          '<button class="modal-danger" data-action="delete-party">DELETE PARTY</button>');
        break;
      case "call":
        if (party && phoneDigits(party.phone)) window.location.href = "tel:" + encodeURIComponent(phoneDigits(party.phone));
        else if (party) { openPartyForm(party); notify("Add a phone number to call this party."); }
        break;
      case "reminder":
        if (party) {
          const number = phoneDigits(party.phone).replace(/^\+/, "");
          const url = "https://wa.me/" + number + "?text=" + encodeURIComponent(reminderText(party));
          window.open(url, "_blank", "noopener,noreferrer");
        }
        break;
      case "sms":
        if (party) {
          if (!phoneDigits(party.phone)) { openPartyForm(party); notify("Add a phone number to send an SMS."); }
          else window.location.href = "sms:" + encodeURIComponent(phoneDigits(party.phone)) + "?body=" + encodeURIComponent(reminderText(party));
        }
        break;
      case "new-transaction": openTransactionForm(target.dataset.type, null); break;
      case "edit-transaction":
        if (party) {
          const tx = party.transactions.find((item) => item.id === target.dataset.id);
          if (tx) openTransactionForm(null, tx);
        }
        break;
      case "delete-transaction": deleteTransaction(); break;
      case "delete-party": deleteParty(); break;
      case "home": activePartyId = null; closeModal(); render(); break;
      case "more": openMore(); break;
      case "export": exportData(); break;
      case "import": closeModal(); elements.importFile.click(); break;
      case "reset":
        if (window.confirm("Reset this ledger and remove all saved data? This cannot be undone.")) {
          state = clone(initialData); activePartyId = null; sortMode = "recent"; persist(); closeModal(); render(); notify("Ledger reset.");
        }
        break;
      case "new-ledger": createLedger(); break;
      case "switch-ledger": switchLedger(target.dataset.id); break;
      case "close-modal":
        if (target.classList.contains("modal-backdrop") || target.classList.contains("close-modal")) closeModal();
        break;
      default: break;
    }
  }

  function deleteTransaction() {
    const form = $("#transaction-form", elements.modal);
    const party = getParty();
    if (!form || !party || !window.confirm("Delete this entry?")) return;
    party.transactions = party.transactions.filter((tx) => tx.id !== form.dataset.editId);
    party.updatedAt = party.transactions.reduce((latest, tx) =>
      new Date(tx.timestamp) > new Date(latest) ? tx.timestamp : latest,
      party.transactions.length ? party.transactions[0].timestamp : "");
    if (!party.updatedAt) party.updatedAt = new Date().toISOString();
    persist(); closeModal(); render();
  }

  function deleteParty() {
    if (!activePartyId || !window.confirm("Delete this party and all of its entries?")) return;
    state.parties = state.parties.filter((item) => item.id !== activePartyId);
    activePartyId = null; persist(); closeModal(); render();
    notify("Party deleted.");
  }

  function createLedger() {
    const name = window.prompt("Name your new ledger:");
    if (!name || !name.trim()) return;
    ensureLedgerList(); syncActiveLedger();
    const ledger = { id: makeId("ledger"), businessName: name.trim(), parties: [] };
    state.ledgers.push(ledger);
    state.activeLedgerId = ledger.id;
    state.businessName = ledger.businessName;
    state.parties = [];
    state.activeTab = "customers";
    activePartyId = null;
    persist(); closeModal(); render();
  }

  function switchLedger(id) {
    ensureLedgerList(); syncActiveLedger();
    const ledger = state.ledgers.find((item) => item.id === id);
    if (!ledger) return;
    state.activeLedgerId = ledger.id;
    state.businessName = ledger.businessName;
    state.parties = clone(ledger.parties || []);
    activePartyId = null;
    persist(); closeModal(); render();
  }

  document.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-tab]");
    if (tab) {
      state.activeTab = tab.dataset.tab;
      persist(); render();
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
    if (event.key === "Escape") closeModal();
  });

  elements.search.addEventListener("input", renderList);
  elements.modal.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    if (form.id === "party-form") {
      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      if (!name) return;
      const editing = Boolean(form.dataset.editId);
      if (editing) {
        const party = state.parties.find((item) => item.id === form.dataset.editId);
        if (!party) return;
        party.name = name;
        party.phone = String(data.get("phone") || "").trim();
      } else {
        const party = {
          id: makeId("cust"), type: activeType(), name,
          phone: String(data.get("phone") || "").trim(),
          updatedAt: new Date().toISOString(), transactions: []
        };
        state.parties.push(party);
      }
      persist(); closeModal(); render(); notify(editing ? "Party details updated." : "Party added.");
    } else if (form.id === "transaction-form") {
      const data = new FormData(form);
      const amount = Number(data.get("amount"));
      const timestamp = new Date(String(data.get("timestamp"))).toISOString();
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(new Date(timestamp).getTime())) {
        notify("Enter a valid amount and date.", true); return;
      }
      const party = getParty();
      if (!party) return;
      const editing = Boolean(form.dataset.editId);
      const tx = {
        id: editing ? form.dataset.editId : makeId("tx"),
        type: form.dataset.type,
        amount,
        note: String(data.get("note") || "").trim(),
        timestamp
      };
      if (editing) {
        const index = party.transactions.findIndex((item) => item.id === tx.id);
        if (index < 0) return;
        party.transactions[index] = tx;
      } else party.transactions.push(tx);
      party.updatedAt = party.transactions.reduce((latest, item) =>
        new Date(item.timestamp) > new Date(latest) ? item.timestamp : latest, timestamp);
      persist(); closeModal(); render();
    } else if (form.id === "business-form") {
      const name = String(new FormData(form).get("businessName") || "").trim();
      if (!name) return;
      state.businessName = name;
      syncActiveLedger(); persist(); closeModal(); render();
      notify("Business name updated.");
    }
  });

  elements.importFile.addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const imported = normalizeState(JSON.parse(await file.text()));
      if (!window.confirm("Replace the current ledger with the imported backup?")) return;
      state = imported; activePartyId = null; persist(); render(); notify("Backup imported.");
    } catch (error) {
      notify("Import failed: choose a valid Khatabook JSON backup.", true);
    } finally {
      event.target.value = "";
    }
  });

  render();
})();
