<template>
  <EntityAttachments ref="attachments" :target="{ type: 'doc', id: docId }" :source="source" :max-size-gb="maxSizeGb"
    :can-upload="canEdit" :can-remove="canEdit" />
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue';
import EntityAttachments from '@/components/attachments/EntityAttachments.vue';
import type { AttachmentSource } from '@/components/attachments/entity-attachments';
import { docsApi } from '@/services/clients';

const props = defineProps<{ workspace: string; docId: string; canEdit: boolean; maxSizeGb: number }>();
const attachments = useTemplateRef('attachments');
defineExpose({ refresh: () => attachments.value?.refresh(true) });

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
