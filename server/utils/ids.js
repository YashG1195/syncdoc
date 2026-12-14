import { nanoid } from 'nanoid';

export function createBlockId() {
  return nanoid(12);
}
