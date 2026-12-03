import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { PartiesService } from '../data/parties.service';
import { screenOf } from '../site/sections';

export interface BackLink {
  /** Internal URL to go to (path + query). */
  url: string;
  /** Where it goes, as the reader knows that page: "Chega", "Iniciativas"… */
  label: string;
}

/** Top-level pages: their menu name. */
const SECTION_LABEL: Record<string, string> = {
  '': 'Início', partidos: 'Partidos', deputados: 'Deputados', iniciativas: 'Iniciativas', votacoes: 'Votações', governo: 'Governo',
  'vota-tu': 'Vota tu', procurar: 'Procurar', sobre: 'Sobre', parlamento: 'Parlamento', financas: 'Finanças', influencia: 'Influência',
  concorrencia: 'Concorrência', barometro: 'Concorrência', agenda: 'Agenda', orcamento: 'Orçamento', municipios: 'Municípios', mercado: 'Oportunidades',
  contratos: 'Contratos', ministerios: 'Contratos', categorias: 'Contratos', empresas: 'Para empresas', entidades: 'Entidades', seguir: 'Seguidos', temas: 'Temas', acompanhar: 'Acompanhar'
};

/** Detail pages and their fixed parent, used when the address does not say where the reader came from. */
const PARENT: Record<string, string> = { partido: '/partidos', deputado: '/deputados', ministro: '/governo', votacao: '/votacoes', iniciativa: '/iniciativas', 'vota-tu': '/vota-tu', barometro: '/concorrencia', entidade: '/entidades' };

/** Longest "voltar" kept: each page carries its own, so the chain nests; past this the oldest steps are dropped. */
const MAX_VOLTAR = 1500;

/**
 * "← Voltar" without the browser history: the address remembers where the reader came from.
 *
 * A link clicked inside a page (not the header, the tab bar, the footer or this back link: those start a new section)
 * gives the new address ?voltar=<the previous address>. That address keeps its own
 * ?voltar, so going back again and again walks the whole way, survives a reload and can be shared.
 * Without ?voltar (opened from outside), a fixed parent: partido → Partidos, votação → Votações, a list
 * filtered by a party → that party. Top-level pages without one show nothing: the menu is there.
 */
@Injectable({ providedIn: 'root' })
export class BackService {
  private readonly router = inject(Router);
  private readonly parties = toSignal(inject(PartiesService).file$);

  /** Page names seen in this visit (from the tab title), so a link back can say "Chega" or "Votação 123/XVII". */
  // Kept for the tab's session, so a reload still names the steps ("Ana", not "Deputado"). Storage may be blocked: then memory only.
  private readonly titles = new Map<string, string>(readTitles());
  private readonly url = signal('/');
  private from: string | null = null;
  /** Where the last click was: the site's own menus (header, footer, the back link, the section's card strip) or the page content. */
  private clickedChrome = false;
  /** The last click was a card of the section's strip: a move sideways, whose trail starts at the section's landing page. */
  private clickedCard = false;
  private sideways = false;

  /** This page's name, as the page puts it in the tab title (pageTitle); null until its data is in. */
  readonly name = signal<string | null>(null);
  /** The last step of the trail: the page's name, or its menu name for list pages (they set no name). */
  readonly current = computed(() => {
    const seg = segments(this.url());
    return this.name() ?? (seg.length <= 1 ? SECTION_LABEL[seg[0] ?? ''] ?? '' : '');
  });

  /**
   * The trail: every step back along the nested ?voltar, oldest first ("Deputados › Ana › Rui").
   * Coming back to a page already in the trail cuts it there, so going back and forth does not grow it.
   */
  readonly crumbs = computed<{ root: BackLink; cut: boolean; prev: BackLink | null } | null>(() => {
    const here = this.url();
    let steps: BackLink[] = [];
    for (let at = here; steps.length < 20; ) {
      const b = this.resolve(at);
      if (!b) break;
      steps.unshift(b);
      // A step without ?voltar ends the chain with its fixed parent (deputado → Deputados).
      if (!this.hasVoltar(at)) break;
      at = b.url;
    }
    const again = steps.findIndex(x => pathOf(x.url) === pathOf(here));
    if (again >= 0) steps = steps.slice(0, again);
    if (!steps.length) return null;
    // Where it started, one step back, and "…" for anything between.
    return { root: steps[0], cut: steps.length > 2, prev: steps.length > 1 ? steps[steps.length - 1] : null };
  });

