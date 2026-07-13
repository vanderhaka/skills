import test from 'node:test';
import assert from 'node:assert/strict';
import {
  unwrapDataForSeoCollection,
  unwrapDataForSeoSingleResult,
  unwrapDataForSeoTask,
} from './dataforseo-envelope.mjs';

function response(result) {
  return {
    status_code: 20000,
    tasks_count: 1,
    tasks_error: 0,
    tasks: [
      {
        status_code: 20000,
        result_count: result.length,
        result,
      },
    ],
  };
}

test('unwraps one successful task and one summary result', () => {
  const payload = response([{ rank: 10, backlinks: 14 }]);
  assert.equal(unwrapDataForSeoTask(payload).result_count, 1);
  assert.deepEqual(unwrapDataForSeoSingleResult(payload), { rank: 10, backlinks: 14 });
});

test('rejects outer and task failures instead of mapping them to zero', () => {
  assert.throws(
    () => unwrapDataForSeoTask({ ...response([]), status_code: 50000 }),
    /outer status 50000/,
  );
  const taskFailure = response([]);
  taskFailure.tasks[0].status_code = 50000;
  assert.throws(() => unwrapDataForSeoTask(taskFailure), /task status 50000/);
});

test('rejects malformed task and result counts', () => {
  assert.throws(
    () => unwrapDataForSeoTask({ ...response([]), tasks_count: 2 }),
    /tasks_count/,
  );
  const resultMismatch = response([]);
  resultMismatch.tasks[0].result_count = 1;
  assert.throws(() => unwrapDataForSeoTask(resultMismatch), /result_count/);
});

test('accepts an explicit empty array zero', () => {
  assert.deepEqual(unwrapDataForSeoCollection(response([{ items_count: 0, items: [] }])), {
    items: [],
    count: 0,
    explicitZero: true,
  });
});

test('accepts the documented provider null-zero only with an explicit zero count', () => {
  assert.deepEqual(unwrapDataForSeoCollection(response([{ items_count: 0, items: null }])), {
    items: [],
    count: 0,
    explicitZero: true,
  });
  assert.throws(
    () => unwrapDataForSeoCollection(response([{ items_count: 1, items: null }])),
    /null items require items_count zero/,
  );
});

test('rejects missing items and count mismatches instead of inventing zero', () => {
  assert.throws(
    () => unwrapDataForSeoCollection(response([{ items_count: 0 }])),
    /items must be an array/,
  );
  assert.throws(
    () => unwrapDataForSeoCollection(response([{ items_count: 2, items: [{}] }])),
    /items_count does not match items/,
  );
});
