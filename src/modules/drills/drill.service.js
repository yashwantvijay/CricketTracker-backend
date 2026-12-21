import { conflict } from '../../http/errors.js';

export class DrillService {
  constructor(repository) {
    this.repository = repository;
  }
  list(userId, query) {
    return this.repository.list(userId, query);
  }
  get(userId, id) {
    return this.repository.get(userId, id);
  }
  async create(userId, input) {
    try {
      return await this.repository.create(userId, input);
    } catch (error) {
      if (error.code === 'P2002')
        throw conflict('A drill with this name already exists');
      throw error;
    }
  }
  delete(userId, id) {
    return this.repository.deleteCustom(userId, id);
  }
}
