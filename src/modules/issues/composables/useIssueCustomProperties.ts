import { isAxiosError } from 'axios';
import { useDebounceFn } from '@vueuse/core';
import { onScopeDispose, reactive, ref, shallowRef } from 'vue';
import {
  INCOMPATIBLE_PROPERTY_VALUE, issueCustomProperties,
  type CustomPropertyValue, type IssueCustomProperty,
} from '../api/issue-custom-properties.service';
import type { IssueTarget } from '../api/issue-service';

type OptionsState = { items?: string[]; loading: boolean; failed: boolean };
const hasOptions = (field: IssueCustomProperty) => field.type === 'select' || field.type === 'multiselect';

export function useIssueCustomProperties(target: IssueTarget, editable: () => boolean, onChanged: () => void) {
  const fields = shallowRef<IssueCustomProperty[]>([]);
  const options = reactive<Record<string, OptionsState>>({});
  const revisions = reactive<Record<string, number>>({});
  const drafts = reactive(new Map<string, string>());
  const loading = ref(false);
  const loadFailed = ref(false);
  const saving = ref<string>();
  const error = ref<{ id: string; incompatible: boolean }>();
  const lifetime = new AbortController();
  const optionRequests = new Map<string, AbortController>();
  const pendingAutofills = new Map<string, Promise<void>>();
  let activeWrite: Promise<boolean> | undefined;

  const readSignal = (signal = lifetime.signal) =>
    AbortSignal.any([lifetime.signal, signal, AbortSignal.timeout(5000)]);
  const fieldFor = (id: string) => fields.value.find(({ template_id }) => template_id === id);

  async function loadOptions(id: string) {
    if (lifetime.signal.aborted) return;
    optionRequests.get(id)?.abort();
    const request = new AbortController();
    optionRequests.set(id, request);
    options[id] = { loading: true, failed: false };
    const signal = readSignal(request.signal);
    try {
      const { options: allowed } = await issueCustomProperties.available(target, id, signal);
      signal.throwIfAborted();
      const items = allowed ?? [];
      options[id] = { items, loading: false, failed: false };
      return items;
    } catch {
      if (!request.signal.aborted && !lifetime.signal.aborted) options[id] = { loading: false, failed: true };
    } finally {
      if (optionRequests.get(id) === request) optionRequests.delete(id);
    }
  }

  async function load() {
    if (loading.value || lifetime.signal.aborted) return;
    loading.value = true;
    loadFailed.value = false;
    const signal = readSignal();
    try {
      const data = await issueCustomProperties.list(target, signal);
      signal.throwIfAborted();
      fields.value = data;
      for (const field of data.filter(hasOptions)) void loadOptions(field.template_id);
    } catch {
      if (!lifetime.signal.aborted) loadFailed.value = true;
    } finally {
      loading.value = false;
    }
  }

  async function refreshChild(child: IssueCustomProperty, mayAutofill: boolean) {
    const id = child.template_id;
    const revision = (revisions[id] ?? 0) + 1;
    revisions[id] = revision;
    const stillEmpty = () => mayAutofill && revisions[id] === revision && !fieldFor(id)?.value;
    if (hasOptions(child)) {
      const items = await loadOptions(id);
      if (child.type === 'select' && items?.length === 1 && stillEmpty()) {
        await save(id, items[0], stillEmpty);
      }
    } else if (child.type === 'lookup' && mayAutofill) {
      const signal = readSignal();
      try {
        const result = await issueCustomProperties.available(target, id, signal, { limit: 1 });
        const row = result.rows?.result?.[0];
        if (!signal.aborted && result.restricted && result.rows?.count === 1 && row?.id && stillEmpty()) {
          await save(id, row.id, stillEmpty, row.value);
        }
      } catch {
        // The lookup can still be opened and retried on demand.
      }
    }
  }

  function refreshChildren(parents: Set<string>) {
    for (const child of fields.value) {
      const parent = child.dependency?.parent_template_id;
      if (!parent || !parents.has(parent)) continue;
      const id = child.template_id;
      const mayAutofill = !child.value && (child.type === 'select' || child.type === 'lookup');
      const refresh = refreshChild(child, mayAutofill);
      if (!mayAutofill) {
        pendingAutofills.delete(id);
        continue;
      }
      pendingAutofills.set(id, refresh);
      const clear = () => {
        if (pendingAutofills.get(id) === refresh) pendingAutofills.delete(id);
      };
      void refresh.then(clear, clear);
    }
  }

  async function persist(field: IssueCustomProperty, value: CustomPropertyValue, label?: string) {
    const id = field.template_id;
    try {
      const { reset_properties, ...saved } = await issueCustomProperties.save(target, id, value);
      if (lifetime.signal.aborted) return false;
      const resets = new Set(reset_properties ?? []);
      const changed = new Set([id]);
      fields.value = fields.value.map((item) => {
        if (item.template_id === id) {
          return {
            ...item, ...saved, template_id: id,
            // Some set responses contain the database string representation.
            value: item.type === 'link' && saved.value !== undefined ? saved.value : value,
            value_label: item.type === 'lookup' ? (value ? saved.value_label ?? label ?? null : null) : item.value_label,
          };
        }
        if (!item.name || !resets.has(item.name)) return item;
        changed.add(item.template_id);
        return { ...item, value: item.type === 'multiselect' ? [] : null, value_label: null };
      });
      refreshChildren(changed);
      onChanged();
      return true;
    } catch (reason) {
      if (lifetime.signal.aborted) return false;
      const incompatible = isAxiosError<{ code?: number }>(reason)
        && reason.response?.data?.code === INCOMPATIBLE_PROPERTY_VALUE;
      error.value = { id, incompatible };
      if (incompatible) void load();
      return false;
    }
  }

  async function save(id: string, value: CustomPropertyValue, canApply = () => true, label?: string) {
    while (activeWrite && !lifetime.signal.aborted) await activeWrite;
    if (lifetime.signal.aborted || !editable()) return false;
    if (!canApply()) return true;
    const field = fieldFor(id);
    if (!field) return false;
    if (field.value === value || (field.value == null && value === '')) return true;
    saving.value = id;
    error.value = undefined;
    activeWrite = persist(field, value, label).finally(() => {
      saving.value = undefined;
      activeWrite = undefined;
    });
    return activeWrite;
  }

  async function flushText() {
    if (!editable() || lifetime.signal.aborted) return true;
    for (const [id, value] of [...drafts]) {
      const stillCurrent = () => drafts.get(id) === value;
      if (!await save(id, value, stillCurrent)) return false;
      if (stillCurrent()) drafts.delete(id);
    }
    return true;
  }

  const scheduleText = useDebounceFn(() => { void flushText(); }, 1000);
  function setText(id: string, value: string) {
    if (!editable() || lifetime.signal.aborted) return;
    drafts.set(id, value);
    void scheduleText();
  }

  async function beforeLeave() {
    if (activeWrite && !await activeWrite) return false;
    if (!await flushText()) return false;
    // Saving a dependent value can start another autofill further down the chain.
    while (pendingAutofills.size && !lifetime.signal.aborted) {
      await Promise.allSettled(pendingAutofills.values());
    }
    return true;
  }

  function discardPending() {
    lifetime.abort();
  }

  onScopeDispose(discardPending);
  void load();
  return { fields, options, revisions, drafts, loading, loadFailed, saving, error, load, loadOptions, save, setText, flushText, beforeLeave, discardPending };
}
