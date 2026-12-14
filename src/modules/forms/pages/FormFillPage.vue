<template>
  <v-app class="form-fill">
    <v-navigation-drawer
      v-if="state === 'ready'"
      v-model="drawerOpen"
      :location="mobile ? 'right' : 'left'"
      :permanent="!mobile"
      :temporary="mobile"
      :width="200"
      :border="false"
      elevation="0"
      :aria-label="t('forms.fill.progress')"
    >
      <h2 class="px-4 pt-8 pb-4 font-bold uppercase text-medium-emphasis">
        {{ t('forms.fill.progress') }}
      </h2>
      <v-list class="py-2">
        <v-list-item
          v-for="(_, index) in pages"
          :key="index"
          :active="index === page"
          :aria-current="index === page ? 'step' : undefined"
          :disabled="index > page || submitting"
          class="form-step mb-2"
          @click="selectPage(index)"
        >
          <template #prepend>
            <v-icon v-if="index < page" icon="mdi-check-circle" color="success" />
            <v-icon v-else-if="index === page" icon="mdi-radiobox-marked" />
            <v-icon v-else icon="mdi-radiobox-blank" color="grey" />
          </template>
          {{ t('forms.fill.page', { number: index + 1 }) }}
        </v-list-item>
      </v-list>
    </v-navigation-drawer>

    <v-main>
      <div class="form-content p-4" :class="{ 'form-background': state !== 'login' }">
        <v-progress-circular
          v-if="state === 'loading'"
          indeterminate
          color="primary"
          size="125"
          :aria-label="t('common.states.loading')"
        />

        <section v-else-if="state === 'login'" class="w-full max-w-[440px]">
          <img :src="logo" alt="AIPlan" width="190" class="mx-auto" />
          <h1 class="my-4 text-center text-xl font-medium">{{ t('forms.fill.login') }}</h1>
          <LoginForm stay-on-page @authenticated="refresh" />
        </section>

        <form
          v-else-if="state === 'ready' && form"
          class="mx-auto w-full max-w-[900px] self-start"
          @submit.prevent="nextPage"
        >
          <header class="form-card form-heading p-4">
            <div class="flex items-center justify-between gap-2">
              <h1 class="min-w-0 text-2xl font-normal wrap-anywhere">{{ form.title }}</h1>
              <v-btn
                v-if="mobile"
                icon="mdi-menu"
                variant="text"
                density="compact"
                :aria-label="t('forms.fill.progress')"
                @click="drawerOpen = true"
              />
            </div>
            <EditorTipTap
              v-if="form.description"
              editor-id="form-description"
              :model-value="form.description"
              read-only-editor
              plain
              :can-edit="false"
            />
          </header>

          <FormFillField
            v-for="index in currentFields"
            :key="index"
            v-model="values[index]"
            class="form-card mt-4 p-4"
            :field="fields[index]"
            :authenticated="authenticated"
            :disabled="submitting"
            :error="showErrors ? errors[index] : undefined"
          />

          <footer class="form-actions mt-4 flex flex-wrap items-start justify-end gap-2">
            <template v-if="currentFields.length">
              <v-btn
                v-if="!mobile"
                variant="text"
                class="mr-auto"
                :disabled="submitting"
                @click="clearAnswers"
              >
                {{ t(page ? 'forms.fill.clearPage' : 'forms.fill.clearForm') }}
              </v-btn>
              <v-btn
                v-if="authenticated"
                :to="workspaceLink"
                :disabled="submitting"
                variant="outlined"
              >
                {{ t('forms.editor.cancel') }}
              </v-btn>
              <v-btn v-if="!mobile && page" :disabled="submitting" @click="goToPage(page - 1)">
                {{ t('common.actions.back') }}
              </v-btn>
              <v-btn
                type="submit"
                :disabled="missingRequired || submitting"
                :loading="submitting"
              >
                {{ t(lastPage ? 'forms.fill.submit' : 'forms.fill.next') }}
              </v-btn>
            </template>
            <v-btn v-else :to="workspaceLink">{{ t('forms.fill.close') }}</v-btn>
          </footer>
        </form>

        <section v-else class="form-card form-heading form-result p-4 text-center" role="status">
          <template v-if="state === 'error'">
            <h1 class="text-xl font-medium">{{ t('forms.editor.loadError') }}</h1>
            <v-btn class="mt-4" color="primary" @click="refresh">
              {{ t('forms.editor.retry') }}
            </v-btn>
          </template>
          <template v-else>
            <h1 class="text-xl font-medium">
              {{ t(state === 'completed' ? 'forms.fill.completed' : 'forms.fill.unavailable') }}
            </h1>
            <p v-if="state === 'unavailable'">{{ t('forms.fill.unavailableHint') }}</p>
            <p v-else-if="authenticated">{{ t('forms.fill.returnHint') }}</p>
            <v-btn v-if="authenticated" class="mt-4" color="primary" :to="workspaceLink">
              {{ t(state === 'completed' ? 'forms.fill.close' : 'forms.fill.return') }}
            </v-btn>
          </template>
        </section>
      </div>
    </v-main>
  </v-app>
