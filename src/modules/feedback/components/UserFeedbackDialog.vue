<template>
  <v-dialog
    v-model="open"
    :activator="activator"
    :open-on-click="false"
    width="600"
    max-width="calc(100% - 32px)"
    :aria-labelledby="titleId"
    :persistent="saving"
  >
    <v-card rounded="xl" class="p-1.5">
      <form @submit.prevent="sendFeedback">
        <div class="px-4 pt-2">
          <h2 :id="titleId" class="mb-2 text-lg font-semibold">{{ t('feedback.title') }}</h2>
          <p>{{ t('feedback.description') }}</p>
          <v-rating
            v-if="loadState === 'ready'"
            v-model="stars"
            class="feedback-rating"
            :aria-label="t('feedback.rating')"
            empty-icon="mdi-star"
            full-icon="mdi-star"
            color="rgba(255, 201, 10, 0.4)"
            active-color="#ffc90a"
            size="var(--feedback-star-size)"
            :disabled="saving"
            clearable
            hover
          />
        </div>

        <div class="pa-4">
          <v-textarea
            v-if="loadState === 'ready'"
            v-model="comment"
            variant="underlined"
            density="compact"
            :placeholder="t('sidebar.leaveFeedback')"
            :aria-label="t('sidebar.leaveFeedback')"
            :readonly="saving"
            rows="1"
            auto-grow
            hide-details
          />
          <div v-else-if="loadState === 'error'" role="alert">
            <p>{{ t('feedback.loadError') }}</p>
            <v-btn variant="text" color="primary" @click="loadAttempt++">
              {{ t('feedback.retry') }}
            </v-btn>
          </div>
          <div v-else class="py-4 text-center">
            <DefaultLoader :aria-label="t('common.states.loading')" />
          </div>
        </div>

        <div class="d-flex justify-end ga-2 pa-2">
          <v-btn variant="outlined" color="primary" :disabled="saving" @click="open = false">
            {{ t('feedback.cancel') }}
          </v-btn>
          <v-btn type="submit" variant="flat" color="primary" :disabled="!canSend" :loading="saving">
            {{ t('feedback.submit') }}
          </v-btn>
        </div>
      </form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { toast } from '@/modules/toast';
import { UserService } from '@/services/user.service';

defineProps<{ activator?: HTMLElement }>();
const open = defineModel<boolean>({ required: true });
const titleId = useId();
const { t } = useI18n();
const stars = ref<number | string>(0);
const comment = ref('');
const loadState = ref<'loading' | 'ready' | 'error'>('loading');
const loadAttempt = ref(0);
const saving = ref(false);
let lastSaved = { stars: 0, feedback: '' };
const rating = computed(() => Number(stars.value));
const canSend = computed(
  () => loadState.value === 'ready' &&
    Number.isInteger(rating.value) && rating.value >= 1 && rating.value <= 5,
);

let disposed = false;
onScopeDispose(() => { disposed = true; });

watch([open, loadAttempt], async ([isOpen], _, onCleanup) => {
  if (!isOpen) return;

  const controller = new AbortController();
  onCleanup(() => controller.abort());
  loadState.value = 'loading';
  try {
    const feedback = await UserService.getMyFeedback(controller.signal);
    if (controller.signal.aborted) return;

    const latest = { stars: feedback?.stars ?? 0, feedback: feedback?.feedback ?? '' };
    if (rating.value === lastSaved.stars) stars.value = latest.stars;
    if (comment.value === lastSaved.feedback) comment.value = latest.feedback;
    lastSaved = latest;
    loadState.value = 'ready';
  } catch {
    if (!controller.signal.aborted) loadState.value = 'error';
  }
}, { immediate: true });

async function sendFeedback() {
  if (!open.value || !canSend.value || saving.value) return;

  const submitted = { stars: rating.value, feedback: comment.value };
  saving.value = true;
  try {
    await UserService.saveMyFeedback(submitted);
    if (disposed || !open.value) return;

    lastSaved = submitted;
    toast.success(t('feedback.submitted'));
    open.value = false;
  } catch {
    // The API interceptor displays the error and the form stays open for retry.
  } finally {
    if (!disposed) saving.value = false;
  }
}
</script>

<style scoped>
.feedback-rating {
  --feedback-star-size: clamp(32px, 12vw, 49px);
  column-gap: 2px;
  margin-block-start: 4px;
}

.feedback-rating :deep(.v-btn .v-icon) {
  font-size: var(--feedback-star-size);
}
</style>
