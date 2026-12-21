import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { EmployeeDocument } from '../types/profile.types';

const employeesEndpoints = endpoints.employees;

/** Employee profile tab: Documents. */
export const profileService = {
  documents: async (id: number) => (await httpClient.get<EmployeeDocument[]>(employeesEndpoints.documents(id))).data,
  async uploadDocument(id: number, title: string, file: File) {
    const form = new FormData();
    form.append('title', title); // text field before the file so the server sees it while streaming
    form.append('document', file);
    return (await httpClient.post<EmployeeDocument>(employeesEndpoints.documents(id), form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removeDocument: async (id: number, docId: number) => { await httpClient.delete(employeesEndpoints.document(id, docId)); },
};
