import { HttpError } from '../../http/errors.js';
import {
  validateCompletedSession,
  validateDraftDrill,
} from './session.schemas.js';

function throwIssue(issue) {
  if (issue)
    throw new HttpError(
      422,
      'SESSION_VALIDATION_ERROR',
      'Session does not satisfy the requested status',
      [{ path: issue.path, message: issue.message }],
    );
}

export class SessionService {
  constructor({ repository }) {
    this.repository = repository;
  }

  async validateDefinitions(userId, drills) {
    for (let index = 0; index < drills.length; index += 1) {
      const drill = drills[index];
      if (drill.drillDefinitionId) {
        const definition = await this.repository.canUseDefinition(
          drill.drillDefinitionId,
          userId,
        );
        if (!definition)
          throw new HttpError(
            400,
            'INVALID_DRILL_DEFINITION',
            'Drill definition is missing or not available to this player',
            [{ path: `drills.${index}.drillDefinitionId` }],
          );
        if (definition.category !== drill.category)
          throw new HttpError(
            400,
            'DRILL_CATEGORY_MISMATCH',
            'Drill definition category must match the submitted metric category',
            [
              {
                path: `drills.${index}.category`,
                expected: definition.category,
              },
            ],
          );
      }
      const issue = validateDraftDrill(drill);
      if (issue)
        throw new HttpError(
          422,
          'SESSION_VALIDATION_ERROR',
          'Drill data is inconsistent',
          [{ path: `drills.${index}.${issue.path}`, message: issue.message }],
        );
    }
  }

  async create(userId, input) {
    await this.validateDefinitions(userId, input.drills);
    if (input.status === 'COMPLETED')
      throwIssue(validateCompletedSession(input));
    return this.repository.create(userId, input);
  }

  list(userId, query) {
    return this.repository.list(userId, query);
  }

  get(userId, id) {
    return this.repository.get(userId, id);
  }

  async update(userId, id, input) {
    await this.validateDefinitions(userId, input.drills);
    if (input.status === 'COMPLETED')
      throwIssue(validateCompletedSession(input));
    return this.repository.replace(userId, id, input);
  }

  async complete(userId, id) {
    return this.repository.complete(userId, id, validateCompletedSession);
  }

  delete(userId, id) {
    return this.repository.delete(userId, id);
  }
}
