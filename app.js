import { validateMonthData, normalizeMonthData } from "./lib/schema.js";
import {
  getPeakDays,
  getEventsSortedByDate,
  getAreasMostActivated,
  getDominantTones,
  getOraclePhrase,
  getMonthTheme,
  getMonthIntensity,
  getEventsByDay,
  getCalendarIntensityMap
} from "./lib/transit-utils.js";

async function loadMonthData(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Erro ao carregar arquivo: ${path}`);
  }

  return response.json();
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function createTag(text) {
  const span = document.createElement("span");
  span.className = "tag";
  span.textContent = text;
  return span;
}

function renderTagList(containerId, items) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = "";
  items.forEach((item) => container.appendChild(createTag(item)));
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T12:00:00`);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long"
  }).format(date);
}

function formatDateShort(dateString) {
  const [y, m, d] = dateString.split("-");
  return `${d}/${m}`;
}

function renderPeakDays(monthData) {
  const container = document.getElementById("peak-days");
  if (!container) return;

  const peakDays = getPeakDays(monthData);
  container.innerHTML = "";

  peakDays.forEach((date) => {
    container.appendChild(createTag(formatDateShort(date)));
  });
}

function renderCarePoints(monthData) {
  const container = document.getElementById("care-points");
  if (!container) return;

  const points = monthData.monthInsights?.carePoints ?? [];
  container.innerHTML = "";

  points.forEach((point) => {
    const li = document.createElement("li");
    li.textContent = point;
    container.appendChild(li);
  });
}

// Removed renderEvents unused logic

function renderMonth(monthData) {
  setText("month-title", monthData.title);
  setText("month-theme", getMonthTheme(monthData));
  setText("month-oracle", getOraclePhrase(monthData));
  setText("month-intensity", `${getMonthIntensity(monthData)}/5`);

  renderTagList("activated-areas", getAreasMostActivated(monthData));
  renderTagList("dominant-tones", getDominantTones(monthData));
  renderPeakDays(monthData);
  renderIntensityCalendar(monthData);
  renderCarePoints(monthData);

  const firstPeakDay = monthData.monthInsights?.peakDays?.[0];
  if (firstPeakDay) {
    const calendarCell = document.querySelector(`.calendar-cell[data-date="${firstPeakDay}"]`);
    renderSelectedDay(monthData, firstPeakDay, calendarCell);
  }
}

function getMonthDateParts(monthData) {
  const [year, month] = monthData.month.split("-").map(Number);
  return { year, month };
}

function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function getFirstDayOfMonth(year, month) {
  return new Date(year, month - 1, 1).getDay();
}

function getIntensityLevel(totalIntensity, isPeak) {
  if (isPeak || totalIntensity >= 8) return 4;
  if (totalIntensity >= 5) return 3;
  if (totalIntensity >= 3) return 2;
  if (totalIntensity >= 1) return 1;
  return 0;
}

function getTopCategoriesForDay(events) {
  const counts = {};

  for (const event of events) {
    for (const category of event.category) {
      counts[category] = (counts[category] || 0) + 1;
    }
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([category]) => category);
}

