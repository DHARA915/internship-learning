import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../utils/AppError.js';
import { removeUpload } from '../utils/removeUpload.js';
import { contractRepository } from '../repositories/contract.repository.js';
import { employeeRepository } from '../repositories/employee.repository.js';
import type { ContractInput } from '../validators/contract.validator.js';

const NOT_FOUND = 'Contract not found';

export const contractService = {
  async get(id: number) {
    const row = await contractRepository.findById(id);
    if (!row) throw AppError.notFound(NOT_FOUND);
    return row;
  },

  async current(employeeId: number) {
    return { contract: await contractRepository.currentForEmployee(employeeId) };
  },

  async create(input: ContractInput) {
    await this.checkEmployee(input.employee_id);
    return this.get(await contractRepository.create(input));
  },

  async update(id: number, input: ContractInput) {
    await this.checkEmployee(input.employee_id);
    if (!(await contractRepository.update(id, input))) throw AppError.notFound(NOT_FOUND);
    return this.get(id);
  },

  async remove(id: number) {
    const doc = await contractRepository.remove(id);
    if (doc === undefined) throw AppError.notFound(NOT_FOUND);
    removeUpload(doc);
  },

  async setDocument(id: number, file: Express.Multer.File) {
    const old = await contractRepository.getDocument(id);
    if (old === undefined) {
      fs.rm(file.path, { force: true }, () => {});
      throw AppError.notFound(NOT_FOUND);
    }
    const url = `/uploads/contracts/${path.basename(file.path)}`;
    await contractRepository.setDocument(id, url);
    removeUpload(old);
    return { contract_document: url };
  },

  async removeDocument(id: number) {
    const old = await contractRepository.getDocument(id);
    if (old === undefined) throw AppError.notFound(NOT_FOUND);
    await contractRepository.setDocument(id, null);
    removeUpload(old);
    return { contract_document: null };
  },

  async checkEmployee(id: number) {
    if (!(await employeeRepository.exists(id))) throw AppError.unprocessable('Please correct the highlighted fields', { employee_id: 'Employee not found' });
  },
};
