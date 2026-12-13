import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import type { ValidateFunction } from 'ajv';
import definitions from './generated/definitions.json';
import type { ApiSchemas } from './generated/types';

// Match the backend's draft and formats. Validation never coerces, defaults, or strips data.
const ajv = new Ajv2020({ strict: false, strictNumbers: true, allErrors: false, coerceTypes: false, useDefaults: false, removeAdditional: false });
addFormats(ajv);
ajv.addSchema(definitions);
const validators = new Map<string, ValidateFunction>();

export function matchesSchema<K extends keyof ApiSchemas>(name: K, value: unknown): value is ApiSchemas[K] {
  let validator = validators.get(name);
  if (!validator) {
    validator = ajv.compile({ $ref: `${definitions.$id}#/$defs/${name}` });
    validators.set(name, validator);
  }
  return Boolean(validator(value));
}