function renderIntensityCalendar(monthData) {
  const container = document.getElementById("intensity-calendar");
  if (!container) return;

  container.innerHTML = "";

  const [yearStr, monthStr] = monthData.month.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();

  const peakDays = monthData.monthInsights?.peakDays ?? [];
  const softDays = monthData.monthInsights?.softDays ?? [];

  // células vazias antes do primeiro dia do mês
  for (let i = 0; i < firstDayOfWeek; i++) {
    const emptyCell = document.createElement("div");
    emptyCell.className = "calendar-cell-empty";
    container.appendChild(emptyCell);
  }

  // células do mês
  for (let day = 1; day <= daysInMonth; day++) {
    const paddedDay = String(day).padStart(2, "0");
    const paddedMonth = String(month).padStart(2, "0");
    const date = `${year}-${paddedMonth}-${paddedDay}`;

    const dayEvents = monthData.events.filter((event) => event.date === date);

    const totalIntensity = dayEvents.reduce((sum, event) => sum + event.intensity, 0);

    let level = 0;
    if (peakDays.includes(date) || totalIntensity >= 8) level = 4;
    else if (totalIntensity >= 5) level = 3;
    else if (totalIntensity >= 3) level = 2;
    else if (totalIntensity >= 1) level = 1;

    const topCategoriesMap = {};
    for (const event of dayEvents) {
      for (const category of event.category) {
        topCategoriesMap[category] = (topCategoriesMap[category] || 0) + 1;
      }
    }

    const topCategories = Object.entries(topCategoriesMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([category]) => category);

    const cell = document.createElement("article");
    cell.className = `calendar-cell level-${level}`;
    cell.dataset.date = date;

    if (peakDays.includes(date)) cell.classList.add("is-peak");
    if (softDays.includes(date)) cell.classList.add("is-soft");

    const header = document.createElement("div");
    header.className = "calendar-cell-header";

    const dayNumber = document.createElement("div");
    dayNumber.className = "calendar-day-number";
    dayNumber.textContent = day;

    const badge = document.createElement("div");
    badge.className = "calendar-day-badge";
    badge.textContent = peakDays.includes(date)
      ? "pico"
      : softDays.includes(date)
      ? "suave"
      : "dia";

    header.append(dayNumber, badge);

    const intensityText = document.createElement("div");
    intensityText.className = "calendar-intensity";
    intensityText.textContent = `Intensidade: ${totalIntensity}`;

    const eventsCount = document.createElement("div");
    eventsCount.className = "calendar-events-count";
    eventsCount.textContent = `${dayEvents.length} trânsito(s)`;

    const tags = document.createElement("div");
    tags.className = "calendar-mini-tags";

    topCategories.forEach((category) => {
      const tag = document.createElement("span");
      tag.className = "calendar-mini-tag";
      tag.textContent = category;
      tags.appendChild(tag);
    });

    cell.addEventListener("click", () => {
  renderSelectedDay(monthData, date, cell);
});
    
    cell.append(header, intensityText, eventsCount, tags);
    container.appendChild(cell);
  }
}

function getTopCategoriesFromEvents(events, limit = 3) {
  const counts = {};

  for (const event of events) {
    for (const category of event.category) {
      counts[category] = (counts[category] || 0) + 1;
    }
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([category]) => category);
}

function getDayEnergyLabel(events, totalIntensity) {
  if (!events.length) return "Pausa regenerativa";

  const tonesMap = {};
  const catsMap = {};

  for (const ev of events) {
    tonesMap[ev.tone] = (tonesMap[ev.tone] || 0) + 1;
    ev.category.forEach(c => catsMap[c] = (catsMap[c] || 0) + 1);
  }

  const domTone = Object.entries(tonesMap).sort((a, b) => b[1] - a[1])[0]?.[0];
  const domCat = Object.entries(catsMap).sort((a, b) => b[1] - a[1])[0]?.[0];

  const toneWords = {
    tensao: "Fricção",
    fluidez: "Abertura",
    expansao: "Impulso",
    transformacao: "Mutação",
    ajuste: "Recalibração"
  };

  const catWords = {
    relacionamentos: "relacional",
    carreira: "profissional",
    financas: "material",
    saude: "vital",
    rotina: "prática",
    espiritualidade: "interna",
    comunicacao: "expressiva",
    familia: "familiar",
    identidade: "pessoal"
  };

  const tWord = toneWords[domTone] || "Movimento";
  const cWord = catWords[domCat] || "geral";

  if (totalIntensity >= 6) {
    return `${tWord} ${cWord} intensa`;
  } else if (totalIntensity <= 2) {
    return `${tWord} ${cWord} sutil`;
  }
  
  return `${tWord} ${cWord}`;
}

function getDayOracle(events, totalIntensity) {
  if (!events.length) {
    return "Dia de fundo mais silencioso. Menos pressão, mais escuta.";
  }

  const tones = {};
  for (const event of events) {
    tones[event.tone] = (tones[event.tone] || 0) + 1;
  }

  const dominantTone = Object.entries(tones).sort((a, b) => b[1] - a[1])[0]?.[0];

  if (dominantTone === "tensao") {
    return totalIntensity >= 5
      ? "Dia de alta carga: agir com precisão vale mais que reagir com pressa."
      : "Pequenos atritos pedem delicadeza e clareza.";
  }

  if (dominantTone === "fluidez") {
    return "O dia favorece abertura, conexão e circulação mais suave das coisas.";
  }

  if (dominantTone === "expansao") {
    return "Há espaço para crescer, desde que o gesto não ultrapasse o chão.";
  }

  if (dominantTone === "transformacao") {
    return "Mudanças sutis podem ter efeitos profundos hoje.";
  }

  if (dominantTone === "ajuste") {
    return "Bom dia para recalibrar rota, linguagem e expectativa.";
  }

  return "Observe o ritmo do dia antes de forçar uma definição.";
}

