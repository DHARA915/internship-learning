import { httpClient } from '@/services/http/httpClient';
import { toQueryString } from '@/utils/url';

/** The four calls of a recruitment configuration list (list, create, update, delete) against `path`. */
export function lookupApi<Row, Body, Params extends object = object>(path: string) {
  return {
    async list(params: Params = {} as Params): Promise<Row[]> { return (await httpClient.get<{ data: Row[] }>(path + toQueryString({ ...params } as Record<string, unknown>))).data.data; },
    async create(body: Body): Promise<Row> { return (await httpClient.post<Row>(path, body)).data; },
    async update(id: number, body: Body): Promise<Row> { return (await httpClient.put<Row>(`${path}/${id}`, body)).data; },
    async remove(id: number): Promise<void> { await httpClient.delete(`${path}/${id}`); },
  };
}
export type LookupApi<Row, Body, Params extends object = object> = ReturnType<typeof lookupApi<Row, Body, Params>>;
