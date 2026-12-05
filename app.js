(() => {
  "use strict";

  const APP_VERSION = "2.17.1";
  const OFFLINE_QUEUE_KEY = "gastos-da-casa-offline-v2";
  const THEME_STORAGE_KEY = "gastos-da-casa-theme";
  const LAST_FORMA_KEY = "gastos-da-casa-last-forma";
  const LAST_ORCAMENTO_KEY = "gastos-da-casa-last-orcamento";
  const DEFAULT_CARD_CONFIG = {
    dia_fechamento: 3,
    dia_vencimento: 10,
    saldo_inicial: 0,
    saldo_inicial_competencia: null
  };
  const NOTAS_BUCKET = "notas";
  const SCAN_BUTTON_LABEL = "📷 Tirar foto da nota";
  const PHOTO_DB_NAME = "gastos-da-casa";
  const PHOTO_STORE = "fotos-pendentes";
  const PHOTO_MIME_EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const ALLOWED_PAYMENT_METHODS = new Set(["PIX", "BYBIT", "NUBANK", "ALELO"]);
  const ALLOWED_BUDGET_CATEGORIES = new Set([
    "Dizimo",
    "Custo Fixo",
    "Conforto",
    "Prazer",
    "Metas",
    "Conhecimento",
    "Liberdade Financeira"
  ]);
  // Divisão padrão da renda; cada casal ajusta a sua na aba Divisões (v2.17).
  const DEFAULT_CATEGORY_TARGETS = [
    ["Dizimo", 10],
    ["Custo Fixo", 40],
    ["Conforto", 10],
    ["Prazer", 5],
    ["Metas", 10],
    ["Conhecimento", 5],
    ["Liberdade Financeira", 20]
  ];
  const CATEGORY_COLORS = {
    Dizimo: "#f59e0b",
    "Custo Fixo": "#3b82f6",
    Conforto: "#10b981",
    Prazer: "#ec4899",
    Metas: "#8b5cf6",
    Conhecimento: "#06b6d4",
    "Liberdade Financeira": "#f97316"
  };
  const CATEGORY_SHORT_LABELS = {
    "Liberdade Financeira": "Liberdade Fin."
  };

  // Porcentagens em uso (as salvas no banco ou as padrão), sempre na mesma ordem.
  let categoryTargets = new Map(DEFAULT_CATEGORY_TARGETS);

  function getCategoryTargets() {
    return DEFAULT_CATEGORY_TARGETS.map(([name, fallback]) => [name, categoryTargets.get(name) ?? fallback]);
  }

  // Aceita só um objeto com as 7 categorias, números de 0 a 100 somando 100.
  function parseCategoryTargets(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const map = new Map();
    for (const [name] of DEFAULT_CATEGORY_TARGETS) {
      const pct = Number(value[name]);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
      map.set(name, pct);
    }
    const total = [...map.values()].reduce((sum, pct) => sum + pct, 0);
    return Math.abs(total - 100) < 0.01 ? map : null;
  }

  function shortCategoryLabel(category) {
    return CATEGORY_SHORT_LABELS[category] || category;
  }

  const elements = {
    loginView: document.querySelector("#login-view"),
    appView: document.querySelector("#app-view"),
    entryScreen: document.querySelector("#entry-screen"),
    historyScreen: document.querySelector("#history-screen"),
    dashboardScreen: document.querySelector("#dashboard-screen"),
    reportScreen: document.querySelector("#report-screen"),
    loginForm: document.querySelector("#login-form"),
    expenseForm: document.querySelector("#expense-form"),
    loginMessage: document.querySelector("#login-message"),
    expenseMessage: document.querySelector("#expense-message"),
    diagnosticMessage: document.querySelector("#diagnostic-message"),
    loginButton: document.querySelector("#login-button"),
    saveButton: document.querySelector("#save-button"),
    logoutButtons: [...document.querySelectorAll(".logout-button")],
    menuButtons: [...document.querySelectorAll("[data-menu-toggle]")],
    appMenu: document.querySelector("#app-menu"),
    appMenuBackdrop: document.querySelector("#app-menu-backdrop"),
    menuThemeItem: document.querySelector("#menu-theme-item"),
    menuNotasCount: document.querySelector("#menu-notas-count"),
    navItems: [...document.querySelectorAll("[data-nav]")],
    sidebarUser: document.querySelector("#sidebar-user"),
    sidebarNotasCount: document.querySelector("#sidebar-notas-count"),
    bottomNavMore: document.querySelector(".bottom-nav-more"),
    captureShortcuts: [...document.querySelectorAll("[data-capture-shortcut]")],
    backEntryButton: document.querySelector("#back-entry-button"),
    backDashboardButton: document.querySelector("#back-dashboard-button"),
    backReportButton: document.querySelector("#back-report-button"),
    refreshButton: document.querySelector("#refresh-button"),
    showPassword: document.querySelector("#show-password"),
    email: document.querySelector("#email"),
    password: document.querySelector("#password"),
    gasto: document.querySelector("#gasto"),
    valor: document.querySelector("#valor"),
    forma: document.querySelector("#forma"),
    installmentsField: document.querySelector("#installments-field"),
    parcelas: document.querySelector("#parcelas"),
    orcamento: document.querySelector("#orcamento"),
    agora: document.querySelector("#agora"),
    dateField: document.querySelector("#date-field"),
    dateInput: document.querySelector("#data-hora"),
    observacao: document.querySelector("#observacao"),
    recentList: document.querySelector("#recent-list"),
    personFilter: document.querySelector("#person-filter"),
    monthFilter: document.querySelector("#month-filter"),
    yearFilter: document.querySelector("#year-filter"),
    historyCount: document.querySelector("#history-count"),
    historyTotal: document.querySelector("#history-total"),
    categorySummary: document.querySelector("#category-summary"),
    signedUser: document.querySelector("#signed-user"),
    toast: document.querySelector("#toast"),
    themeToggles: [...document.querySelectorAll("[data-theme-toggle]")],
    themeColor: document.querySelector('meta[name="theme-color"]'),
    gastoSuggestions: document.querySelector("#gasto-suggestions"),
    editBanner: document.querySelector("#edit-banner"),
    cancelEditButton: document.querySelector("#cancel-edit-button"),
    confirmOverlay: document.querySelector("#confirm-overlay"),
    confirmMessage: document.querySelector("#confirm-message"),
    confirmCancelButton: document.querySelector("#confirm-cancel-button"),
    confirmOkButton: document.querySelector("#confirm-ok-button"),
    dashboardPeriod: document.querySelector("#dashboard-period"),
    dashboardTotal: document.querySelector("#dashboard-total"),
    dashboardCount: document.querySelector("#dashboard-count"),
    dashboardDonut: document.querySelector("#dashboard-donut"),
    dashboardLegend: document.querySelector("#dashboard-legend"),
    dashboardGoals: document.querySelector("#dashboard-goals"),
    dashboardMonthFilter: document.querySelector("#dashboard-month-filter"),
    dashboardYearFilter: document.querySelector("#dashboard-year-filter"),
    dashboardAvailable: document.querySelector("#dashboard-available"),
    dashboardCommitted: document.querySelector("#dashboard-committed"),
    dashboardAvailableNote: document.querySelector("#dashboard-available-note"),
    dashboardNextCard: document.querySelector("#dashboard-next-card"),
    dashboardIncomeDisplay: document.querySelector("#dashboard-income-display"),
    dashboardIncomeValue: document.querySelector("#dashboard-income-value"),
    dashboardIncomeEdit: document.querySelector("#dashboard-income-edit"),
    dashboardIncomeInput: document.querySelector("#dashboard-income-input"),
    editIncomeButton: document.querySelector("#edit-income-button"),
    cancelIncomeButton: document.querySelector("#cancel-income-button"),
    saveIncomeButton: document.querySelector("#save-income-button"),
    reportSearch: document.querySelector("#report-search"),
    reportPersonFilter: document.querySelector("#report-person-filter"),
    reportCategoryFilter: document.querySelector("#report-category-filter"),
    reportFormaFilter: document.querySelector("#report-forma-filter"),
    reportMonthFilter: document.querySelector("#report-month-filter"),
    reportYearFilter: document.querySelector("#report-year-filter"),
    reportCount: document.querySelector("#report-count"),
    reportTotal: document.querySelector("#report-total"),
    reportGroups: document.querySelector("#report-groups"),
    cardScreen: document.querySelector("#card-screen"),
    backCardButton: document.querySelector("#back-card-button"),
    faturaField: document.querySelector("#fatura-field"),
    faturaInput: document.querySelector("#fatura-competencia"),
    faturaReset: document.querySelector("#fatura-reset"),
    faturaHint: document.querySelector("#fatura-hint"),
    installmentHint: document.querySelector("#installment-hint"),
    cardConfigDisplay: document.querySelector("#card-config-display"),
    cardConfigSummary: document.querySelector("#card-config-summary"),
    cardConfigEdit: document.querySelector("#card-config-edit"),
    editCardConfigButton: document.querySelector("#edit-card-config-button"),
    cancelCardConfigButton: document.querySelector("#cancel-card-config-button"),
    saveCardConfigButton: document.querySelector("#save-card-config-button"),
    cardClosingInput: document.querySelector("#card-closing-input"),
    cardDueInput: document.querySelector("#card-due-input"),
    cardInitialInput: document.querySelector("#card-initial-input"),
    cardInitialMonthInput: document.querySelector("#card-initial-month-input"),
    cardPrevButton: document.querySelector("#card-prev-button"),
    cardNextButton: document.querySelector("#card-next-button"),
    cardPeriod: document.querySelector("#card-period"),
    cardCycleInfo: document.querySelector("#card-cycle-info"),
    cardTotal: document.querySelector("#card-total"),
    cardPaid: document.querySelector("#card-paid"),
    cardOpen: document.querySelector("#card-open"),
    cardPaymentToggle: document.querySelector("#card-payment-toggle"),
    cardPaymentForm: document.querySelector("#card-payment-form"),
    cardPaymentValue: document.querySelector("#card-payment-value"),
    cardPaymentDate: document.querySelector("#card-payment-date"),
    cardPaymentObs: document.querySelector("#card-payment-obs"),
    cardPaymentCancel: document.querySelector("#card-payment-cancel"),
    cardPaymentSave: document.querySelector("#card-payment-save"),
    cardPaymentsList: document.querySelector("#card-payments-list"),
    cardPurchasesList: document.querySelector("#card-purchases-list"),
    cardFutureTotal: document.querySelector("#card-future-total"),
    cardFutureDetail: document.querySelector("#card-future-detail"),
    scanNotaButton: document.querySelector("#scan-nota-button"),
    notaFileInput: document.querySelector("#nota-file"),
    openNotasButton: document.querySelector("#open-notas-button"),
    notasPendingCount: document.querySelector("#notas-pending-count"),
    captureRow: document.querySelector("#capture-row"),
    notaBanner: document.querySelector("#nota-banner"),
    notaBannerImg: document.querySelector("#nota-banner-img"),
    notaBannerCancel: document.querySelector("#nota-banner-cancel"),
    notasScreen: document.querySelector("#notas-screen"),
    backNotasButton: document.querySelector("#back-notas-button"),
    notasList: document.querySelector("#notas-list"),
    photoOverlay: document.querySelector("#photo-overlay"),
    photoOverlayImg: document.querySelector("#photo-overlay-img"),
    photoOverlayClose: document.querySelector("#photo-overlay-close"),
    contasScreen: document.querySelector("#contas-screen"),
    backContasButton: document.querySelector("#back-contas-button"),
    divisoesScreen: document.querySelector("#divisoes-screen"),
    backDivisoesButton: document.querySelector("#back-divisoes-button"),
    divisoesForm: document.querySelector("#divisoes-form"),
    divisoesRenda: document.querySelector("#divisoes-renda"),
    divisoesRendaButton: document.querySelector("#divisoes-renda-button"),
    divisoesBar: document.querySelector("#divisoes-bar"),
    divisoesTotal: document.querySelector("#divisoes-total"),
    divisoesList: document.querySelector("#divisoes-list"),
    divisoesMessage: document.querySelector("#divisoes-message"),
    divisoesResetButton: document.querySelector("#divisoes-reset-button"),
    divisoesCancelButton: document.querySelector("#divisoes-cancel-button"),
    divisoesSaveButton: document.querySelector("#divisoes-save-button"),
    contasPrevButton: document.querySelector("#contas-prev-button"),
    contasNextButton: document.querySelector("#contas-next-button"),
    contasPeriod: document.querySelector("#contas-period"),
    contasProgressLabel: document.querySelector("#contas-progress-label"),
    contasProgressBar: document.querySelector("#contas-progress-bar"),
    contasTotal: document.querySelector("#contas-total"),
    contasPaid: document.querySelector("#contas-paid"),
    contasOpen: document.querySelector("#contas-open"),
    contasMessage: document.querySelector("#contas-message"),
    contasPixMeta: document.querySelector("#contas-pix-meta"),
    contasPixList: document.querySelector("#contas-pix-list"),
    contasCreditoMeta: document.querySelector("#contas-credito-meta"),
    contasCreditoList: document.querySelector("#contas-credito-list"),
    contasCreditoCiclo: document.querySelector("#contas-credito-ciclo"),
    contasAddButton: document.querySelector("#contas-add-button"),
    contaForm: document.querySelector("#conta-form"),
    contaFormTitle: document.querySelector("#conta-form-title"),
    contaNome: document.querySelector("#conta-nome"),
    contaValor: document.querySelector("#conta-valor"),
    contaForma: document.querySelector("#conta-forma"),
    contaDia: document.querySelector("#conta-dia"),
    contaAuto: document.querySelector("#conta-auto"),
    contaAutoHint: document.querySelector("#conta-auto-hint"),
    contasVerFatura: document.querySelector("#contas-ver-fatura"),
    contaOrcamento: document.querySelector("#conta-orcamento"),
    contaFormMessage: document.querySelector("#conta-form-message"),
    contaDeleteButton: document.querySelector("#conta-delete-button"),
    contaCancelButton: document.querySelector("#conta-cancel-button"),
    contaSaveButton: document.querySelector("#conta-save-button"),
    contaPayOverlay: document.querySelector("#conta-pay-overlay"),
    contaPayForm: document.querySelector("#conta-pay-form"),
    contaPayMonth: document.querySelector("#conta-pay-month"),
    contaPayTitle: document.querySelector("#conta-pay-title"),
    contaPayInfo: document.querySelector("#conta-pay-info"),
    contaPayValue: document.querySelector("#conta-pay-value"),
    contaPayUpdate: document.querySelector("#conta-pay-update"),
    contaPayMessage: document.querySelector("#conta-pay-message"),
    contaPayCancel: document.querySelector("#conta-pay-cancel"),
    contaPaySave: document.querySelector("#conta-pay-save")
  };

  let supabaseClient = null;
  let currentSession = null;
  let toastTimer = null;
  let authRenderToken = 0;
  let activeScreen = "entry";
  let menuAnchor = null;
  let historyNeedsRefresh = true;
  let allExpenses = [];
  let membersById = new Map();
  let editingExpenseId = null;
  let filtersDefaulted = false;
  let dashboardFiltersDefaulted = false;
  let monthlyIncome = 0;
  // Rascunho da aba Divisões (só vira oficial ao salvar) e se o banco já tem a coluna (SQL v2.17).
  let divisoesDraft = null;
  let divisoesDisponivel = true;
  let selectedCategoryFilter = "";
  let reportFiltersDefaulted = false;
  let cardConfig = null;
  let cardPayments = [];
  let cardCompetencia = "";
  // Ao entrar no Cartão abre a fatura atual (a que está recebendo as compras);
  // vira "escolhida" quando a pessoa navega pelos meses ou vem do link das contas fixas.
  let cardCompetenciaEscolhida = false;
  let cardManterEscolha = false;
  let cardEmAberto = 0;
  let faturaManual = false;
  let photoNotes = [];
  let localPhotoNotes = [];
  let memoryPhotoNotes = [];
  let photoSyncPromise = null;
  let photoDbPromise = null;
  let completingNota = null;
  let appliedUserId = null;
  let sessionReadyPromise = null;
  let sessionNetworkProblem = false;
  let capturedFlashTimer = null;
  const localThumbUrls = new Map();
  let contasFixas = [];
  let contasBaixas = [];
  let contasMes = "";
  let contasLoaded = false;
  let contasLoadError = "";
  let contasLoadPromise = null;
  let editingContaId = null;
  let payingContaId = null;
  const contasBusy = new Set();
  // Colunas de lançamento automático (SQL da v2.15); sem elas o resto das contas funciona.
  let contasAutoDisponivel = true;
  let contasAutoRunning = false;

  const moneyFormatter = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  });

  const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  });

  const dateOnlyFormatter = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });
  const dayMonthFormatter = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" });

  // ---- Competência (mês da fatura) ----------------------------------------
  // A competência é sempre representada como "AAAA-MM-01" para evitar as
  // armadilhas de fuso ao converter datas puras com new Date().
  function firstDayISO(year, monthIndex) {
    const normalized = new Date(year, monthIndex, 1);
    return `${normalized.getFullYear()}-${String(normalized.getMonth() + 1).padStart(2, "0")}-01`;
  }

  function competenciaParts(value) {
    const [year, month] = String(value || "").split("-").map(Number);
    return { year: year || 0, month: month || 0 };
  }

  function competenciaMonthISO(dateValue) {
    const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
      const now = new Date();
      return firstDayISO(now.getFullYear(), now.getMonth());
    }
    return firstDayISO(date.getFullYear(), date.getMonth());
  }

  // Regra do cartão: uma compra até o dia do fechamento entra na fatura que
  // fecha naquele mês; depois disso, entra na próxima. A competência é o mês
  // do vencimento dessa fatura.
  function competenciaFromPurchase(dateValue, closingDay, dueDay) {
    const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
    if (Number.isNaN(date.getTime())) return competenciaMonthISO(new Date());

    const closing = Number(closingDay) || DEFAULT_CARD_CONFIG.dia_fechamento;
    const due = Number(dueDay) || DEFAULT_CARD_CONFIG.dia_vencimento;

    let monthIndex = date.getMonth();
    if (date.getDate() > closing) monthIndex += 1;
    if (due <= closing) monthIndex += 1;
    return firstDayISO(date.getFullYear(), monthIndex);
  }

  function addMonthsISO(value, months) {
    const { year, month } = competenciaParts(value);
    if (!year || !month) return competenciaMonthISO(new Date());
    return firstDayISO(year, month - 1 + months);
  }

  function sameCompetencia(a, b) {
    const pa = competenciaParts(a);
    const pb = competenciaParts(b);
    return pa.year > 0 && pa.year === pb.year && pa.month === pb.month;
  }

  function competenciaIsAfter(value, reference) {
    const pv = competenciaParts(value);
    const pr = competenciaParts(reference);
    if (!pv.year) return false;
    return pv.year > pr.year || (pv.year === pr.year && pv.month > pr.month);
  }

  function competenciaLabel(value) {
    const { year, month } = competenciaParts(value);
    if (!year || !month) return "—";
    const label = monthLabelFormatter.format(new Date(year, month - 1, 1));
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function normalizeEnvValue(rawValue, acceptedNames = []) {
    let value = String(rawValue ?? "").trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1).trim();
    }

    for (const name of acceptedNames) {
      const prefix = `${name}=`;
      if (value.startsWith(prefix)) {
        value = value.slice(prefix.length).trim();
      }
    }

    return value;
  }

  const rawConfig = window.APP_CONFIG || {};
  const config = {
    url: normalizeEnvValue(rawConfig.SUPABASE_URL, [
      "SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_URL",
      "VITE_SUPABASE_URL"
    ]).replace(/\/+$/, ""),
    key: normalizeEnvValue(
      rawConfig.SUPABASE_PUBLISHABLE_KEY || rawConfig.SUPABASE_ANON_KEY,
      [
        "SUPABASE_PUBLISHABLE_KEY",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        "VITE_SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_ANON_KEY",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
        "VITE_SUPABASE_ANON_KEY"
      ]
    )
  };

  function validateConfig() {
    const problems = [];

    if (!config.url || config.url.includes("COLE_AQUI")) {
      problems.push("A URL do Supabase não foi preenchida no config.js.");
    } else {
      try {
        const parsed = new URL(config.url);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          problems.push("A URL do Supabase precisa começar com https://.");
        }
        if (!parsed.hostname.endsWith(".supabase.co") && parsed.hostname !== "localhost") {
          problems.push("A URL informada não parece ser uma Project URL do Supabase.");
        }
      } catch {
        problems.push("A URL do Supabase está inválida.");
      }
    }

    if (!config.key || config.key.includes("COLE_AQUI")) {
      problems.push("A chave publicável não foi preenchida no config.js.");
    } else if (!(config.key.startsWith("sb_publishable_") || config.key.startsWith("eyJ"))) {
      problems.push("A chave não parece ser uma Publishable key nem uma chave anon legada.");
    }

    if (!window.supabase?.createClient) {
      problems.push("A biblioteca do Supabase não carregou. Verifique a internet e recarregue a página.");
    }

    return problems;
  }

  function setMessage(element, text = "", type = "") {
    element.textContent = text;
    element.className = `form-message${type ? ` ${type}` : ""}`;
  }

  function setLoading(button, loading, loadingText, normalText) {
    button.disabled = loading;
    button.textContent = loading ? loadingText : normalText;
  }

  function applyTheme(theme, persist = true) {
    const normalizedTheme = theme === "dark" ? "dark" : "light";
    const isDark = normalizedTheme === "dark";

    document.documentElement.dataset.theme = normalizedTheme;

    if (elements.themeColor) {
      elements.themeColor.content = isDark ? "#080f1d" : "#f4f7fb";
    }

    elements.themeToggles.forEach((button) => {
      button.setAttribute("aria-label", isDark ? "Ativar modo claro" : "Ativar modo escuro");
      button.title = isDark ? "Ativar modo claro" : "Ativar modo escuro";

      const label = button.querySelector(".theme-toggle-label");
      if (label) label.textContent = isDark ? "Claro" : "Escuro";
    });

    if (elements.menuThemeItem) {
      elements.menuThemeItem.textContent = isDark ? "Mudar para modo claro" : "Mudar para modo escuro";
    }

    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, normalizedTheme);
      } catch {
        // O tema continua funcionando mesmo que o armazenamento local esteja indisponível.
      }
    }
  }

  function initializeTheme() {
    let savedTheme = "light";

    try {
      savedTheme = localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
    } catch {
      savedTheme = "light";
    }

    applyTheme(savedTheme, false);

    elements.themeToggles.forEach((button) => {
      button.addEventListener("click", () => {
        const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        applyTheme(nextTheme);
      });
    });
  }

  function showToast(text) {
    elements.toast.textContent = text;
    elements.toast.classList.add("visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      elements.toast.classList.remove("visible");
    }, 2800);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function randomUuid() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();

    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
      const random = Math.floor(Math.random() * 16);
      const value = character === "x" ? random : (random & 0x3) | 0x8;
      return value.toString(16);
    });
  }

  function parseMoney(value) {
    let cleaned = String(value || "")
      .trim()
      .replace(/^R\$\s?/, "")
      .replace(/\s/g, "");

    if (!cleaned) return Number.NaN;

    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");

    if (lastComma >= 0 && lastDot >= 0) {
      cleaned = lastComma > lastDot
        ? cleaned.replace(/\./g, "").replace(",", ".")
        : cleaned.replace(/,/g, "");
    } else if (lastComma >= 0) {
      cleaned = cleaned.replace(",", ".");
    }

    const number = Number(cleaned);
    return Number.isFinite(number) ? Math.round(number * 100) / 100 : Number.NaN;
  }

  function formatMoneyInput(event) {
    const input = event?.target || elements.valor;
    const value = parseMoney(input.value);
    if (Number.isFinite(value)) {
      input.value = value.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }
  }

  function toLocalDateTimeValue(date = new Date()) {
    const offsetInMinutes = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - offsetInMinutes * 60_000);
    return localDate.toISOString().slice(0, 16);
  }

  function toggleDateField() {
    const useCurrentDate = elements.agora.checked;
    elements.dateField.classList.toggle("hidden", useCurrentDate);
    elements.dateInput.required = !useCurrentDate;

    if (!useCurrentDate && !elements.dateInput.value) {
      elements.dateInput.value = toLocalDateTimeValue();
    }
  }

  function toggleInstallmentsField() {
    const isNubank = elements.forma.value === "NUBANK";
    elements.installmentsField.classList.toggle("hidden", !isNubank);
    elements.parcelas.disabled = !isNubank;
    elements.parcelas.required = isNubank;

    if (isNubank && !elements.parcelas.value) {
      elements.parcelas.value = "1";
    }
  }

  function setAuthenticatedView(isAuthenticated) {
    elements.loginView.classList.toggle("hidden", isAuthenticated);
    elements.appView.classList.toggle("hidden", !isAuthenticated);
  }

  function showAppScreen(screenName) {
    const dataScreens = ["history", "dashboard", "report", "card", "notas"];
    const target = dataScreens.includes(screenName) || ["contas", "divisoes"].includes(screenName)
      ? screenName
      : "entry";
    // Entrar no Cartão (vindo de outra tela) volta para a fatura atual.
    if (target === "card" && activeScreen !== "card") {
      if (cardManterEscolha) cardManterEscolha = false;
      else cardCompetenciaEscolhida = false;
    }
    activeScreen = target;

    elements.entryScreen.classList.toggle("hidden", target !== "entry");
    elements.historyScreen.classList.toggle("hidden", target !== "history");
    elements.dashboardScreen.classList.toggle("hidden", target !== "dashboard");
    elements.reportScreen.classList.toggle("hidden", target !== "report");
    elements.cardScreen.classList.toggle("hidden", target !== "card");
    elements.notasScreen.classList.toggle("hidden", target !== "notas");
    elements.contasScreen.classList.toggle("hidden", target !== "contas");
    elements.divisoesScreen.classList.toggle("hidden", target !== "divisoes");
    syncActiveNav();

    // Divisões: sempre começa do que está salvo.
    if (target === "divisoes") {
      divisoesDraft = new Map(getCategoryTargets());
      setMessage(elements.divisoesMessage);
      renderDivisoes();
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }

    // Contas fixas: mostra o que já está em memória e confere no banco a cada abertura
    // (um lançamento excluído em Lançamentos volta a conta para "a pagar").
    if (target === "contas") {
      renderContas();
      void loadContasFixas();
      // Pessoas (quem pagou) e ciclo do cartão (fatura das contas no crédito) vêm do loadRecent.
      if (historyNeedsRefresh) void loadRecent();
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }

    if (dataScreens.includes(target)) {
      // As fotos guardadas no aparelho aparecem já, sem esperar a rede.
      if (target === "notas") void renderNotas();
      if (historyNeedsRefresh) {
        void loadRecent();
      } else if (target === "dashboard") {
        renderDashboard();
      } else if (target === "report") {
        renderReport();
      } else if (target === "card") {
        renderCard();
      }
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }

    window.scrollTo({ top: 0, behavior: "auto" });
    window.setTimeout(() => elements.gasto.focus({ preventScroll: true }), 0);
  }

  // Marca a tela atual no menu do celular e na barra lateral do desktop.
  function syncActiveNav() {
    elements.navItems.forEach((item) => {
      const isActive = item.dataset.nav === activeScreen;
      item.classList.toggle("is-active", isActive);
      if (isActive) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    });

    // Relatório, Cartão, Contas fixas e Notas ficam no "Mais" da barra inferior do celular.
    elements.bottomNavMore?.classList.toggle(
      "is-active",
      ["report", "card", "contas", "divisoes", "notas"].includes(activeScreen)
    );
  }

  // Teclado do celular aberto: a área visível encolhe bem mais que a janela. Nesse caso a
  // barra inferior some (CSS .keyboard-open). Foco sozinho não basta: a tela de lançamento
  // foca o campo "Gasto" ao abrir e no iPhone isso não abre o teclado. O zoom com os dedos
  // também encolhe a área visível, por isso a conta usa a escala.
  function watchVirtualKeyboard() {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const hiddenByKeyboard = window.innerHeight - viewport.height * viewport.scale;
      document.documentElement.classList.toggle("keyboard-open", hiddenByKeyboard > 150);
    };
    viewport.addEventListener("resize", update);
    update();
  }

  function visibleMenuItems() {
    return [...elements.appMenu.querySelectorAll(".app-menu-item")].filter(
      (item) => item.offsetParent !== null
    );
  }

  function closeAppMenu({ restoreFocus = false } = {}) {
    if (elements.appMenu.classList.contains("hidden")) return;
    elements.appMenu.classList.add("hidden");
    elements.appMenuBackdrop.classList.add("hidden");
    elements.menuButtons.forEach((button) => button.setAttribute("aria-expanded", "false"));
    if (restoreFocus) menuAnchor?.focus();
    menuAnchor = null;
  }

  function openAppMenu(anchorButton) {
    // Aberto pelo "Mais" da barra inferior, o menu vira um painel que sobe de baixo
    // (posição pelo CSS); aberto pelo ☰ do cabeçalho, fica ancorado no botão.
    const asSheet = Boolean(anchorButton.closest(".bottom-nav"));
    elements.appMenu.classList.toggle("is-sheet", asSheet);
    elements.appMenuBackdrop.classList.toggle("is-sheet", asSheet);
    if (asSheet) {
      elements.appMenu.style.top = "";
      elements.appMenu.style.right = "";
    } else {
      const rect = anchorButton.getBoundingClientRect();
      elements.appMenu.style.top = `${Math.round(rect.bottom + 8)}px`;
      elements.appMenu.style.right = `${Math.round(Math.max(12, window.innerWidth - rect.right))}px`;
    }

    syncActiveNav();
    menuAnchor = anchorButton;
    anchorButton.setAttribute("aria-expanded", "true");

    elements.appMenu.classList.remove("hidden");
    elements.appMenuBackdrop.classList.remove("hidden");

    const items = visibleMenuItems();
    const firstItem = items.find((item) => item.classList.contains("is-active")) || items[0];
    firstItem?.focus({ preventScroll: true });
  }

  // Setas, Home e End percorrem os itens do menu aberto (teclado no desktop).
  function handleAppMenuKeydown(event) {
    const items = visibleMenuItems();
    const index = items.indexOf(document.activeElement);
    let next = null;

    if (event.key === "ArrowDown") next = items[(index + 1) % items.length];
    else if (event.key === "ArrowUp") next = items[(index - 1 + items.length) % items.length];
    else if (event.key === "Home") next = items[0];
    else if (event.key === "End") next = items[items.length - 1];
    else if (event.key === "Tab") closeAppMenu();

    if (next) {
      event.preventDefault();
      next.focus();
    }
  }

  function toggleAppMenu(anchorButton) {
    if (elements.appMenu.classList.contains("hidden")) {
      openAppMenu(anchorButton);
    } else {
      closeAppMenu();
    }
  }

  function formatAuthError(error) {
    const code = String(error?.code || "sem_codigo");
    const message = String(error?.message || "Erro desconhecido");
    const normalized = `${code} ${message}`.toLowerCase();

    let friendlyMessage;

    if (normalized.includes("email_not_confirmed") || normalized.includes("email not confirmed")) {
      friendlyMessage =
        "O usuário existe, mas o e-mail ainda não foi confirmado. No Supabase, abra Authentication > Users e confirme esse usuário.";
    } else if (normalized.includes("invalid_credentials") || normalized.includes("invalid login credentials")) {
      friendlyMessage =
        "O Supabase recusou a combinação de e-mail e senha. Isso também acontece quando o usuário foi criado por convite, mas ainda não definiu uma senha. Abra Authentication > Users, entre no usuário e redefina a senha ou recrie-o usando Create new user com Auto Confirm User marcado.";
    } else if (normalized.includes("user_banned")) {
      friendlyMessage = "Esse usuário está bloqueado no Supabase.";
    } else if (normalized.includes("over_request_rate_limit") || normalized.includes("rate limit")) {
      friendlyMessage = "Foram feitas muitas tentativas. Aguarde alguns minutos e tente novamente.";
    } else if (normalized.includes("failed to fetch") || normalized.includes("network")) {
      friendlyMessage =
        "Não foi possível acessar o Supabase. Confira a internet, a Project URL e a Publishable key no config.js.";
    } else {
      friendlyMessage = "O Supabase retornou um erro durante o login.";
    }

    return `${friendlyMessage}\n\nDetalhe técnico: ${code} — ${message}`;
  }

  function getMemberLabel(userId) {
    const member = membersById.get(userId);
    if (!member) return "Pessoa não identificada";
    return member.nome || member.email || "Pessoa não identificada";
  }

  function populateHistoryFilters() {
    const selectedPerson = elements.personFilter.value;
    const selectedYear = elements.yearFilter.value;

    const personIds = new Set([
      ...membersById.keys(),
      ...allExpenses.map((item) => item.user_id).filter(Boolean)
    ]);
    const people = [...personIds]
      .map((userId) => ({ userId, label: getMemberLabel(userId) }))
      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));

    elements.personFilter.innerHTML = [
      '<option value="">Todas as pessoas</option>',
      ...people.map(
        (person) =>
          `<option value="${escapeHtml(person.userId)}">${escapeHtml(person.label)}</option>`
      )
    ].join("");

    if (people.some((person) => person.userId === selectedPerson)) {
      elements.personFilter.value = selectedPerson;
    }

    const years = [...new Set(
      allExpenses
        .map((item) => competenciaParts(item.competencia).year)
        .filter((year) => year > 0)
    )].sort((a, b) => b - a);

    elements.yearFilter.innerHTML = [
      '<option value="">Todos os anos</option>',
      ...years.map((year) => `<option value="${year}">${year}</option>`)
    ].join("");

    if (!filtersDefaulted) {
      filtersDefaulted = true;
      const now = new Date();
      const currentMonth = String(now.getMonth() + 1);
      const currentYear = String(now.getFullYear());

      if (years.some((year) => String(year) === currentYear)) {
        elements.monthFilter.value = currentMonth;
        elements.yearFilter.value = currentYear;
        return;
      }
    }

    if (years.some((year) => String(year) === selectedYear)) {
      elements.yearFilter.value = selectedYear;
    }
  }

  function getFilteredExpenses({ ignoreCategory = false } = {}) {
    const selectedPerson = elements.personFilter.value;
    const selectedMonth = Number(elements.monthFilter.value || 0);
    const selectedYear = Number(elements.yearFilter.value || 0);

    return allExpenses.filter((item) => {
      if (selectedPerson && item.user_id !== selectedPerson) return false;

      if (!ignoreCategory && selectedCategoryFilter) {
        const category = item.orcamento || "Sem categoria";
        if (category !== selectedCategoryFilter) return false;
      }

      const { year, month } = competenciaParts(item.competencia);
      if (!year || !month) return !selectedMonth && !selectedYear;
      if (selectedMonth && month !== selectedMonth) return false;
      if (selectedYear && year !== selectedYear) return false;
      return true;
    });
  }

  function updateHistorySummary(items) {
    const count = items.length;
    const total = items.reduce((sum, item) => sum + Number(item.valor || 0), 0);
    elements.historyCount.textContent = `${count} ${count === 1 ? "lançamento" : "lançamentos"}`;
    elements.historyTotal.textContent = moneyFormatter.format(total);
  }

  function renderRecent(items) {
    updateHistorySummary(items || []);

    if (!items?.length) {
      elements.recentList.innerHTML =
        '<p class="empty-state">Nenhum lançamento encontrado para os filtros selecionados.</p>';
      return;
    }

    elements.recentList.innerHTML = items
      .map((item) => {
        const note = item.observacao
          ? `<p class="expense-note">${escapeHtml(item.observacao)}</p>`
          : "";

        const date = new Date(item.data_compra || item.ocorrido_em);
        const formattedDate = Number.isNaN(date.getTime())
          ? "Data inválida"
          : dateFormatter.format(date);

        const installments = Number(item.parcela_total) > 1
          ? ` · ${Number(item.parcela_num || 1)}/${Number(item.parcela_total)}`
          : "";

        const fotoButton = item.foto_path
          ? `<button type="button" class="expense-action-button" data-foto="${escapeHtml(item.foto_path)}" aria-label="Ver foto da nota">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
                  <span>Nota</span>
                </button>`
          : "";

        return `
          <article class="expense-item">
            <div class="expense-main">
              <div class="expense-title-group">
                <h3>${escapeHtml(item.gasto)}</h3>
                <span class="expense-person">${escapeHtml(getMemberLabel(item.user_id))}</span>
              </div>
              <p class="expense-meta">${escapeHtml(item.forma)}${installments} · ${escapeHtml(item.orcamento || "Sem categoria")} · ${escapeHtml(formattedDate)}</p>
              ${note}
            </div>
            <div class="expense-side">
              <span class="expense-value">${moneyFormatter.format(Number(item.valor))}</span>
              <div class="expense-actions">
                ${fotoButton}
                <button type="button" class="expense-action-button" data-action="edit" data-id="${escapeHtml(item.id)}" aria-label="Editar ${escapeHtml(item.gasto)}">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                  <span>Editar</span>
                </button>
                <button type="button" class="expense-action-button danger" data-action="delete" data-id="${escapeHtml(item.id)}" aria-label="Excluir ${escapeHtml(item.gasto)}">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
                  <span>Excluir</span>
                </button>
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  function renderCategorySummary(items) {
    if (!items.length) {
      elements.categorySummary.classList.add("hidden");
      elements.categorySummary.innerHTML = "";
      return;
    }

    const totalsByCategory = new Map();
    for (const item of items) {
      const category = item.orcamento || "Sem categoria";
      totalsByCategory.set(category, (totalsByCategory.get(category) || 0) + Number(item.valor || 0));
    }

    const rows = [...totalsByCategory.entries()].sort((a, b) => b[1] - a[1]);
    const maxValue = Math.max(...rows.map(([, value]) => value));

    elements.categorySummary.classList.remove("hidden");
    elements.categorySummary.innerHTML = rows
      .map(([category, value]) => {
        const percent = maxValue > 0 ? Math.round((value / maxValue) * 100) : 0;
        const isActive = category === selectedCategoryFilter;
        return `
          <button type="button" class="category-summary-row${isActive ? " active" : ""}" data-category="${escapeHtml(category)}">
            <span class="bar" style="width:${percent}%"></span>
            <span>${escapeHtml(category)}</span>
            <strong>${moneyFormatter.format(value)}</strong>
          </button>`;
      })
      .join("");
  }

  function applyHistoryFilters() {
    renderRecent(getFilteredExpenses());
    renderCategorySummary(getFilteredExpenses({ ignoreCategory: true }));
  }

  function handleCategorySummaryClick(event) {
    const button = event.target.closest("[data-category]");
    if (!button) return;

    const category = button.dataset.category;
    selectedCategoryFilter = selectedCategoryFilter === category ? "" : category;
    applyHistoryFilters();
  }

  const monthLabelFormatter = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" });

  function populateDashboardFilters() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const selectedYear = elements.dashboardYearFilter.value;

    const years = [...new Set(
      allExpenses
        .map((item) => competenciaParts(item.competencia).year)
        .filter((year) => year > 0)
    )];
    if (!years.includes(currentYear)) years.push(currentYear);
    years.sort((a, b) => b - a);

    elements.dashboardYearFilter.innerHTML = years
      .map((year) => `<option value="${year}">${year}</option>`)
      .join("");

    if (!dashboardFiltersDefaulted) {
      dashboardFiltersDefaulted = true;
      elements.dashboardMonthFilter.value = String(now.getMonth() + 1);
      elements.dashboardYearFilter.value = String(currentYear);
      return;
    }

    elements.dashboardYearFilter.value = years.some((year) => String(year) === selectedYear)
      ? selectedYear
      : String(currentYear);
  }

  function renderDashboard() {
    const now = new Date();
    const month = Number(elements.dashboardMonthFilter.value || now.getMonth() + 1);
    const year = Number(elements.dashboardYearFilter.value || now.getFullYear());

    const items = allExpenses.filter((item) => {
      const parts = competenciaParts(item.competencia);
      return parts.month === month && parts.year === year;
    });

    const total = items.reduce((sum, item) => sum + Number(item.valor || 0), 0);

    const totalsByCategory = new Map();
    for (const item of items) {
      const category = item.orcamento || "Sem categoria";
      totalsByCategory.set(category, (totalsByCategory.get(category) || 0) + Number(item.valor || 0));
    }

    const periodLabel = monthLabelFormatter.format(new Date(year, month - 1, 1));
    elements.dashboardPeriod.textContent = periodLabel.charAt(0).toUpperCase() + periodLabel.slice(1);
    elements.dashboardTotal.textContent = moneyFormatter.format(total);
    elements.dashboardCount.textContent = String(items.length);

    // Contas fixas do mês que ainda não foram lançadas: já estão comprometidas.
    const comprometidas = contasComprometidas(firstDayISO(year, month - 1));
    const committedByCategory = new Map();
    for (const conta of comprometidas) {
      const category = ALLOWED_BUDGET_CATEGORIES.has(conta.orcamento) ? conta.orcamento : "Custo Fixo";
      committedByCategory.set(category, (committedByCategory.get(category) || 0) + Number(conta.valor));
    }
    const committedTotal = comprometidas.reduce((sum, conta) => sum + Number(conta.valor), 0);

    elements.dashboardCommitted.textContent = committedTotal > 0.004
      ? `+ ${moneyFormatter.format(committedTotal)} de contas fixas a pagar`
      : "";
    elements.dashboardCommitted.classList.toggle("hidden", committedTotal <= 0.004);

    // Contas no cartão do ciclo que abre neste mês: só contam no mês da fatura (o seguinte).
    const mesISO = firstDayISO(year, month - 1);
    const ciclo = cartaoCiclo(mesISO);
    const cartaoProximo = contasLoaded && !contasLoadError && !sameCompetencia(ciclo.competencia, mesISO)
      ? contasDoMes(mesISO).filter((conta) =>
        conta.forma === "NUBANK" && !contaBaixa(conta.id, mesISO) && Number(conta.valor) > 0)
      : [];
    if (cartaoProximo.length) {
      const porCategoria = new Map();
      for (const conta of cartaoProximo) {
        const category = ALLOWED_BUDGET_CATEGORIES.has(conta.orcamento) ? conta.orcamento : "Custo Fixo";
        porCategoria.set(category, (porCategoria.get(category) || 0) + Number(conta.valor));
      }
      const totalCartao = cartaoProximo.reduce((sum, conta) => sum + Number(conta.valor), 0);
      const detalhe = [...porCategoria.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([category, value]) => `${escapeHtml(shortCategoryLabel(category))} ${moneyFormatter.format(value)}`)
        .join(" · ");
      const proximoMes = competenciaLabel(ciclo.competencia).toLowerCase().split(" de ")[0];
      elements.dashboardNextCard.innerHTML =
        `Contas no cartão deste ciclo (${dayMonthFormatter.format(ciclo.start)} a ${dayMonthFormatter.format(ciclo.end)}): ` +
        `<strong>${moneyFormatter.format(totalCartao)}</strong> — ${detalhe}. ` +
        `Entram no Painel de ${escapeHtml(proximoMes)}, quando a fatura vence (${dayMonthFormatter.format(ciclo.vencimento)}).`;
    } else {
      elements.dashboardNextCard.textContent = "";
    }
    elements.dashboardNextCard.classList.toggle("hidden", !cartaoProximo.length);

    const available = monthlyIncome - total - committedTotal;
    elements.dashboardAvailable.textContent = moneyFormatter.format(available);
    elements.dashboardAvailable.classList.toggle("negative", available < 0);
    elements.dashboardAvailableNote.textContent = committedTotal > 0.004
      ? `Já descontadas ${comprometidas.length} ${comprometidas.length === 1 ? "conta fixa" : "contas fixas"} a pagar`
      : "";
    elements.dashboardAvailableNote.classList.toggle("hidden", committedTotal <= 0.004);

    let cursor = 0;
    const gradientStops = [];
    const legendRows = [];
    const goalRows = [];

    for (const [category, targetPercent] of getCategoryTargets()) {
      const value = totalsByCategory.get(category) || 0;
      const realPercent = total > 0 ? (value / total) * 100 : 0;
      const color = CATEGORY_COLORS[category] || "var(--muted)";

      if (value > 0) {
        const start = cursor;
        const end = cursor + realPercent;
        gradientStops.push(`${color} ${start}% ${end}%`);
        cursor = end;
      }

      legendRows.push(`
        <li class="dashboard-legend-row">
          <span class="dashboard-dot" style="background:${color}"></span>
          <span class="dashboard-legend-name">${escapeHtml(shortCategoryLabel(category))}</span>
          <span class="dashboard-legend-value">${moneyFormatter.format(value)}</span>
        </li>`);

      const ceiling = monthlyIncome * (targetPercent / 100);
      const committed = committedByCategory.get(category) || 0;
      const remaining = ceiling - value - committed;
      const isOver = remaining < -0.005;
      const percentOf = (amount) => (ceiling > 0 ? (amount / ceiling) * 100 : (amount > 0 ? 100 : 0));
      const fillWidth = Math.min(100, percentOf(value));
      const committedWidth = Math.min(100 - fillWidth, percentOf(committed));
      const badgeLabel = isOver
        ? `Estourou ${moneyFormatter.format(Math.abs(remaining))}`
        : `Sobra ${moneyFormatter.format(remaining)}`;

      goalRows.push(`
        <div class="goal-row">
          <div class="goal-row-head">
            <span>${escapeHtml(category)}</span>
            <span class="goal-badge ${isOver ? "over" : "under"}">${badgeLabel}</span>
          </div>
          <div class="goal-track">
            <span class="goal-fill ${isOver ? "over" : ""}${committedWidth > 0 ? " has-committed" : ""}" style="width:${fillWidth}%"></span>
            ${committedWidth > 0
              ? `<span class="goal-fill committed ${isOver ? "over" : ""}" style="left:${fillWidth}%;width:${committedWidth}%"></span>`
              : ""}
          </div>
          <div class="goal-row-value">
            <span>Limite ${moneyFormatter.format(ceiling)}</span>
            <span>Gasto ${moneyFormatter.format(value)}${committed > 0.004
              ? ` <span class="goal-committed">+ ${moneyFormatter.format(committed)} a pagar</span>`
              : ""}</span>
          </div>
        </div>`);
    }

    elements.dashboardDonut.style.background = total > 0
      ? `conic-gradient(${gradientStops.join(", ")})`
      : "var(--surface-soft)";
    elements.dashboardLegend.innerHTML = legendRows.join("");
    elements.dashboardGoals.innerHTML = monthlyIncome > 0
      ? goalRows.join("")
      : '<p class="empty-state">Defina sua renda mensal acima para ver quanto ainda pode gastar em cada categoria.</p>';
  }

  function normalizeSearchText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  }

  function populateReportFilters() {
    const selectedPerson = elements.reportPersonFilter.value;
    const selectedYear = elements.reportYearFilter.value;

    const personIds = new Set([
      ...membersById.keys(),
      ...allExpenses.map((item) => item.user_id).filter(Boolean)
    ]);
    const people = [...personIds]
      .map((userId) => ({ userId, label: getMemberLabel(userId) }))
      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));

    elements.reportPersonFilter.innerHTML = [
      '<option value="">Todas as pessoas</option>',
      ...people.map(
        (person) => `<option value="${escapeHtml(person.userId)}">${escapeHtml(person.label)}</option>`
      )
    ].join("");

    if (people.some((person) => person.userId === selectedPerson)) {
      elements.reportPersonFilter.value = selectedPerson;
    }

    const now = new Date();
    const currentYear = now.getFullYear();
    const years = [...new Set(
      allExpenses
        .map((item) => competenciaParts(item.competencia).year)
        .filter((year) => year > 0)
    )];
    if (!years.includes(currentYear)) years.push(currentYear);
    years.sort((a, b) => b - a);

    elements.reportYearFilter.innerHTML = [
      '<option value="">Todos os anos</option>',
      ...years.map((year) => `<option value="${year}">${year}</option>`)
    ].join("");

    if (!reportFiltersDefaulted) {
      reportFiltersDefaulted = true;
      elements.reportMonthFilter.value = String(now.getMonth() + 1);
      elements.reportYearFilter.value = String(currentYear);
      return;
    }

    elements.reportYearFilter.value = years.some((year) => String(year) === selectedYear)
      ? selectedYear
      : "";
  }

  function getReportFilteredExpenses() {
    const selectedPerson = elements.reportPersonFilter.value;
    const selectedCategory = elements.reportCategoryFilter.value;
    const selectedForma = elements.reportFormaFilter.value;
    const selectedMonth = Number(elements.reportMonthFilter.value || 0);
    const selectedYear = Number(elements.reportYearFilter.value || 0);
    const searchTerm = normalizeSearchText(elements.reportSearch.value.trim());

    return allExpenses.filter((item) => {
      if (selectedPerson && item.user_id !== selectedPerson) return false;
      if (selectedForma && item.forma !== selectedForma) return false;

      const category = item.orcamento || "Sem categoria";
      if (selectedCategory && category !== selectedCategory) return false;

      const { year: compYear, month: compMonth } = competenciaParts(item.competencia);
      if (!compYear || !compMonth) {
        if (selectedMonth || selectedYear) return false;
      } else {
        if (selectedMonth && compMonth !== selectedMonth) return false;
        if (selectedYear && compYear !== selectedYear) return false;
      }

      if (searchTerm) {
        const haystack = normalizeSearchText(`${item.gasto} ${item.observacao || ""}`);
        if (!haystack.includes(searchTerm)) return false;
      }

      return true;
    });
  }

  function renderReport() {
    const items = getReportFilteredExpenses();
    const total = items.reduce((sum, item) => sum + Number(item.valor || 0), 0);

    elements.reportCount.textContent = `${items.length} ${items.length === 1 ? "lançamento" : "lançamentos"}`;
    elements.reportTotal.textContent = moneyFormatter.format(total);

    if (!items.length) {
      elements.reportGroups.innerHTML =
        '<p class="empty-state">Nenhum lançamento encontrado para os filtros selecionados.</p>';
      return;
    }

    const groups = new Map();
    for (const item of items) {
      const category = item.orcamento || "Sem categoria";
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category).push(item);
    }

    const knownOrder = DEFAULT_CATEGORY_TARGETS.map(([name]) => name);
    const orderedCategories = [
      ...knownOrder.filter((name) => groups.has(name)),
      ...[...groups.keys()].filter((name) => !knownOrder.includes(name))
    ];

    elements.reportGroups.innerHTML = orderedCategories
      .map((category) => {
        const groupItems = groups.get(category)
          .slice()
          .sort((a, b) => new Date(b.ocorrido_em) - new Date(a.ocorrido_em));
        const subtotal = groupItems.reduce((sum, item) => sum + Number(item.valor || 0), 0);
        const color = CATEGORY_COLORS[category] || "var(--muted)";

        const rows = groupItems
          .map((item) => {
            const date = new Date(item.data_compra || item.ocorrido_em);
            const formattedDate = Number.isNaN(date.getTime())
              ? "Data inválida"
              : dateFormatter.format(date);
            const installments = Number(item.parcela_total) > 1
              ? ` · ${Number(item.parcela_num || 1)}/${Number(item.parcela_total)}`
              : "";
            const note = item.observacao
              ? `<p class="report-row-note">${escapeHtml(item.observacao)}</p>`
              : "";

            return `
              <div class="report-row">
                <div class="report-row-main">
                  <span class="report-row-name">${escapeHtml(item.gasto)}</span>
                  <span class="report-row-meta">${escapeHtml(getMemberLabel(item.user_id))} · ${escapeHtml(item.forma)}${installments} · ${escapeHtml(formattedDate)}</span>
                  ${note}
                </div>
                <span class="report-row-value">${moneyFormatter.format(Number(item.valor))}</span>
              </div>`;
          })
          .join("");

        return `
          <section class="report-group">
            <header class="report-group-header" style="--group-color:${color}">
              <span class="report-group-dot"></span>
              <h3>${escapeHtml(category)}</h3>
              <span class="report-group-count">${groupItems.length} ${groupItems.length === 1 ? "item" : "itens"}</span>
              <strong class="report-group-total">${moneyFormatter.format(subtotal)}</strong>
            </header>
            <div class="report-group-rows">${rows}</div>
          </section>`;
      })
      .join("");
  }

  // ---- Cartão de crédito -------------------------------------------------
  function currentPurchaseDate() {
    if (elements.agora.checked || !elements.dateInput.value) return new Date();
    const parsed = new Date(elements.dateInput.value);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  function updateFaturaField() {
    const isNubank = elements.forma.value === "NUBANK";
    elements.faturaField.classList.toggle("hidden", !isNubank);
    if (!isNubank) return;

    const cfg = cardConfig || DEFAULT_CARD_CONFIG;

    if (!faturaManual) {
      const iso = competenciaFromPurchase(currentPurchaseDate(), cfg.dia_fechamento, cfg.dia_vencimento);
      const { year, month } = competenciaParts(iso);
      elements.faturaInput.value = `${year}-${String(month).padStart(2, "0")}`;
    }

    elements.faturaReset.classList.toggle("hidden", !faturaManual);
    elements.faturaHint.textContent = faturaManual
      ? "Fatura definida manualmente."
      : `Calculada pelo fechamento dia ${cfg.dia_fechamento} e vencimento dia ${cfg.dia_vencimento}.`;
  }

  function updateInstallmentHint() {
    const isNubank = elements.forma.value === "NUBANK";
    const parcelaTotal = Number(elements.parcelas.value || 1);
    const total = parseMoney(elements.valor.value);

    if (isNubank && parcelaTotal > 1 && Number.isFinite(total) && total > 0) {
      const base = Math.round((total / parcelaTotal) * 100) / 100;
      elements.installmentHint.textContent =
        `${moneyFormatter.format(total)} no total — ${parcelaTotal}x de ${moneyFormatter.format(base)}, lançadas mês a mês na fatura.`;
      elements.installmentHint.classList.remove("hidden");
    } else {
      elements.installmentHint.textContent = "";
      elements.installmentHint.classList.add("hidden");
    }
  }

  // Fatura que está recebendo as compras de hoje (depois do fechamento, já é a do mês seguinte).
  function faturaAtualISO() {
    const cfg = cardConfig || DEFAULT_CARD_CONFIG;
    return competenciaFromPurchase(new Date(), cfg.dia_fechamento, cfg.dia_vencimento);
  }

  function renderCard() {
    if (!cardCompetenciaEscolhida || !cardCompetencia) cardCompetencia = faturaAtualISO();

    const cfg = cardConfig || DEFAULT_CARD_CONFIG;
    const { month } = competenciaParts(cardCompetencia);
    const atual = faturaAtualISO();
    const situacao = sameCompetencia(cardCompetencia, atual)
      ? " · fatura atual, em aberto"
      : competenciaIsAfter(atual, cardCompetencia) ? " · fechada" : " · próxima";

    elements.cardConfigSummary.textContent =
      `Fecha dia ${cfg.dia_fechamento} · vence dia ${cfg.dia_vencimento}`;
    elements.cardPeriod.textContent = competenciaLabel(cardCompetencia);
    elements.cardCycleInfo.textContent =
      `Fecha ${String(cfg.dia_fechamento).padStart(2, "0")}/${String(month).padStart(2, "0")}` +
      ` · vence ${String(cfg.dia_vencimento).padStart(2, "0")}/${String(month).padStart(2, "0")}` +
      situacao;

    const purchases = allExpenses
      .filter((item) => item.forma === "NUBANK" && sameCompetencia(item.competencia, cardCompetencia))
      .slice()
      .sort((a, b) =>
        new Date(b.data_compra || b.ocorrido_em) - new Date(a.data_compra || a.ocorrido_em));

    let comprasTotal = purchases.reduce((sum, item) => sum + Number(item.valor || 0), 0);

    const saldoInicial = Number(cfg.saldo_inicial || 0);
    const saldoAplica = saldoInicial > 0 && sameCompetencia(cfg.saldo_inicial_competencia, cardCompetencia);
    if (saldoAplica) comprasTotal += saldoInicial;

    const pagamentos = cardPayments
      .filter((payment) => sameCompetencia(payment.competencia, cardCompetencia))
      .slice()
      .sort((a, b) => new Date(b.pago_em) - new Date(a.pago_em));
    const pagoTotal = pagamentos.reduce((sum, payment) => sum + Number(payment.valor || 0), 0);

    const emAberto = Math.round((comprasTotal - pagoTotal) * 100) / 100;
    cardEmAberto = emAberto;

    elements.cardTotal.textContent = moneyFormatter.format(comprasTotal);
    elements.cardPaid.textContent = moneyFormatter.format(pagoTotal);
    elements.cardOpen.textContent = emAberto > 0.005
      ? moneyFormatter.format(emAberto)
      : `${moneyFormatter.format(Math.max(0, emAberto))} · quitada`;
    elements.cardOpen.classList.toggle("pending", emAberto > 0.005);

    const referencia = competenciaMonthISO(new Date());
    const futuras = allExpenses.filter(
      (item) => item.forma === "NUBANK" && competenciaIsAfter(item.competencia, referencia)
    );
    const futuroTotal = futuras.reduce((sum, item) => sum + Number(item.valor || 0), 0);
    const mesesFuturos = new Set(futuras.map((item) => item.competencia)).size;

    elements.cardFutureTotal.textContent = moneyFormatter.format(futuroTotal);
    elements.cardFutureDetail.textContent = futuras.length
      ? `${futuras.length} ${futuras.length === 1 ? "parcela" : "parcelas"} em ` +
        `${mesesFuturos} ${mesesFuturos === 1 ? "mês" : "meses"}`
      : "Nada lançado para os próximos meses.";

    elements.cardPaymentsList.innerHTML = pagamentos.length
      ? pagamentos
          .map((payment) => {
            const paidDate = new Date(payment.pago_em);
            const dateLabel = Number.isNaN(paidDate.getTime())
              ? "Data inválida"
              : dateOnlyFormatter.format(paidDate);
            const note = payment.observacao ? ` · ${escapeHtml(payment.observacao)}` : "";
            return `
              <div class="card-payment-item">
                <div>
                  <strong>${moneyFormatter.format(Number(payment.valor || 0))}</strong>
                  <span>${escapeHtml(dateLabel)}${note}</span>
                </div>
                <button type="button" class="expense-action-button danger" data-payment-id="${escapeHtml(payment.id)}" aria-label="Excluir pagamento">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
                  <span>Excluir</span>
                </button>
              </div>`;
          })
          .join("")
      : '<p class="empty-state">Nenhum pagamento registrado para esta fatura.</p>';

    const saldoRow = saldoAplica
      ? `
        <div class="report-row">
          <div class="report-row-main">
            <span class="report-row-name">Saldo inicial da fatura</span>
            <span class="report-row-meta">Dívida lançada como saldo de abertura</span>
          </div>
          <span class="report-row-value">${moneyFormatter.format(saldoInicial)}</span>
        </div>`
      : "";

    const contaFixaIds = new Set(contasBaixas.map((baixa) => baixa.id));
    const purchaseRows = purchases
      .map((item) => {
        const fixa = contaFixaIds.has(item.id) || item.conta_fixa_id ? " · conta fixa" : "";
        const purchaseDate = new Date(item.data_compra || item.ocorrido_em);
        const dateLabel = Number.isNaN(purchaseDate.getTime())
          ? "Data inválida"
          : dateOnlyFormatter.format(purchaseDate);
        const parcela = Number(item.parcela_total) > 1
          ? ` · ${Number(item.parcela_num || 1)}/${Number(item.parcela_total)}`
          : "";
        return `
          <div class="report-row">
            <div class="report-row-main">
              <span class="report-row-name">${escapeHtml(item.gasto)}</span>
              <span class="report-row-meta">${escapeHtml(getMemberLabel(item.user_id))}${parcela} · compra ${escapeHtml(dateLabel)} · ${escapeHtml(item.orcamento || "Sem categoria")}${fixa}</span>
            </div>
            <span class="report-row-value">${moneyFormatter.format(Number(item.valor || 0))}</span>
          </div>`;
      })
      .join("");

    elements.cardPurchasesList.innerHTML = (saldoRow + purchaseRows + contasPrevistasCartaoHtml(cardCompetencia)) ||
      '<p class="empty-state">Nenhuma compra no crédito nesta fatura.</p>';
  }

  // Mês (na tela de contas) cujo ciclo do cartão fecha na fatura dada; com
  // vencimento depois do fechamento, é o mês anterior ao da fatura.
  function cicloMesDaFatura(competencia) {
    return [-1, -2, 0]
      .map((offset) => addMonthsISO(competencia, offset))
      .find((candidato) => sameCompetencia(cartaoCiclo(candidato).competencia, competencia)) || null;
  }

  // Contas fixas ainda sem lançamento que vão cair na competência dada, do jeito
  // que o lançamento vai contar quando for feito: PIX e outras no próprio mês,
  // crédito na fatura do ciclo.
  function contasComprometidas(competencia) {
    if (!contasLoaded || contasLoadError) return [];
    const pendentes = (mes, filtro) => (mes ? contasDoMes(mes) : [])
      .filter((conta) => filtro(conta) && !contaBaixa(conta.id, mes) && Number(conta.valor) > 0);
    return [
      ...pendentes(competencia, (conta) => conta.forma !== "NUBANK"),
      ...pendentes(cicloMesDaFatura(competencia), (conta) => conta.forma === "NUBANK")
    ];
  }

  // Contas fixas no crédito que ainda vão cair nesta fatura (sem lançamento ainda).
  function contasPrevistasCartaoHtml(competencia) {
    if (!contasLoaded || contasLoadError) return "";
    const mes = cicloMesDaFatura(competencia);
    if (!mes) return "";

    const previstas = contasDoMes(mes)
      .filter((conta) => conta.forma === "NUBANK" && !contaBaixa(conta.id, mes))
      .map((conta) => ({ conta, quando: contaCobrancaCartao(conta, mes) }))
      .sort((a, b) => (a.quando?.getTime() ?? Infinity) - (b.quando?.getTime() ?? Infinity));
    if (!previstas.length) return "";

    const total = previstas.reduce((sum, item) => sum + Number(item.conta.valor || 0), 0);
    const rows = previstas
      .map(({ conta, quando }) => {
        const auto = contaAutoNoMes(conta, mes);
        const passou = quando && startOfDay(quando) < startOfDay(new Date());
        const dia = quando
          ? `${passou ? "caiu" : "cai"} ${dayMonthFormatter.format(quando)}`
          : "sem dia definido";
        const como = auto && !passou ? "lança sozinho" : "falta dar o check em Contas fixas";
        const valor = Number(conta.valor || 0);
        return `
          <div class="report-row is-forecast">
            <div class="report-row-main">
              <span class="report-row-name">${escapeHtml(conta.nome)}</span>
              <span class="report-row-meta">Conta fixa · ${escapeHtml(dia)} · ${como}</span>
            </div>
            <span class="report-row-value">${valor > 0 ? moneyFormatter.format(valor) : "a definir"}</span>
          </div>`;
      })
      .join("");

    return `
      <div class="report-row forecast-head">
        <span>Contas fixas desta fatura ainda sem lançamento (${previstas.length})</span>
        <span>+ ${moneyFormatter.format(total)}</span>
      </div>${rows}`;
  }

  function showCardConfigEdit(show) {
    elements.cardConfigDisplay.classList.toggle("hidden", show);
    elements.cardConfigEdit.classList.toggle("hidden", !show);
    if (!show) return;

    const cfg = cardConfig || DEFAULT_CARD_CONFIG;
    elements.cardClosingInput.value = cfg.dia_fechamento;
    elements.cardDueInput.value = cfg.dia_vencimento;
    elements.cardInitialInput.value = Number(cfg.saldo_inicial) > 0
      ? Number(cfg.saldo_inicial).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : "";
    const parts = competenciaParts(cfg.saldo_inicial_competencia);
    elements.cardInitialMonthInput.value = parts.year && parts.month
      ? `${parts.year}-${String(parts.month).padStart(2, "0")}`
      : "";
  }

  async function saveCardConfig() {
    if (!supabaseClient || !currentSession) return;
    if (!navigator.onLine) {
      showToast("Sem internet: não é possível salvar a configuração agora.");
      return;
    }

    const closing = Number(elements.cardClosingInput.value);
    const due = Number(elements.cardDueInput.value);

    if (!Number.isInteger(closing) || closing < 1 || closing > 28) {
      showToast("Dia de fechamento inválido (use um número de 1 a 28).");
      return;
    }
    if (!Number.isInteger(due) || due < 1 || due > 28) {
      showToast("Dia de vencimento inválido (use um número de 1 a 28).");
      return;
    }

    const saldoParsed = parseMoney(elements.cardInitialInput.value);
    const saldoInicial = Number.isFinite(saldoParsed) && saldoParsed > 0 ? saldoParsed : 0;
    const monthValue = elements.cardInitialMonthInput.value;
    const saldoComp = saldoInicial > 0 && monthValue ? `${monthValue}-01` : null;

    setLoading(elements.saveCardConfigButton, true, "Salvando...", "Salvar");

    try {
      const { error } = await supabaseClient
        .from("configuracoes_cartao")
        .update({
          dia_fechamento: closing,
          dia_vencimento: due,
          saldo_inicial: saldoInicial,
          saldo_inicial_competencia: saldoComp,
          atualizado_em: new Date().toISOString()
        })
        .eq("id", true);

      if (error) throw error;

      cardConfig = {
        dia_fechamento: closing,
        dia_vencimento: due,
        saldo_inicial: saldoInicial,
        saldo_inicial_competencia: saldoComp
      };
      showCardConfigEdit(false);
      renderCard();
      updateFaturaField();
      showToast("Configuração do cartão salva.");
    } catch (error) {
      console.error("Erro ao salvar a configuração do cartão:", error);
      showToast(`Não foi possível salvar: ${error?.message || "erro desconhecido"}`);
    } finally {
      setLoading(elements.saveCardConfigButton, false, "Salvando...", "Salvar");
    }
  }

  function showPaymentForm(show) {
    elements.cardPaymentForm.classList.toggle("hidden", !show);
    elements.cardPaymentToggle.classList.toggle("hidden", show);
    if (!show) return;

    const cfg = cardConfig || DEFAULT_CARD_CONFIG;
    const { year, month } = competenciaParts(cardCompetencia);
    const dueDay = Math.min(28, Math.max(1, Number(cfg.dia_vencimento || 10)));

    elements.cardPaymentDate.value =
      `${year}-${String(month).padStart(2, "0")}-${String(dueDay).padStart(2, "0")}`;
    elements.cardPaymentValue.value = cardEmAberto > 0.005
      ? cardEmAberto.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : "";
    elements.cardPaymentObs.value = "";
    window.setTimeout(() => elements.cardPaymentValue.focus(), 0);
  }

  async function savePayment() {
    if (!supabaseClient || !currentSession) return;
    if (!navigator.onLine) {
      showToast("Sem internet: não é possível registrar o pagamento agora.");
      return;
    }

    const valor = parseMoney(elements.cardPaymentValue.value);
    if (!Number.isFinite(valor) || valor <= 0) {
      showToast("Informe um valor de pagamento válido.");
      return;
    }

    const [py, pm, pd] = String(elements.cardPaymentDate.value || "").split("-").map(Number);
    if (!py || !pm || !pd) {
      showToast("Informe a data do pagamento.");
      return;
    }
    const pagoEm = new Date(py, pm - 1, pd, 12, 0, 0);

    setLoading(elements.cardPaymentSave, true, "Salvando...", "Salvar pagamento");

    try {
      const { error } = await supabaseClient.from("pagamentos_cartao").insert({
        competencia: cardCompetencia,
        valor,
        pago_em: pagoEm.toISOString(),
        observacao: elements.cardPaymentObs.value.trim() || null
      });

      if (error) throw error;

      historyNeedsRefresh = true;
      await loadRecent();
      showPaymentForm(false);
      showToast("Pagamento da fatura registrado.");
    } catch (error) {
      console.error("Erro ao registrar pagamento da fatura:", error);
      showToast(`Não foi possível salvar: ${error?.message || "erro desconhecido"}`);
    } finally {
      setLoading(elements.cardPaymentSave, false, "Salvando...", "Salvar pagamento");
    }
  }

  function handleCardPaymentsClick(event) {
    const button = event.target.closest("[data-payment-id]");
    if (!button) return;
    void deletePayment(button.dataset.paymentId);
  }

  async function deletePayment(paymentId) {
    if (!navigator.onLine) {
      showToast("Sem internet: não é possível excluir agora.");
      return;
    }

    const confirmed = await askConfirmation("Excluir este pagamento da fatura?");
    if (!confirmed) return;

    try {
      const { error } = await supabaseClient.from("pagamentos_cartao").delete().eq("id", paymentId);
      if (error) throw error;

      cardPayments = cardPayments.filter((payment) => String(payment.id) !== String(paymentId));
      renderCard();
      showToast("Pagamento excluído.");
    } catch (error) {
      console.error("Erro ao excluir pagamento:", error);
      showToast(`Não foi possível excluir: ${error?.message || "erro desconhecido"}`);
    }
  }

  // ---- Foto da nota (capturar agora, completar depois) -------------------
  // ---- Contas fixas (v2.14) ------------------------------------------------
  // Cada conta tem um valor fixo de referência e a forma em que cai (PIX ou
  // crédito). Dar o check cria um lançamento normal em gastos, ligado à conta e
  // ao mês (conta_fixa_id + conta_fixa_mes): é essa ligação que mostra a conta
  // como paga, e excluir o lançamento volta a conta para "a pagar".
  const CONTAS_SELECT_BASE = "id,nome,valor,forma,orcamento,dia_vencimento,ativa,criado_em";
  const CONTAS_SELECT_AUTO = `${CONTAS_SELECT_BASE},automatico,automatico_desde`;
  const contasSelect = () => (contasAutoDisponivel ? CONTAS_SELECT_AUTO : CONTAS_SELECT_BASE);
  const CONTAS_BAIXA_SELECT =
    "id,user_id,valor,forma,ocorrido_em,competencia,observacao,conta_fixa_id,conta_fixa_mes";
  const CONTA_AUTO_OBS = "Conta fixa automática";
  const CONTAS_AUTO_SETUP_MESSAGE =
    "Para lançar sozinho, rode uma vez o arquivo atualizacao-banco-v2.15.sql no SQL Editor do Supabase.";
  const EXPENSE_SELECT_WITH_CONTA =
    "id,user_id,gasto,valor,forma,parcelas,orcamento,ocorrido_em,observacao,data_compra,competencia," +
    "grupo_parcelamento,parcela_num,parcela_total,foto_path,conta_fixa_id,conta_fixa_mes";
  const CONTAS_SETUP_MESSAGE =
    "Falta atualizar o banco para usar as contas fixas: rode uma vez o arquivo " +
    "atualizacao-banco-v2.14.sql no SQL Editor do Supabase e abra esta tela de novo.";

  function formaLabel(forma) {
    return forma === "NUBANK" ? "crédito (Nubank)" : forma;
  }

  function formatMoneyValue(value) {
    return Number(value).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // Tabela ou coluna ainda não criada: o SQL da v2.14 não foi rodado.
  function isContasSetupError(error) {
    const code = String(error?.code || "").toUpperCase();
    const message = String(error?.message || "").toLowerCase();
    return ["42P01", "42703", "PGRST204", "PGRST205"].includes(code) ||
      message.includes("schema cache") ||
      (message.includes("does not exist") && message.includes("conta"));
  }

  function contaBaixa(contaId, mes) {
    return contasBaixas.find(
      (baixa) => baixa.conta_fixa_id === contaId && sameCompetencia(baixa.conta_fixa_mes, mes)
    ) || null;
  }

  // Uma conta aparece a partir do mês em que foi cadastrada; meses com baixa sempre mostram a conta.
  function contasDoMes(mes) {
    return contasFixas
      .filter((conta) => {
        if (contaBaixa(conta.id, mes)) return true;
        if (conta.ativa === false) return false;
        return !competenciaIsAfter(competenciaMonthISO(conta.criado_em), mes);
      })
      .sort((a, b) => {
        const diaA = Number(a.dia_vencimento) || 99;
        const diaB = Number(b.dia_vencimento) || 99;
        return diaA - diaB || String(a.nome).localeCompare(String(b.nome), "pt-BR");
      });
  }

  // Contas no crédito seguem o ciclo do cartão, não o mês do calendário: o mês
  // da tela é o ciclo que abre nele, do dia seguinte ao fechamento até o
  // fechamento do mês seguinte. Com fechamento no dia 3, dezembro vai de 04/12
  // a 03/01, e tudo o que cai nele entra na fatura que vence em janeiro. Assim
  // a Netflix do dia 1 de dezembro fica no ciclo de novembro (a fatura que fechou
  // dia 3) e a de dezembro é a cobrança de 01/01.
  function cartaoCiclo(mes) {
    const cfg = cardConfig || DEFAULT_CARD_CONFIG;
    const closing = Number(cfg.dia_fechamento) || DEFAULT_CARD_CONFIG.dia_fechamento;
    const due = Number(cfg.dia_vencimento) || DEFAULT_CARD_CONFIG.dia_vencimento;
    const { year, month } = competenciaParts(mes);
    const noon = (y, m, d) => new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()), 12, 0, 0);
    const start = noon(year, month - 1, closing + 1);
    const end = noon(year, month, closing);
    const competencia = competenciaFromPurchase(start, closing, due);
    const parts = competenciaParts(competencia);
    return { start, end, closing, competencia, vencimento: noon(parts.year, parts.month - 1, due) };
  }

  // Dia em que a conta cai no cartão dentro do ciclo do mês (null sem dia definido).
  function contaCobrancaCartao(conta, mes) {
    const dia = Number(conta.dia_vencimento) || 0;
    if (!dia) return null;
    const { year, month } = competenciaParts(mes);
    const m = dia > cartaoCiclo(mes).closing ? month - 1 : month;
    return new Date(year, m, Math.min(dia, new Date(year, m + 1, 0).getDate()), 12, 0, 0);
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  // Dia em que a conta cai no mês da tela: no PIX, o vencimento daquele mês;
  // no crédito, o dia da cobrança dentro do ciclo.
  function contaDataNoMes(conta, mes) {
    if (conta.forma === "NUBANK") return contaCobrancaCartao(conta, mes);
    const dia = Number(conta.dia_vencimento) || 0;
    if (!dia) return null;
    const { year, month } = competenciaParts(mes);
    return new Date(year, month - 1, Math.min(dia, new Date(year, month, 0).getDate()), 12, 0, 0);
  }

  // "AAAA-MM-DD" do banco como data local (sem o fuso empurrar para o dia anterior).
  function parseDateOnly(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  }

  function dateOnlyISO(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-` +
      String(date.getDate()).padStart(2, "0");
  }

  // Conta automática: lança sozinha no dia, a partir da data em que o automático foi ligado
  // (ou do dia seguinte a um lançamento automático desfeito). Devolve o dia, ou null.
  function contaAutoNoMes(conta, mes) {
    if (!contasAutoDisponivel || !conta.automatico || conta.ativa === false) return null;
    if (!(Number(conta.valor) > 0)) return null;
    const desde = parseDateOnly(conta.automatico_desde);
    const quando = contaDataNoMes(conta, mes);
    if (!desde || !quando || quando < desde) return null;
    return quando;
  }

  function isBaixaAutomatica(baixa) {
    return String(baixa?.observacao || "").startsWith(CONTA_AUTO_OBS);
  }

  function isContasAutoColumnError(error) {
    return String(error?.message || "").toLowerCase().includes("automatico");
  }

  // Situação da conta no mês: paga, vence, vence hoje, venceu ou atrasada.
  // No crédito a cobrança é automática, então nunca fica "atrasada": só mostra
  // quando cai ou que já caiu e falta confirmar o valor.
  function contaStatus(conta, baixa, mes) {
    if (baixa) {
      const paidDate = new Date(baixa.ocorrido_em);
      const dateLabel = Number.isNaN(paidDate.getTime()) ? "" : ` ${dayMonthFormatter.format(paidDate)}`;
      const verbo = isBaixaAutomatica(baixa)
        ? "Lançado sozinho"
        : conta.forma === "NUBANK" ? "Lançado" : "Pago";
      return { text: `${verbo}${dateLabel} · ${getMemberLabel(baixa.user_id)}`, tone: "paid" };
    }

    // Automática e o dia ainda não chegou (no dia, o app lança ao abrir).
    const auto = contaAutoNoMes(conta, mes);
    if (auto && startOfDay(auto) >= startOfDay(new Date())) {
      return { text: `Lança sozinho ${dayMonthFormatter.format(auto)}`, tone: "auto" };
    }

    if (conta.forma === "NUBANK") {
      const cobranca = contaCobrancaCartao(conta, mes);
      if (!cobranca) return { text: "No cartão", tone: "" };
      const label = dayMonthFormatter.format(cobranca);
      const hoje = startOfDay(new Date()).getTime();
      const dia = startOfDay(cobranca).getTime();
      if (dia === hoje) return { text: "Cai hoje no cartão", tone: "today" };
      if (dia < hoje) return { text: `Caiu no cartão ${label} · confirme`, tone: "charged" };
      return { text: `Cai no cartão ${label}`, tone: "" };
    }

    const dia = Number(conta.dia_vencimento) || 0;
    const atual = competenciaMonthISO(new Date());
    if (competenciaIsAfter(atual, mes)) {
      return { text: dia ? `Atrasada · venceu dia ${dia}` : "Atrasada", tone: "late" };
    }
    if (!dia) return { text: "A pagar", tone: "" };
    if (sameCompetencia(mes, atual)) {
      const hoje = new Date().getDate();
      if (hoje > dia) return { text: `Venceu dia ${dia}`, tone: "late" };
      if (hoje === dia) return { text: "Vence hoje", tone: "today" };
    }
    return { text: `Vence dia ${dia}`, tone: "" };
  }

  function contaRowHtml(conta) {
    const baixa = contaBaixa(conta.id, contasMes);
    const busy = contasBusy.has(conta.id);
    const status = contaStatus(conta, baixa, contasMes);
    const id = escapeHtml(conta.id);
    const nome = escapeHtml(conta.nome);
    const valorFixo = Number(conta.valor || 0);
    const extraForma = !["PIX", "NUBANK"].includes(conta.forma) ? ` · ${escapeHtml(conta.forma)}` : "";
    const categoria = conta.orcamento && conta.orcamento !== "Custo Fixo"
      ? ` · ${escapeHtml(conta.orcamento)}`
      : "";

    const valueHtml = baixa
      ? `<span class="conta-value is-paid">${moneyFormatter.format(Number(baixa.valor || 0))}</span>`
      : `<button type="button" class="conta-value" data-conta-pay="${id}" ${busy ? "disabled" : ""}
           aria-label="Dar baixa em ${nome} com outro valor">
           <strong>${valorFixo > 0 ? moneyFormatter.format(valorFixo) : "Informar"}</strong>
           <small>${valorFixo > 0 ? "outro valor" : "valor"}</small>
         </button>`;

    return `
      <div class="conta-item${baixa ? " is-paid" : ""}${busy ? " is-busy" : ""}">
        <button type="button" class="conta-check" data-conta-check="${id}" aria-pressed="${baixa ? "true" : "false"}"
          ${busy ? "disabled" : ""}
          aria-label="${baixa ? `Desmarcar ${nome}` : `Marcar ${nome} como paga`}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg>
        </button>
        <div class="conta-main">
          <strong>${nome}</strong>
          <span class="conta-status ${status.tone}">${escapeHtml(status.text)}${extraForma}${categoria}</span>
        </div>
        ${valueHtml}
        <button type="button" class="conta-edit" data-conta-edit="${id}" aria-label="Editar ${nome}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
        </button>
      </div>`;
  }

  function renderContaGroup(list, meta, contas, emptyText) {
    if (!contasLoaded) {
      list.innerHTML = contasLoadError
        ? ""
        : '<p class="empty-state">Carregando contas...</p>';
      meta.textContent = "";
      return;
    }

    const pagas = contas.filter((conta) => contaBaixa(conta.id, contasMes));
    const falta = contas
      .filter((conta) => !contaBaixa(conta.id, contasMes))
      .reduce((sum, conta) => sum + Number(conta.valor || 0), 0);
    meta.textContent = contas.length
      ? `${pagas.length} de ${contas.length} pagas` + (falta > 0.004 ? ` · falta ${moneyFormatter.format(falta)}` : "")
      : "";
    list.innerHTML = contas.length
      ? contas.map(contaRowHtml).join("")
      : `<p class="empty-state">${emptyText}</p>`;
  }

  function renderContas() {
    if (!contasMes) contasMes = competenciaMonthISO(new Date());
    elements.contasPeriod.textContent = competenciaLabel(contasMes);

    let message = "";
    if (contasLoadError === "setup") {
      message = CONTAS_SETUP_MESSAGE;
    } else if (contasLoadError) {
      message = `Não foi possível carregar as contas fixas: ${contasLoadError}`;
    }
    elements.contasMessage.textContent = message;
    elements.contasMessage.classList.toggle("hidden", !message);
    elements.contasAddButton.disabled = contasLoadError === "setup";

    const contas = contasDoMes(contasMes);
    const pix = contas.filter((conta) => conta.forma !== "NUBANK");
    // Crédito na ordem em que cai no cartão dentro do ciclo (a do dia 1 vem por último).
    const credito = contas
      .filter((conta) => conta.forma === "NUBANK")
      .map((conta, index) => ({ conta, index, quando: contaCobrancaCartao(conta, contasMes)?.getTime() ?? Infinity }))
      .sort((a, b) => a.quando - b.quando || a.index - b.index)
      .map((item) => item.conta);

    const ciclo = cartaoCiclo(contasMes);
    elements.contasCreditoCiclo.textContent =
      `Ciclo de ${dayMonthFormatter.format(ciclo.start)} a ${dayMonthFormatter.format(ciclo.end)} · ` +
      `fatura que vence ${dayMonthFormatter.format(ciclo.vencimento)}.`;

    let previsto = 0;
    let pago = 0;
    let pagas = 0;
    contas.forEach((conta) => {
      const baixa = contaBaixa(conta.id, contasMes);
      if (baixa) {
        pagas += 1;
        pago += Number(baixa.valor || 0);
        previsto += Number(baixa.valor || 0);
      } else {
        previsto += Number(conta.valor || 0);
      }
    });
    const falta = Math.max(0, Math.round((previsto - pago) * 100) / 100);

    elements.contasTotal.textContent = moneyFormatter.format(previsto);
    elements.contasPaid.textContent = moneyFormatter.format(pago);
    elements.contasOpen.textContent = contas.length && falta < 0.005
      ? "Tudo pago ✓"
      : moneyFormatter.format(falta);
    elements.contasOpen.classList.toggle("pending", falta >= 0.005);
    elements.contasProgressLabel.textContent = contas.length
      ? `${pagas} de ${contas.length} ${contas.length === 1 ? "conta paga" : "contas pagas"}`
      : contasLoaded ? "Nenhuma conta neste mês" : "—";
    elements.contasProgressBar.style.width = contas.length
      ? `${Math.round((pagas / contas.length) * 100)}%`
      : "0%";

    renderContaGroup(
      elements.contasPixList,
      elements.contasPixMeta,
      pix,
      "Nenhuma conta no PIX. Cadastre em “+ Nova conta fixa”."
    );
    renderContaGroup(
      elements.contasCreditoList,
      elements.contasCreditoMeta,
      credito,
      "Nenhuma conta no crédito. Ex.: Netflix, Spotify, seguro no cartão."
    );
  }

  async function loadContasFixas() {
    if (!supabaseClient || !currentSession) return;
    if (contasLoadPromise) return contasLoadPromise;

    contasLoadPromise = (async () => {
      try {
        const fetchContas = () =>
          supabaseClient.from("contas_fixas").select(contasSelect()).order("nome", { ascending: true });
        let [contasResult, baixasResult] = await Promise.all([
          fetchContas(),
          supabaseClient.from("gastos").select(CONTAS_BAIXA_SELECT).not("conta_fixa_id", "is", null)
        ]);
        // Banco sem o SQL da v2.15: as contas funcionam, só sem o lançamento automático.
        if (contasResult.error && contasAutoDisponivel && isContasAutoColumnError(contasResult.error)) {
          contasAutoDisponivel = false;
          contasResult = await fetchContas();
        }
        if (contasResult.error) throw contasResult.error;
        if (baixasResult.error) throw baixasResult.error;

        contasFixas = contasResult.data || [];
        contasBaixas = baixasResult.data || [];
        contasLoaded = true;
        contasLoadError = "";
      } catch (error) {
        console.error("Erro ao carregar contas fixas:", error);
        if (isContasSetupError(error)) {
          contasLoadError = "setup";
        } else if (isNetworkError(error) || !navigator.onLine) {
          // Sem internet: continua mostrando o que já estava carregado.
          contasLoadError = contasLoaded ? "" : "sem internet.";
          if (contasLoaded) showToast("Sem internet: mostrando as contas da última atualização.");
        } else {
          contasLoadError = error?.message || "erro desconhecido.";
        }
      } finally {
        contasLoadPromise = null;
        renderContas();
        if (activeScreen === "card") renderCard();
        if (activeScreen === "dashboard") renderDashboard();
      }
      void lancarContasAutomaticas();
    })();

    return contasLoadPromise;
  }

  // Lança as contas automáticas cujo dia já chegou e que ainda não têm lançamento.
  // Roda no aparelho de quem abrir o app primeiro; o índice único do banco impede
  // que os dois lancem a mesma conta. O lançamento leva a data do vencimento.
  async function lancarContasAutomaticas() {
    if (contasAutoRunning || !contasAutoDisponivel || !contasLoaded || contasLoadError) return;
    // Espera os lançamentos e o ciclo do cartão (loadRecent) para não desencontrar as listas.
    if (historyNeedsRefresh || !cardConfig) return;
    if (!navigator.onLine || !supabaseClient || !currentSession?.user) return;

    contasAutoRunning = true;
    const lancadas = [];
    let conflito = false;
    try {
      const agora = new Date();
      const atual = competenciaMonthISO(agora);
      const limiteInicio = addMonthsISO(atual, -12);

      for (const conta of contasFixas) {
        const desde = parseDateOnly(conta.automatico_desde);
        if (!conta.automatico || !desde) continue;
        const criadaMes = competenciaMonthISO(conta.criado_em);
        // Começa um mês antes de "desde": no crédito, o ciclo do mês anterior termina no mês seguinte.
        let mes = addMonthsISO(competenciaMonthISO(desde), -1);
        if (competenciaIsAfter(limiteInicio, mes)) mes = limiteInicio;

        for (; !competenciaIsAfter(mes, atual); mes = addMonthsISO(mes, 1)) {
          if (competenciaIsAfter(criadaMes, mes) || contaBaixa(conta.id, mes)) continue;
          const quando = contaAutoNoMes(conta, mes);
          if (!quando || startOfDay(quando) > agora) continue;
          try {
            await inserirBaixa(conta, mes, Number(conta.valor), quando, true);
            lancadas.push(conta.nome);
          } catch (error) {
            if (error?.code === "23505") {
              conflito = true; // o outro aparelho lançou primeiro
              continue;
            }
            throw error;
          }
        }
      }
    } catch (error) {
      console.error("Erro ao lançar contas automáticas:", error);
    } finally {
      contasAutoRunning = false;
    }

    if (lancadas.length) {
      refreshExpenseViews();
      renderContas();
      const nomes = [...new Set(lancadas)];
      showToast(
        `Lançado sozinho: ${nomes.slice(0, 3).join(", ")}` +
        (nomes.length > 3 ? ` e mais ${nomes.length - 3}` : "") + "."
      );
    }
    if (conflito) void loadContasFixas();
  }

  // Cria o lançamento da conta no mês. Usado pelo check, pelo "outro valor" e pelo automático.
  async function inserirBaixa(conta, mes, valor, occurredAt, automatico = false) {
    const isNubank = conta.forma === "NUBANK";
    const cfg = cardConfig || DEFAULT_CARD_CONFIG;
    const competencia = isNubank
      ? competenciaFromPurchase(occurredAt, cfg.dia_fechamento, cfg.dia_vencimento)
      : mes;
    const mesLabel = competenciaLabel(mes).toLowerCase();

    const payload = {
      gasto: conta.nome,
      valor,
      forma: conta.forma,
      parcelas: isNubank ? 1 : 0,
      orcamento: ALLOWED_BUDGET_CATEGORIES.has(conta.orcamento) ? conta.orcamento : "Custo Fixo",
      ocorrido_em: occurredAt.toISOString(),
      data_compra: occurredAt.toISOString(),
      competencia,
      parcela_num: 1,
      parcela_total: 1,
      observacao: automatico ? `${CONTA_AUTO_OBS} de ${mesLabel}` : `Conta fixa de ${mesLabel}`,
      foto_path: null,
      client_id: randomUuid(),
      conta_fixa_id: conta.id,
      conta_fixa_mes: mes
    };

    const { data, error } = await supabaseClient
      .from("gastos")
      .insert(payload)
      .select(EXPENSE_SELECT_WITH_CONTA)
      .single();
    if (error) throw error;

    contasBaixas.push(data);
    if (!historyNeedsRefresh) {
      allExpenses = [{ ...data, competencia: data.competencia || competencia }, ...allExpenses];
    }
    return data;
  }

  // Desfazer um lançamento automático empurra o "desde" para o dia seguinte,
  // senão o app lançaria a conta de novo na próxima abertura.
  async function pularAutomatico(conta, mes) {
    const quando = contaAutoNoMes(conta, mes);
    if (!quando) return;
    const proximo = new Date(quando.getFullYear(), quando.getMonth(), quando.getDate() + 1);
    const novoDesde = dateOnlyISO(proximo);
    const { error } = await supabaseClient
      .from("contas_fixas")
      .update({ automatico_desde: novoDesde, atualizado_em: new Date().toISOString() })
      .eq("id", conta.id);
    if (error) {
      console.error("Erro ao atualizar o automático:", error);
      showToast(`Atenção: ${conta.nome} pode ser lançada de novo (${error.message}).`);
      return;
    }
    conta.automatico_desde = novoDesde;
  }

  // Um lançamento criado ou excluído pelas contas fixas atualiza as outras telas sem recarregar tudo.
  function refreshExpenseViews() {
    populateHistoryFilters();
    applyHistoryFilters();
    populateDashboardFilters();
    renderDashboard();
    populateReportFilters();
    renderReport();
    renderCard();
  }

  // Data do lançamento: agora, no mês atual; nos outros meses, o dia do vencimento daquele mês.
  // No crédito a data fica sempre dentro do ciclo, para cair na fatura certa:
  // o dia da cobrança se já passou, senão agora (ou o início do ciclo, se ainda não abriu).
  function contaPaymentDate(conta, mes) {
    const now = new Date();
    if (conta.forma === "NUBANK") {
      const { start, end } = cartaoCiclo(mes);
      const cobranca = contaCobrancaCartao(conta, mes);
      if (cobranca && cobranca <= now) return cobranca;
      if (now < start) return cobranca || start;
      if (now > end) return end;
      return now;
    }
    if (sameCompetencia(mes, competenciaMonthISO(now))) return now;
    const { year, month } = competenciaParts(mes);
    const lastDay = new Date(year, month, 0).getDate();
    const day = Math.min(Number(conta.dia_vencimento) || 1, lastDay);
    return new Date(year, month - 1, day, 12, 0, 0);
  }

  async function pagarConta(conta, valor, atualizarFixo = false) {
    if (!navigator.onLine) {
      showToast("Sem internet: dê baixa quando a conexão voltar.");
      return false;
    }
    if (!supabaseClient || !currentSession?.user) {
      showToast("Conectando... tente de novo em instantes.");
      return false;
    }
    if (contasBusy.has(conta.id)) return false;

    const mes = contasMes;
    contasBusy.add(conta.id);
    renderContas();

    try {
      await inserirBaixa(conta, mes, valor, contaPaymentDate(conta, mes));
      if (!historyNeedsRefresh) refreshExpenseViews();

      if (atualizarFixo && Math.abs(valor - Number(conta.valor || 0)) > 0.004) {
        const { error: updateError } = await supabaseClient
          .from("contas_fixas")
          .update({ valor, atualizado_em: new Date().toISOString() })
          .eq("id", conta.id);
        if (updateError) {
          showToast(`Baixa feita, mas o valor fixo não mudou: ${updateError.message}`);
          return true;
        }
        conta.valor = valor;
      }

      showToast(`${conta.nome}: ${moneyFormatter.format(valor)} no ${formaLabel(conta.forma)}. Lançado!`);
      return true;
    } catch (error) {
      console.error("Erro ao dar baixa na conta fixa:", error);
      if (error?.code === "23505") {
        showToast("Essa conta já tinha baixa neste mês.");
        void loadContasFixas();
        return true;
      }
      if (isContasSetupError(error)) {
        contasLoadError = "setup";
        showToast("Falta rodar o SQL da versão 2.14 no Supabase.");
        return false;
      }
      showToast(`Não foi possível dar baixa: ${error?.message || "erro desconhecido"}`);
      return false;
    } finally {
      contasBusy.delete(conta.id);
      renderContas();
    }
  }

  async function desfazerBaixa(conta, baixa) {
    if (!navigator.onLine) {
      showToast("Sem internet: não é possível desmarcar agora.");
      return;
    }

    const automatica = Boolean(contaAutoNoMes(conta, baixa.conta_fixa_mes));
    const confirmed = await askConfirmation(
      `Desmarcar "${conta.nome}" de ${competenciaLabel(baixa.conta_fixa_mes).toLowerCase()}? ` +
      `O lançamento de ${moneyFormatter.format(Number(baixa.valor || 0))} será excluído.` +
      (automatica ? " Como ela é automática, não vai ser lançada de novo neste mês." : "")
    );
    if (!confirmed) return;

    contasBusy.add(conta.id);
    renderContas();
    try {
      const { error } = await supabaseClient.from("gastos").delete().eq("id", baixa.id);
      if (error) throw error;
      if (automatica) await pularAutomatico(conta, baixa.conta_fixa_mes);

      contasBaixas = contasBaixas.filter((item) => item.id !== baixa.id);
      if (allExpenses.some((expense) => expense.id === baixa.id)) {
        allExpenses = allExpenses.filter((expense) => expense.id !== baixa.id);
        if (editingExpenseId === baixa.id) exitEditMode();
        refreshExpenseViews();
      }
      showToast(`${conta.nome} voltou para "a pagar".`);
    } catch (error) {
      console.error("Erro ao desfazer baixa:", error);
      showToast(`Não foi possível desmarcar: ${error?.message || "erro desconhecido"}`);
    } finally {
      contasBusy.delete(conta.id);
      renderContas();
    }
  }

  function handleContasListClick(event) {
    const checkButton = event.target.closest("[data-conta-check]");
    const payButton = event.target.closest("[data-conta-pay]");
    const editButton = event.target.closest("[data-conta-edit]");
    const id = checkButton?.dataset.contaCheck || payButton?.dataset.contaPay || editButton?.dataset.contaEdit;
    if (!id) return;

    const conta = contasFixas.find((item) => String(item.id) === id);
    if (!conta) return;

    if (editButton) {
      showContaForm(conta);
      return;
    }

    if (payButton) {
      openContaPay(conta);
      return;
    }

    // Check: só marca como paga com o valor fixo (ou desmarca, se já estava paga).
    const baixa = contaBaixa(conta.id, contasMes);
    if (baixa) {
      void desfazerBaixa(conta, baixa);
    } else if (Number(conta.valor || 0) > 0) {
      void pagarConta(conta, Number(conta.valor));
    } else {
      openContaPay(conta);
    }
  }

  function openContaPay(conta) {
    payingContaId = conta.id;
    const valorFixo = Number(conta.valor || 0);
    elements.contaPayMonth.textContent = competenciaLabel(contasMes).toUpperCase();
    elements.contaPayTitle.textContent = conta.nome;
    elements.contaPayInfo.textContent =
      `Cai no ${formaLabel(conta.forma)} · ${conta.orcamento || "Custo Fixo"}` +
      (valorFixo > 0 ? ` · valor fixo ${moneyFormatter.format(valorFixo)}` : "");
    elements.contaPayValue.value = valorFixo > 0 ? formatMoneyValue(valorFixo) : "";
    elements.contaPayUpdate.checked = false;
    setMessage(elements.contaPayMessage);
    elements.contaPayOverlay.classList.remove("hidden");
    window.setTimeout(() => {
      elements.contaPayValue.focus();
      elements.contaPayValue.select();
    }, 0);
  }

  function closeContaPay() {
    payingContaId = null;
    elements.contaPayOverlay.classList.add("hidden");
  }

  async function handleContaPaySubmit(event) {
    event.preventDefault();
    const conta = contasFixas.find((item) => item.id === payingContaId);
    if (!conta) {
      closeContaPay();
      return;
    }

    const valor = parseMoney(elements.contaPayValue.value);
    if (!Number.isFinite(valor) || valor <= 0) {
      setMessage(elements.contaPayMessage, "Informe um valor maior que zero.", "error");
      elements.contaPayValue.focus();
      return;
    }

    setLoading(elements.contaPaySave, true, "Salvando...", "Marcar como paga");
    const ok = await pagarConta(conta, valor, elements.contaPayUpdate.checked);
    setLoading(elements.contaPaySave, false, "Salvando...", "Marcar como paga");
    if (ok) closeContaPay();
  }

  function showContaForm(conta = null) {
    editingContaId = conta?.id || null;
    elements.contaFormTitle.textContent = conta ? "Editar conta fixa" : "Nova conta fixa";
    elements.contaNome.value = conta?.nome || "";
    elements.contaValor.value = conta && Number(conta.valor) > 0 ? formatMoneyValue(conta.valor) : "";
    elements.contaForma.value = conta?.forma || "PIX";
    elements.contaDia.value = conta?.dia_vencimento || "";
    elements.contaOrcamento.value = conta?.orcamento || "Custo Fixo";
    elements.contaAuto.checked = Boolean(contasAutoDisponivel && conta?.automatico);
    elements.contaAuto.disabled = !contasAutoDisponivel;
    elements.contaAutoHint.textContent = contasAutoDisponivel
      ? "No dia do vencimento o app cria o lançamento com o valor fixo. Se o valor mudar, edite o lançamento depois."
      : CONTAS_AUTO_SETUP_MESSAGE;
    elements.contaAutoHint.classList.toggle("hidden", contasAutoDisponivel && !elements.contaAuto.checked);
    elements.contaDeleteButton.classList.toggle("hidden", !conta);
    elements.contaSaveButton.textContent = conta ? "Salvar alterações" : "Salvar";
    setMessage(elements.contaFormMessage);
    elements.contaForm.classList.remove("hidden");
    elements.contasAddButton.classList.add("hidden");
    elements.contaForm.scrollIntoView({ block: "nearest", behavior: "smooth" });
    window.setTimeout(() => elements.contaNome.focus({ preventScroll: true }), 0);
  }

  function hideContaForm() {
    editingContaId = null;
    elements.contaForm.classList.add("hidden");
    elements.contasAddButton.classList.remove("hidden");
    setMessage(elements.contaFormMessage);
  }

  async function saveConta(event) {
    event.preventDefault();
    setMessage(elements.contaFormMessage);

    const nome = elements.contaNome.value.trim();
    const valorTexto = elements.contaValor.value.trim();
    const valor = valorTexto ? parseMoney(valorTexto) : 0;
    const forma = elements.contaForma.value;
    const diaTexto = String(elements.contaDia.value || "").trim();
    const dia = diaTexto ? Number(diaTexto) : null;
    const orcamento = elements.contaOrcamento.value;

    if (!nome) {
      setMessage(elements.contaFormMessage, "Informe o nome da conta.", "error");
      elements.contaNome.focus();
      return;
    }
    if (!Number.isFinite(valor) || valor < 0) {
      setMessage(elements.contaFormMessage, "Informe um valor válido (ou deixe em branco se varia muito).", "error");
      elements.contaValor.focus();
      return;
    }
    if (!ALLOWED_PAYMENT_METHODS.has(forma)) {
      setMessage(elements.contaFormMessage, "Escolha onde a conta cai.", "error");
      return;
    }
    if (dia !== null && (!Number.isInteger(dia) || dia < 1 || dia > 31)) {
      setMessage(elements.contaFormMessage, "O dia do vencimento vai de 1 a 31.", "error");
      elements.contaDia.focus();
      return;
    }
    if (!ALLOWED_BUDGET_CATEGORIES.has(orcamento)) {
      setMessage(elements.contaFormMessage, "Escolha uma categoria.", "error");
      return;
    }
    const automatico = contasAutoDisponivel && elements.contaAuto.checked;
    if (automatico && !dia) {
      setMessage(elements.contaFormMessage, "Para lançar sozinho, informe o dia do vencimento.", "error");
      elements.contaDia.focus();
      return;
    }
    if (automatico && !(valor > 0)) {
      setMessage(elements.contaFormMessage, "Para lançar sozinho, informe o valor fixo.", "error");
      elements.contaValor.focus();
      return;
    }
    if (!navigator.onLine || !supabaseClient || !currentSession?.user) {
      setMessage(elements.contaFormMessage, "Sem conexão: tente de novo quando a internet voltar.", "error");
      return;
    }

    const editingId = editingContaId;
    const anterior = editingId ? contasFixas.find((conta) => conta.id === editingId) : null;
    const payload = {
      nome,
      valor,
      forma,
      orcamento,
      dia_vencimento: dia,
      atualizado_em: new Date().toISOString()
    };
    if (contasAutoDisponivel) {
      payload.automatico = automatico;
      // Liga a partir de hoje: não lança meses ou dias que já passaram (podem ter sido pagos à mão).
      payload.automatico_desde = automatico
        ? (anterior?.automatico && anterior.automatico_desde) || dateOnlyISO(new Date())
        : null;
    }
    const label = editingId ? "Salvar alterações" : "Salvar";
    setLoading(elements.contaSaveButton, true, "Salvando...", label);

    try {
      const query = editingId
        ? supabaseClient.from("contas_fixas").update(payload).eq("id", editingId)
        : supabaseClient.from("contas_fixas").insert(payload);
      const { data, error } = await query.select(contasSelect()).single();
      if (error) throw error;

      contasFixas = editingId
        ? contasFixas.map((conta) => (conta.id === editingId ? data : conta))
        : [...contasFixas, data];
      contasLoaded = true;
      hideContaForm();
      renderContas();
      if (activeScreen === "card") renderCard();
      showToast(editingId ? "Conta atualizada." : `${nome} cadastrada.`);
      void lancarContasAutomaticas();
    } catch (error) {
      console.error("Erro ao salvar conta fixa:", error);
      setMessage(
        elements.contaFormMessage,
        isContasSetupError(error)
          ? CONTAS_SETUP_MESSAGE
          : `Não foi possível salvar. ${error?.message || "Erro desconhecido."}`,
        "error"
      );
    } finally {
      setLoading(elements.contaSaveButton, false, "Salvando...", label);
    }
  }

  async function deleteConta() {
    const conta = contasFixas.find((item) => item.id === editingContaId);
    if (!conta) return;
    if (!navigator.onLine) {
      setMessage(elements.contaFormMessage, "Sem internet: não é possível excluir agora.", "error");
      return;
    }

    const confirmed = await askConfirmation(
      `Excluir a conta fixa "${conta.nome}"? Ela some da lista, mas os lançamentos já feitos continuam em Lançamentos.`
    );
    if (!confirmed) return;

    try {
      const { error } = await supabaseClient.from("contas_fixas").delete().eq("id", conta.id);
      if (error) throw error;

      contasFixas = contasFixas.filter((item) => item.id !== conta.id);
      contasBaixas = contasBaixas.filter((baixa) => baixa.conta_fixa_id !== conta.id);
      hideContaForm();
      renderContas();
      showToast("Conta fixa excluída.");
    } catch (error) {
      console.error("Erro ao excluir conta fixa:", error);
      setMessage(elements.contaFormMessage, `Não foi possível excluir. ${error?.message || ""}`, "error");
    }
  }

  async function compressImage(file, maxDim = 1400, quality = 0.72) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      bitmap = await createImageBitmap(file);
    }

    const largest = Math.max(bitmap.width, bitmap.height) || 1;
    const scale = Math.min(1, maxDim / largest);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const blob = await new Promise((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/jpeg", quality);
    });
    if (!blob) throw new Error("Não foi possível processar a imagem.");
    return blob;
  }

  // A foto é guardada primeiro no aparelho (IndexedDB) e só depois enviada.
  // Assim o toque em "Tirar foto" nunca espera a rede, funciona offline e a
  // imagem não se perde se o iPhone fechar o app logo depois.
  function openPhotoDb() {
    if (!photoDbPromise) {
      photoDbPromise = new Promise((resolve, reject) => {
        if (!window.indexedDB) {
          reject(new Error("IndexedDB indisponível."));
          return;
        }
        const request = window.indexedDB.open(PHOTO_DB_NAME, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(PHOTO_STORE)) {
            db.createObjectStore(PHOTO_STORE, { keyPath: "id" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }).catch((error) => {
        photoDbPromise = null;
        throw error;
      });
    }
    return photoDbPromise;
  }

  async function withPhotoStore(mode, action) {
    const db = await openPhotoDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PHOTO_STORE, mode);
      const request = action(transaction.objectStore(PHOTO_STORE));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  async function refreshLocalPhotoNotes() {
    let stored = [];
    try {
      stored = (await withPhotoStore("readonly", (store) => store.getAll())) || [];
    } catch (error) {
      console.warn("Não foi possível ler as fotos guardadas no aparelho:", error);
    }

    const ids = new Set(stored.map((item) => item.id));
    localPhotoNotes = [...stored, ...memoryPhotoNotes.filter((item) => !ids.has(item.id))]
      .sort((a, b) => String(b.capturado_em).localeCompare(String(a.capturado_em)));

    for (const [id, url] of localThumbUrls) {
      if (!localPhotoNotes.some((item) => item.id === id)) {
        URL.revokeObjectURL(url);
        localThumbUrls.delete(id);
      }
    }
    return localPhotoNotes;
  }

  async function removeLocalPhoto(id) {
    memoryPhotoNotes = memoryPhotoNotes.filter((item) => item.id !== id);
    try {
      await withPhotoStore("readwrite", (store) => store.delete(id));
    } catch (error) {
      console.warn("Não foi possível apagar a foto guardada no aparelho:", error);
    }
    await refreshLocalPhotoNotes();
  }

  function localThumbUrl(item) {
    if (!localThumbUrls.has(item.id)) {
      localThumbUrls.set(item.id, URL.createObjectURL(new Blob([item.data], { type: item.type })));
    }
    return localThumbUrls.get(item.id);
  }

  function storedSessionUser() {
    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index) || "";
        if (!/^sb-.+-auth-token$/.test(key)) continue;
        const parsed = JSON.parse(localStorage.getItem(key) || "null");
        const user = parsed?.user || parsed?.currentSession?.user;
        if (user?.id) return user;
      }
    } catch {
      // Sessão salva ilegível: trata como ausente.
    }
    return null;
  }

  function isNetworkError(error) {
    if (!navigator.onLine) return true;
    if (error?.name === "AuthRetryableFetchError") return true;
    return /failed to fetch|load failed|network|fetch/i.test(String(error?.message || ""));
  }

  function pendingNotasCount() {
    return photoNotes.length + localPhotoNotes.length;
  }

  function updateNotasBadge() {
    const count = pendingNotasCount();
    if (elements.notasPendingCount) elements.notasPendingCount.textContent = String(count);

    const label = elements.openNotasButton?.querySelector(".notas-btn-label");
    if (label) {
      label.textContent = count > 0
        ? `${count} nota${count > 1 ? "s" : ""} pra completar`
        : "Notas pra completar";
    }

    if (elements.menuNotasCount) {
      elements.menuNotasCount.textContent = String(count);
      elements.menuNotasCount.hidden = count === 0;
    }
    if (elements.sidebarNotasCount) {
      elements.sidebarNotasCount.textContent = String(count);
      elements.sidebarNotasCount.hidden = count === 0;
    }
    elements.menuButtons.forEach((button) => {
      button.classList.toggle("has-pending", count > 0);
    });
  }

  function notaCardHtml({ id, when, thumb, fotoPath, localId, status, statusPending }) {
    const whenDate = new Date(when);
    const whenLabel = Number.isNaN(whenDate.getTime()) ? "—" : dateFormatter.format(whenDate);
    const thumbAttrs = localId
      ? `data-local-foto="${escapeHtml(localId)}"`
      : `data-nota-foto="${escapeHtml(fotoPath)}"`;
    const idAttr = localId
      ? `data-local-id="${escapeHtml(localId)}"`
      : `data-nota-id="${escapeHtml(id)}"`;
    return `
      <article class="nota-card">
        <button type="button" class="nota-thumb" ${thumbAttrs}>
          ${thumb ? `<img src="${escapeHtml(thumb)}" alt="Foto da nota" loading="lazy">` : "<span>sem prévia</span>"}
        </button>
        <div class="nota-body">
          <span class="nota-when">Foto de ${escapeHtml(whenLabel)}</span>
          ${status ? `<span class="nota-status${statusPending ? " is-pending" : ""}">${escapeHtml(status)}</span>` : ""}
          <div class="nota-actions">
            <button type="button" class="primary-button nota-complete" ${idAttr}>Completar</button>
            <button type="button" class="text-button nota-discard" ${idAttr}>Descartar</button>
          </div>
        </div>
      </article>`;
  }

  async function renderNotas() {
    updateNotasBadge();

    if (!pendingNotasCount()) {
      elements.notasList.innerHTML =
        '<p class="empty-state">Nenhuma nota pendente. Use “Tirar foto da nota” na tela de novo gasto.</p>';
      return;
    }

    elements.notasList.setAttribute("aria-busy", "true");

    let signed = [];
    if (photoNotes.length && supabaseClient && currentSession && navigator.onLine) {
      try {
        const result = await supabaseClient.storage
          .from(NOTAS_BUCKET)
          .createSignedUrls(photoNotes.map((note) => note.foto_path), 3600);
        signed = result.data || [];
      } catch (error) {
        console.warn("Não foi possível assinar as fotos das notas:", error);
      }
    }

    const localCards = localPhotoNotes.map((item) => notaCardHtml({
      when: item.capturado_em,
      thumb: localThumbUrl(item),
      localId: item.id,
      status: navigator.onLine ? "Guardada no aparelho · aguardando envio" : "Guardada no aparelho · envia quando houver internet",
      statusPending: true
    }));
    const remoteCards = photoNotes.map((note, index) => notaCardHtml({
      id: note.id,
      when: note.capturado_em,
      thumb: signed[index] && signed[index].signedUrl,
      fotoPath: note.foto_path
    }));

    elements.notasList.innerHTML = [...localCards, ...remoteCards].join("");
    elements.notasList.removeAttribute("aria-busy");
  }

  function flashCaptureSaved() {
    const button = elements.scanNotaButton;
    button.classList.add("is-saved");
    button.textContent = "✓ Foto guardada — tirar outra";
    elements.captureShortcuts.forEach((shortcut) => shortcut.classList.add("is-saved"));
    window.clearTimeout(capturedFlashTimer);
    capturedFlashTimer = window.setTimeout(() => {
      button.classList.remove("is-saved");
      elements.captureShortcuts.forEach((shortcut) => shortcut.classList.remove("is-saved"));
      button.textContent = SCAN_BUTTON_LABEL;
    }, 2500);
  }

  async function handleNotaCapture() {
    const input = elements.notaFileInput;
    const file = input.files && input.files[0];
    if (!file) return;

    const record = {
      id: randomUuid(),
      ownerUserId: currentSession?.user?.id || storedSessionUser()?.id || null,
      capturado_em: new Date().toISOString(),
      type: file.type || "image/jpeg",
      data: null
    };

    try {
      // ArrayBuffer em vez do File: mais seguro no IndexedDB do Safari.
      record.data = await file.arrayBuffer();
    } catch (error) {
      console.error("Erro ao ler a foto:", error);
      showToast("Não foi possível ler a foto. Tente de novo.");
      return;
    } finally {
      input.value = "";
    }

    let savedOnDevice = true;
    try {
      await withPhotoStore("readwrite", (store) => store.put(record));
    } catch (error) {
      console.warn("Foto mantida só na memória (IndexedDB indisponível):", error);
      memoryPhotoNotes.push(record);
      savedOnDevice = false;
    }

    await refreshLocalPhotoNotes();
    updateNotasBadge();
    if (activeScreen === "notas") void renderNotas();
    flashCaptureSaved();
    showToast(savedOnDevice
      ? "Foto guardada! Complete os dados depois em “Notas pra completar”."
      : "Foto guardada. Mantenha o app aberto até ela ser enviada.");

    void syncPendingPhotos();
  }

  async function uploadLocalPhoto(item, userId) {
    const original = new Blob([item.data], { type: item.type });
    let blob = original;
    let contentType = item.type;
    try {
      blob = await compressImage(original);
      contentType = "image/jpeg";
    } catch (error) {
      console.warn("Compressão falhou; enviando a foto original:", error);
    }

    // Caminho e id derivados do id local: repetir o envio é seguro.
    const extension = PHOTO_MIME_EXTENSIONS[contentType] || "jpg";
    const path = `${userId}/${item.id}.${extension}`;

    const upload = await supabaseClient.storage
      .from(NOTAS_BUCKET)
      .upload(path, blob, { contentType, upsert: false });
    if (upload.error) {
      const duplicate = String(upload.error.statusCode) === "409" ||
        /already exists|duplicate/i.test(String(upload.error.message || ""));
      if (!duplicate) throw upload.error;
    }

    const columns = "id,user_id,foto_path,capturado_em,observacao";
    const inserted = await supabaseClient
      .from("registros_foto")
      .insert({ id: item.id, foto_path: path, capturado_em: item.capturado_em })
      .select(columns)
      .single();
    if (!inserted.error) return inserted.data;
    if (inserted.error.code !== "23505") throw inserted.error;

    const existing = await supabaseClient.from("registros_foto").select(columns).eq("id", item.id).single();
    if (existing.error) throw existing.error;
    return existing.data;
  }

  async function runPhotoSync() {
    if (!navigator.onLine || !supabaseClient || !currentSession?.user?.id) return 0;

    const userId = currentSession.user.id;
    const pending = await refreshLocalPhotoNotes();
    let sent = 0;

    for (const item of pending) {
      if (item.ownerUserId && item.ownerUserId !== userId) continue;
      try {
        const note = await uploadLocalPhoto(item, userId);
        photoNotes = [note, ...photoNotes.filter((existing) => String(existing.id) !== String(note.id))]
          .sort((a, b) => String(b.capturado_em).localeCompare(String(a.capturado_em)));
        await removeLocalPhoto(item.id);
        sent += 1;
      } catch (error) {
        console.warn("Foto da nota não enviada; nova tentativa mais tarde:", error);
        if (!navigator.onLine) break;
      }
    }

    if (sent > 0) {
      updateNotasBadge();
      if (activeScreen === "notas") void renderNotas();
    }
    return sent;
  }

  async function syncPendingPhotos() {
    while (photoSyncPromise) {
      await photoSyncPromise;
    }
    photoSyncPromise = runPhotoSync().finally(() => {
      photoSyncPromise = null;
    });
    return photoSyncPromise;
  }

  async function loadPhotoNotes() {
    if (!supabaseClient || !currentSession) return;
    try {
      const { data, error } = await supabaseClient
        .from("registros_foto")
        .select("id,user_id,foto_path,capturado_em,observacao")
        .order("capturado_em", { ascending: false });
      if (error) throw error;
      photoNotes = data || [];
      updateNotasBadge();
      if (activeScreen === "notas") void renderNotas();
    } catch (error) {
      console.warn("Não foi possível carregar as notas pra completar:", error);
    }
  }

  async function startCompletingNota(noteId) {
    const note = photoNotes.find((item) => String(item.id) === String(noteId));
    if (!note) return;

    exitEditMode();
    resetExpenseForm();
    completingNota = note;

    const when = new Date(note.capturado_em);
    elements.agora.checked = false;
    elements.dateInput.value = Number.isNaN(when.getTime())
      ? toLocalDateTimeValue()
      : toLocalDateTimeValue(when);
    toggleDateField();
    updateFaturaField();

    elements.captureRow.classList.add("hidden");
    elements.notaBanner.classList.remove("hidden");
    elements.notaBannerImg.src = "";
    try {
      const { data, error } = await supabaseClient.storage
        .from(NOTAS_BUCKET)
        .createSignedUrl(note.foto_path, 3600);
      if (!error) elements.notaBannerImg.src = data.signedUrl;
    } catch (error) {
      console.warn("Não foi possível carregar a prévia da nota:", error);
    }

    setMessage(elements.expenseMessage, "Confira a foto e preencha os dados do gasto.", "");
    showAppScreen("entry");
    window.setTimeout(() => elements.gasto.focus({ preventScroll: true }), 0);
  }

  async function startCompletingLocalNota(localId) {
    if (!navigator.onLine || !currentSession?.user) {
      showToast("Sem internet: a foto está guardada no aparelho. Complete quando a conexão voltar.");
      return;
    }

    showToast("Enviando a foto…");
    await syncPendingPhotos();

    // O registro remoto usa o mesmo id da foto local.
    if (photoNotes.some((item) => String(item.id) === String(localId))) {
      await startCompletingNota(localId);
    } else {
      showToast("Ainda não foi possível enviar a foto. Tente de novo em instantes.");
    }
  }

  function cancelCompletingNota() {
    completingNota = null;
    resetExpenseForm();
    showAppScreen("notas");
  }

  async function consumePhotoNote(note) {
    if (!note) return;
    try {
      await supabaseClient.from("registros_foto").delete().eq("id", note.id);
    } catch (error) {
      console.warn("Não foi possível remover o registro de foto:", error);
    }
    photoNotes = photoNotes.filter((item) => String(item.id) !== String(note.id));
    completingNota = null;
    updateNotasBadge();
    void renderNotas();
  }

  async function discardLocalNota(localId) {
    const confirmed = await askConfirmation("Descartar esta foto de nota? A imagem será apagada.");
    if (!confirmed) return;

    await removeLocalPhoto(localId);
    updateNotasBadge();
    void renderNotas();
    showToast("Nota descartada.");
  }

  async function discardNota(noteId) {
    const note = photoNotes.find((item) => String(item.id) === String(noteId));
    if (!note) return;

    if (!navigator.onLine) {
      showToast("Sem internet: descarte a nota quando a conexão voltar.");
      return;
    }

    const confirmed = await askConfirmation("Descartar esta foto de nota? A imagem será apagada.");
    if (!confirmed) return;

    try {
      const { error } = await supabaseClient.from("registros_foto").delete().eq("id", note.id);
      if (error) throw error;
      await supabaseClient.storage.from(NOTAS_BUCKET).remove([note.foto_path]).catch(() => {});

      photoNotes = photoNotes.filter((item) => String(item.id) !== String(note.id));
      if (completingNota && String(completingNota.id) === String(note.id)) {
        completingNota = null;
        resetExpenseForm();
      }
      updateNotasBadge();
      renderNotas();
      showToast("Nota descartada.");
    } catch (error) {
      console.error("Erro ao descartar a nota:", error);
      showToast(`Não foi possível descartar: ${error?.message || "erro desconhecido"}`);
    }
  }

  function handleNotasListClick(event) {
    const button = event.target.closest("button");
    if (!button) return;

    const localId = button.dataset.localId;
    if (button.classList.contains("nota-complete")) {
      if (localId) void startCompletingLocalNota(localId);
      else void startCompletingNota(button.dataset.notaId);
    } else if (button.classList.contains("nota-discard")) {
      if (localId) void discardLocalNota(localId);
      else void discardNota(button.dataset.notaId);
    } else if (button.classList.contains("nota-thumb")) {
      if (button.dataset.localFoto) {
        const item = localPhotoNotes.find((note) => note.id === button.dataset.localFoto);
        if (item) {
          elements.photoOverlayImg.src = localThumbUrl(item);
          elements.photoOverlay.classList.remove("hidden");
        }
      } else {
        void openFotoOverlay(button.dataset.notaFoto);
      }
    }
  }

  async function openFotoOverlay(path) {
    if (!path || !supabaseClient) return;
    try {
      const { data, error } = await supabaseClient.storage
        .from(NOTAS_BUCKET)
        .createSignedUrl(path, 3600);
      if (error) throw error;
      elements.photoOverlayImg.src = data.signedUrl;
      elements.photoOverlay.classList.remove("hidden");
    } catch (error) {
      console.error("Erro ao abrir a foto:", error);
      showToast(`Não foi possível abrir a foto: ${error?.message || "erro desconhecido"}`);
    }
  }

  function closeFotoOverlay() {
    elements.photoOverlay.classList.add("hidden");
    elements.photoOverlayImg.src = "";
  }

  async function fetchAllExpenses() {
    const pageSize = 1000;
    const items = [];
    let start = 0;

    while (true) {
      const { data, error } = await supabaseClient
        .from("gastos")
        .select("id,user_id,gasto,valor,forma,parcelas,orcamento,ocorrido_em,observacao,data_compra,competencia,grupo_parcelamento,parcela_num,parcela_total,foto_path")
        .order("ocorrido_em", { ascending: false })
        .range(start, start + pageSize - 1);

      if (error) throw error;
      items.push(...(data || []));

      if (!data || data.length < pageSize) break;
      start += pageSize;
    }

    return items;
  }

  async function loadRecent() {
    if (!supabaseClient || !currentSession) return;

    elements.refreshButton.disabled = true;
    elements.recentList.setAttribute("aria-busy", "true");

    try {
      const [membersResult, expenses, cardConfigResult, cardPaymentsResult, notasResult] = await Promise.all([
        supabaseClient
          .from("membros_casal")
          .select("user_id,nome,email")
          .order("nome", { ascending: true }),
        fetchAllExpenses(),
        supabaseClient
          .from("configuracoes_cartao")
          .select("dia_fechamento,dia_vencimento,saldo_inicial,saldo_inicial_competencia")
          .eq("id", true)
          .maybeSingle(),
        supabaseClient
          .from("pagamentos_cartao")
          .select("id,user_id,competencia,valor,pago_em,observacao")
          .order("pago_em", { ascending: false }),
        supabaseClient
          .from("registros_foto")
          .select("id,user_id,foto_path,capturado_em,observacao")
          .order("capturado_em", { ascending: false })
      ]);

      if (membersResult.error) throw membersResult.error;
      if (cardConfigResult.error) throw cardConfigResult.error;
      if (cardPaymentsResult.error) throw cardPaymentsResult.error;
      if (notasResult.error) throw notasResult.error;

      membersById = new Map(
        (membersResult.data || []).map((member) => [member.user_id, member])
      );
      allExpenses = (expenses || []).map((item) => ({
        ...item,
        competencia: item.competencia || competenciaMonthISO(item.ocorrido_em)
      }));
      cardConfig = cardConfigResult.data
        ? { ...DEFAULT_CARD_CONFIG, ...cardConfigResult.data }
        : { ...DEFAULT_CARD_CONFIG };
      cardPayments = cardPaymentsResult.data || [];
      photoNotes = notasResult.data || [];

      populateHistoryFilters();
      applyHistoryFilters();
      populateDashboardFilters();
      renderDashboard();
      populateReportFilters();
      renderReport();
      renderCard();
      updateFaturaField();
      updateNotasBadge();
      void renderNotas();
      if (activeScreen === "contas") renderContas();
      historyNeedsRefresh = false;
      // Contas fixas carregam junto na abertura: lançam as automáticas do dia e
      // mostram, no Cartão, as que ainda vão cair na fatura.
      if (!contasLoaded && contasLoadError !== "setup") {
        void loadContasFixas();
      } else {
        void lancarContasAutomaticas();
      }
    } catch (error) {
      elements.recentList.innerHTML = `<p class="empty-state">Não foi possível carregar: ${escapeHtml(
        error?.message || "erro desconhecido"
      )}</p>`;
      updateHistorySummary([]);
    } finally {
      elements.refreshButton.disabled = false;
      elements.recentList.removeAttribute("aria-busy");
    }
  }

  function getLastForma() {
    try {
      const value = localStorage.getItem(LAST_FORMA_KEY);
      return ALLOWED_PAYMENT_METHODS.has(value) ? value : "PIX";
    } catch {
      return "PIX";
    }
  }

  function getLastOrcamento() {
    try {
      const value = localStorage.getItem(LAST_ORCAMENTO_KEY);
      return ALLOWED_BUDGET_CATEGORIES.has(value) ? value : "";
    } catch {
      return "";
    }
  }

  function rememberLastChoice(forma, orcamento) {
    try {
      localStorage.setItem(LAST_FORMA_KEY, forma);
      localStorage.setItem(LAST_ORCAMENTO_KEY, orcamento);
    } catch {
      // A lembrança da última escolha é apenas uma conveniência.
    }
  }

  async function loadGastoSuggestions() {
    if (!supabaseClient || !currentSession) return;

    try {
      const { data, error } = await supabaseClient
        .from("gastos")
        .select("gasto")
        .order("ocorrido_em", { ascending: false })
        .limit(300);

      if (error) throw error;

      const frequency = new Map();
      for (const item of data || []) {
        const name = String(item.gasto || "").trim();
        if (!name) continue;
        frequency.set(name, (frequency.get(name) || 0) + 1);
      }

      const names = [...frequency.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([name]) => name)
        .slice(0, 30);

      elements.gastoSuggestions.innerHTML = names
        .map((name) => `<option value="${escapeHtml(name)}"></option>`)
        .join("");
    } catch (error) {
      console.warn("Não foi possível carregar sugestões de gasto:", error);
    }
  }

  function showIncomeEdit(show) {
    elements.dashboardIncomeDisplay.classList.toggle("hidden", show);
    elements.dashboardIncomeEdit.classList.toggle("hidden", !show);

    if (show) {
      elements.dashboardIncomeInput.value = monthlyIncome > 0
        ? monthlyIncome.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : "";
      window.setTimeout(() => elements.dashboardIncomeInput.focus(), 0);
    }
  }

  async function loadMonthlyIncome() {
    if (!supabaseClient || !currentSession) return;

    try {
      const fetchConfig = () => supabaseClient
        .from("configuracoes_orcamento")
        .select(divisoesDisponivel ? "renda_mensal,percentuais" : "renda_mensal")
        .eq("id", true)
        .maybeSingle();
      let { data, error } = await fetchConfig();
      // Banco sem o SQL da v2.17: usa a divisão padrão.
      if (error && divisoesDisponivel && String(error.message || "").toLowerCase().includes("percentuais")) {
        divisoesDisponivel = false;
        ({ data, error } = await fetchConfig());
      }

      if (error) throw error;

      monthlyIncome = Number(data?.renda_mensal || 0);
      categoryTargets = parseCategoryTargets(data?.percentuais) || new Map(DEFAULT_CATEGORY_TARGETS);
      if (activeScreen === "divisoes") {
        divisoesDraft = new Map(getCategoryTargets());
        renderDivisoes();
      }
    } catch (error) {
      console.warn("Não foi possível carregar a renda mensal:", error);
    } finally {
      elements.dashboardIncomeValue.textContent = moneyFormatter.format(monthlyIncome);
      renderDashboard();
    }
  }

  const DIVISOES_SETUP_MESSAGE =
    "Para salvar as divisões, rode uma vez o arquivo atualizacao-banco-v2.17.sql no SQL Editor do Supabase.";

  function divisoesTotal() {
    return Math.round([...divisoesDraft.values()].reduce((sum, pct) => sum + pct, 0) * 100) / 100;
  }

  function formatPercent(value) {
    return Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  }

  function renderDivisoes() {
    if (!divisoesDraft) divisoesDraft = new Map(getCategoryTargets());
    elements.divisoesRenda.textContent = moneyFormatter.format(monthlyIncome);
    elements.divisoesList.innerHTML = DEFAULT_CATEGORY_TARGETS
      .map(([name]) => {
        const pct = divisoesDraft.get(name) ?? 0;
        const color = CATEGORY_COLORS[name] || "var(--muted)";
        const key = escapeHtml(name);
        return `
          <div class="divisao-row" data-divisao="${key}">
            <div>
              <span class="divisao-name"><span class="dashboard-dot" style="background:${color}"></span><span class="divisao-name-text" title="${key}">${escapeHtml(shortCategoryLabel(name))}</span></span>
              <span class="divisao-value" data-divisao-valor></span>
            </div>
            <div class="divisao-input">
              <button type="button" class="divisao-step" data-divisao-step="-1" aria-label="Diminuir ${key}">−</button>
              <input type="text" inputmode="decimal" value="${formatPercent(pct)}" aria-label="Porcentagem de ${key}" data-divisao-input />
              <span class="divisao-pct">%</span>
              <button type="button" class="divisao-step" data-divisao-step="1" aria-label="Aumentar ${key}">+</button>
            </div>
            <input type="range" class="divisao-range" min="0" max="100" step="1" value="${pct}" aria-label="Ajustar ${key}" data-divisao-range />
          </div>`;
      })
      .join("");
    updateDivisoesSummary();
  }

  // Atualiza barra, total e valores em reais sem redesenhar os campos (não perde o foco).
  function updateDivisoesSummary() {
    const total = divisoesTotal();
    elements.divisoesBar.innerHTML = DEFAULT_CATEGORY_TARGETS
      .map(([name]) => {
        const pct = divisoesDraft.get(name) || 0;
        return pct > 0
          ? `<span style="width:${Math.min(100, pct)}%;background:${CATEGORY_COLORS[name]}" title="${escapeHtml(name)} ${formatPercent(pct)}%"></span>`
          : "";
      })
      .join("");

    elements.divisoesList.querySelectorAll("[data-divisao]").forEach((row) => {
      const pct = divisoesDraft.get(row.dataset.divisao) || 0;
      row.querySelector("[data-divisao-valor]").textContent = monthlyIncome > 0
        ? `${moneyFormatter.format(monthlyIncome * pct / 100)} por mês`
        : "Defina a renda no Painel para ver em reais";
    });

    const diff = Math.round((100 - total) * 100) / 100;
    const ok = Math.abs(diff) < 0.01;
    elements.divisoesTotal.textContent = ok
      ? "Total 100% ✓"
      : diff > 0
        ? `Total ${formatPercent(total)}% · faltam ${formatPercent(diff)}% para fechar 100%`
        : `Total ${formatPercent(total)}% · passou ${formatPercent(-diff)}% de 100%`;
    elements.divisoesTotal.classList.toggle("ok", ok);
    elements.divisoesTotal.classList.toggle("error", !ok);

    const saved = getCategoryTargets();
    const changed = saved.some(([name, pct]) => Math.abs(pct - (divisoesDraft.get(name) || 0)) > 0.001);
    elements.divisoesSaveButton.disabled = !ok || !changed;
    elements.divisoesCancelButton.disabled = !changed;
  }

  function setDivisao(name, value, { syncInput = true } = {}) {
    const pct = Math.min(100, Math.max(0, Math.round(value * 10) / 10));
    divisoesDraft.set(name, pct);
    const row = [...elements.divisoesList.querySelectorAll("[data-divisao]")]
      .find((item) => item.dataset.divisao === name);
    if (row) {
      row.querySelector("[data-divisao-range]").value = String(pct);
      if (syncInput) row.querySelector("[data-divisao-input]").value = formatPercent(pct);
    }
    setMessage(elements.divisoesMessage);
    updateDivisoesSummary();
  }

  function handleDivisoesInput(event) {
    const row = event.target.closest("[data-divisao]");
    if (!row) return;
    const name = row.dataset.divisao;
    if (event.target.matches("[data-divisao-range]")) {
      setDivisao(name, Number(event.target.value));
    } else if (event.target.matches("[data-divisao-input]")) {
      const typed = Number(String(event.target.value).replace(",", ".").replace(/[^\d.]/g, ""));
      if (Number.isFinite(typed)) setDivisao(name, typed, { syncInput: false });
    }
  }

  function handleDivisoesClick(event) {
    const step = event.target.closest("[data-divisao-step]");
    if (!step) return;
    const name = step.closest("[data-divisao]").dataset.divisao;
    setDivisao(name, (divisoesDraft.get(name) || 0) + Number(step.dataset.divisaoStep));
  }

  async function saveDivisoes(event) {
    event.preventDefault();
    if (Math.abs(divisoesTotal() - 100) >= 0.01) return;
    if (!divisoesDisponivel) {
      setMessage(elements.divisoesMessage, DIVISOES_SETUP_MESSAGE, "error");
      return;
    }
    if (!navigator.onLine || !supabaseClient || !currentSession?.user) {
      setMessage(elements.divisoesMessage, "Sem conexão: tente de novo quando a internet voltar.", "error");
      return;
    }

    const percentuais = Object.fromEntries(DEFAULT_CATEGORY_TARGETS.map(([name]) => [name, divisoesDraft.get(name) || 0]));
    setLoading(elements.divisoesSaveButton, true, "Salvando...", "Salvar divisões");
    try {
      const { error } = await supabaseClient
        .from("configuracoes_orcamento")
        .update({ percentuais, atualizado_em: new Date().toISOString() })
        .eq("id", true);
      if (error) throw error;

      categoryTargets = new Map(Object.entries(percentuais));
      renderDashboard();
      showToast("Divisões salvas. O Painel já usa as novas porcentagens.");
    } catch (error) {
      console.error("Erro ao salvar as divisões:", error);
      const missing = String(error?.message || "").toLowerCase().includes("percentuais");
      if (missing) divisoesDisponivel = false;
      setMessage(
        elements.divisoesMessage,
        missing ? DIVISOES_SETUP_MESSAGE : `Não foi possível salvar. ${error?.message || "Erro desconhecido."}`,
        "error"
      );
    } finally {
      setLoading(elements.divisoesSaveButton, false, "Salvando...", "Salvar divisões");
      updateDivisoesSummary();
    }
  }

  async function saveMonthlyIncome() {
    const value = parseMoney(elements.dashboardIncomeInput.value);

    if (!Number.isFinite(value) || value < 0) {
      showToast("Informe um valor de renda válido.");
      return;
    }

    setLoading(elements.saveIncomeButton, true, "Salvando...", "Salvar");

    try {
      const { error } = await supabaseClient
        .from("configuracoes_orcamento")
        .update({ renda_mensal: value, atualizado_em: new Date().toISOString() })
        .eq("id", true);

      if (error) throw error;

      monthlyIncome = value;
      elements.dashboardIncomeValue.textContent = moneyFormatter.format(monthlyIncome);
      showIncomeEdit(false);
      renderDashboard();
      showToast("Renda mensal atualizada.");
    } catch (error) {
      console.error("Erro ao salvar a renda mensal:", error);
      showToast(`Não foi possível salvar: ${error?.message || "erro desconhecido"}`);
    } finally {
      setLoading(elements.saveIncomeButton, false, "Salvando...", "Salvar");
    }
  }

  function getOfflineQueue() {
    try {
      const parsed = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveOfflineQueue(queue) {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  }

  function queueOfflineExpense(payload) {
    const queue = getOfflineQueue();
    queue.push({
      ownerUserId: currentSession?.user?.id || storedSessionUser()?.id || null,
      payload
    });
    saveOfflineQueue(queue);
  }

  async function flushOfflineQueue() {
    if (!navigator.onLine || !supabaseClient || !currentSession?.user?.id) return;

    const queue = getOfflineQueue();
    if (!queue.length) return;

    const remaining = [];
    let sent = 0;

    for (const item of queue) {
      if (item.ownerUserId && item.ownerUserId !== currentSession.user.id) {
        remaining.push(item);
        continue;
      }

      const normalizedPayload = {
        ...item.payload,
        parcelas: item.payload.forma === "NUBANK"
          ? Math.min(12, Math.max(1, Number(item.payload.parcelas || 1)))
          : 0
      };

      const { error } = await supabaseClient.from("gastos").insert(normalizedPayload);

      if (!error || error.code === "23505") {
        sent += 1;
      } else {
        remaining.push(item);
      }
    }

    saveOfflineQueue(remaining);

    if (sent > 0) {
      historyNeedsRefresh = true;
      showToast(`${sent} gasto(s) pendente(s) enviado(s).`);

      if (activeScreen === "history") {
        await loadRecent();
      }
    }
  }

  function resetExpenseForm() {
    elements.expenseForm.reset();
    elements.agora.checked = true;
    elements.forma.value = getLastForma();
    elements.parcelas.value = "1";
    elements.orcamento.value = getLastOrcamento();
    faturaManual = false;
    elements.faturaInput.value = "";
    completingNota = null;
    elements.notaBanner.classList.add("hidden");
    elements.notaBannerImg.src = "";
    elements.captureRow.classList.remove("hidden");
    toggleInstallmentsField();
    toggleDateField();
    updateFaturaField();
    updateInstallmentHint();
    elements.gasto.focus();
  }

  function exitEditMode() {
    editingExpenseId = null;
    elements.editBanner.classList.add("hidden");
    elements.saveButton.textContent = "Salvar gasto";
    elements.captureRow.classList.remove("hidden");
  }

  function enterEditMode(item) {
    editingExpenseId = item.id;
    completingNota = null;
    elements.notaBanner.classList.add("hidden");
    elements.captureRow.classList.add("hidden");

    elements.gasto.value = item.gasto || "";
    elements.valor.value = Number(item.valor || 0).toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    elements.forma.value = ALLOWED_PAYMENT_METHODS.has(item.forma) ? item.forma : "PIX";
    toggleInstallmentsField();
    if (elements.forma.value === "NUBANK") {
      elements.parcelas.value = String(Math.min(12, Math.max(1, Number(item.parcelas || 1))));
    }
    elements.orcamento.value = ALLOWED_BUDGET_CATEGORIES.has(item.orcamento) ? item.orcamento : "";
    elements.observacao.value = item.observacao || "";

    const occurredAt = new Date(item.data_compra || item.ocorrido_em);
    elements.agora.checked = false;
    elements.dateInput.value = Number.isNaN(occurredAt.getTime())
      ? toLocalDateTimeValue()
      : toLocalDateTimeValue(occurredAt);
    toggleDateField();

    faturaManual = true;
    const editComp = competenciaParts(item.competencia);
    elements.faturaInput.value = editComp.year && editComp.month
      ? `${editComp.year}-${String(editComp.month).padStart(2, "0")}`
      : "";
    updateFaturaField();
    updateInstallmentHint();

    elements.editBanner.classList.remove("hidden");
    elements.saveButton.textContent = "Atualizar gasto";
    setMessage(elements.expenseMessage);

    showAppScreen("entry");
    window.setTimeout(() => elements.gasto.focus({ preventScroll: true }), 0);
  }

  function askConfirmation(message) {
    return new Promise((resolve) => {
      elements.confirmMessage.textContent = message;
      elements.confirmOverlay.classList.remove("hidden");

      const finish = (result) => {
        elements.confirmOverlay.classList.add("hidden");
        elements.confirmCancelButton.removeEventListener("click", onCancel);
        elements.confirmOkButton.removeEventListener("click", onConfirm);
        resolve(result);
      };
      const onCancel = () => finish(false);
      const onConfirm = () => finish(true);

      elements.confirmCancelButton.addEventListener("click", onCancel);
      elements.confirmOkButton.addEventListener("click", onConfirm);
    });
  }

  async function deleteExpense(item) {
    if (!navigator.onLine) {
      showToast("Sem internet: não é possível excluir agora.");
      return;
    }

    const label = `${item.gasto} (${moneyFormatter.format(Number(item.valor || 0))})`;
    const confirmed = await askConfirmation(
      `Excluir o lançamento "${label}"? Essa ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    try {
      const { error } = await supabaseClient.from("gastos").delete().eq("id", item.id);
      if (error) throw error;

      allExpenses = allExpenses.filter((expense) => expense.id !== item.id);
      // Se era a baixa de uma conta fixa, a conta volta para "a pagar" (e uma
      // automática não é lançada de novo naquele mês).
      const baixaExcluida = contasBaixas.find((baixa) => baixa.id === item.id);
      contasBaixas = contasBaixas.filter((baixa) => baixa.id !== item.id);
      const contaExcluida = baixaExcluida &&
        contasFixas.find((conta) => conta.id === baixaExcluida.conta_fixa_id);
      if (contaExcluida && contaAutoNoMes(contaExcluida, baixaExcluida.conta_fixa_mes)) {
        await pularAutomatico(contaExcluida, baixaExcluida.conta_fixa_mes);
      }
      renderCard();
      populateHistoryFilters();
      applyHistoryFilters();
      populateDashboardFilters();
      renderDashboard();
      populateReportFilters();
      renderReport();

      if (editingExpenseId === item.id) {
        exitEditMode();
      }

      showToast("Gasto excluído.");
    } catch (error) {
      console.error("Erro ao excluir gasto:", error);
      showToast(`Não foi possível excluir: ${error?.message || "erro desconhecido"}`);
    }
  }

  function handleHistoryListClick(event) {
    const fotoButton = event.target.closest("[data-foto]");
    if (fotoButton) {
      void openFotoOverlay(fotoButton.dataset.foto);
      return;
    }

    const button = event.target.closest("[data-action]");
    if (!button) return;

    const item = allExpenses.find((expense) => String(expense.id) === button.dataset.id);
    if (!item) return;

    if (button.dataset.action === "edit") {
      enterEditMode(item);
    } else if (button.dataset.action === "delete") {
      void deleteExpense(item);
    }
  }

  async function applySession(session) {
    const renderToken = ++authRenderToken;
    const previousUserId = appliedUserId;
    const wasShowingApp = !elements.appView.classList.contains("hidden");
    currentSession = session || null;
    const authenticated = Boolean(currentSession?.user);

    setAuthenticatedView(authenticated);

    if (!authenticated) {
      appliedUserId = null;
      elements.signedUser.textContent = "";
      elements.sidebarUser.textContent = "";
      elements.recentList.innerHTML =
        '<p class="empty-state">Nenhum lançamento carregado.</p>';
      allExpenses = [];
      membersById = new Map();
      updateHistorySummary([]);
      elements.categorySummary.classList.add("hidden");
      elements.categorySummary.innerHTML = "";
      elements.gastoSuggestions.innerHTML = "";
      exitEditMode();
      filtersDefaulted = false;
      dashboardFiltersDefaulted = false;
      reportFiltersDefaulted = false;
      selectedCategoryFilter = "";
      monthlyIncome = 0;
      categoryTargets = new Map(DEFAULT_CATEGORY_TARGETS);
      divisoesDraft = null;
      divisoesDisponivel = true;
      elements.dashboardIncomeValue.textContent = moneyFormatter.format(0);
      showIncomeEdit(false);
      cardConfig = null;
      cardPayments = [];
      cardCompetencia = "";
      cardCompetenciaEscolhida = false;
      cardEmAberto = 0;
      faturaManual = false;
      showCardConfigEdit(false);
      showPaymentForm(false);
      photoNotes = [];
      contasFixas = [];
      contasBaixas = [];
      contasMes = "";
      contasLoaded = false;
      contasAutoDisponivel = true;
      contasLoadError = "";
      hideContaForm();
      closeContaPay();
      completingNota = null;
      elements.notaBanner.classList.add("hidden");
      elements.captureRow.classList.remove("hidden");
      updateNotasBadge();
      void renderNotas();
      historyNeedsRefresh = true;
      renderDashboard();
      renderReport();
      renderCard();
      showAppScreen("entry");
      return;
    }

    elements.signedUser.textContent = currentSession.user.email
      ? `Conectado como ${currentSession.user.email}`
      : "Usuário conectado";
    elements.sidebarUser.textContent = currentSession.user.email || "Usuário conectado";

    // Mesmo usuário (evento INITIAL_SESSION duplicado ou TOKEN_REFRESHED):
    // só retoma os envios pendentes, sem recarregar nem trocar de tela.
    if (previousUserId === currentSession.user.id) {
      void flushOfflineQueue();
      void syncPendingPhotos();
      return;
    }
    appliedUserId = currentSession.user.id;

    // Com a abertura otimista a tela já está visível: não tira a pessoa de onde ela está.
    if (!wasShowingApp) showAppScreen("entry");

    void syncPendingPhotos();
    void loadPhotoNotes();
    await flushOfflineQueue();
    if (renderToken !== authRenderToken) return;
    historyNeedsRefresh = true;
    if (activeScreen !== "entry") void loadRecent();
    void loadGastoSuggestions();
    void loadMonthlyIncome();
  }

  async function handleLogin(event) {
    event.preventDefault();
    setMessage(elements.loginMessage);

    const email = elements.email.value.trim().toLowerCase();
    const password = elements.password.value;

    if (!email || !password) {
      setMessage(elements.loginMessage, "Preencha o e-mail e a senha.", "error");
      return;
    }

    setLoading(elements.loginButton, true, "Entrando...", "Entrar");

    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;
      if (!data?.session) {
        throw new Error("O login não retornou uma sessão válida.");
      }

      elements.password.value = "";
      setMessage(elements.loginMessage);
      await applySession(data.session);
    } catch (error) {
      console.error("Erro completo do Supabase no login:", error);
      setMessage(elements.loginMessage, formatAuthError(error), "error");
    } finally {
      setLoading(elements.loginButton, false, "Entrando...", "Entrar");
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setMessage(elements.expenseMessage);

    // Na abertura otimista a sessão pode ainda estar sendo confirmada. Sem
    // internet (ou com rede ruim) o Supabase insiste por até ~30 s, então não
    // esperamos por ela: com sessão salva no aparelho o gasto vai para a fila.
    let sessionStillPending = false;
    if (!currentSession?.user && sessionReadyPromise) {
      if (navigator.onLine) {
        setMessage(elements.expenseMessage, "Conectando...");
        sessionStillPending = !(await Promise.race([
          sessionReadyPromise.then(() => true),
          new Promise((resolve) => window.setTimeout(() => resolve(false), 6000))
        ]));
        setMessage(elements.expenseMessage);
      } else {
        sessionStillPending = true;
      }
    }

    const queueOnly = !currentSession?.user &&
      Boolean(storedSessionUser()) &&
      (sessionStillPending || sessionNetworkProblem || !navigator.onLine);
    if (!currentSession?.user && !queueOnly) {
      setMessage(elements.expenseMessage, "Sua sessão expirou. Entre novamente.", "error");
      await supabaseClient?.auth.signOut({ scope: "local" });
      return;
    }

    const gasto = elements.gasto.value.trim();
    const valor = parseMoney(elements.valor.value);
    const forma = elements.forma.value;
    const parcelas = forma === "NUBANK" ? Number(elements.parcelas.value) : 0;
    const orcamento = elements.orcamento.value;
    const observacao = elements.observacao.value.trim();

    if (!gasto) {
      setMessage(elements.expenseMessage, "Informe o nome do gasto.", "error");
      elements.gasto.focus();
      return;
    }

    if (!Number.isFinite(valor) || valor <= 0) {
      setMessage(elements.expenseMessage, "Informe um valor maior que zero.", "error");
      elements.valor.focus();
      return;
    }

    if (!ALLOWED_PAYMENT_METHODS.has(forma)) {
      setMessage(elements.expenseMessage, "Selecione uma forma de pagamento válida.", "error");
      elements.forma.focus();
      return;
    }

    if (forma === "NUBANK" && (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > 12)) {
      setMessage(elements.expenseMessage, "Selecione um número de parcelas entre 1 e 12.", "error");
      elements.parcelas.focus();
      return;
    }

    if (!ALLOWED_BUDGET_CATEGORIES.has(orcamento)) {
      setMessage(elements.expenseMessage, "Selecione uma categoria de orçamento.", "error");
      elements.orcamento.focus();
      return;
    }

    let occurredAt = new Date();

    if (!elements.agora.checked) {
      if (!elements.dateInput.value) {
        setMessage(elements.expenseMessage, "Informe a data e a hora do gasto.", "error");
        elements.dateInput.focus();
        return;
      }

      occurredAt = new Date(elements.dateInput.value);
      if (Number.isNaN(occurredAt.getTime())) {
        setMessage(elements.expenseMessage, "A data informada é inválida.", "error");
        return;
      }
    }

    const notaToConsume = completingNota;
    if (notaToConsume && (!navigator.onLine || queueOnly)) {
      setMessage(
        elements.expenseMessage,
        "Sem internet: complete a nota quando a conexão voltar.",
        "error"
      );
      return;
    }

    const isNubank = forma === "NUBANK";
    const parcelaTotal = isNubank ? Math.min(12, Math.max(1, parcelas)) : 1;

    let competencia1;
    if (isNubank && faturaManual && elements.faturaInput.value) {
      competencia1 = `${elements.faturaInput.value}-01`;
    } else if (isNubank) {
      const cfg = cardConfig || DEFAULT_CARD_CONFIG;
      competencia1 = competenciaFromPurchase(occurredAt, cfg.dia_fechamento, cfg.dia_vencimento);
    } else {
      competencia1 = competenciaMonthISO(occurredAt);
    }

    const basePayload = {
      gasto,
      valor,
      forma,
      parcelas,
      orcamento,
      ocorrido_em: occurredAt.toISOString(),
      data_compra: occurredAt.toISOString(),
      observacao: observacao || null
    };

    if (editingExpenseId) {
      if (!navigator.onLine || queueOnly) {
        setMessage(
          elements.expenseMessage,
          "Sem internet: não é possível atualizar agora. Tente novamente quando a conexão voltar.",
          "error"
        );
        return;
      }

      const editingId = editingExpenseId;
      const editPayload = { ...basePayload, competencia: competencia1 };
      setLoading(elements.saveButton, true, "Atualizando...", "Atualizar gasto");

      try {
        const { error } = await supabaseClient.from("gastos").update(editPayload).eq("id", editingId);
        if (error) throw error;

        allExpenses = allExpenses.map((expense) =>
          expense.id === editingId ? { ...expense, ...editPayload } : expense
        );
        rememberLastChoice(forma, orcamento);
        populateHistoryFilters();
        applyHistoryFilters();
        populateDashboardFilters();
        renderDashboard();
        populateReportFilters();
        renderReport();
        renderCard();

        exitEditMode();
        resetExpenseForm();
        showToast("Gasto atualizado!");
        showAppScreen("history");
      } catch (error) {
        console.error("Erro ao atualizar gasto:", error);
        setMessage(
          elements.expenseMessage,
          `Não foi possível atualizar. ${error?.message || "Erro desconhecido."}`,
          "error"
        );
      } finally {
        setLoading(elements.saveButton, false, "Atualizando...", "Atualizar gasto");
      }
      return;
    }

    if (isNubank && parcelaTotal > 1) {
      if (!navigator.onLine || queueOnly) {
        setMessage(
          elements.expenseMessage,
          "Sem internet: compras parceladas precisam de conexão. Tente de novo quando a internet voltar.",
          "error"
        );
        return;
      }

      const grupo = randomUuid();
      const baseParcela = Math.round((valor / parcelaTotal) * 100) / 100;
      const rows = [];
      for (let numero = 1; numero <= parcelaTotal; numero += 1) {
        const parcelaValor = numero === parcelaTotal
          ? Math.round((valor - baseParcela * (parcelaTotal - 1)) * 100) / 100
          : baseParcela;
        rows.push({
          gasto,
          valor: parcelaValor,
          forma,
          parcelas: parcelaTotal,
          orcamento,
          ocorrido_em: occurredAt.toISOString(),
          data_compra: occurredAt.toISOString(),
          competencia: addMonthsISO(competencia1, numero - 1),
          grupo_parcelamento: grupo,
          parcela_num: numero,
          parcela_total: parcelaTotal,
          observacao: observacao || null,
          foto_path: notaToConsume ? notaToConsume.foto_path : null,
          client_id: randomUuid()
        });
      }

      setLoading(elements.saveButton, true, "Salvando...", "Salvar gasto");

      try {
        const { error } = await supabaseClient.from("gastos").insert(rows);
        if (error) throw error;

        rememberLastChoice(forma, orcamento);
        resetExpenseForm();
        historyNeedsRefresh = true;
        await consumePhotoNote(notaToConsume);
        setMessage(
          elements.expenseMessage,
          `Compra em ${parcelaTotal}x registrada: ${moneyFormatter.format(baseParcela)} por mês na fatura.`,
          "success"
        );
        showToast(`Compra parcelada em ${parcelaTotal}x registrada!`);
        if (notaToConsume) showAppScreen("notas");
      } catch (error) {
        console.error("Erro ao salvar compra parcelada:", error);
        setMessage(
          elements.expenseMessage,
          `Não foi possível salvar. ${error?.message || "Erro desconhecido."}`,
          "error"
        );
      } finally {
        setLoading(elements.saveButton, false, "Salvando...", "Salvar gasto");
      }
      return;
    }

    const payload = {
      ...basePayload,
      competencia: competencia1,
      parcela_num: 1,
      parcela_total: 1,
      foto_path: notaToConsume ? notaToConsume.foto_path : null,
      client_id: randomUuid()
    };

    if (!navigator.onLine || queueOnly) {
      queueOfflineExpense(payload);
      resetExpenseForm();
      setMessage(elements.expenseMessage, "Gasto guardado no aparelho para envio quando a internet voltar.", "success");
      showToast("Sem internet: gasto guardado no aparelho.");
      return;
    }

    setLoading(elements.saveButton, true, "Salvando...", "Salvar gasto");

    try {
      const { error } = await supabaseClient.from("gastos").insert(payload);
      if (error) throw error;

      rememberLastChoice(forma, orcamento);
      resetExpenseForm();
      historyNeedsRefresh = true;
      await consumePhotoNote(notaToConsume);
      setMessage(elements.expenseMessage, "Gasto salvo com sucesso.", "success");
      showToast("Gasto registrado!");
      if (notaToConsume) showAppScreen("notas");
    } catch (error) {
      console.error("Erro ao salvar gasto:", error);
      setMessage(
        elements.expenseMessage,
        `Não foi possível salvar. ${error?.message || "Erro desconhecido."}`,
        "error"
      );
    } finally {
      setLoading(elements.saveButton, false, "Salvando...", "Salvar gasto");
    }
  }

  // Service worker: guarda index.html, CSS, JS e a biblioteca do Supabase no
  // aparelho. No iPhone o PWA é encerrado com frequência e cada abertura era
  // uma "partida a frio" baixando tudo de novo; com o cache a tela abre na hora.
  // Em localhost (Live Server) fica desligado para não atrapalhar o
  // desenvolvimento — para testar, abra uma vez com ?sw=1 (e ?sw=0 para desligar).
  function registerServiceWorker() {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;

    const devHost = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
    let devEnabled = false;
    try {
      const flag = new URLSearchParams(window.location.search).get("sw");
      if (flag === "1") localStorage.setItem("gastos-da-casa-sw-dev", "1");
      if (flag === "0") localStorage.removeItem("gastos-da-casa-sw-dev");
      devEnabled = localStorage.getItem("gastos-da-casa-sw-dev") === "1";
    } catch {
      devEnabled = false;
    }

    if (devHost && !devEnabled) {
      void navigator.serviceWorker.getRegistrations()
        .then((registrations) => Promise.all(registrations.map((item) => item.unregister())))
        .catch(() => {});
      return;
    }

    const register = () => {
      navigator.serviceWorker
        .register(`sw.js?v=${encodeURIComponent(APP_VERSION)}`)
        .catch((error) => console.warn("Service worker não registrado:", error));
    };

    if (document.readyState === "complete") {
      window.setTimeout(register, 0);
    } else {
      window.addEventListener("load", register, { once: true });
    }
  }

  function configureDiagnostic() {
    const projectHost = (() => {
      try {
        return new URL(config.url).hostname;
      } catch {
        return "URL inválida";
      }
    })();

    const keyType = config.key.startsWith("sb_publishable_")
      ? "Publishable key"
      : config.key.startsWith("eyJ")
        ? "Anon key legada"
        : "Chave não reconhecida";

    elements.diagnosticMessage.textContent =
      `Aplicação ${APP_VERSION}\n` +
      `Projeto: ${projectHost}\n` +
      `Chave: ${keyType}\n` +
      "O erro completo do Supabase aparecerá acima caso o login falhe.";
  }

  async function init() {
    initializeTheme();

    // Abertura otimista: com sessão salva, a tela de lançamento (e o botão de
    // foto) aparece já, sem esperar o Supabase confirmar a sessão pela rede.
    const bootUser = storedSessionUser();
    delete document.documentElement.dataset.boot;
    if (bootUser) {
      setAuthenticatedView(true);
      elements.signedUser.textContent = bootUser.email ? `Conectado como ${bootUser.email}` : "Usuário conectado";
      elements.sidebarUser.textContent = bootUser.email || "Usuário conectado";
      syncActiveNav();
    }

    elements.agora.addEventListener("change", toggleDateField);
    elements.agora.addEventListener("change", updateFaturaField);
    elements.dateInput.addEventListener("change", updateFaturaField);
    elements.forma.addEventListener("change", toggleInstallmentsField);
    elements.forma.addEventListener("change", updateFaturaField);
    elements.forma.addEventListener("change", updateInstallmentHint);
    elements.parcelas.addEventListener("change", updateInstallmentHint);
    elements.valor.addEventListener("blur", formatMoneyInput);
    elements.valor.addEventListener("blur", updateInstallmentHint);
    elements.faturaInput.addEventListener("input", () => {
      faturaManual = true;
      updateFaturaField();
    });
    elements.faturaReset.addEventListener("click", () => {
      faturaManual = false;
      updateFaturaField();
    });
    elements.loginForm.addEventListener("submit", handleLogin);
    elements.expenseForm.addEventListener("submit", handleSave);
    elements.refreshButton.addEventListener("click", loadRecent);
    elements.personFilter.addEventListener("change", applyHistoryFilters);
    elements.monthFilter.addEventListener("change", applyHistoryFilters);
    elements.yearFilter.addEventListener("change", applyHistoryFilters);
    elements.dashboardMonthFilter.addEventListener("change", renderDashboard);
    elements.dashboardYearFilter.addEventListener("change", renderDashboard);
    elements.editIncomeButton.addEventListener("click", () => showIncomeEdit(true));
    elements.cancelIncomeButton.addEventListener("click", () => showIncomeEdit(false));
    elements.saveIncomeButton.addEventListener("click", () => void saveMonthlyIncome());
    elements.dashboardIncomeInput.addEventListener("blur", formatMoneyInput);
    elements.reportSearch.addEventListener("input", renderReport);
    elements.reportPersonFilter.addEventListener("change", renderReport);
    elements.reportCategoryFilter.addEventListener("change", renderReport);
    elements.reportFormaFilter.addEventListener("change", renderReport);
    elements.reportMonthFilter.addEventListener("change", renderReport);
    elements.reportYearFilter.addEventListener("change", renderReport);
    elements.backEntryButton.addEventListener("click", () => showAppScreen("entry"));
    elements.backDashboardButton.addEventListener("click", () => showAppScreen("entry"));
    elements.backReportButton.addEventListener("click", () => showAppScreen("entry"));
    elements.backCardButton.addEventListener("click", () => showAppScreen("entry"));
    elements.backContasButton.addEventListener("click", () => showAppScreen("entry"));
    elements.backDivisoesButton.addEventListener("click", () => showAppScreen("entry"));
    elements.divisoesList.addEventListener("input", handleDivisoesInput);
    elements.divisoesList.addEventListener("click", handleDivisoesClick);
    elements.divisoesList.addEventListener("focusout", (event) => {
      const row = event.target.closest("[data-divisao]");
      if (row && event.target.matches("[data-divisao-input]")) {
        event.target.value = formatPercent(divisoesDraft.get(row.dataset.divisao) || 0);
      }
    });
    elements.divisoesForm.addEventListener("submit", (event) => void saveDivisoes(event));
    elements.divisoesResetButton.addEventListener("click", () => {
      divisoesDraft = new Map(DEFAULT_CATEGORY_TARGETS);
      setMessage(elements.divisoesMessage);
      renderDivisoes();
    });
    elements.divisoesCancelButton.addEventListener("click", () => {
      divisoesDraft = new Map(getCategoryTargets());
      setMessage(elements.divisoesMessage);
      renderDivisoes();
    });
    elements.divisoesRendaButton.addEventListener("click", () => {
      showAppScreen("dashboard");
      showIncomeEdit(true);
    });
    elements.contasPrevButton.addEventListener("click", () => {
      contasMes = addMonthsISO(contasMes || competenciaMonthISO(new Date()), -1);
      renderContas();
    });
    elements.contasNextButton.addEventListener("click", () => {
      contasMes = addMonthsISO(contasMes || competenciaMonthISO(new Date()), 1);
      renderContas();
    });
    elements.contasPixList.addEventListener("click", handleContasListClick);
    elements.contasCreditoList.addEventListener("click", handleContasListClick);
    elements.contasAddButton.addEventListener("click", () => showContaForm());
    elements.contaForm.addEventListener("submit", (event) => void saveConta(event));
    elements.contaCancelButton.addEventListener("click", hideContaForm);
    elements.contaDeleteButton.addEventListener("click", () => void deleteConta());
    elements.contaValor.addEventListener("blur", formatMoneyInput);
    elements.contaAuto.addEventListener("change", () => {
      elements.contaAutoHint.classList.toggle("hidden", contasAutoDisponivel && !elements.contaAuto.checked);
    });
    elements.contasVerFatura.addEventListener("click", () => {
      cardCompetencia = cartaoCiclo(contasMes || competenciaMonthISO(new Date())).competencia;
      cardCompetenciaEscolhida = true;
      cardManterEscolha = true;
      showAppScreen("card");
    });
    elements.contaPayForm.addEventListener("submit", (event) => void handleContaPaySubmit(event));
    elements.contaPayCancel.addEventListener("click", closeContaPay);
    elements.contaPayValue.addEventListener("blur", formatMoneyInput);
    elements.contaPayOverlay.addEventListener("click", (event) => {
      if (event.target === elements.contaPayOverlay) closeContaPay();
    });
    elements.cardPrevButton.addEventListener("click", () => {
      cardCompetencia = addMonthsISO(cardCompetencia || faturaAtualISO(), -1);
      cardCompetenciaEscolhida = true;
      renderCard();
    });
    elements.cardNextButton.addEventListener("click", () => {
      cardCompetencia = addMonthsISO(cardCompetencia || faturaAtualISO(), 1);
      cardCompetenciaEscolhida = true;
      renderCard();
    });
    elements.editCardConfigButton.addEventListener("click", () => showCardConfigEdit(true));
    elements.cancelCardConfigButton.addEventListener("click", () => showCardConfigEdit(false));
    elements.saveCardConfigButton.addEventListener("click", () => void saveCardConfig());
    elements.cardInitialInput.addEventListener("blur", formatMoneyInput);
    elements.cardPaymentToggle.addEventListener("click", () => showPaymentForm(true));
    elements.cardPaymentCancel.addEventListener("click", () => showPaymentForm(false));
    elements.cardPaymentSave.addEventListener("click", () => void savePayment());
    elements.cardPaymentValue.addEventListener("blur", formatMoneyInput);
    elements.cardPaymentsList.addEventListener("click", handleCardPaymentsClick);
    [elements.scanNotaButton, ...elements.captureShortcuts].forEach((label) => {
      label.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          elements.notaFileInput.click();
        }
      });
    });
    elements.notaFileInput.addEventListener("change", () => void handleNotaCapture());
    // Foto tirada antes de o app.js terminar de carregar (o <label> já funciona).
    if (elements.notaFileInput.files?.length) void handleNotaCapture();
    void refreshLocalPhotoNotes().then(() => {
      updateNotasBadge();
      if (activeScreen === "notas") void renderNotas();
    });
    elements.openNotasButton.addEventListener("click", () => showAppScreen("notas"));
    elements.backNotasButton.addEventListener("click", () => showAppScreen("entry"));
    elements.notasList.addEventListener("click", handleNotasListClick);
    elements.notaBannerCancel.addEventListener("click", cancelCompletingNota);
    elements.photoOverlayClose.addEventListener("click", closeFotoOverlay);
    elements.photoOverlay.addEventListener("click", (event) => {
      if (event.target === elements.photoOverlay) closeFotoOverlay();
    });
    elements.recentList.addEventListener("click", handleHistoryListClick);
    elements.categorySummary.addEventListener("click", handleCategorySummaryClick);
    elements.cancelEditButton.addEventListener("click", () => {
      exitEditMode();
      resetExpenseForm();
    });
    elements.showPassword.addEventListener("change", () => {
      elements.password.type = elements.showPassword.checked ? "text" : "password";
    });

    elements.menuButtons.forEach((button) => {
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-controls", "app-menu");
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleAppMenu(button);
      });
    });
    elements.appMenuBackdrop.addEventListener("click", closeAppMenu);
    elements.appMenu.addEventListener("keydown", handleAppMenuKeydown);
    elements.navItems.forEach((item) => {
      item.addEventListener("click", () => {
        const target = item.dataset.nav;
        closeAppMenu();
        showAppScreen(target);
      });
    });
    elements.menuThemeItem.addEventListener("click", () => {
      const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(nextTheme);
      closeAppMenu();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeAppMenu({ restoreFocus: true });
        closeContaPay();
      }
    });
    window.addEventListener("resize", closeAppMenu);
    watchVirtualKeyboard();

    window.addEventListener("online", () => {
      void flushOfflineQueue();
      void syncPendingPhotos();
    });
    // No iPhone o PWA volta do segundo plano sem recarregar: retoma os envios.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      void flushOfflineQueue();
      void syncPendingPhotos();
      // App aberto de um dia para o outro: confere as contas automáticas que venceram.
      if (contasLoaded) void loadContasFixas();
    });

    registerServiceWorker();

    toggleInstallmentsField();
    toggleDateField();
    updateFaturaField();
    updateInstallmentHint();

    const configProblems = validateConfig();
    if (configProblems.length > 0) {
      setAuthenticatedView(false);
      setMessage(elements.loginMessage, configProblems.join("\n"), "error");
      elements.diagnosticMessage.textContent = configProblems.join("\n");
      elements.loginButton.disabled = true;
      return;
    }

    configureDiagnostic();

    supabaseClient = window.supabase.createClient(config.url, config.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
        // Sem opção "lock": desde a 2.107 o cliente não usa mais navigator.locks
        // (que podia segurar a recuperação da sessão por até 5 s no iPhone).
        // Por isso a versão do supabase-js fica fixa no index.html.
      }
    });

    elements.logoutButtons.forEach((button) => {
      button.addEventListener("click", async () => {
        closeAppMenu();
        elements.logoutButtons.forEach((item) => { item.disabled = true; });
        const { error } = await supabaseClient.auth.signOut({ scope: "local" });
        elements.logoutButtons.forEach((item) => { item.disabled = false; });

        if (error) {
          showToast(`Não foi possível sair: ${error.message}`);
          return;
        }

        await applySession(null);
      });
    });

    // O callback não é async. As chamadas assíncronas são adiadas para evitar
    // travamentos conhecidos do cliente de autenticação do Supabase.
    supabaseClient.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        void applySession(session);
      }, 0);
    });

    sessionReadyPromise = recoverSession(Boolean(bootUser));
    await sessionReadyPromise;
  }

  async function recoverSession(bootedOptimistically) {
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      if (error) throw error;
      sessionNetworkProblem = false;
      await applySession(data?.session || null);
    } catch (error) {
      console.error("Erro ao recuperar sessão:", error);

      // Sem internet ao abrir: mantém a tela de lançamento para fotos e gastos
      // offline, e tenta de novo quando a conexão voltar.
      if (bootedOptimistically && isNetworkError(error)) {
        sessionNetworkProblem = true;
        showToast("Sem internet: fotos e gastos ficam guardados no aparelho.");
        window.addEventListener("online", () => {
          sessionReadyPromise = recoverSession(true);
        }, { once: true });
        return;
      }

      await applySession(null);
      setMessage(
        elements.loginMessage,
        `Não foi possível recuperar a sessão. ${error?.message || "Erro desconhecido."}`,
        "error"
      );
    }
  }

  void init();
})();
