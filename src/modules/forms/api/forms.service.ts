import type {
  DtoProjectPropertyTemplate,
  DtoRequestAnswer,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { Forms } from '@aisa-it/aiplan-api-ts/src/Forms';
import { PropertyTemplates } from '@aisa-it/aiplan-api-ts/src/PropertyTemplates';
import { useEventBus } from '@vueuse/core';

import { formsApi } from '@/services/clients';
import { withInterceptors } from '@/utils/interceptorsWithInstanceClass';
import type { FormAnswer } from '../model/form-answer';
import { formChangedEvent } from '../model/form.events';
import type { FormDetails, FormWritePayload } from '../model/form.types';

const propertyTemplatesApi = new (withInterceptors(PropertyTemplates))();
const fillFormsApi = new Forms();

type PropertyTemplatesResult =
  | DtoProjectPropertyTemplate[]
  | { result?: DtoProjectPropertyTemplate[] }
  | null;

type FormAnswersResult = {
  count?: number;
  result?: FormAnswer[] | null;
};

export const FormService = {
  async getForms(workspaceSlug: string, signal: AbortSignal) {
    return (await formsApi.getFormList(workspaceSlug, { signal })).data ?? [];
  },
  async getForm(formSlug: string, signal?: AbortSignal): Promise<FormDetails> {
    return (await formsApi.getFormAuth(formSlug, { signal })).data;
  },
  async getFormForFilling(
    formSlug: string,
    authenticated: boolean,
    signal?: AbortSignal,
  ) {
    const slug = encodeURIComponent(formSlug);
    const response = authenticated
      ? await fillFormsApi.getFormAuth(slug, { signal })
      : await fillFormsApi.getFormNoAuth(slug, { signal });
    return response.data;
  },
  async submitFormAnswer(
    formSlug: string,
    payload: DtoRequestAnswer[],
    authenticated: boolean,
    signal?: AbortSignal,
  ) {
    const slug = encodeURIComponent(formSlug);
    const response = authenticated
      ? await fillFormsApi.createAnswerAuth(slug, payload, { signal })
      : await fillFormsApi.createAnswerNoAuth(slug, payload, { signal });
    return response.data;
  },
  async uploadFormAttachment(
    workspaceSlug: string,
    formSlug: string,
    file: File,
    authenticated: boolean,
    signal?: AbortSignal,
  ) {
    const slug = encodeURIComponent(formSlug);
    const body = { asset: file };
    const response = authenticated
      ? await fillFormsApi.createFormAttachments(workspaceSlug, slug, body, { signal })
      : await fillFormsApi.createFormAttachmentsNoAuth(slug, body, { signal });
    return response.data;
  },
  async getAnswers(
    workspaceSlug: string,
    formSlug: string,
    query: { offset: number; limit: number },
    signal: AbortSignal,
  ) {
    const { data } = await formsApi.getAnswers(workspaceSlug, formSlug, query, { signal });

    // The server returns a page object. The SDK describes an array of pages.
    const response = data as unknown as FormAnswersResult | FormAnswersResult[] | null;
    const page = Array.isArray(response) ? response[0] : response;
    const items = page?.result ?? [];
    return { items, total: page?.count ?? items.length };
  },
  async getAnswer(
    workspaceSlug: string,
    formSlug: string,
    answerSeqId: number,
    signal: AbortSignal,
  ): Promise<FormAnswer> {
    return (await formsApi.getAnswer(workspaceSlug, formSlug, String(answerSeqId), { signal })).data;
  },
  async createForm(workspaceSlug: string, payload: FormWritePayload) {
    const { data } = await formsApi.createForm(workspaceSlug, payload);
    useEventBus(formChangedEvent).emit({ workspaceSlug, type: 'created' });
    return data;
  },
  async updateForm(
    workspaceSlug: string,
    formSlug: string,
    payload: FormWritePayload,
  ) {
    const { data } = await formsApi.updateForm(workspaceSlug, formSlug, payload);
    useEventBus(formChangedEvent).emit({
      workspaceSlug,
      formSlug,
      type: 'updated',
      title: data?.title ?? payload.title,
    });
    return data;
  },
  async getPropertyTemplates(
    workspaceSlug: string,
    projectId: string,
    signal?: AbortSignal,
  ): Promise<DtoProjectPropertyTemplate[]> {
    const { data } = await propertyTemplatesApi.getPropertyTemplateList(
      workspaceSlug,
      projectId,
      { signal },
    );

    // Older servers can wrap the property templates in a result object.
    const templates = data as PropertyTemplatesResult;
    return Array.isArray(templates) ? templates : templates?.result ?? [];
  },
  async deleteForm(workspaceSlug: string, formSlug: string) {
    await formsApi.deleteForm(workspaceSlug, formSlug);
    useEventBus(formChangedEvent).emit({ workspaceSlug, formSlug, type: 'deleted' });
  },
};
