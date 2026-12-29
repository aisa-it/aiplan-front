// Ручки кастомных полей документов. Клиент aiplan-api-ts ещё не перегенерирован,
// поэтому запросы идут через HttpClient с локальными типами.
import {
  ContentType,
  HttpClient,
} from '@aisa-it/aiplan-api-ts/src/http-client';
import { withInterceptors } from 'src/utils/interceptorsWithInstanceClass';

export type DocPropertyType = 'string' | 'number' | 'boolean';

export interface DocPropertyTemplate {
  id: string;
  workspace_id: string;
  name: string;
  type: DocPropertyType;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export type DocPropertyValue = string | number | boolean | null;

export interface DocProperty {
  template_id: string;
  doc_id: string;
  name: string;
  type: DocPropertyType;
  sort_order: number;
  value: DocPropertyValue;
}

export interface DocPropertyTemplateRequest {
  name?: string;
  type?: DocPropertyType;
  sort_order?: number;
}

const api = new (withInterceptors(HttpClient))();

const templatesPath = (ws: string) =>
  `/api/auth/workspaces/${ws}/doc-property-templates/`;

const docPropertiesPath = (ws: string, docId: string) =>
  `/api/auth/workspaces/${ws}/doc/${encodeURIComponent(docId)}/properties/`;

export async function getDocPropertyTemplates(ws: string) {
  const res = await api.request<DocPropertyTemplate[]>({
    path: templatesPath(ws),
    method: 'GET',
    secure: true,
    format: 'json',
  });
  return res.data;
}

export async function createDocPropertyTemplate(
  ws: string,
  body: DocPropertyTemplateRequest,
) {
  const res = await api.request<DocPropertyTemplate>({
    path: templatesPath(ws),
    method: 'POST',
    body,
    secure: true,
    type: ContentType.Json,
    format: 'json',
  });
  return res.data;
}

export async function updateDocPropertyTemplate(
  ws: string,
  templateId: string,
  body: DocPropertyTemplateRequest,
) {
  const res = await api.request<DocPropertyTemplate>({
    path: `${templatesPath(ws)}${templateId}/`,
    method: 'PATCH',
    body,
    secure: true,
    type: ContentType.Json,
    format: 'json',
  });
  return res.data;
}

export async function deleteDocPropertyTemplate(
  ws: string,
  templateId: string,
) {
  await api.request({
    path: `${templatesPath(ws)}${templateId}/`,
    method: 'DELETE',
    secure: true,
  });
}

export async function getDocProperties(ws: string, docId: string) {
  const res = await api.request<DocProperty[]>({
    path: docPropertiesPath(ws, docId),
    method: 'GET',
    secure: true,
    format: 'json',
  });
  return res.data;
}

export async function setDocProperty(
  ws: string,
  docId: string,
  templateId: string,
  value: DocPropertyValue,
) {
  const res = await api.request<DocProperty>({
    path: `${docPropertiesPath(ws, docId)}${templateId}/`,
    method: 'POST',
    body: { value },
    secure: true,
    type: ContentType.Json,
    format: 'json',
  });
  return res.data;
}
