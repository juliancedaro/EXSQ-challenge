import { z } from 'zod';
import { configSchema, ConfigSchema } from './config.schema';

export function validate(config: Record<string, unknown>): ConfigSchema {
  try {
    return configSchema.parse(config);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.errors.map(
        (err) => `${err.path.join('.')}: ${err.message}`,
      );
      throw new Error(
        `Configuration validation failed:\n${errorMessages.join('\n')}`,
      );
    }
    throw error;
  }
}

