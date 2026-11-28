/** The DOM overlay: timeline indicator, objective, prompts, dialogue, readers, journal, menus. */
import { segSvg } from './SevenSeg';
import { highlight } from './Highlight';
import type { Timeline } from '../state/types';
import type { DialogueView, Line, LineView } from '../dialogue/Dialogue';
import { SPEAKER_NAME } from '../dialogue/Dialogue';
import type { Readable, Block } from '../dialogue/readables';
import { ROOMS, type RoomName } from '../world/Layout';
import type { CardView } from '../mission/Knowledge';
import { familyPhoto } from './Illustrations';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;

export const TIMELINE_COLOR: Record<Timeline, string> = {
  past: '#f0a848',
  present: '#8fb8e0',
  future: '#b99cff',
};
const NEEDLE: Record<Timeline, number> = { past: 120, present: 180, future: 240 };
/** The three pages of the field log. */
export type LogPage = 'knowledge' | 'changes' | 'talk';

const SCROLL_PANES = ['#journal .log-detail', '#journal .log-changes', '#journal .log-talk', '#reader .body'];

export class UI implements DialogueView {
  private toastTimer = 0;
  private barkTimer = 0;
  private objectiveText = '';
  private logNoteTimer = 0;
  private locksKey = '';
  private dlgText = $('#dialogue .text');
  private dlgWho = $('#dialogue .who');
  private dlgChoices = $('#dialogue .choices');
  private dlgMore = $('#dialogue .more');
  private dlgBack = $('#dialogue .back');
  private dlgReview = $('#dialogue .review');
  /** A line from earlier: show it whole, with no typing. */
  private forceFull = false;
  private choicesOn = false;
  private fullText = '';
  private shownChars = -1;

  show(id: string, on: boolean): void {
    $(id).classList.toggle('hidden', !on);
  }

  isOpen(id: string): boolean {
    return !$(id).classList.contains('hidden');
  }

  constructor() {
    // The scroll panes update their fade and hint when they scroll.
    for (const sel of SCROLL_PANES) $(sel).addEventListener('scroll', () => this.refreshScroll());
  }

  /** The pane that the mouse wheel scrolls now: the log's text, the log's change list, or a reader card. */
  private activePane(): HTMLElement | null {
    if (this.isOpen('#reader')) return $('#reader .body');
    if (this.isOpen('#journal')) {
      const j = $('#journal');
      if (j.classList.contains('page-changes')) return $('#journal .log-changes');
      if (j.classList.contains('page-talk')) return $('#journal .log-talk');
      return $('#journal .log-detail');
    }
    return null;
  }

  /** Scroll the open pane (the mouse is locked to the view, so the scrollbar itself cannot be dragged). */
  scrollActive(dy: number): void {
    this.activePane()?.scrollBy({ top: dy, behavior: 'smooth' });
  }

  /** A soft fade at an edge where there is more text, and the "Wheel · Scroll" hint when a pane can scroll. */
  refreshScroll(): void {
    for (const sel of SCROLL_PANES) {
      const el = $(sel);
      // A few pixels do not count: the blocks slide in by 6 px when a card opens.
      const below = el.scrollHeight - el.scrollTop - el.clientHeight > 12;
      const above = el.scrollTop > 12;
      el.style.setProperty('--fade-top', above ? '40px' : '0px');
      el.style.setProperty('--fade-bottom', below ? '48px' : '0px');
    }
    for (const box of ['#reader', '#journal']) {
      const pane = this.isOpen(box) ? this.activePane() : null;
      $(box).classList.toggle('scrollable', !!pane && pane.scrollHeight > pane.clientHeight + 12);
    }
  }

