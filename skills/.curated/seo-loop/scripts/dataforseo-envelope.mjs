const OK_STATUS = 20000;

function providerError(message) {
  const error = new Error(`DataForSEO provider error: ${message}`);
  error.code = 'DATAFORSEO_PROVIDER_ERROR';
  return error;
}

function nonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

export function unwrapDataForSeoTask(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw providerError('response envelope is missing');
  }
  if (payload.status_code !== OK_STATUS) {
    throw providerError(`outer status ${String(payload.status_code ?? 'missing')}`);
  }
  if (!Array.isArray(payload.tasks)) throw providerError('tasks must be an array');
  if (!nonNegativeInteger(payload.tasks_count) || payload.tasks_count !== payload.tasks.length) {
    throw providerError('tasks_count does not match tasks');
  }
  if (payload.tasks_error !== 0) throw providerError('tasks_error must be zero');
  if (payload.tasks.length !== 1) throw providerError('exactly one task is required');

  const task = payload.tasks[0];
  if (!task || typeof task !== 'object' || Array.isArray(task)) {
    throw providerError('task is malformed');
  }
  if (task.status_code !== OK_STATUS) {
    throw providerError(`task status ${String(task.status_code ?? 'missing')}`);
  }
  if (!Array.isArray(task.result)) throw providerError('task result must be an array');
  if (!nonNegativeInteger(task.result_count) || task.result_count !== task.result.length) {
    throw providerError('result_count does not match result');
  }
  return task;
}

export function unwrapDataForSeoSingleResult(payload) {
  const task = unwrapDataForSeoTask(payload);
  if (task.result.length !== 1 || !task.result[0] || typeof task.result[0] !== 'object') {
    throw providerError('exactly one result object is required');
  }
  return task.result[0];
}

export function unwrapDataForSeoCollection(payload) {
  const result = unwrapDataForSeoSingleResult(payload);
  if (!nonNegativeInteger(result.items_count)) {
    throw providerError('items_count must be a non-negative integer');
  }
  if (result.items === null) {
    if (result.items_count !== 0) throw providerError('null items require items_count zero');
    return { items: [], count: 0, explicitZero: true };
  }
  if (!Array.isArray(result.items)) throw providerError('items must be an array or explicit null-zero');
  if (result.items.length !== result.items_count) {
    throw providerError('items_count does not match items');
  }
  return {
    items: result.items,
    count: result.items_count,
    explicitZero: result.items_count === 0,
  };
}
