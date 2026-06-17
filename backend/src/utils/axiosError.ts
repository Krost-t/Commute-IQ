import axios from 'axios';
import type { ProviderStatus } from '../types.js';

export type AxiosFailure = {
  status?: number;
  message: string;
};

export function describeAxiosError(err: unknown): AxiosFailure {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    return { status, message: `${status ?? 'network'} ${err.message}` };
  }
  return { message: String(err) };
}

export function reasonFromStatus(
  status: number | undefined,
  extras?: Partial<Record<number, ProviderStatus['reason']>>,
): NonNullable<ProviderStatus['reason']> {
  if (status !== undefined && extras?.[status]) return extras[status]!;
  if (status === 404) return 'no_coverage';
  if (status === 429) return 'rate_limited';
  if (status !== undefined && status >= 500) return 'unavailable';
  return 'network';
}
