import { AppError } from '../../utils/AppError.js';
import { preferenceRepository } from '../../repositories/auth/auth.preference.repository.js';

/** A user keeps at most this many saved choices. */
export const MAX_PREFERENCES = 100;

/** The signed-in user's own screen choices. Nobody reads or changes another user's. */
export const preferenceService = {
  list: (userId: number) => preferenceRepository.list(userId),

  async save(userId: number, key: string, value: unknown) {
    if (!(await preferenceRepository.exists(userId, key)) && (await preferenceRepository.count(userId)) >= MAX_PREFERENCES) {
      throw AppError.badRequest('Too many saved preferences');
    }
    await preferenceRepository.save(userId, key, value);
  },

  remove: (userId: number, key: string) => preferenceRepository.remove(userId, key),
};
