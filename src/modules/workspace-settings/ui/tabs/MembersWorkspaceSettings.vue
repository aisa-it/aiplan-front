<template>
  <q-table
    flat
    class="q-my-xs q-px-none table-bottom-reverse"
    :columns="columns"
    :rows="rows"
    row-key="user"
    :hide-no-data="!loading"
    :loading="loading"
    loading-label="Загружается..."
    :rows-per-page-options="[10, 25, 100]"
    v-model:pagination="pagination"
    @request="onRequest"
  >
    <template #pagination>
      <PaginationDefault
        v-model:selected-page="pagination.page"
        :rows-number="pagination.rowsNumber"
        :rows-per-page="pagination.rowsPerPage"
        @update:selectedPage="onRequest({ pagination })"
      />
    </template>

    <template v-slot:top>
      <p v-if="usersCount" class="q-mb-lg text-subtitle1 full-w">
        Пользователей в пространстве: {{ usersCount }}
      </p>
      <div class="flex q-table__title q-mr-sm">Пользователи</div>
      <q-input
        label="Поиск"
        dense
        class="base-input admin-search members-search"
        v-model="searchQuery"
        @update:model-value="handleSearchMembers"
      >
        <template v-slot:prepend>
          <SearchIcon />
        </template>
      </q-input>
      <q-space />
      <q-btn
        v-if="user?.is_superuser"
        no-caps
        style="width: 95px"
        class="delete-btn q-mr-sm"
        @click="isLeaveWorkspace = true"
      >
        Выйти
      </q-btn>
      <q-btn
        v-if="canEdit"
        no-caps
        data-id="workspace-add-members-settings"
        class="secondary-btn"
        @click="isInviteOpenDialog()"
      >
        Добавить
      </q-btn>

      <InviteMemberDialog
        v-model="isInviteOpen"
        :userMail="user.email"
        :isSuperuser="user.is_superuser"
        :currentWsSlug="currentWsSlug"
        @success="onSuccess(SUCCESS_INVITE_USER)"
        @update="onUpdate"
      />
    </template>

    <template v-slot:body-cell-username="props">
      <q-td key="username" :props="props">
        <AvatarImage
          style="
            padding: 0 !important;
            border-radius: 30px !important;
            margin: 16px 16px 16px 0;
          "
          :border="false"
          :text="
            [
              props.row.member.last_name[0],
              props.row.member.first_name[0],
            ].join(' ')
          "
          :member="props.row.member"
          :image="props.row.member?.avatar_id"
          @click.stop="handleRedirectToProfile(props.row.member.id)"
          size="40px"
        />
        <span class="q-mr-sm">{{ props.value }} </span>

        <q-badge v-if="!props.row.member?.email" class="user-badge blocking">
          Требуется email
        </q-badge>

        <q-badge v-if="props.row.member?.id === user?.id" class="user-badge me">
          Текущий пользователь
        </q-badge>
        <q-badge
          v-if="props.row.member?.id === computedWorkspaceInfo.owner_id"
          class="user-badge me"
        >
          Владелец
        </q-badge>
        <q-badge v-if="props.row.isMember === false" class="user-badge pending"
          >В ожидании</q-badge
        >
        <q-badge
          v-if="props.row.member?.is_active === false"
          class="user-badge blocked"
        >
          Заблокирован
        </q-badge>
        <q-badge
          v-if="props.row.member?.is_integration === true"
          class="user-badge integration"
        >
          Интеграция</q-badge
        >
        <q-badge
          v-if="props.row.member?.is_superuser === true"
          class="user-badge q-ml-xs"
        >
          Суперпользователь
        </q-badge>
      </q-td>
    </template>

    <template v-slot:body-cell-teams="props">
      <q-td :props="props">
        <MemberTeamsCell
          v-if="props.row.member?.id && props.row.isMember !== false"
          :user-id="props.row.member.id"
          :workspace-slug="currentWsSlug"
          :memberships="membershipsByUser.get(props.row.member.id)"
          :teams="teams"
          :roles="teamRoles"
          :can-edit="canEdit"
          @changed="loadTeams(currentWsSlug)"
        />
      </q-td>
    </template>

    <template v-slot:body-cell-buttons="props">
      <q-td :props="props">
        <WorkspaceMembersButtons
          v-if="
            rolesStore.hasPermissionWsMemberChange(
              user,
              props.row,
              computedWorkspaceInfo,
            )
          "
          :isActive="props.row.member?.is_active"
          :show-delete="!props.row.member?.is_superuser"
          @edit="editUser(props.row)"
          @delete="confirmDelUser(props.row)"
        />
      </q-td>
    </template>
  </q-table>
  <div
    v-show="!loading && !rows.length"
    class="centered-horisontally justify-center"
  >
    <h6>Пользователь не найден</h6>
  </div>
  <EditMemberDialog
    v-model="isEditOpen"
    :user="currentUser"
    :currentWsSlug="currentWsSlug"
    data-id="edit-member-dialog-button"
    @update="onSuccess(SUCCESS_CHANGE_USER_ROLE)"
  />
  <DeleteMemberDialog
    v-model="isConfirmDelOpen"
    :user="currentUser"
    :currentWsSlug="currentWsSlug"
    data-id="delete-member-dialog-button"
    @delete="onDelete()"
  />
  <LeaveWorkspaceDialog
    v-model="isLeaveWorkspace"
    :members="rows"
    :currentWsInfo="currentWsInfo"
    :currentWsSlug="currentWsSlug"
    :isInAdminPanel="isInAdminPanel"
  />
