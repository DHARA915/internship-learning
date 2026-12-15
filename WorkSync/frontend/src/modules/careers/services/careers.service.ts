import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { CareerApplicationInput, CareerOpening, CareerOpeningPage, CareerOpeningParams } from '../types/careers.types';

const api = endpoints.careers;
const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

/** The public careers page: no session, so these calls carry no credentials the server needs and work whether the visitor is signed in or not. */
export const careersService = {
  async list(params: CareerOpeningParams): Promise<CareerOpeningPage> { return (await httpClient.get<CareerOpeningPage>(api.openings + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<CareerOpening> { return (await httpClient.get<CareerOpening>(api.opening(id))).data; },
  async apply(id: number, input: CareerApplicationInput, resume: File): Promise<void> {
    const body = new FormData();
    body.append('data', JSON.stringify(input));
    body.append('resume', resume);
    await httpClient.post(api.apply(id), body, multipart);
  },
};
