<template>
  <EntityAttachments :target="{ type: 'doc', id: docId }" :source="source" :max-size-gb="20"
    :can-upload="canEdit" :can-remove="canEdit" />
</template>

<script setup lang="ts">
import EntityAttachments from '@/components/attachments/EntityAttachments.vue';
import type { AttachmentSource } from '@/components/attachments/entity-attachments';
import { docsApi } from '@/services/clients';

const props = defineProps<{ workspace: string; docId: string; canEdit: boolean }>();

const source: AttachmentSource = {
  async list(signal) {
    const { data } = await docsApi.getDocAttachmentList(props.workspace, props.docId, { signal });
    return data ?? [];
  },
  async remove(id, signal) {
    await docsApi.deleteDocAttachment(props.workspace, props.docId, id, { signal });
  },
  shareLink(file) {
    const url = new URL(file.url, window.location.origin);
    url.search = new URLSearchParams({
      slug: props.workspace,
      type: 'aidoc',
      from: props.docId,
      name: file.name,
    }).toString();
    return url.href;
  },
};
</script>
