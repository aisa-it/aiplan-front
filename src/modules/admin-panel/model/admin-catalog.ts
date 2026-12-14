export interface AdminCatalogRow {
  id?: string;
  name?: string;
  name_highlighted?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AdminCatalogQuery {
  offset: number;
  limit: number;
  search_query?: string;
  order_by?: string;
  desc?: boolean;
}
