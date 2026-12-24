// Поля и функции AQL для автодополнения. Повторяет бэк (pkg/aql: in_queries,
// cmp_queries, empty_queries, order_mapping, functions) — править вместе с ним.

// Откуда брать значения поля: списки приходят с бэка готовыми ручками
export type AqlValueSource = 'project' | 'workspace' | 'status' | 'labels';

// ref — ссылка или значение из списка, issue — задача, empty — только IS EMPTY
export type AqlFieldKind = 'ref' | 'user' | 'issue' | 'date' | 'text' | 'empty';

export interface AqlField {
  name: string;
  text: string;
  kind: AqlFieldKind;
  // закрытый список значений
  values?: string[];
  source?: AqlValueSource;
  // понимает IS EMPTY
  empty?: boolean;
  // по полю можно сортировать
  sort?: boolean;
  // только для ORDER BY, условий по нему нет
  sortOnly?: boolean;
}

export const AQL_FIELDS: AqlField[] = [
  { name: 'project', text: 'searchIssues.aql.hints.project', kind: 'ref', source: 'project' },
  { name: 'workspace', text: 'searchIssues.aql.hints.workspace', kind: 'ref', source: 'workspace' },
  { name: 'issue', text: 'searchIssues.aql.hints.issue', kind: 'issue', sort: true },
  { name: 'parent', text: 'searchIssues.aql.hints.parent', kind: 'issue', empty: true },
  {
    name: 'status',
    text: 'searchIssues.aql.hints.status',
    kind: 'ref',
    source: 'status',
    sort: true,
  },
  {
    name: 'statusGroup',
    text: 'searchIssues.aql.hints.statusGroup',
    kind: 'ref',
    values: ['backlog', 'unstarted', 'started', 'completed', 'cancelled'],
  },
  { name: 'type', text: 'searchIssues.aql.hints.type', kind: 'ref', empty: true },
  {
    name: 'priority',
    text: 'searchIssues.aql.hints.priority',
    kind: 'ref',
    values: ['urgent', 'high', 'medium', 'low'],
    empty: true,
    sort: true,
  },
  {
    name: 'labels',
    text: 'searchIssues.aql.hints.label',
    kind: 'ref',
    source: 'labels',
    empty: true,
    sort: true,
  },
  { name: 'sprint', text: 'searchIssues.aql.hints.sprint', kind: 'ref', empty: true },
  { name: 'author', text: 'searchIssues.aql.hints.author', kind: 'user', sort: true },
  {
    name: 'assignee',
    text: 'searchIssues.aql.hints.assignee',
    kind: 'user',
    empty: true,
    sort: true,
  },
  {
    name: 'watcher',
    text: 'searchIssues.aql.hints.watcher',
    kind: 'user',
    empty: true,
    sort: true,
  },
  { name: 'links', text: 'searchIssues.aql.hints.links', kind: 'issue', empty: true },
  { name: 'blocks', text: 'searchIssues.aql.hints.blocks', kind: 'issue', empty: true },
  {
    name: 'blockedBy',
    text: 'searchIssues.aql.hints.blockedBy',
    kind: 'issue',
    empty: true,
  },
  { name: 'created', text: 'searchIssues.aql.hints.created', kind: 'date', sort: true },
  { name: 'updated', text: 'searchIssues.aql.hints.updated', kind: 'date', sort: true },
  {
    name: 'completed',
    text: 'searchIssues.aql.hints.completed',
    kind: 'date',
    empty: true,
    sort: true,
  },
  {
    name: 'startDate',
    text: 'searchIssues.aql.hints.startDate',
    kind: 'date',
    empty: true,
    sort: true,
  },
  {
    name: 'dueDate',
    text: 'searchIssues.aql.hints.dueDate',
    kind: 'date',
    empty: true,
    sort: true,
  },
  { name: 'title', text: 'searchIssues.aql.hints.title', kind: 'text', sort: true },
  { name: 'description', text: 'searchIssues.aql.hints.description', kind: 'text', empty: true },
  { name: 'comment', text: 'searchIssues.aql.hints.comment', kind: 'text' },
  { name: 'text', text: 'searchIssues.aql.hints.text', kind: 'text' },
  { name: 'attachments', text: 'searchIssues.aql.hints.attachments', kind: 'empty', empty: true },
  {
    name: 'sub_issues_count',
    text: 'searchIssues.aql.hints.subIssueCount',
    kind: 'empty',
    sort: true,
    sortOnly: true,
  },
  {
    name: 'link_count',
    text: 'searchIssues.aql.hints.linkCount',
    kind: 'empty',
    sort: true,
    sortOnly: true,
  },
  {
    name: 'linked_issues_count',
    text: 'searchIssues.aql.hints.linkedCount',
    kind: 'empty',
    sort: true,
    sortOnly: true,
  },
  {
    name: 'attachment_count',
    text: 'searchIssues.aql.hints.attachmentCount',
    kind: 'empty',
    sort: true,
    sortOnly: true,
  },
];

// Другие имена тех же полей: по ним подбираются операторы и значения
const ALIASES: Record<string, string> = {
  reporter: 'author',
  creator: 'author',
  issuetype: 'type',
  due: 'duedate',
  resolved: 'completed',
  resolutiondate: 'completed',
  key: 'issue',
  issuekey: 'issue',
  id: 'issue',
  summary: 'title',
  createddate: 'created',
  updateddate: 'updated',
  statuscategory: 'statusgroup',
  state: 'status',
  assignees: 'assignee',
  watchers: 'watcher',
  name: 'title',
  sequence_id: 'issue',
  created_at: 'created',
  updated_at: 'updated',
  target_date: 'duedate',
};

const BY_NAME = new Map(
  AQL_FIELDS.map((field) => [field.name.toLowerCase(), field]),
);

// Поле по имени из запроса; неизвестное имя — параметр задачи, для него null
export function findAqlField(name: string): AqlField | null {
  const lower = name.toLowerCase();
  return BY_NAME.get(ALIASES[lower] ?? lower) ?? null;
}

export interface AqlFunction {
  // текст вставки
  code: string;
  text: string;
  // на сколько символов от конца вставки поставить каретку (внутрь кавычек)
  caretBack?: number;
}

export const AQL_DATE_FUNCTIONS: AqlFunction[] = [
  { code: 'now()', text: 'searchIssues.aql.hints.now' },
  { code: 'startOfDay()', text: 'searchIssues.aql.hints.startDay' },
  { code: 'endOfDay()', text: 'searchIssues.aql.hints.endDay' },
  { code: 'startOfWeek()', text: 'searchIssues.aql.hints.startWeek' },
  { code: 'endOfWeek()', text: 'searchIssues.aql.hints.endWeek' },
  { code: 'startOfMonth()', text: 'searchIssues.aql.hints.startMonth' },
  { code: 'endOfMonth()', text: 'searchIssues.aql.hints.endMonth' },
  { code: 'startOfYear()', text: 'searchIssues.aql.hints.startYear' },
  { code: 'endOfYear()', text: 'searchIssues.aql.hints.endYear' },
];

export const AQL_USER_FUNCTIONS: AqlFunction[] = [
  { code: 'currentUser()', text: 'searchIssues.aql.hints.currentUser' },
];

// Списки задач: только после IN
export const AQL_ISSUE_FUNCTIONS: AqlFunction[] = [
  {
    code: 'childrenOf("")',
    text: 'searchIssues.aql.hints.children',
    caretBack: 2,
  },
  { code: 'linkedTo("")', text: 'searchIssues.aql.hints.linked', caretBack: 2 },
];
