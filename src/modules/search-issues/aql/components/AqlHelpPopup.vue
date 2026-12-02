<template>
  <v-menu max-height="85vh" :offset="6" :close-on-content-click="false" location="bottom end">
    <template #activator="{ props: activator }">
      <v-btn v-bind="activator" icon variant="text" color="icon" width="40" height="40" :aria-label="t('searchIssues.aql.helpButton')">
        <HelpIcon color="currentColor" />
      </v-btn>
    </template>
    <div class="aql-help">
      <div class="aql-help__title">{{ t('searchIssues.aql.help.title') }}</div>

      <section class="aql-help__section">
        <button
          type="button"
          class="aql-help__heading"
          :aria-expanded="opened.query"
          @click="opened.query = !opened.query"
        >
          <span>{{ t('searchIssues.aql.help.query') }}</span>
          <v-icon :icon="opened.query ? quasarIcons.expandLess : quasarIcons.expandMore" size="18" />
        </button>
        <div v-show="opened.query" class="aql-help__body">
          <ul class="aql-help__notes">
            <i18n-t keypath="searchIssues.aql.help.conditionNote" tag="li">
              <template #form><code>{{ t('searchIssues.aql.help.conditionForm') }}</code></template>
              <template #and><code>AND</code></template>
              <template #or><code>OR</code></template>
              <template #not><code>NOT</code></template>
            </i18n-t>
            <i18n-t keypath="searchIssues.aql.help.sortNote" tag="li">
              <template #order><code>{{ t('searchIssues.aql.help.orderExample') }}</code></template>
            </i18n-t>
            <i18n-t keypath="searchIssues.aql.help.spacesNote" tag="li">
              <template #status><code>status = "В работе"</code></template>
            </i18n-t>
            <li>{{ t('searchIssues.aql.help.caseNote') }}</li>
          </ul>
        </div>
      </section>

      <section class="aql-help__section">
        <button
          type="button"
          class="aql-help__heading"
          :aria-expanded="opened.examples"
          @click="opened.examples = !opened.examples"
        >
          <span>{{ t('searchIssues.aql.help.examples') }}</span>
          <v-icon :icon="opened.examples ? quasarIcons.expandLess : quasarIcons.expandMore" size="18" />
        </button>
        <div v-show="opened.examples" class="aql-help__body">
          <div
            v-for="example in examples"
            :key="example.code"
            class="aql-help__example"
          >
            <div class="aql-help__example-text">{{ t('searchIssues.aql.help.' + example.text) }}</div>
            <code class="aql-help__example-code">{{ example.code }}</code>
          </div>
        </div>
      </section>

      <section class="aql-help__section">
        <button
          type="button"
          class="aql-help__heading"
          :aria-expanded="opened.operators"
          @click="opened.operators = !opened.operators"
        >
          <span>{{ t('searchIssues.aql.help.operators') }}</span>
          <v-icon :icon="opened.operators ? quasarIcons.expandLess : quasarIcons.expandMore" size="18" />
        </button>
        <div v-show="opened.operators" class="aql-help__body">
          <div class="aql-help__table">
            <template v-for="row in operators" :key="row.code">
              <code>{{ row.code }}</code>
              <span>{{ t('searchIssues.aql.help.' + row.text) }}</span>
            </template>
          </div>
        </div>
      </section>

      <section class="aql-help__section">
        <button
          type="button"
          class="aql-help__heading"
          :aria-expanded="opened.fields"
          @click="opened.fields = !opened.fields"
        >
          <span>{{ t('searchIssues.aql.help.fields') }}</span>
          <v-icon :icon="opened.fields ? quasarIcons.expandLess : quasarIcons.expandMore" size="18" />
        </button>
        <div v-show="opened.fields" class="aql-help__body">
          <template v-for="group in fieldGroups" :key="group.title">
            <div class="aql-help__group">
              {{ t('searchIssues.aql.help.' + group.title) }}: <code>{{ group.operators }}</code>
            </div>
            <div class="aql-help__table">
              <template v-for="row in group.rows" :key="row.code">
                <code>{{ row.code }}</code>
                <span>{{ t('searchIssues.aql.help.' + row.text) }}</span>
              </template>
            </div>
          </template>
          <ul class="aql-help__notes aql-help__notes--after">
            <i18n-t keypath="searchIssues.aql.help.propertyNote" tag="li">
              <template #property><code>{{ t('searchIssues.aql.help.propertyForm') }}</code></template>
              <template #yes><code>true</code></template>
              <template #no><code>false</code></template>
              <template #contains><code>~</code></template>
            </i18n-t>
            <i18n-t keypath="searchIssues.aql.help.dateNote" tag="li">
              <template #date><code>2024-01-31</code></template>
              <template #dateTime><code>"2024-01-31 15:30"</code></template>
              <template #days><code>-7d</code></template>
              <template #weeks><code>-2w</code></template>
              <template #months><code>-1M</code></template>
              <template #years><code>-1y</code></template>
              <template #hours><code>-3h</code></template>
              <template #minutes><code>-30m</code></template>
              <template #monthUnit><code>M</code></template>
              <template #minuteUnit><code>m</code></template>
            </i18n-t>
            <li v-for="list in nameLists" :key="list.title">
              {{ t('searchIssues.aql.help.' + list.title) }}
              <div class="aql-help__names">
                <code v-for="name in list.names" :key="name">{{ name }}</code>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section class="aql-help__section">
        <button
          type="button"
          class="aql-help__heading"
          :aria-expanded="opened.functions"
          @click="opened.functions = !opened.functions"
        >
          <span>{{ t('searchIssues.aql.help.functions') }}</span>
          <v-icon :icon="opened.functions ? quasarIcons.expandLess : quasarIcons.expandMore" size="18" />
        </button>
        <div v-show="opened.functions" class="aql-help__body">
          <div class="aql-help__table">
            <template v-for="row in functions" :key="row.code">
              <code>{{ row.code }}</code>
              <span>{{ t('searchIssues.aql.help.' + row.text) }}</span>
            </template>
          </div>
        </div>
      </section>
    </div>
  </v-menu>