</template>

<script setup lang="ts">
// core
import { useMeta, debounce } from 'quasar';
import { storeToRefs } from 'pinia';
import { nextTick, onMounted, ref, computed } from 'vue';

// stores
import { useUserStore } from 'src/stores/user-store';
import { useRolesStore } from 'src/stores/roles-store';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useNotificationStore } from 'src/stores/notification-store';

// components
import {
  InviteMemberDialog,
  LeaveWorkspaceDialog,
  EditMemberDialog,
  DeleteMemberDialog,
} from 'src/modules/workspace-settings/ui/dialogs';
import PaginationDefault from 'components/pagination/PaginationDefault.vue';
import WorkspaceMembersButtons from 'src/components/buttons/WorkspaceMembersButtons.vue';
import SearchIcon from 'src/components/icons/SearchIcon.vue';
import AvatarImage from 'src/components/AvatarImage.vue';
import MemberTeamsCell from 'src/modules/workspace-settings/ui/components/MemberTeamsCell.vue';
import { useWorkspaceTeams } from 'src/modules/workspace-settings/composables/useWorkspaceTeams';

// utils
import { valToRole } from 'src/utils/translator';

// constants
import {
  SUCCESS_DELETE_USER,
  SUCCESS_INVITE_USER,
  SUCCESS_CHANGE_USER_ROLE,
} from 'src/constants/notifications';
import { useRouter } from 'vue-router';
import { DtoWorkspace, DtoWorkspaceMember } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const props = defineProps<{
  currentWsInfo: DtoWorkspace;
  currentWsSlug: string;
  isInAdminPanel?: boolean;
}>();

//core
const router = useRouter();

// stores
const userStore = useUserStore();
const rolesStore = useRolesStore();
const workspaceStore = useWorkspaceStore();
const { setNotificationView } = useNotificationStore();

// stores to refs
const { user } = storeToRefs(userStore);

const computedWorkspaceInfo = computed(() => props.currentWsInfo);

const {
  teams,
  roles: teamRoles,
  load: loadTeamsAndRoles,
  loadTeams,
  membershipsByUser,
} = useWorkspaceTeams();

const canEdit = computed(() =>
  rolesStore.hasPermissionByWorkspace(
    computedWorkspaceInfo.value,
    'ws-settings',
  ),
);

const currentUser = ref();
const isEditOpen = ref(false);
const isInviteOpen = ref(false);
const isLeaveWorkspace = ref(false);
const isConfirmDelOpen = ref(false);
const searchQuery = ref();
const usersCount = ref<number | undefined>(0);

const metadata = ref({
  title: 'Загрузка...',
});

useMeta(() => {
  return {
    title: metadata.value.title,
  };
});

function setAnotherTitle(title: string) {
  metadata.value.title = `Настройки ${title}`;
}

const loading = ref(false);

const pagination = ref({
  sortBy: 'id',
  descending: true,
  page: 1,
  rowsPerPage: 10,
  rowsNumber: 0,
});

