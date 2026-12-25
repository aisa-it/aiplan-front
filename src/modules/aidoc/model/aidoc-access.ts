import type { DtoDoc, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { defineRole } from '@/utils/permissions';

export type AidocDocumentTarget = {
  workspaceSlug: string;
  docId: string;
};

export type AccessThreshold = 'reader_role' | 'editor_role';
export type IndividualAccess = 0 | 1 | 2;

type AccessUpdate = Partial<Record<AccessThreshold, number>> & {
  reader_list?: string[];
  editor_list?: string[];
};

export function canManageAidocAccess(
  doc: DtoDoc | undefined, userId: string | undefined, workspaceRole = 0, isWorkspaceOwner = false,
) {
  return !!doc && !!userId && (isWorkspaceOwner || doc.author?.id === userId || defineRole(workspaceRole) === 'admin');
}

export function canEditAidocDocument(
  doc: DtoDoc | undefined, userId: string | undefined, workspaceRole = 0, isWorkspaceOwner = false,
) {
  if (!doc || !userId) return false;
  return canManageAidocAccess(doc, userId, workspaceRole, isWorkspaceOwner) ||
    (doc.editor_role != null && workspaceRole >= doc.editor_role) ||
    getIds(doc.editor_ids, doc.editors).has(userId);
}

function getIds(ids?: string[], users?: DtoUserLight[]) {
  return new Set(ids ?? users?.flatMap(({ id }) => id ? [id] : []));
}

export function getIndividualAccess(doc: DtoDoc) {
  const readers = getIds(doc.reader_ids, doc.readers);
  const editors = getIds(doc.editor_ids, doc.editors);
  const roles = new Map<string, IndividualAccess>();
  for (const id of readers) roles.set(id, 1);
  for (const id of editors) roles.set(id, 2);
  return roles;
}

export function buildAccessUpdate(
  latest: DtoDoc,
  thresholds: Partial<Record<AccessThreshold, number>>,
  edits: ReadonlyMap<string, IndividualAccess>,
): AccessUpdate {
  const update: AccessUpdate = {};
  for (const field of ['reader_role', 'editor_role'] as const) {
    const role = thresholds[field];
    if (role !== undefined && role !== latest[field]) update[field] = role;
  }
  if (!edits.size) return update;

  const readers = getIds(latest.reader_ids, latest.readers);
  const editors = getIds(latest.editor_ids, latest.editors);
  const nextReaders = new Set(readers);
  const nextEditors = new Set(editors);
  for (const [id, role] of edits) {
    if (role === 1) nextReaders.add(id);
    else nextReaders.delete(id);

    if (role === 2) nextEditors.add(id);
    else nextEditors.delete(id);
  }

  if (nextReaders.size !== readers.size || [...nextReaders].some((id) => !readers.has(id))) {
    update.reader_list = [...nextReaders];
  }
  if (nextEditors.size !== editors.size || [...nextEditors].some((id) => !editors.has(id))) {
    update.editor_list = [...nextEditors];
  }
  return update;
}
