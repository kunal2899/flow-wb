import { apiClient } from './client';
import type { User } from '../types/flow.types';

export function decodeJwtUser(token: string): User | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return {
      id: payload.id ?? 0,
      name: payload.name,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

export const authApi = {
  login: async (email: string, password: string): Promise<string> => {
    const res = await apiClient.post<{
      success: boolean;
      data: { token: string };
      message: string;
    }>('/users/login', {
      type: 'email',
      data: { email, password },
    });
    return res.data.data.token;
  },

  register: async (payload: {
    firstName: string;
    lastName?: string;
    email: string;
    password: string;
  }): Promise<void> => {
    await apiClient.post('/users/register', payload);
  },
};