const rows = ref<DtoWorkspaceMember[]>([]);
const columns = [
  {
    name: 'username',
    label: 'Имя пользователя',
    align: 'left',
    field: (row: any) => {
      return !!(row.member?.first_name && row.member?.last_name)
        ? `${row.member?.first_name} ${row.member?.last_name}`
        : `${row.member?.email}`;
    },
  },
  {
    name: 'email',
    label: 'Email',
    sortable: true,
    align: 'left',
    field: (row: any) => row.member.email,
  },
  {
    name: 'role',
    label: 'Роль',
    field: 'role',
    sortable: true,
    align: 'left',
    format: (val: any) => valToRole(val).label,
  },
  {
    name: 'teams',
    label: 'Команды',
    align: 'left',
    field: 'teams',
  },
  { name: 'buttons' },
];

async function onRequest(p: any) {
  const { page, rowsPerPage, sortBy, descending, rowsNumber } = p.pagination;

  loading.value = true;
  await workspaceStore
    .getWorkspaceMembers(props.currentWsSlug, {
      offset: (page - 1) * (rowsPerPage == 0 ? 10 : rowsPerPage),
      limit: rowsPerPage == 0 ? rowsNumber || 10 : rowsPerPage,
      order_by: sortBy,
      desc: descending,
      search_query: searchQuery.value,
    })
    .then((res) => {
      pagination.value.rowsNumber = res?.count || 0;
      pagination.value.page = page;
      pagination.value.rowsPerPage = res?.limit || 0;
      pagination.value.sortBy = sortBy;
      pagination.value.descending = descending;
      rows.value = res?.result || [];
      if (!searchQuery.value) {
        usersCount.value = res?.count;
      }
    }).finally(()=> loading.value = false);
}

async function refreshData() {
  if (props.currentWsSlug) {
  } else {
    await workspaceStore.getWorkspaceInfo(props.currentWsSlug);
  }
  setAnotherTitle(computedWorkspaceInfo.value.name);
  await onRequest({ pagination: pagination.value });
}

onMounted(async () => {
  loadTeamsAndRoles(props.currentWsSlug);
  await refreshData();
});

const onSuccess = (msg?: string) => {
  onRequest({ pagination: pagination.value });
  setNotificationView({
    open: true,
    type: 'success',
    customMessage: msg ?? SUCCESS_INVITE_USER,
  });
};

const onDelete = async () => {
  // сервер убирает ушедшего из всех команд пространства
  loadTeams(props.currentWsSlug);
  await onRequest({ pagination: pagination.value });
  onSuccess(SUCCESS_DELETE_USER);
};

const onUpdate = async () => {
  isEditOpen.value = false;
  await refreshData();
};

const confirmDelUser = (row: any) => {
  currentUser.value = { ...row };
  isConfirmDelOpen.value = true;
};

const isInviteOpenDialog = async () => {
  isInviteOpen.value = true;
  await nextTick();
  let el = document.querySelector('[data-id="select-roles-member-email"] span');
  if (el) {
    el.dataset.id = 'select-roles-member-label';
  }
  el = document.querySelectorAll(
    '.q-icon.notranslate.material-icons.q-select__dropdown-icon',
  )[1];
  if (el) {
    el.dataset.id = 'select-roles-member-icon-dropdown';
  }
};

const editUser = (row: any) => {
  currentUser.value = { ...row };
  isEditOpen.value = true;
};

const handleRedirectToProfile = (id: string) => {
  if (id === user?.value.id) {
    router.push({
      path: '/profile',
    });
  } else if (props.currentWsSlug) {
    router.push({
      path: `/${props.currentWsSlug}/user-activities/${id}`,
    });
  }
};

const handleSearchMembers = debounce(async () => {
  await onRequest({ pagination: pagination.value });
}, 700);
</script>

<style lang="scss" scoped>
.me {
  background: $color_accent_light;
  color: $color_accent;
}

.pending {
  background: $warning-lignt;
  color: $warning;
}

.blocked {
  background: $warning-lignt;
  color: $warning;
}

.integration {
  background: $color_accent_light;
  color: $color_accent;
}

@media screen and (max-width: 625px) {
  .members-search {
    order: 3;
    margin-top: 8px;
  }
}
</style>
