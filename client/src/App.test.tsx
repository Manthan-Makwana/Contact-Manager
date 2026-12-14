import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import * as api from '@/lib/api';
import type { Contact, ContactsListResponse, User } from '@/types/contact';

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
    fetchContacts: vi.fn(),
    fetchContactDetail: vi.fn(),
    fetchGroups: vi.fn(),
    fetchTags: vi.fn(),
    fetchReminders: vi.fn(),
    createContact: vi.fn(),
    updateContact: vi.fn(),
    deleteContact: vi.fn(),
    restoreContact: vi.fn(),
    checkDuplicates: vi.fn(),
    bulkDeleteContacts: vi.fn(),
    exportContactsFile: vi.fn(),
    seedContacts: vi.fn(),
  };
});

const MOCK_USER: User = {
  id: 'u1',
  name: 'Alex Morgan',
  email: 'alex@contactx.io',
  avatarUrl: '',
  preferences: {
    theme: 'light',
    defaultCountryCode: '+1',
    timezone: 'UTC',
    notifications: {
      birthdayReminders: true,
      followUpReminders: true,
      emailDigest: false,
    },
    tableColumns: [
      'name',
      'email',
      'phone',
      'company',
      'category',
      'groups',
      'favorite',
    ],
    viewMode: 'list',
    defaultPageSize: 10,
    showJobTitleInTable: true,
  },
};

const SAMPLE_CONTACT: Contact = {
  _id: '675000000000000000000001',
  firstName: 'Claire',
  lastName: 'Vance',
  email: 'claire.vance@northstarlogistics.io',
  emails: [
    {
      label: 'Work',
      value: 'claire.vance@northstarlogistics.io',
      isPrimary: true,
    },
  ],
  phone: '+1 (415) 602-8410',
  phones: [{ label: 'Work', value: '+1 (415) 602-8410', isPrimary: true }],
  company: 'Northstar Logistics',
  jobTitle: 'VP of Procurement',
  category: 'Client',
  address: '548 Market St, San Francisco, CA',
  notes: 'Executive sponsor for Q4 rollout.',
  isFavorite: true,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-05T15:30:00.000Z',
};

const LIST_RESPONSE: ContactsListResponse = {
  data: [SAMPLE_CONTACT],
  pagination: {
    total: 1,
    page: 1,
    limit: 10,
    totalPages: 1,
  },
  summary: {
    allCount: 1,
    favoritesCount: 1,
    recentCount: 1,
    trashCount: 0,
    categoryCounts: {
      Client: 1,
      Partner: 0,
      Vendor: 0,
      Team: 0,
      Lead: 0,
      Other: 0,
    },
  },
};

describe('ContactX Application', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/contacts');
    vi.mocked(api.fetchCurrentUser).mockResolvedValue(MOCK_USER);
    vi.mocked(api.fetchContacts).mockResolvedValue(LIST_RESPONSE);
    vi.mocked(api.fetchGroups).mockResolvedValue([]);
    vi.mocked(api.fetchTags).mockResolvedValue([]);
    vi.mocked(api.fetchReminders).mockResolvedValue({
      data: [],
      counts: { overdue: 0, upcoming: 0, completed: 0, pending: 0 },
    });
    vi.mocked(api.checkDuplicates).mockResolvedValue([]);
    vi.mocked(api.fetchContactDetail).mockResolvedValue({
      data: SAMPLE_CONTACT,
      activities: [
        {
          _id: 'act1',
          contactId: SAMPLE_CONTACT._id,
          action: 'created',
          summary: 'Created contact Claire Vance',
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
    });
  });

  it('redirects unauthenticated users to the Sign In screen', async () => {
    vi.mocked(api.fetchCurrentUser).mockRejectedValue(new Error('401'));
    render(<App />);

    expect(
      await screen.findByText('Sign in to ContactX')
    ).toBeInTheDocument();
  });

  it('renders ContactX directory and opens detail drawer with timeline on click', async () => {
    render(<App />);

    const matches = await screen.findAllByText('Claire Vance');
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.getByText('Northstar Logistics')).toBeInTheDocument();

    fireEvent.click(matches[0]);

    expect(await screen.findByText('Contact Details')).toBeInTheDocument();
    expect(screen.getByText('Executive sponsor for Q4 rollout.')).toBeInTheDocument();
    expect(
      await screen.findByText('Created contact Claire Vance')
    ).toBeInTheDocument();
  });

  it('validates and submits the Add Contact drawer form', async () => {
    vi.mocked(api.createContact).mockResolvedValue({
      ...SAMPLE_CONTACT,
      _id: '675000000000000000000002',
      firstName: 'Marcus',
      lastName: 'Lindqvist',
      email: 'm.lindqvist@kestrelcloud.com',
    });

    render(<App />);
    await screen.findAllByText('Claire Vance');

    const addButtons = screen.getAllByRole('button', { name: /add contact/i });
    fireEvent.click(addButtons[0]);

    const saveButton = await screen.findByRole('button', { name: /save contact/i });
    fireEvent.click(saveButton);

    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Email address is required')).toBeInTheDocument();

    fireEvent.input(screen.getByLabelText(/first name/i), {
      target: { value: 'Marcus' },
    });
    fireEvent.input(screen.getByLabelText(/last name/i), {
      target: { value: 'Lindqvist' },
    });
    fireEvent.input(screen.getByLabelText(/email address/i), {
      target: { value: 'm.lindqvist@kestrelcloud.com' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save contact/i }));

    await waitFor(() => {
      expect(api.createContact).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Marcus',
          lastName: 'Lindqvist',
          emails: expect.arrayContaining([
            expect.objectContaining({ value: 'm.lindqvist@kestrelcloud.com' }),
          ]),
        })
      );
    });
  });

  it('opens the Command Palette with Ctrl+K', async () => {
    render(<App />);
    await screen.findAllByText('Claire Vance');

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    expect(
      await screen.findByPlaceholderText(/search contacts or jump to a view/i)
    ).toBeInTheDocument();
  });
});
