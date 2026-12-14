import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppContent } from '../App';
import * as authApi from '../api/authApi';

jest.mock('../api/authApi', () => ({
  getProfile: jest.fn(),
  refreshSession: jest.fn(),
  logoutUser: jest.fn(),
  setAccessToken: jest.fn(),
  clearAccessToken: jest.fn(),
  setUnauthorizedHandler: jest.fn(),
  loginUser: jest.fn(),
  registerUser: jest.fn(),
  forgotPassword: jest.fn(),
  resetPassword: jest.fn(),
  fetchGoogleClientId: jest.fn().mockResolvedValue({ clientId: '' }),
  googleLoginApi: jest.fn(),
  updateProfile: jest.fn(),
  changePassword: jest.fn(),
  deleteAccount: jest.fn(),
}));

describe('App Route Guards', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
  });

  it('redirects unauthenticated users from /dashboard to /login', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    });
  });

  it('redirects authenticated users from /login to /dashboard', async () => {
    window.localStorage.setItem('auth_session_hint', '1');
    authApi.refreshSession.mockResolvedValue({
      token: 'valid-token',
      user: {
        id: '1',
        name: 'Alice',
        email: 'alice@example.com',
        createdAt: new Date().toISOString(),
      },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /my profile/i })).toBeInTheDocument();
    });
  });

  it('allows unauthenticated users to view the /docs user guide page', async () => {
    render(
      <MemoryRouter initialEntries={['/docs']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /how to use this app/i })).toBeInTheDocument();
    });
  });
});