</template>

<script setup lang="ts">
import { reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import HelpIcon from '@/components/icons/HelpIcon.vue';
import { quasarIcons } from '../../icons/quasar-icons';

const { t } = useI18n();

// справочные разделы свёрнуты: без них шпаргалка открывается без долгой прокрутки
const opened = reactive({
  query: true,
  examples: true,
  operators: false,
  fields: false,
  functions: false,
});

interface HelpRow {
  code: string;
  text: string;
}

interface FieldGroup {
  title: string;
  operators: string;
  rows: HelpRow[];
}

interface NameList {
  title: string;
  names: string[];
}

const operators: HelpRow[] = [
  { code: '=  !=', text: 'equals' },
  { code: '<  <=  >  >=', text: 'comparison' },
  { code: '~  !~', text: 'words' },
  {
    code: 'IN (...)  NOT IN (...)',
    text: 'list',
  },
  { code: 'IS EMPTY  IS NOT EMPTY', text: 'empty' },
];

const fieldGroups: FieldGroup[] = [
  {
    title: 'references',
    operators: '=  !=  IN  NOT IN',
    rows: [
      { code: 'project', text: 'project' },
      { code: 'workspace', text: 'workspace' },
      { code: 'issue', text: 'issue' },
      {
        code: 'parent',
        text: 'parent',
      },
      { code: 'status', text: 'status' },
      {
        code: 'statusGroup',
        text: 'statusGroup',
      },
      { code: 'type', text: 'type' },
      { code: 'priority', text: 'priority' },
      { code: 'labels', text: 'labels' },
      { code: 'sprint', text: 'sprint' },
      {
        code: 'author  assignee  watcher',
        text: 'users',
      },
      { code: 'links', text: 'links' },
      { code: 'blocks', text: 'blocks' },
      { code: 'blockedBy', text: 'blockedBy' },
    ],
  },
  {
    title: 'dates',
    operators: '=  !=  <  <=  >  >=',
    rows: [
      { code: 'created  updated', text: 'createdUpdated' },
      { code: 'completed', text: 'completed' },
      { code: 'startDate  dueDate', text: 'startDue' },
    ],
  },
  {
    title: 'text',
    operators: '~  !~',
    rows: [
      {
        code: 'title  description  comment',
        text: 'textFields',
      },
      { code: 'text', text: 'allText' },
    ],
  },
  {
    title: 'checkEmpty',
    operators: 'IS EMPTY  IS NOT EMPTY',
    rows: [{ code: 'attachments', text: 'attachments' }],
  },
];

const nameLists: NameList[] = [
  {
    title: 'supportsEmpty',
    names: [
      'description',
      'priority',
      'labels',
      'assignee',
      'watcher',
      'parent',
      'sprint',
      'completed',
      'startDate',
      'dueDate',
      'links',
      'blocks',
      'blockedBy',
      'attachments',
    ],
  },
  {
    title: 'supportsSort',
    names: [
      'issue',
      'title',
      'status',
      'priority',
      'author',
      'assignee',
      'watcher',
      'labels',
      'created',
      'updated',
      'completed',
      'startDate',
      'dueDate',
      'sub_issues_count',
      'link_count',
      'linked_issues_count',
      'attachment_count',
    ],
  },
  {
    title: 'jira',
    names: [
      'reporter',
      'creator',
      'summary',
      'key',
      'issuetype',
      'due',
      'resolved',
      'statusCategory',
    ],
  },
];

const functions: HelpRow[] = [
  { code: 'currentUser()', text: 'userNow' },
  { code: 'now()', text: 'now' },
  {
    code: 'startOfDay()  endOfDay()',
    text: 'boundaries',
  },
  {
    code: 'startOfMonth(-1)  endOfDay(-1d)',
    text: 'offset',
  },
  {
    code: 'childrenOf("PRJ-1")',
    text: 'childFunction',
  },
  {
    code: 'linkedTo("PRJ-1")',
    text: 'linkFunction',
  },
];

const examples: HelpRow[] = [
  {
    text: 'myOpen',
    code: 'assignee = currentUser() AND statusGroup IN (unstarted, started) ORDER BY priority DESC',
  },
  {
    text: 'urgent',
    code: 'project = PRJ AND priority IN (urgent, high) AND created >= startOfMonth(-1)',
  },
  {
    text: 'mentions',
    code: 'text ~ "ошибка оплаты" AND updated >= -7d',
  },
  {
    text: 'overdue',
    code: 'dueDate < now() AND assignee IS EMPTY AND statusGroup NOT IN (completed, cancelled) ORDER BY dueDate',
  },
  {
    text: 'untaggedChildren',
    code: 'issue IN childrenOf("PRJ-1") AND NOT labels = bug',
  },
  {
    text: 'properties',
    code: '"Площадка" = "Пром" AND attachments IS NOT EMPTY',
  },
];
</script>

<style scoped lang="scss">
.aql-help {
  width: 620px;
  max-width: 95vw;
  padding: 16px 20px 20px 20px;
  background-color: rgb(var(--v-theme-background));
  color: rgb(var(--v-theme-on-background));
  font-size: 13px;
  line-height: 20px;

  code {
    padding: 1px 4px;
    border-radius: 4px;
    background-color: rgba(var(--v-theme-on-background), 0.08);
    font-family: monospace;
    font-size: 12px;
    white-space: pre-wrap;
    word-break: break-word;
  }
}

.aql-help__title {
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.aql-help__section {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgb(var(--v-theme-border));
}

.aql-help__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-background), 0.7);
}

.aql-help__body {
  margin-top: 6px;
}

.aql-help__notes {
  margin: 0;
  padding-left: 18px;
  list-style: disc;

  li + li {
    margin-top: 4px;
  }

  &--after {
    margin-top: 10px;
  }
}

.aql-help__names {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 2px;
}

.aql-help__group {
  margin: 10px 0 4px 0;
  color: rgba(var(--v-theme-on-background), 0.7);
}

.aql-help__body > .aql-help__group:first-child {
  margin-top: 0;
}

.aql-help__table {
  display: grid;
  grid-template-columns: minmax(0, 220px) minmax(0, 1fr);
  gap: 4px 12px;
  align-items: baseline;

  code {
    justify-self: start;
  }
}

.aql-help__example + .aql-help__example {
  margin-top: 6px;
}

.aql-help__example-text {
  color: rgba(var(--v-theme-on-background), 0.7);
}

.aql-help__example-code {
  display: block;
  padding: 6px 8px !important;
  line-height: 18px;
}
</style>
