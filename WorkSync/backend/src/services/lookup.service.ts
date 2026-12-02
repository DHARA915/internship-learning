import { lookupRepository } from '../repositories/lookup.repository.js';

export const lookupService = {
  employeeLookups: () => lookupRepository.employeeLookups(),
};
