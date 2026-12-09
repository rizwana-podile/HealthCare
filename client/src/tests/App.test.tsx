import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import { api } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    api: {
      ...actual.api,
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('CarePulse Frontend — Routing, Validation, and Role Rendering', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    (api.get as any).mockResolvedValue({ data: { data: [] } });
  });

  it('renders the public Home page with light healthcare hero and navigation', async () => {
    renderAt('/');
    expect(await screen.findByText(/Unified Around Every Patient/i)).toBeInTheDocument();
    expect(screen.getByText(/Book an Appointment/i)).toBeInTheDocument();
  });

  it('validates login form inputs and shows field error on invalid email', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    const submitBtn = screen.getByRole('button', { name: /Sign In/i });
    await user.click(submitBtn);

    expect(await screen.findByText(/Enter a valid email address/i)).toBeInTheDocument();
  });

  it('submits patient registration and navigates to role dashboard', async () => {
    const user = userEvent.setup();
    (api.post as any).mockResolvedValueOnce({
      data: {
        data: {
          user: {
            id: 'u1',
            email: 'jane@carepulse.local',
            role: 'patient',
            firstName: 'Jane',
            lastName: 'Doe',
            isActive: true,
          },
          accessToken: 'tok-access',
          refreshToken: 'tok-refresh',
        },
      },
    });
    (api.get as any).mockImplementation((url: string) => {
      if (url === '/notifications') return Promise.resolve({ data: { data: { notifications: [], unreadCount: 0 } } });
      if (url === '/patients/me') return Promise.resolve({ data: { data: { patient: { patientCode: 'PAT-1', bloodGroup: 'O+' }, medicalHistory: { allergies: [] } } } });
      return Promise.resolve({ data: { data: [] } });
    });

    renderAt('/register');

    await user.type(screen.getByLabelText(/First Name/i), 'Jane');
    await user.type(screen.getByLabelText(/Last Name/i), 'Doe');
    await user.type(screen.getByLabelText(/Email Address/i), 'jane@carepulse.local');
    await user.type(screen.getByLabelText(/Phone Number/i), '5551234567');
    await user.type(screen.getByLabelText(/^Password$/i), 'SecurePass1');
    await user.click(screen.getByRole('button', { name: /Create Patient Account/i }));

    await waitFor(() => {
      expect(screen.getByText(/Patient Dashboard/i)).toBeInTheDocument();
    });
  });

  it('blocks unauthenticated access to protected dashboard routes', async () => {
    renderAt('/dashboard/admin');
    expect(await screen.findByText(/Sign In to Your Account/i)).toBeInTheDocument();
  });
});
