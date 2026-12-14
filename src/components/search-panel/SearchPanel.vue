<template>
  <div class="flex items-center gap-2 pr-2">
    <v-menu v-if="compact" location="bottom end">
      <template #activator="{ props: activatorProps }">
        <v-btn
          v-bind="activatorProps"
          icon="mdi-dots-horizontal"
          variant="text"
          class="header-icon-btn"
          :aria-label="t('common.menu.moreActions')"
        />
      </template>

      <v-list min-width="180" density="compact">
        <SearchButton :label="t('common.actions.search')" />
        <WorkspaceNotifications>
          <template #activator="{ props: activatorProps }">
            <v-btn v-bind="activatorProps" variant="text" class="header-menu-action" @click.stop>
              <BellIcon />
              {{ t('workspaceNotifications.title') }}
            </v-btn>
          </template>
        </WorkspaceNotifications>
        <ConferenceButton :label="t('common.menu.conference')" />
      </v-list>
    </v-menu>
    <template v-else>
      <ConferenceButton />
      <WorkspaceNotifications />
      <SearchButton />
    </template>
    <NewIssue v-if="!hideCreate" />
    <ProfileButton
      @sign-out="AuthService.signOut()"
      @sign-out-everywhere="AuthService.signOutEverywhere()"
    />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import BellIcon from '@/components/icons/BellIcon.vue';
import ProfileButton from '@/components/ProfileButton.vue'
import ConferenceButton from './components/ConferenceButton.vue'
import NewIssue from './components/NewIssue.vue'
import SearchButton from './components/SearchButton.vue'
import { WorkspaceNotifications } from '@/modules/workspace-notifications';
import { AuthService } from '@/modules/auth/api/auth.service';

defineProps<{ compact?: boolean; hideCreate?: boolean }>();

const { t } = useI18n();
</script>
