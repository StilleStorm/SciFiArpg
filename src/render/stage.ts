import { must } from '../core/util';

export type Theme = 'day' | 'night' | 'auto';

export interface Stage {
  svg: SVGSVGElement;
  /** The sheet under the stage that holds `page`: as big as the page, moved as a whole by the camera and never repainted by it. */
  ground: SVGSVGElement;
  page: SVGGElement;
  /** What lies on the printed page below every figure: the paper of a cast. */
  under: SVGGElement;
  world: SVGGElement;
  fx: SVGGElement;
  ui: HTMLElement;
}

/** Look up the static skeleton declared in index.html. */
export function getStage(): Stage {
  const q = <T extends Element>(sel: string): T => must(document.querySelector<T>(sel), sel);
  return {
    svg: q<SVGSVGElement>('#stage'),
    ground: q<SVGSVGElement>('#ground'),
    page: q<SVGGElement>('#page'),
    under: q<SVGGElement>('#under'),
    world: q<SVGGElement>('#world'),
    fx: q<SVGGElement>('#fx'),
    ui: q<HTMLElement>('#ui'),
  };
}

/** 'auto' follows prefers-color-scheme (no attribute); 'day' / 'night' force it. */
export function setTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}

export function currentTheme(): 'day' | 'night' {
  const forced = document.documentElement.getAttribute('data-theme');
  if (forced === 'day' || forced === 'night') return forced;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
}