  setTimeline(current: Timeline, target: Timeline | null, progress: number): void {
    const col = target && progress > 0.5 ? TIMELINE_COLOR[target] : TIMELINE_COLOR[current];
    document.documentElement.style.setProperty('--tl', col);
    document.querySelectorAll<HTMLElement>('.tl-node').forEach((n) => {
      const t = n.dataset.t as Timeline;
      const shown = target && progress > 0.5 ? target : current;
      n.classList.toggle('active', t === shown);
      n.classList.toggle('target', !!target && t === target && t !== shown);
    });
    const a = NEEDLE[current];
    const b = target ? NEEDLE[target] : a;
    $('.tl-needle').style.transform = `rotate(${a + (b - a) * progress}deg)`;
  }

  /** The hint: the exact objective. It shows only when the player asks for it (H). */
  setObjective(text: string, visible: boolean): void {
    const el = $('#objective');
    el.classList.toggle('show', visible && !!text);
    if (text === this.objectiveText) return;
    this.objectiveText = text;
    el.querySelector<HTMLElement>('.text')!.textContent = text;
    if (visible) {
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
    }
  }

  /**
   * The time strip shows only what the player knows: nothing before the first jump,
   * then the past and the present, then the future. `hide` hides the whole HUD (during the wake-up).
   */
  setLocks(l: { past: boolean; future: boolean; tracker: boolean }): void {
    const key = `${l.past}${l.future}${l.tracker}`;
    if (key === this.locksKey) return;
    this.locksKey = key;
    $('#hud').classList.toggle('has-tracker', l.tracker);
    $('#timeline').classList.toggle('unknown', !l.past);
    document.querySelector<HTMLElement>('.tl-node[data-t="future"]')!.classList.toggle('unknown', !l.future);
  }

  /** Time echo markers on the screen. x and y are in normalized device coordinates (-1..1). */
  setEchoes(list: { x: number; y: number; behind: boolean; color: string }[]): void {
    const box = $('#echoes');
    while (box.children.length < list.length) {
      const d = document.createElement('div');
      d.className = 'echo';
      box.appendChild(d);
    }
    Array.from(box.children).forEach((el, i) => {
      const e = list[i];
      const h = el as HTMLElement;
      if (!e || e.behind) {
        h.style.display = 'none';
        return;
      }
      h.style.display = '';
      h.style.left = `${((e.x + 1) / 2) * 100}%`;
      h.style.top = `${((1 - e.y) / 2) * 100}%`;
      h.style.setProperty('--c', e.color);
    });
  }

  /** A toast message is on screen now. */
  toastBusy(): boolean {
    return this.toastTimer > 0;
  }