</template>

<script setup lang="ts">
import { useTitle } from '@vueuse/core';
import { computed, defineAsyncComponent, ref, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';

import logo from '@/assets/logo.svg';
import LoginForm from '@/modules/auth/components/LoginForm.vue';
import FormFillField from '../components/FormFillField.vue';
import { useFormFill } from '../composables/useFormFill';

const EditorTipTap = defineAsyncComponent(() => import('@/modules/editor/components/EditorTipTap.vue'));
const props = defineProps<{ workspaceSlug: string; slug: string }>();
const { t } = useI18n();
const { width } = useDisplay();
const mobile = computed(() => width.value <= 450);
const drawerOpen = ref(!mobile.value);
const {
  state, form, authenticated, submitting, workspaceLink, refresh,
  fields, values, page, pages, currentFields, lastPage, missingRequired,
  showErrors, errors, goToPage, clearAnswers, nextPage,
} = useFormFill(toRef(props, 'workspaceSlug'), toRef(props, 'slug'));

useTitle(computed(() => t('forms.fill.title', { title: form.value?.title ?? '' })), {
  restoreOnUnmount: (originalTitle) => originalTitle,
});

watch(mobile, (small) => {
  drawerOpen.value = !small;
});

function selectPage(index: number) {
  goToPage(index);
  if (mobile.value) drawerOpen.value = false;
}
</script>

<style scoped>
.form-fill {
  --form-action: #3f75ff;
  --form-step: #e4ecff;
  --form-shadow: rgb(0 0 0 / 10%);
  font-weight: 400;
  line-height: 1.5;
}

.form-fill.v-theme--dark {
  --form-action: #5685fb;
  --form-step: #414652;
  --form-shadow: rgb(0 0 0 / 20%);
}

.form-content {
  position: relative;
  isolation: isolate;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.form-background::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 700px;
  max-height: 100%;
  background: url('../assets/form-background.svg') center top / min(100%, 1550px) 700px no-repeat;
  pointer-events: none;
  z-index: -1;
}

.form-step {
  min-height: 48px;
  border-radius: 4px;
  font-weight: 500;
}

.form-step :deep(.v-list-item__spacer) {
  width: 16px;
}

.form-step.v-list-item--active {
  color: var(--form-action);
  background: var(--form-step);
  --v-activated-opacity: 0;
}

.form-card {
  min-height: 80px;
  border-radius: 15px;
  background: rgb(var(--v-theme-surface));
  box-shadow: -1px 5px 5px 5px var(--form-shadow);
}

.form-heading {
  border-top: 15px solid #3f75ff;
}

.form-result {
  min-height: 155px;
  min-width: min(350px, 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.form-actions .v-btn {
  height: 40px;
  color: var(--form-action);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: normal;
  text-transform: none;
}

.form-actions .v-btn--variant-flat {
  min-width: 100px;
  color: white;
  background: var(--form-action);
}

.form-actions .v-btn--variant-outlined {
  padding-inline: 12px;
  background-color: rgb(var(--v-theme-surface));
  font-weight: 500;
  letter-spacing: 0.75px;
}

@media (max-width: 800px) {
  .form-background::before {
    top: -25%;
  }
}
</style>
