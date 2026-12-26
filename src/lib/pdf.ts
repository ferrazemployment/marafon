import type { NotebookState, Tag } from "../types";
import { getTagKind, TAG_STATUS_LABELS } from "../types";
import { getPaletteById } from "./colors";
import { PDF_THEME } from "../styles/tokens";
import { getDayEntryPreviewText } from "./dayEntries";
import {
  formatDateFull,
  formatDateShort,
  formatDurationCompact,
  formatMonthFull,
  getMonthKeyFromDateKey,
  getSessionDurationMs,
} from "./date";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function summarizeLine(text: string, maxLen = 78): string {
  const flat = text.replace(/\s*\n+\s*/g, " · ").trim();
  if (!flat) return "";
  return flat.length > maxLen ? `${flat.slice(0, maxLen - 1)}…` : flat;
}

function getStatusLabel(tag: Tag): string {
  return TAG_STATUS_LABELS[tag.status];
}

/**
 * Generates a print-ready HTML report with real clickable internal PDF links
 * from each index line to its full note section, plus an Hours-by-Demand report.
 * Zero external dependencies — works 100% offline via the browser's Save as PDF.
 */
export function exportReportAsPdf(
  state: NotebookState,
  monthKeys: string[],
  includeSummary = false,
): boolean {
  const win = window.open("", "_blank");
  if (!win) return false;

  const generatedAt = new Date().toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });

  const monthTotals: Array<{ monthKey: string; totalMs: number }> = [];
  const sectionsHtml = [...new Set(monthKeys)].sort().map((monthKey) => {
  // Restrict every part of the report to this month.
  const allEntries = Object.values(state.entries)
    .filter((e) => e.text.trim().length > 0 || e.tagIds.some((id) => state.tags[id] && getTagKind(state.tags[id]) !== "dayOff"))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  const monthEntries = allEntries.filter(
    (e) => getMonthKeyFromDateKey(e.dateKey) === monthKey,
  );
  const activeEntries = monthEntries;
  const scopeLabel = formatMonthFull(monthKey);

  const demands = Object.values(state.tags)
    .filter((t) => getTagKind(t) === "demand" && (t.sessions.some((session) => getMonthKeyFromDateKey(session.dateKey) === monthKey) || activeEntries.some((entry) => entry.tagIds.includes(t.id))))
    .map((t) => ({ ...t, sessions: t.sessions.filter((session) => getMonthKeyFromDateKey(session.dateKey) === monthKey) }))
    .sort((a, b) => {
      const aMs = a.sessions.reduce(
        (acc, s) => acc + getSessionDurationMs(s),
        0,
      );
      const bMs = b.sessions.reduce(
        (acc, s) => acc + getSessionDurationMs(s),
        0,
      );
      return bMs - aMs;
    });

  // Map demand -> unique client tag names sharing any line with that demand
  const demandClients = new Map<string, Set<string>>();
  const demandDays = new Map<string, Set<string>>();

  for (const entry of activeEntries) {
    const clientsOnLine = entry.tagIds
      .map((id) => state.tags[id])
      .filter((t): t is Tag => Boolean(t) && getTagKind(t) === "client");
    for (const tid of entry.tagIds) {
      const tag = state.tags[tid];
      if (!tag || getTagKind(tag) !== "demand") continue;
      if (!demandDays.has(tid)) demandDays.set(tid, new Set());
      demandDays.get(tid)!.add(entry.dateKey);
      if (!demandClients.has(tid)) demandClients.set(tid, new Set());
      if (tag.clientId && state.tags[tag.clientId]) {
        demandClients.get(tid)!.add(state.tags[tag.clientId].name);
      }
      for (const c of clientsOnLine) {
        demandClients.get(tid)!.add(c.name);
      }
    }
  }

  let grandTotalMs = 0;

  const demandRowsHtml = demands
    .map((tag) => {
      const palette = getPaletteById(tag.colorId);
      const totalMs = tag.sessions.reduce(
        (acc, s) => acc + getSessionDurationMs(s),
        0,
      );
      grandTotalMs += totalMs;
      const relatedClients = Array.from(demandClients.get(tag.id) ?? []);
      const days = Array.from(new Set([...(demandDays.get(tag.id) ?? []), ...tag.sessions.map((session) => session.dateKey)])).sort();
      const daysLinksHtml = days
        .map(
          (dk) =>
            activeEntries.some((entry) => entry.dateKey === dk)
              ? `<a class="day-link" href="#detalhe-${escapeHtml(dk)}">${escapeHtml(formatDateShort(dk))}</a>`
              : `<span class="day-link">${escapeHtml(formatDateShort(dk))}</span>`,
        )
        .join(" ");

      return `
        <tr>
          <td>
            <span class="tag-pill" style="color:${palette.ink};border-color:${palette.ink}66;background:${palette.pastel};">
              ${escapeHtml(tag.name)}
            </span>
          </td>
          <td>${relatedClients.length > 0 ? relatedClients.map((c) => escapeHtml(c)).join(", ") : '<span class="muted">—</span>'}</td>
          <td><span class="status-text">${escapeHtml(getStatusLabel(tag))}</span></td>
          <td class="num">${tag.sessions.length}</td>
          <td class="links-cell">${daysLinksHtml || '<span class="muted">—</span>'}</td>
          <td class="num strong">${escapeHtml(formatDurationCompact(totalMs))}</td>
        </tr>
      `;
    })
    .join("");

  const indexRowsHtml = activeEntries
    .map((entry) => {
      const lineTags = entry.tagIds
        .map((id) => state.tags[id])
        .filter((t): t is Tag => Boolean(t) && getTagKind(t) !== "dayOff");

      const clientTagsHtml = lineTags
        .filter((t) => getTagKind(t) === "client")
        .map((t) => {
          const p = getPaletteById(t.colorId);
          return `<span class="mini-pill mini-pill--client" style="color:${p.ink};border-color:${p.ink}88;background:${p.pastel};">Cliente: ${escapeHtml(t.name)}</span>`;
        })
        .join("");

      const demandTagsHtml = lineTags
        .filter((t) => getTagKind(t) === "demand")
        .map((t) => {
          const p = getPaletteById(t.colorId);
          const nestedClient = t.clientId ? state.tags[t.clientId] : undefined;
          const nestedHtml = nestedClient
            ? `<span class="nested-client" style="color:${getPaletteById(nestedClient.colorId).ink};background:${getPaletteById(nestedClient.colorId).pastel};">${escapeHtml(nestedClient.name)}</span>`
            : "";
          return `<span class="mini-pill" style="color:${p.ink};border-color:${p.ink}66;background:${p.pastel};">${nestedHtml}${escapeHtml(t.name)}</span>`;
        })
        .join("");

      // Sum time of sessions that belong to this specific day
      let dayMs = 0;
      for (const tag of demands) {
        for (const sess of tag.sessions) {
          if (sess.dateKey === entry.dateKey) {
            dayMs += getSessionDurationMs(sess);
          }
        }
      }

      const preview = summarizeLine(getDayEntryPreviewText(entry, state.tags));

      return `
        <tr class="index-row">
          <td class="date-cell">
            <a href="#detalhe-${escapeHtml(entry.dateKey)}" class="row-anchor">
              ${escapeHtml(formatDateShort(entry.dateKey))}
            </a>
          </td>
          <td class="summary-cell">
            <a href="#detalhe-${escapeHtml(entry.dateKey)}" class="row-anchor row-anchor--text">
              ${preview ? escapeHtml(preview) : '<span class="muted">(somente tags)</span>'}
              <span class="open-cue">ver conteúdo →</span>
            </a>
            <div class="tags-inline">${clientTagsHtml}${demandTagsHtml}</div>
          </td>
          <td class="num">${dayMs > 0 ? escapeHtml(formatDurationCompact(dayMs)) : '<span class="muted">—</span>'}</td>
        </tr>
      `;
    })
    .join("");

  const detailCardsHtml = activeEntries
    .map((entry) => {
      const lineTags = entry.tagIds
        .map((id) => state.tags[id])
        .filter((t): t is Tag => Boolean(t) && getTagKind(t) !== "dayOff");

      const pillsHtml = lineTags
        .map((t) => {
          const p = getPaletteById(t.colorId);
          const isClient = getTagKind(t) === "client";
          const nestedClient =
            !isClient && t.clientId ? state.tags[t.clientId] : undefined;
          const nestedHtml = nestedClient
            ? `<span class="nested-client" style="color:${getPaletteById(nestedClient.colorId).ink};background:${getPaletteById(nestedClient.colorId).pastel};">${escapeHtml(nestedClient.name)}</span>`
            : "";
          return `<span class="tag-pill ${isClient ? "tag-pill--client" : ""}" style="color:${p.ink};border-color:${p.ink}77;background:${p.pastel};">
            ${nestedHtml}${isClient ? "Cliente · " : ""}${escapeHtml(t.name)}
          </span>`;
        })
        .join("");

      const daySessions: Array<{ tag: Tag; dur: string }> = [];
      for (const tag of demands) {
        for (const sess of tag.sessions) {
          if (sess.dateKey === entry.dateKey) {
            daySessions.push({
              tag,
              dur: formatDurationCompact(getSessionDurationMs(sess)),
            });
          }
        }
      }

      const sessionsHtml =
        daySessions.length > 0
          ? `<div class="detail-sessions">
              <div class="detail-sessions__title">Horas registradas neste dia</div>
              ${daySessions
                .map((ds) => {
                  const p = getPaletteById(ds.tag.colorId);
                  return `<div class="detail-session-row">
                    <span class="sess-tag" style="color:${p.ink};">${escapeHtml(ds.tag.name)}</span>
                    <span class="sess-dur">${escapeHtml(ds.dur)}</span>
                  </div>`;
                })
                .join("")}
            </div>`
          : "";

      const blockText = lineTags
        .filter((tag) => getTagKind(tag) === "demand" && entry.demandNotes?.[tag.id]?.trim())
        .map((tag) => `<p><strong>${escapeHtml(tag.name)}</strong><br/>${escapeHtml(entry.demandNotes![tag.id]).replace(/\n/g, "<br/>")}</p>`)
        .join("");
      const freeText = entry.text.trim()
        ? escapeHtml(entry.text).replace(/\n/g, "<br/>")
        : "";
      const fullText = [blockText, freeText].filter(Boolean).join("<br/>")
        || '<span class="muted">Nenhuma anotação em texto para este dia.</span>';

      return `
        <article class="detail-card" id="detalhe-${escapeHtml(entry.dateKey)}">
          <div class="detail-card__head">
            <h3>${escapeHtml(formatDateFull(entry.dateKey))}</h3>
            <a class="back-link" href="#indice-${escapeHtml(monthKey)}">↑ voltar ao índice</a>
          </div>
          ${pillsHtml ? `<div class="detail-card__tags">${pillsHtml}</div>` : ""}
          <div class="detail-card__body">${fullText}</div>
          ${sessionsHtml}
        </article>
      `;
    })
    .join("");

  monthTotals.push({ monthKey, totalMs: grandTotalMs });
  return `    <section>
      <h2>Horas por Demanda — ${escapeHtml(scopeLabel)}</h2>
      ${
        demands.length > 0
          ? `<table>
              <thead>
                <tr>
                  <th>Demanda</th>
                  <th>Cliente</th>
                  <th>Status</th>
                  <th class="num">Sessões</th>
                  <th>Dias</th>
                  <th class="num">Total</th>
                </tr>
              </thead>
              <tbody>
                ${demandRowsHtml}
                <tr class="total-row">
                  <td colspan="5">Total de Horas do Mês</td>
                  <td class="num">${escapeHtml(formatDurationCompact(grandTotalMs))}</td>
                </tr>
              </tbody>
            </table>`
          : `<p class="muted" style="font-size:12.5px;">Nenhuma demanda neste mês.</p>`
      }
    </section>

    <section id="indice-${escapeHtml(monthKey)}">
      <h2>Índice de Linhas (${escapeHtml(scopeLabel)}) — clique na linha para abrir o conteúdo completo</h2>
      ${
        activeEntries.length > 0
          ? `<table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Resumo &amp; Tags</th>
                  <th class="num">Horas</th>
                </tr>
              </thead>
              <tbody>
                ${indexRowsHtml}
              </tbody>
            </table>`
          : `<p class="muted" style="font-size:12.5px;">Nenhuma linha preenchida neste período.</p>`
      }
    </section>

    ${
      activeEntries.length > 0
        ? `<section class="detail-section">
            <h2>Conteúdo Completo por Linha</h2>
            ${detailCardsHtml}
          </section>`
        : ""
    }
`;
  }).join("\n");
  const scopeLabel = [...new Set(monthKeys)].sort().map(formatMonthFull).join(", ");

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>MARAFON — Relatório PDF (${escapeHtml(scopeLabel)})</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif;
      color: ${PDF_THEME.ink};
      background: ${PDF_THEME.bodyBg};
      line-height: 1.45;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 24px;
      background: ${PDF_THEME.toolbarBg};
      color: ${PDF_THEME.toolbarInk};
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
    }
    .toolbar__tip { font-size: 13px; opacity: 0.88; }
    .toolbar__btn {
      border: none;
      background: ${PDF_THEME.paperBase};
      color: ${PDF_THEME.heading};
      font-weight: 700;
      font-size: 13px;
      padding: 8px 16px;
      border-radius: 7px;
      cursor: pointer;
    }
    .page {
      max-width: 900px;
      margin: 24px auto;
      padding: 36px 42px;
      background: ${PDF_THEME.paper};
      border: 1px solid ${PDF_THEME.border};
      border-radius: 8px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
    }
    .report-head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      padding-bottom: 14px;
      border-bottom: 2px solid ${PDF_THEME.heading};
      margin-bottom: 24px;
    }
    .brand {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.16em;
      color: ${PDF_THEME.inkStrong};
    }
    .meta {
      text-align: right;
      font-size: 12px;
      color: ${PDF_THEME.inkSoft};
    }
    h2 {
      font-size: 14px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: ${PDF_THEME.heading};
      margin: 26px 0 10px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
    }
    th, td {
      padding: 8px 10px;
      border-bottom: 1px solid ${PDF_THEME.borderSoft};
      text-align: left;
      vertical-align: top;
    }
    th {
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: ${PDF_THEME.inkMid};
      background: ${PDF_THEME.tableHeadBg};
      border-bottom: 1.5px solid ${PDF_THEME.borderStrong};
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .strong { font-weight: 700; }
    .muted { color: ${PDF_THEME.inkFaint}; }
    .total-row td {
      font-weight: 700;
      background: ${PDF_THEME.tableHeadBg};
      border-top: 1.5px solid ${PDF_THEME.heading};
      border-bottom: none;
    }
    .tag-pill, .mini-pill {
      display: inline-block;
      border: 1px solid;
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
    }
    .mini-pill {
      font-size: 10px;
      padding: 1px 6px;
      margin-right: 4px;
      margin-top: 4px;
    }
    .mini-pill--client, .tag-pill--client {
      border-radius: 5px;
      border-style: dashed;
    }
    .nested-client {
      display: inline-block;
      border-radius: 4px;
      padding: 0 5px;
      margin-right: 5px;
      font-size: 9.5px;
      font-weight: 700;
      border: 1px solid rgba(0, 0, 0, 0.1);
    }
    .day-link {
      display: inline-block;
      color: ${PDF_THEME.heading};
      text-decoration: underline;
      font-size: 11px;
      margin-right: 6px;
      margin-bottom: 2px;
    }
    .row-anchor {
      color: ${PDF_THEME.heading};
      text-decoration: none;
      font-weight: 600;
    }
    .row-anchor--text {
      color: ${PDF_THEME.ink};
      font-weight: 500;
      display: inline;
    }
    .row-anchor:hover { text-decoration: underline; }
    .open-cue {
      margin-left: 6px;
      font-size: 10.5px;
      color: ${PDF_THEME.heading};
      font-weight: 600;
    }
    .date-cell { white-space: nowrap; width: 92px; }
    .detail-section { margin-top: 32px; page-break-before: always; }
    .detail-card {
      border: 1px solid ${PDF_THEME.borderCard};
      border-left: 4px solid ${PDF_THEME.heading};
      background: ${PDF_THEME.paperTop};
      border-radius: 6px;
      padding: 14px 18px;
      margin-bottom: 14px;
      page-break-inside: avoid;
    }
    .detail-card__head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 8px;
    }
    .detail-card__head h3 {
      margin: 0;
      font-size: 14px;
      color: ${PDF_THEME.heading};
    }
    .back-link {
      font-size: 11px;
      color: ${PDF_THEME.inkBack};
      text-decoration: none;
    }
    .detail-card__tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 10px;
    }
    .detail-card__body {
      font-size: 13px;
      color: ${PDF_THEME.inkDeep};
      line-height: 1.55;
      padding: 8px 0 4px;
      border-top: 1px dashed ${PDF_THEME.borderDashed};
    }
    .detail-sessions {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid ${PDF_THEME.borderSession};
      font-size: 11.5px;
    }
    .detail-sessions__title {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: ${PDF_THEME.inkMuted};
      margin-bottom: 4px;
    }
    .detail-session-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 2px 0;
    }
    .sess-tag { font-weight: 600; flex: 1; }
    .sess-range { color: ${PDF_THEME.inkRange}; font-variant-numeric: tabular-nums; }
    .sess-dur { font-weight: 700; min-width: 56px; text-align: right; font-variant-numeric: tabular-nums; }
    @media print {
      body { background: ${PDF_THEME.white}; }
      .toolbar { display: none !important; }
      .page {
        margin: 0;
        padding: 10mm 8mm;
        border: none;
        box-shadow: none;
        max-width: none;
      }
      a { color: ${PDF_THEME.heading}; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span class="toolbar__tip">Dica: escolha <strong>“Salvar como PDF”</strong> no destino para gerar o PDF com links clicáveis em cada linha.</span>
    <button type="button" class="toolbar__btn" onclick="window.print()">Salvar como PDF / Imprimir</button>
  </div>

  <main class="page">
    <header class="report-head">
      <div>
        <div class="brand">MARAFON</div>
        <div style="font-size:12.5px;color:${PDF_THEME.inkSubtitle};margin-top:4px;">Relatório de Horas por Demanda &amp; Diário</div>
      </div>
      <div class="meta">
        <div><strong>Período:</strong> ${escapeHtml(scopeLabel)}</div>
        <div>Gerado em ${escapeHtml(generatedAt)}</div>
      </div>
    </header>

    ${sectionsHtml}
    ${includeSummary ? `<section class="report-summary">
      <h2>Resumo total de horas</h2>
      <table>
        <thead><tr><th>Mês</th><th class="num">Total</th></tr></thead>
        <tbody>
          ${monthTotals.map(({ monthKey, totalMs }) => `<tr><td>${escapeHtml(formatMonthFull(monthKey))}</td><td class="num">${escapeHtml(formatDurationCompact(totalMs))}</td></tr>`).join("")}
          <tr class="total-row"><td>Total geral</td><td class="num">${escapeHtml(formatDurationCompact(monthTotals.reduce((sum, month) => sum + month.totalMs, 0)))}</td></tr>
        </tbody>
      </table>
    </section>` : ""}
  </main>

  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
