import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import DocsPage from '../pages/DocsPage';
import * as authApi from '../api/authApi';

jest.mock('../api/authApi', () => ({
  getProfile: jest.fn(),
  refreshSession: jest.fn(),
  logoutUser: jest.fn(),
  setAccessToken: jest.fn(),
  clearAccessToken: jest.fn(),
  setUnauthorizedHandler: jest.fn(),
}));

describe('DocsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authApi.refreshSession.mockRejectedValue(new Error('No session'));
  });

  it('renders plain-language guide sections and filters by search and category', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <DocsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /how to use this app/i })).toBeInTheDocument();
    });

    expect(screen.getByText(/1\. Creating an Account/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. Forgot Your Password\?/i)).toBeInTheDocument();

    // Filter by category
    fireEvent.click(screen.getByRole('button', { name: 'Safety' }));
    expect(screen.getByText(/5\. Security & Deleting Your Account/i)).toBeInTheDocument();
    expect(screen.queryByText(/1\. Creating an Account/i)).not.toBeInTheDocument();

    // Reset to All and search
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.change(screen.getByLabelText(/search this guide/i), {
      target: { value: 'spam' },
    });
    expect(screen.getByText(/3\. Forgot Your Password\?/i)).toBeInTheDocument();
    expect(screen.queryByText(/1\. Creating an Account/i)).not.toBeInTheDocument();
  });

  it('toggles technical reference and FAQ items', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <DocsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /common questions/i })).toBeInTheDocument();
    });

    const techToggle = screen.getByRole('button', { name: /for developers/i });
    fireEvent.click(techToggle);
    expect(screen.getByText(/How Authentication Works Under the Hood/i)).toBeInTheDocument();
  });
});
