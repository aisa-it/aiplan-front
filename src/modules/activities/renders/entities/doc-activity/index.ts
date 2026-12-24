import { createActivityRenderer } from '../../create-activity-renderer';
import {
  renderDocAttachmentCreated,
  renderDocAttachmentDeleted,
} from './attachment';
import {
  renderDocCommentCreated,
  renderDocCommentDeleted,
  renderDocCommentUpdated,
} from './comment';
import {
  renderChildDocAdded,
  renderChildDocCreated,
  renderChildDocDeleted,
  renderChildDocRemoved,
  renderDocMoved,
  renderDocParentUpdated,
} from './doc';
import {
  renderDocEditorAdded,
  renderDocEditorRemoved,
  renderDocReaderAdded,
  renderDocReaderRemoved,
  renderDocWatcherAdded,
  renderDocWatcherRemoved,
  renderDocWatchersUpdated,
} from './member';
import {
  renderDocDescription,
  renderDocDirectory,
  renderDocEditorRole,
  renderDocPosition,
  renderDocReaderRole,
  renderDocSort,
  renderDocTitle,
} from './property';

import type { ActivityRenderer } from '../../activity-renderer.types';

const renderDocEvent = createActivityRenderer({
  description: renderDocDescription,
  title: renderDocTitle,
  watchers: {
    added: renderDocWatcherAdded,
    removed: renderDocWatcherRemoved,
    updated: renderDocWatchersUpdated,
  },
  readers: {
    added: renderDocReaderAdded,
    removed: renderDocReaderRemoved,
  },
  editors: {
    added: renderDocEditorAdded,
    removed: renderDocEditorRemoved,
  },
  reader_role: renderDocReaderRole,
  editor_role: renderDocEditorRole,
  attachment: {
    created: renderDocAttachmentCreated,
    deleted: renderDocAttachmentDeleted,
  },
  comment: {
    created: renderDocCommentCreated,
    updated: renderDocCommentUpdated,
    deleted: renderDocCommentDeleted,
  },
  comment_comment_html: { updated: renderDocCommentUpdated },
  parent: { updated: renderDocParentUpdated },
  doc: {
    move_workspace_to_doc: renderDocMoved,
    move_doc_to_workspace: renderDocMoved,
    move_doc_to_doc: renderDocMoved,
    move: renderDocMoved,
    deleted: renderChildDocDeleted,
    removed: renderChildDocRemoved,
    added: renderChildDocAdded,
    created: renderChildDocCreated,
  },
  seq_id: { updated: renderDocPosition, move: renderDocDirectory },
  doc_sort: renderDocSort,
});

export const renderDocActivity: ActivityRenderer = (activity, context) => {
  const verb = activity.verb === 'remove' ? 'removed' : activity.verb === 'add' ? 'added' : activity.verb;
  return renderDocEvent(verb === activity.verb ? activity : { ...activity, verb }, context);
};
