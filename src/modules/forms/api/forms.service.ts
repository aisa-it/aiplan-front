import type { DtoProjectPropertyTemplate } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { PropertyTemplates } from '@aisa-it/aiplan-api-ts/src/PropertyTemplates';

import { formsApi } from '@/services/clients';
import { withInterceptors } from '@/utils/interceptorsWithInstanceClass';
import type { FormDetails, FormWritePayload } from '../model/form.types';

const propertyTemplatesApi = new (withInterceptors(PropertyTemplates))();

type PropertyTemplatesResult =
  | DtoProjectPropertyTemplate[]
  | { result?: DtoProjectPropertyTemplate[] }
  | null;

export const FormService = {
  async getForms(workspaceSlug: string, signal: AbortSignal) {
    return (await formsApi.getFormList(workspaceSlug, { signal })).data ?? [];
  },
  async getForm(formSlug: string, signal?: AbortSignal): Promise<FormDetails> {
    return (await formsApi.getFormAuth(formSlug, { signal })).data;
  },
  async createForm(workspaceSlug: string, payload: FormWritePayload) {
    return (await formsApi.createForm(workspaceSlug, payload)).data;
  },
  async updateForm(
    workspaceSlug: string,
    formSlug: string,
    payload: FormWritePayload,
  ) {
    return (await formsApi.updateForm(workspaceSlug, formSlug, payload)).data;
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
  },
};
