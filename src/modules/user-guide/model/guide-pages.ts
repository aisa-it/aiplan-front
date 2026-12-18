export const GUIDE_PATH = '/api/docs/';

export interface GuidePageDto {
  title: string;
  full_path: string;
  sub_pages?: GuidePageDto[] | null;
}

export interface GuidePage {
  title: string;
  path: string;
  children: GuidePage[];
}

export function normalizeGuidePages(pages: GuidePageDto[]): GuidePage[] {
  return pages.flatMap((page) => {
    const path = new URL(page.full_path, window.location.origin).pathname;
    if (!path.startsWith(GUIDE_PATH) || !path.endsWith('.md')) return [];
    return [{ title: page.title, path, children: normalizeGuidePages(page.sub_pages ?? []) }];
  });
}

export function flattenGuidePages(pages: GuidePage[]): GuidePage[] {
  return pages.flatMap((page) => [page, ...flattenGuidePages(page.children)]);
}

export function guideAncestors(pages: GuidePage[], path: string): string[] | undefined {
  for (const page of pages) {
    if (page.path === path) return [];
    const parents = guideAncestors(page.children, path);
    if (parents) return [page.path, ...parents];
  }
}