  /** The shield backup countdown. null hides it. */
  setCountdown(left: number | null, total: number, stopped: boolean): void {
    const el = $('#countdown');
    el.classList.toggle('hidden', left === null);
    if (left === null) return;
    const s = Math.max(0, Math.ceil(left));
    el.querySelector<HTMLElement>('.v')!.innerHTML = segSvg(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    el.querySelector<HTMLElement>('.fill')!.style.width = `${Math.max(0, (left / total) * 100)}%`;
    el.classList.toggle('urgent', left < 15);
    el.querySelector<HTMLElement>('.state')!.textContent = stopped
      ? 'Generator STOPPED. Turn the coupler, then start the generator.'
      : 'Generator running. You can stop it now (generator room).';
  }

  /** A short note at the top right: the log has a new entry. */
  logNote(title: string): void {
    const el = $('#lognote');
    el.querySelector<HTMLElement>('.t')!.textContent = title;
    el.classList.add('show');
    this.logNoteTimer = 4.5;
  }

  setLogPage(page: LogPage): void {
    const j = $('#journal');
    j.classList.toggle('page-knowledge', page === 'knowledge');
    j.classList.toggle('page-changes', page === 'changes');
    j.classList.toggle('page-talk', page === 'talk');
    j.querySelectorAll<HTMLElement>('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === page));
    requestAnimationFrame(() => this.refreshScroll());
  }

  /** Draw the knowledge map and the detail of the selected card. */
  setLog(views: CardView[], links: [string, string][], selected: string | null, photos: Record<string, string> = {}): void {
    const W = 210;
    const H = 124;
    const PH = 84;
    const byId = new Map(views.map((v) => [v.card.id, v]));
    let svg = '';
    for (const [a, b] of links) {
      const A = byId.get(a);
      const B = byId.get(b);
      if (!A || !B) continue;
      svg += `<line class="link" x1="${A.card.x}" y1="${A.card.y}" x2="${B.card.x}" y2="${B.card.y}"/>`;
    }
    for (const v of views) {
      const { x, y } = v.card;
      const cls = ['node', v.rumour ? 'rumour' : '', v.card.id === selected ? 'sel' : ''].join(' ');
      svg += `<g class="${cls}"><rect x="${x - W / 2}" y="${y - H / 2}" width="${W}" height="${H}" rx="8"/>`;
      // The photo (or an empty frame, until the photo is taken).
      const px = x - W / 2 + 6;
      const py = y - H / 2 + 6;
      const photo = photos[v.card.id];
      svg += `<clipPath id="ph-${v.card.id}"><rect x="${px}" y="${py}" width="${W - 12}" height="${PH}" rx="5"/></clipPath>`;
      if (photo)
        svg += `<image class="photo" href="${photo}" x="${px}" y="${py}" width="${W - 12}" height="${PH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#ph-${v.card.id})"/>`;
      else svg += `<rect class="nophoto" x="${px}" y="${py}" width="${W - 12}" height="${PH}" rx="5"/>`;
      const fit = v.card.title.length > 15 ? ` textLength="${W - 26}" lengthAdjust="spacingAndGlyphs"` : '';
      svg += `<text x="${x}" y="${y + H / 2 - 17}"${fit}>${escapeHtml(v.card.title)}</text>`;
      if (v.open.length) svg += `<text class="qmark" x="${x + W / 2 - 14}" y="${y - H / 2 + 14}">?</text>`;
      if (v.fresh) svg += `<circle class="dot" cx="${x - W / 2 + 12}" cy="${y - H / 2 + 12}" r="6"/>`;
      svg += '</g>';
    }
    const map = $('#journal .log-map');
    map.innerHTML = svg;
    // Zoom to the known cards. Keep a minimum size, so that a few cards do not look huge.
    if (views.length) {
      const xs = views.map((v) => v.card.x);
      const ys = views.map((v) => v.card.y);
      let x0 = Math.min(...xs) - W / 2 - 30;
      let x1 = Math.max(...xs) + W / 2 + 30;
      let y0 = Math.min(...ys) - H / 2 - 30;
      let y1 = Math.max(...ys) + H / 2 + 30;
      const minW = 620;
      const minH = 400;
      if (x1 - x0 < minW) {
        const c = (x0 + x1) / 2;
        x0 = c - minW / 2;
        x1 = c + minW / 2;
      }
      if (y1 - y0 < minH) {
        const c = (y0 + y1) / 2;
        y0 = c - minH / 2;
        y1 = c + minH / 2;
      }
      map.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
    }
    const sel = selected ? byId.get(selected) : undefined;
    const detail = $('#journal .log-detail');
    if (!sel) {
      detail.innerHTML = '<div class="empty">Nothing yet. Look around. Talk to people. Read things.</div>';
      return;
    }
    let html = `<h3>${escapeHtml(sel.card.title)}</h3>`;
    const big = photos[sel.card.id];
    if (big) html += `<img class="log-photo" src="${big}" alt="">`;
    if (!sel.facts.length) html += '<p class="empty">I only have questions about this.</p>';
    // Names, places, years and numbers stand out, so that the important words are easy to find.
    html += sel.facts.map((t) => `<p>${highlight(t, t.length, true)}</p>`).join('');
    html += sel.open.map((t) => `<p class="q">${highlight(t, t.length, true)}</p>`).join('');
    html += sel.solved.map((t) => `<p class="q done">${highlight(t, t.length, true)}</p>`).join('');
    detail.innerHTML = html;
    detail.scrollTop = 0;
    requestAnimationFrame(() => this.refreshScroll());
  }

  private locationText = '';
  setLocation(text: string, tag = 'Location'): void {
    if (text + tag === this.locationText) return;
    this.locationText = text + tag;
    const el = $('#location');
    el.querySelector<HTMLElement>('.lbl')!.textContent = tag;
    el.querySelector<HTMLElement>('.v')!.textContent = text;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  setPrompt(label: string | null): void {
    $('#prompt').innerHTML = label ? `<b>E</b><span>${escapeHtml(label)}</span>` : '';
    $('#crosshair').classList.toggle('on', !!label);
  }

  /** A large title card for the start of an act. */
  actCard(sub: string, title: string): void {
    const el = $('#actcard');
    el.querySelector<HTMLElement>('.sub')!.textContent = sub;
    el.querySelector<HTMLElement>('.title')!.textContent = title;
    el.classList.add('show');
    clearTimeout(this.actTimer);
    this.actTimer = window.setTimeout(() => el.classList.remove('show'), 4200);
  }
  private actTimer = 0;

  toast(text: string, tag = '', seconds = 4.5): void {
    const el = $('#toast');
    el.innerHTML = (tag ? `<span class="tag">${escapeHtml(tag)}</span>` : '') + escapeHtml(text);
    el.classList.add('show');
    this.toastTimer = seconds;
  }

  bark(who: string, text: string, seconds = 3.6): void {
    const el = $('#bark');
    el.innerHTML = (who ? `<span class="who">${escapeHtml(who)}</span>` : '') + highlight(text);
    el.classList.add('show');
    this.barkTimer = seconds;
  }

  update(dt: number, typedChars: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) $('#toast').classList.remove('show');
    }
    if (this.logNoteTimer > 0) {
      this.logNoteTimer -= dt;
      if (this.logNoteTimer <= 0) $('#lognote').classList.remove('show');
    }
    if (this.barkTimer > 0) {
      this.barkTimer -= dt;
      if (this.barkTimer <= 0) $('#bark').classList.remove('show');
    }
    // Typewriter for the dialogue.
    const n = this.forceFull ? this.fullText.length : Math.min(this.fullText.length, Math.floor(typedChars));
    if (n !== this.shownChars) {
      this.shownChars = n;
      this.dlgText.innerHTML = highlight(this.fullText, n);
      this.dlgMore.style.opacity = n >= this.fullText.length && !this.choicesOn ? '0.6' : '0';
    }
  }

  // ---------- DialogueView ----------
  showLine(line: Line, view: LineView = {}): void {
    this.choicesOn = false;
    this.forceFull = !!view.full;
    this.dlgBack.classList.toggle('on', !!view.canBack);
    this.dlgReview.textContent = view.review ? `Earlier · ${view.review.at} of ${view.review.of}` : '';
    this.dlgReview.classList.toggle('on', !!view.review);
    $('#dialogue').classList.toggle('reviewing', !!view.review);
    this.dlgMore.innerHTML = view.review ? '<b>E</b>Forward' : '<b>E</b>Next';
    this.show('#dialogue', true);
    this.dlgChoices.innerHTML = '';
    this.dlgWho.textContent = SPEAKER_NAME[line.who];
    this.dlgWho.className = 'who ' + line.who;
    this.dlgText.className = 'text ' + line.who;
    this.fullText = line.text;
    this.shownChars = -1;
    this.dlgText.textContent = '';
  }

  showChoices(options: string[], canBack = false): void {
    this.choicesOn = true;
    this.forceFull = false;
    this.dlgBack.classList.toggle('on', canBack);
    this.dlgReview.classList.remove('on');
    $('#dialogue').classList.remove('reviewing');
    this.show('#dialogue', true);
    this.dlgWho.textContent = 'You';
    this.dlgWho.className = 'who you';
    this.fullText = '';
    this.dlgText.textContent = '';
    this.dlgMore.style.opacity = '0';
    this.dlgChoices.innerHTML = options.map((o, i) => `<div><b>${i + 1}</b>${highlight(o)}</div>`).join('');
  }

  hide(): void {
    this.show('#dialogue', false);
    this.fullText = '';
  }

  // ---------- Reader ----------
  private settleTimer = 0;

  openReader(r: Readable): void {
    const card = $('#reader .card');
    card.className = 'card ' + (r.style ?? 'terminal');
    card.querySelector<HTMLElement>('.title')!.textContent = r.title;
    const img = r.image === 'family-photo' ? `<img class="photo" alt="An old photo: a girl, a small boy on his father's shoulders, and their father, on a hill on Tessaly." src="${familyPhoto().toDataURL()}">` : '';
    const blocks = (r.blocks ?? []).map((bl, i) => renderBlock(bl, i)).join('');
    const body = card.querySelector<HTMLElement>('.body')!;
    body.innerHTML = img + blocks + r.body.map((b) => `<p>${escapeHtml(b)}</p>`).join('');
    body.scrollTop = 0;
    this.show('#reader', true);
    // The meters fill up after the card opens.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        body.querySelectorAll<HTMLElement>('.meter .fill').forEach((f) => (f.style.width = f.dataset.w ?? '0%'));
      }),
    );
    // No scroll hint until the blocks have settled (see below).
    $('#reader').classList.remove('scrollable');
    body.style.setProperty('--fade-top', '0px');
    body.style.setProperty('--fade-bottom', '0px');
    // Check again when the blocks have finished their slide-in (then the content has its real height).
    const settle = (r.blocks?.length ?? 0) * 90 + 500;
    body.style.overflowY = 'hidden'; // No scrollbar flash while the blocks slide in.
    clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => {
      body.style.overflowY = '';
      this.refreshScroll();
    }, settle);
  }

  setJournal(entries: LinkView[]): void {
    const list = $('#journal .list');
    list.innerHTML = entries.length
      ? entries.map((e) => `<div class="entry ${e.holds ? '' : 'gone'}">${linkHtml(e)}</div>`).join('')
      : '<div class="empty">Nothing yet. Change something in the past, then look at the present.</div>';
    requestAnimationFrame(() => this.refreshScroll());
  }

  /** The "What they said" page: the recent conversations, newest first, with the names highlighted. */
  setTalk(entries: { title: string; year: string; lines: { who: string; text: string }[] }[]): void {
    const list = $('#journal .talk-list');
    const shown = entries.filter((e) => e.lines.length);
    list.innerHTML = shown.length
      ? shown
          .map(
            (e) =>
              `<div class="talk"><div class="head">${escapeHtml(e.title)} · ${escapeHtml(e.year)}</div>${e.lines
                .map((l) => `<p class="${l.who === 'You' ? 'you' : ''}"><b>${escapeHtml(l.who)}</b>${highlight(l.text)}</p>`)
                .join('')}</div>`,
          )
          .join('')
      : '<div class="empty">Nobody has talked to you yet.</div>';
    requestAnimationFrame(() => this.refreshScroll());
  }

  /** A cause and effect the player just saw: two photos with an arrow, for a few seconds. */
  causeCard(e: LinkView): void {
    const el = $('#cause-card');
    el.innerHTML = `<div class="head">Cause and effect</div><div class="link">${linkHtml(e)}</div>`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.causeTimer);
    this.causeTimer = window.setTimeout(() => el.classList.remove('show'), 9000);
  }
  private causeTimer = 0;

  fade(on: boolean): void {
    $('#fade').classList.toggle('on', on);
  }

  /** Show the ending lines one by one. */
  async playEnding(lines: { text: string; cls?: string; wait?: number }[]): Promise<void> {
    const box = $('#ending .cards');
    box.innerHTML = '';
    this.show('#ending', true);
    $('#btn-again').classList.add('hidden');
    for (const l of lines) {
      if (l.cls === 'clear') {
        await sleep(1200);
        box.querySelectorAll('.line').forEach((n) => n.classList.remove('show'));
        await sleep(1700);
        box.innerHTML = '';
        continue;
      }
      const p = document.createElement('p');
      p.className = 'line ' + (l.cls ?? '');
      p.textContent = l.text;
      box.appendChild(p);
      await sleep(60);
      p.classList.add('show');
      await sleep(l.wait ?? 2600);
    }
    $('#btn-again').classList.remove('hidden');
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

// ---------- Console widgets ----------

export interface LinkView {
  cause: string;
  effect: string;
  causeYear: string;
  effectYear: string;
  causeImg: string | null;
  effectImg: string | null;
  holds: boolean;
}

/** Then → now: a photo and a text on each side. */
function linkHtml(e: LinkView): string {
  const side = (cls: string, img: string | null, year: string, tag: string, text: string) =>
    `<div class="side ${cls}"><div class="pic">${img ? `<img src="${img}" alt="">` : '<span class="nopic"></span>'}<span class="year">${year} · ${tag}</span></div><p>${escapeHtml(text)}</p></div>`;
  return `${side('c', e.causeImg, e.causeYear, 'then', e.cause)}<div class="arrow">→</div>${side('e', e.effectImg, e.effectYear, 'now', e.effect)}`;
}

function renderBlock(b: Block, i: number): string {
  const delay = `style="animation-delay:${i * 90}ms"`;
  switch (b.kind) {
    case 'rows':
      return `<div class="w status" ${delay}>${b.rows
        .map(
          (row) =>
            `<div class="row"><span class="k">${escapeHtml(row.label)}</span><span class="v ${row.tone ?? ''}">${escapeHtml(row.value)}</span>${
              row.note ? `<span class="n">${escapeHtml(row.note)}</span>` : ''
            }</div>`,
        )
        .join('')}</div>`;
    case 'meter': {
      const over = b.value > 1;
      const w = `${Math.round(Math.min(1, Math.max(0, b.value)) * 100)}%`;
      const edge = b.mark !== undefined && b.mark > 0.9 ? 'edge' : '';
      const mark = b.mark !== undefined ? `<span class="mark ${edge}" style="left:calc(${b.mark * 100}% - 1px)"><i>${escapeHtml(b.markLabel ?? '')}</i></span>` : '';
      return `<div class="w meter ${b.tone ?? ''} ${over ? 'over' : ''} ${b.mark !== undefined ? 'has-mark' : ''}" ${delay}>
        <div class="top"><span class="k">${escapeHtml(b.label)}</span><span class="v">${escapeHtml(b.text)}</span></div>
        <div class="bar"><span class="fill" data-w="${w}"></span>${mark}</div></div>`;
    }
    case 'alert':
      return `<div class="w alert ${b.tone}" ${delay}><span class="icon">${b.tone === 'good' ? '✓' : '!'}</span><span>${escapeHtml(b.text)}</span></div>`;
    case 'log':
      return `<div class="w log" ${delay}>${b.entries
        .map(
          (e, j) =>
            `<div class="entry ${e.tone ?? ''}" style="animation-delay:${i * 90 + 150 + j * 220}ms"><span class="t">${escapeHtml(e.time)}</span><span class="x">${escapeHtml(e.text)}</span></div>`,
        )
        .join('')}</div>`;
    case 'glyph':
      return `<div class="w glyph" ${delay}><span class="tile">${escapeHtml(b.glyph)}</span><span class="info"><span class="k">${escapeHtml(b.label)}</span>${
        b.note ? `<span class="n">${escapeHtml(b.note)}</span>` : ''
      }</span></div>`;
    case 'text':
      return `<p class="w" ${delay}>${escapeHtml(b.text)}</p>`;
    case 'pulse':
      return `<div class="w pulse" ${delay}><span class="k">${escapeHtml(b.label)}</span><span class="dots"><i></i><i></i><i></i></span></div>`;
    case 'map':
      return `<div class="w map" ${delay}>${stationMapSvg(b.you)}</div>`;
    case 'seg': {
      // An LED bar of 24 cells: lit up to the level, red past the limit, one marked cell at the limit.
      let bar = '';
      if (b.level !== undefined && b.max) {
        const n = 24;
        const lit = Math.round((Math.min(b.max, b.level) / b.max) * n);
        const lim = b.limit !== undefined ? Math.round((b.limit / b.max) * n) : n + 1;
        for (let k = 0; k < n; k++) bar += `<i class="${k < lit ? (k >= lim ? 'lit over' : 'lit') : ''} ${k === lim - 1 ? 'limit' : ''}"></i>`;
        bar = `<div class="ledbar">${bar}</div>`;
      }
      return `<div class="w seg-box ${b.tone ?? ''}" ${delay}><div class="lbl">${escapeHtml(b.label)}</div><div class="lcd">${segSvg(b.value.padStart(3, ' '))}<span class="unit">${escapeHtml(b.unit ?? '')}</span></div>${bar}</div>`;
    }
    case 'lamps':
      return `<div class="w lamps" ${delay}>${b.rows
        .map((r) => `<div class="lamp-row"><i class="lamp ${r.tone ?? ''}"></i><span class="k">${escapeHtml(r.label)}</span><span class="v ${r.tone ?? ''}">${escapeHtml(r.value)}</span></div>`)
        .join('')}</div>`;
  }
}

/** The station map: the rooms from the layout, the doors, the pad, the hangar and a "you are here" marker. */
function stationMapSvg(you: { x: number; z: number }): string {
  const x0 = -24;
  const z0 = -24;
  const s = 7.2;
  const X = (x: number) => ((x - x0) * s).toFixed(1);
  const Z = (z: number) => ((z - z0) * s).toFixed(1);
  const names: Record<RoomName, string> = {
    hall: 'MAIN HALL',
    gen: 'GENERATOR',
    pump: 'PUMP ROOM',
    workshop: 'WORKSHOP',
    corridor: '',
    control: 'CONTROL ROOM',
    tunnel: '',
    hangar: 'HANGAR',
  };
  let out = `<svg viewBox="0 0 ${(60 * s).toFixed(0)} ${(70 * s).toFixed(0)}" xmlns="http://www.w3.org/2000/svg">`;
  // The landing pad and the comms tower (outside).
  out += `<circle class="pad" cx="${X(0)}" cy="${Z(34)}" r="${5 * s}"/><text class="lbl small" x="${X(0)}" y="${Z(34)}">LANDING PAD</text>`;
  out += `<circle class="tower" cx="${X(31.5)}" cy="${Z(-14)}" r="${1.2 * s}"/><text class="lbl small" x="${X(31.5)}" y="${Z(-17)}">TOWER</text>`;
  for (const [name, r] of Object.entries(ROOMS) as [RoomName, { minX: number; maxX: number; minZ: number; maxZ: number }][]) {
    out += `<rect class="room ${name}" x="${X(r.minX)}" y="${Z(r.minZ)}" width="${((r.maxX - r.minX) * s).toFixed(1)}" height="${((r.maxZ - r.minZ) * s).toFixed(1)}" rx="4"/>`;
    if (names[name]) out += `<text class="lbl" x="${X((r.minX + r.maxX) / 2)}" y="${Z((r.minZ + r.maxZ) / 2)}">${names[name]}</text>`;
  }
  // You are here.
  out += `<g class="you"><circle cx="${X(you.x)}" cy="${Z(you.z)}" r="9"/><circle class="ring" cx="${X(you.x)}" cy="${Z(you.z)}" r="9"/></g>`;
  out += `<text class="lbl you-t" x="${X(you.x)}" y="${Z(you.z + 3.2)}">YOU ARE HERE</text>`;
  out += `<text class="lbl small north" x="${X(-21)}" y="${Z(-21)}">N ↑</text>`;
  return out + '</svg>';
}