function renderSelectedDayEvents(events) {
  const container = document.getElementById("selected-day-events");
  if (!container) return;

  container.innerHTML = "";

  if (!events.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "Sem trânsitos cadastrados para este dia no recorte atual.";
    container.appendChild(empty);
    return;
  }

  events.forEach((event) => {
    const card = document.createElement("article");
    card.className = "event-card";

    const top = document.createElement("div");
    top.className = "event-top";

    const titleGroup = document.createElement("div");

    const dateEl = document.createElement("div");
    dateEl.className = "event-date";
    dateEl.textContent = `${formatDate(event.date)} • ${event.time}`;

    const titleEl = document.createElement("h3");
    titleEl.className = "event-title";
    titleEl.textContent = `${event.transitPlanet} ${event.aspect} ${event.natalPoint}`;

    titleGroup.append(dateEl, titleEl);

    const badges = document.createElement("div");
    badges.className = "event-badges";

    const toneBadge = document.createElement("span");
    toneBadge.className = "badge badge-tone";
    toneBadge.textContent = `Tom: ${event.tone}`;

    const intensityBadge = document.createElement("span");
    intensityBadge.className = "badge badge-intensity";
    intensityBadge.textContent = `Intensidade: ${event.intensity}/5`;

    badges.append(toneBadge, intensityBadge);
    top.append(titleGroup, badges);

    const categories = document.createElement("div");
    categories.className = "event-badges";
    event.category.forEach((item) => {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = item;
      categories.appendChild(badge);
    });

    const copy = document.createElement("p");
    copy.className = "event-copy";
    copy.textContent = event.interpretationLong;

    const meta = document.createElement("div");
    meta.className = "event-meta";

    const warning = document.createElement("div");
    warning.className = "meta-line";
    warning.innerHTML = `<strong>Atenção:</strong> ${event.warning}`;

    const opportunity = document.createElement("div");
    opportunity.className = "meta-line";
    opportunity.innerHTML = `<strong>Oportunidade:</strong> ${event.opportunity}`;

    meta.append(warning, opportunity);

    card.append(top, categories, copy, meta);
    container.appendChild(card);
  });
}

function renderSelectedDay(monthData, date, clickedCell = null) {
  const panel = document.getElementById("selected-day-panel");
  if (!panel) return;

  document.querySelectorAll(".calendar-cell.is-selected").forEach((cell) => {
    cell.classList.remove("is-selected");
  });

  if (clickedCell) {
    clickedCell.classList.add("is-selected");
  }

  const events = monthData.events.filter((event) => event.date === date);
  const totalIntensity = events.reduce((sum, event) => sum + event.intensity, 0);
  const topAreas = getTopCategoriesFromEvents(events);
  const oracle = getDayOracle(events, totalIntensity);
  const energyLabel = getDayEnergyLabel(events, totalIntensity);

  panel.hidden = false;

  setText("selected-day-date", formatDate(date));
  setText("selected-day-intensity", `${totalIntensity}`);
  setText("selected-day-energy", energyLabel);
  setText("selected-day-subtitle", `Leitura detalhada de ${formatDate(date)}`);
  setText("selected-day-oracle", oracle);

  renderTagList("selected-day-areas", topAreas);
  renderSelectedDayEvents(events);
}

async function init() {
  try {
    const rawMonthData = await loadMonthData("./data/march-2026.json");
    const validation = validateMonthData(rawMonthData);

    if (!validation.valid) {
      console.error("Erros de validação:", validation.errors);
      document.body.innerHTML = `
        <main style="padding: 24px; color: white; background: #111;">
          <h1>Erro de validação no JSON</h1>
          <pre>${validation.errors.join("\n")}</pre>
        </main>
      `;
      return;
    }

    const monthData = normalizeMonthData(rawMonthData);
    renderMonth(monthData);
  } catch (error) {
    console.error(error);
    document.body.innerHTML = `
      <main style="padding: 24px; color: white; background: #111;">
        <h1>Erro ao carregar a aplicação</h1>
        <p>${error.message}</p>
      </main>
    `;
  }
}

init();