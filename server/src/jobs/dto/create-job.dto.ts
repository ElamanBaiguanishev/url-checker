import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  Validate,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';

import { config } from '../../config';

/**
 * Accepts both shapes the task allows: a JSON array of strings, or one blob of text
 * with a URL per line (what the textarea in the UI naturally produces).
 */
function normalize(value: unknown): unknown {
  const lines = typeof value === 'string' ? value.split(/\r?\n/) : value;
  if (!Array.isArray(lines)) return value;

  return lines
    .flatMap((line) => (typeof line === 'string' ? line.split(/\r?\n/) : [line]))
    .map((line) => (typeof line === 'string' ? line.trim() : line))
    .filter((line) => line !== '');
}

function isHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    // Only schemes fetch can actually HEAD. `new URL()` alone happily accepts
    // things like `mailto:` or `file:`, which would blow up inside a worker.
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

@ValidatorConstraint({ name: 'isHttpUrl' })
class IsHttpUrlConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return isHttpUrl(value);
  }

  /**
   * With `each: true` class-validator hands the whole array to the message builder,
   * so the offenders are picked out here — the client gets the exact bad lines back.
   */
  defaultMessage(args: ValidationArguments): string {
    const values = Array.isArray(args.value) ? args.value : [args.value];
    const invalid = values.filter((value) => !isHttpUrl(value));
    return `Not a valid http(s) URL: ${invalid.map((value) => JSON.stringify(value)).join(', ')}`;
  }
}

export class CreateJobDto {
  /**
   * Duplicates are kept on purpose: the user asked for that list, and checking the
   * same host twice is a legitimate thing to want. De-duplicating silently would
   * make the reported total differ from the input.
   */
  @Transform(({ value }) => normalize(value))
  @IsArray({ message: 'urls must be an array of strings or a newline-separated string' })
  @ArrayNotEmpty({ message: 'urls must contain at least one URL' })
  @ArrayMaxSize(config.maxUrlsPerJob, {
    message: `A job accepts at most ${config.maxUrlsPerJob} URLs`,
  })
  @Validate(IsHttpUrlConstraint, { each: true })
  urls!: string[];
}
