const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function isAidocRoute(name: unknown) {
  return name === 'aidoc' || name === 'doc';
}

export function getDocumentRef(param: unknown) {
  const segments = (Array.isArray(param) ? param.join('/') : String(param ?? ''))
    .split('/')
    .filter(Boolean);
  if (segments.length > 1 && UUID.test(segments[segments.length - 1])) {
    segments.pop();
  }
  return segments.join('/');
}

export function aidocDocumentRoute(workspace: string, documentPath: string) {
  return {
    name: 'doc',
    params: { workspace, docPath: documentPath.split('/') },
  };
}
