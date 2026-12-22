const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function isAidocRoute(name: unknown) {
  return name === 'aidoc' || name === 'doc';
}

export function parseAidocDocumentPath(param: string | string[] | undefined) {
  const segments = (Array.isArray(param) ? param : (param ?? '').split('/')).filter(Boolean);
  const commentId = segments.length > 1 && UUID.test(segments.at(-1) ?? '')
    ? segments.pop()
    : undefined;
  return { ref: segments.join('/'), commentId };
}

export function aidocDocumentRoute(workspace: string, documentPath: string) {
  return {
    name: 'doc',
    params: { workspace, docPath: documentPath.split('/') },
  };
}
