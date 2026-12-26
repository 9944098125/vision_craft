import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

/**
 * Calls the backend health-check endpoint to verify API connectivity and integration status.
 */
export async function fetchApiHealth(signal) {
  const response = await apiClient.get(API_ENDPOINTS.HEALTH, { signal });
  return response.data;
}
