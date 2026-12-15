import { randomUUID } from 'node:crypto';

export function createBlockId() {
  return randomUUID();
}
