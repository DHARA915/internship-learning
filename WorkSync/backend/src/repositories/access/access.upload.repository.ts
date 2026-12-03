import { db } from '../../config/database.js';

/** The employee an uploaded file belongs to (undefined when no record points at it). */
export const uploadRepository = {
  async contractOwner(url: string): Promise<number | undefined> {
    return (await db('employee_contracts').where({ contract_document: url }).first('employee_id'))?.employee_id;
  },
  async documentOwner(url: string): Promise<number | undefined> {
    return (await db('employee_documents').where({ file_url: url }).first('employee_id'))?.employee_id;
  },
};
