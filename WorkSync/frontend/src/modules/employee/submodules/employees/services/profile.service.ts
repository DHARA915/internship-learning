import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { EmployeeDocument, EmployeeNote, HistoryEntry, HistoryParams } from '../types/profile.types';

const employeesEndpoints = endpoints.employees;

/** Employee profile tabs: Notes, Documents, History. */
export const profileService = {
  notes: async (id: number) => (await httpClient.get<EmployeeNote[]>(employeesEndpoints.notes(id))).data,
  addNote: async (id: number, description: string) => (await httpClient.post<EmployeeNote>(employeesEndpoints.notes(id), { description })).data,
  removeNote: async (id: number, noteId: number) => { await httpClient.delete(employeesEndpoints.note(id, noteId)); },

  documents: async (id: number) => (await httpClient.get<EmployeeDocument[]>(employeesEndpoints.documents(id))).data,
  async uploadDocument(id: number, title: string, file: File) {
    const form = new FormData();
    form.append('title', title); // text field before the file so the server sees it while streaming
    form.append('document', file);
    return (await httpClient.post<EmployeeDocument>(employeesEndpoints.documents(id), form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removeDocument: async (id: number, docId: number) => { await httpClient.delete(employeesEndpoints.document(id, docId)); },

  history: async (id: number, params: HistoryParams) =>
    (await httpClient.get<HistoryEntry[]>(employeesEndpoints.history(id), { params: { ...params, model: params.model || undefined, search: params.search || undefined } })).data,
};
