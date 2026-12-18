import DOMPurify from 'dompurify';
import { marked } from 'marked';
import type { AppThemeName } from '@/composables/useAppTheme';
import { GUIDE_PATH, type GuidePage } from './guide-pages';

function filename(path: string) {
  return path.slice(path.lastIndexOf('/') + 1);
}

export function renderGuideMarkdown(
  markdown: string,
  pagePath: string,
  pages: GuidePage[],
  theme: AppThemeName,
) {
  const fragment = DOMPurify.sanitize(marked.parse(markdown, { async: false }), {
    USE_PROFILES: { html: true },
    RETURN_DOM_FRAGMENT: true,
  });

  for (const image of fragment.querySelectorAll('img[src]')) {
    const source = image.getAttribute('src') ?? '';
    const guideImage = /^(?:\/|(?:\.\.?\/)*)imgs\/(.+)$/.exec(source);
    if (guideImage) image.setAttribute('src', `${GUIDE_PATH}${theme}/${guideImage[1]}`);
  }

  const origin = window.location.origin;
  const baseUrl = new URL(pagePath, origin);
  for (const link of fragment.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const href = link.getAttribute('href') ?? '';
    let url: URL;
    try {
      url = new URL(href, baseUrl);
    } catch {
      continue;
    }
    if (url.origin !== origin || !url.pathname.endsWith('.md')) continue;

    const page = pages.find((item) => item.path === url.pathname);
    // Some articles use outdated relative paths, but their filenames still identify the page.
    const matches = page ? [page] : pages.filter((item) => filename(item.path) === filename(url.pathname));
    const target = matches.length === 1 ? matches[0] : undefined;
    link.dataset.guidePage = target?.path ?? '';
    if (target) link.setAttribute('href', target.path);
  }

  for (const table of fragment.querySelectorAll('table')) {
    const wrapper = document.createElement('div');
    wrapper.className = 'guide-article-table';
    table.replaceWith(wrapper);
    wrapper.append(table);
  }

  const template = document.createElement('template');
  template.content.append(fragment);
  return template.innerHTML;
}
