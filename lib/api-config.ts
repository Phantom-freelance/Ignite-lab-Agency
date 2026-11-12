import { apiOrigin } from './api-origin.mjs';
export const API_ORIGIN = apiOrigin(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV === 'production');
export const API_BASE_URL = `${API_ORIGIN}/api`;
