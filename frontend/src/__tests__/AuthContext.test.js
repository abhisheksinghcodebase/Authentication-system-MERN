import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import * as authApi from '../api/authApi';

jest.mock('../api/authApi', () => ({
  getProfile: jest.fn(),
  refreshSession: jest.fn(),
  logoutUser: jest.fn(),
  setAccessToken: jest.fn(),
  clearAccessToken: jest.fn(),
  setUnauthorizedHandler: jest.fn(),
}));

const Probe = () => {
  const { user, token, loading, saveSession, logout } = useAuth();
  if (loading) return <div>loading</div>;
  return (
    <div>
      <span data-testid="user">{user ? user.email : 'none'}</span>
      <span data-testid="token">{token || 'none'}</span>
      <button onClick={() => saveSession('mem-token-2', { email: 'saved@example.com', name: 'Saved' })}>
        save
      </button>
      <button onClick={() => logout()}>logout</button>
    </div>
  );
};

describe('AuthContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
  });

  it('skips refresh network call on mount when there is no session hint', () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(authApi.refreshSession).not.toHaveBeenCalled();
  });

  it('restores session via refresh cookie on mount when session hint is set without storing tokens in localStorage', async () => {
    window.localStorage.setItem('auth_session_hint', '1');
    authApi.refreshSession.mockResolvedValue({
      token: 'fresh-access-token',
      user: { email: 'cookie@example.com', name: 'Cookie User' },
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('cookie@example.com');
    });

    expect(screen.getByTestId('token')).toHaveTextContent('fresh-access-token');
    expect(authApi.setAccessToken).toHaveBeenCalledWith('fresh-access-token');
    expect(window.localStorage.getItem('token')).toBeNull();
  });

  it('clears session hint and does not write tokens to localStorage on saveSession or logout', async () => {
    authApi.logoutUser.mockResolvedValue({ success: true });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    expect(screen.getByTestId('user')).toHaveTextContent('none');

    await act(async () => {
      screen.getByText('save').click();
    });

    expect(screen.getByTestId('user')).toHaveTextContent('saved@example.com');
    expect(window.localStorage.getItem('token')).toBeNull();
    expect(window.localStorage.getItem('auth_session_hint')).toBe('1');

    await act(async () => {
      screen.getByText('logout').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('none');
    });
    expect(authApi.logoutUser).toHaveBeenCalledTimes(1);
    expect(authApi.clearAccessToken).toHaveBeenCalled();
    expect(window.localStorage.getItem('auth_session_hint')).toBeNull();
  });
});