  constructor() {
    // Capture phase: runs before the router handles the click.
    document.addEventListener('click', e => {
      const t = e.target as Element | null;
      // The phone's tab bar too: a tab is a new start, never a step to come back from (it used to nest ?voltar= six deep).
      // The page-top "Verificado" link too: it goes to the sources page like a menu item does, and used to leave "Início › Fontes" there
      // while the same page opened from the tabs showed no trail.
      this.clickedChrome = !!t?.closest?.('.masthead, footer, .page-back, vp-section-nav, .tabbar, .page-top');
      this.clickedCard = !!t?.closest?.('vp-section-nav .sn-card');
    }, true);
    this.router.events.subscribe(e => {
      if (e instanceof NavigationStart) {
        this.name.set(null);
        // Only a link or a button press says where the reader comes from; browser back / forward does not.
        // The first navigation is the page load itself: the reader comes from outside, not from "/".
        // A click in the header / footer / back link is a new start, not a step to come back from.
        this.from = e.navigationTrigger === 'imperative' && e.id > 1 && !this.clickedChrome ? this.router.url : null;
        this.sideways = e.navigationTrigger === 'imperative' && this.clickedCard;
        this.clickedChrome = this.clickedCard = false;
        if (this.from) { this.titles.set(this.from, document.title.replace(/^Relator\.pt · /, '')); saveTitles(this.titles); }
      }
      if (e instanceof NavigationEnd) {
        const url = e.urlAfterRedirects;
        this.url.set(url);
        // A card of the strip (Partidos → Deputados): the trail is always "Parlamento › Deputados", wherever the previous screen's started.
        const from = this.sideways ? screenOf(segments(url))?.section.hub ?? null : this.from;
        this.from = null;
        this.sideways = false;
        if (from && this.wantsVoltar(url) && pathOf(from) !== pathOf(url)) {
          this.router.navigate([], { queryParams: { voltar: trimmed(from) }, queryParamsHandling: 'merge', preserveFragment: true, replaceUrl: true });
        }
      }
    });
  }

  private hasVoltar(url: string): boolean {
    return typeof this.router.parseUrl(url).queryParams['voltar'] === 'string';
  }

  /** Any page that does not already say where to go back to. */
  private wantsVoltar(url: string): boolean {
    return !('voltar' in this.router.parseUrl(url).queryParams);
  }

  private resolve(url: string): BackLink | null {
    const q = this.router.parseUrl(url).queryParams;
    const voltar = q['voltar'];
    if (typeof voltar === 'string' && isInternal(voltar)) return { url: voltar, label: this.labelOf(voltar) };
    const seg = segments(url);
    if (seg[0] in PARENT && seg.length > 1) return { url: PARENT[seg[0]], label: this.labelOf(PARENT[seg[0]]) };
    if ((seg[0] === 'iniciativas' || seg[0] === 'votacoes') && typeof q['partido'] === 'string') {
      const p = this.parties()?.parties.find(x => x.code === q['partido']);
      if (p) return { url: '/partido/' + p.slug, label: p.name.value };
    }
    return null;
  }

  private labelOf(url: string): string {
    const seg = segments(url);
    if (seg.length <= 1 && (seg[0] ?? '') in SECTION_LABEL) return SECTION_LABEL[seg[0] ?? ''];
    const seen = this.titles.get(url);
    // A deputy step by first name only ("Ana"): the trail stays short; the page itself has the full name.
    if (seen) return seg[0] === 'deputado' ? seen.split(' ')[0] : seen;
    if (seg[0] === 'partido') return this.parties()?.parties.find(p => p.slug === seg[1])?.name.value ?? 'Partido';
    if (seg[0] === 'deputado') return 'Deputado';
    if (seg[0] === 'votacao') return 'Votação';
    if (seg[0] === 'iniciativa') return 'Iniciativa';
    return 'Voltar';
  }
}

const TITLES_KEY = 'relator.titles';

function readTitles(): [string, string][] {
  try { return JSON.parse(sessionStorage.getItem(TITLES_KEY) ?? '[]'); } catch { return []; }
}

/** The last 50 names only. */
function saveTitles(titles: Map<string, string>): void {
  try { sessionStorage.setItem(TITLES_KEY, JSON.stringify([...titles].slice(-50))); } catch { /* storage blocked: memory only */ }
}

function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}

function segments(url: string): string[] {
  return pathOf(url).split('/').filter(Boolean).map(decodeURIComponent);
}

/** Only addresses of this site: "/…", never "//host" or "/\host" (no way out through ?voltar=). */
function isInternal(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\') && url.length <= MAX_VOLTAR * 2;
}

/** The previous address, without its own ?voltar when the chain gets too long. */
function trimmed(url: string): string {
  if (url.length <= MAX_VOLTAR) return url;
  const [path, query = ''] = url.split('?');
  const rest = query.split('&').filter(p => !p.startsWith('voltar=')).join('&');
  return rest ? `${path}?${rest}` : path;
}
