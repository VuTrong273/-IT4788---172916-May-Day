import React from 'react';
import { fireEvent, screen, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import EntryScreen from '@/app/index';
import { getSession } from '@/features/auth/session';

jest.mock('expo-router', () => ({ router: { replace: jest.fn(),push:jest.fn() }, useFocusEffect: (fn:()=>void)=>require('react').useEffect(fn,[fn]), useLocalSearchParams: () => ({}) }));
jest.mock('@/features/auth/session', () => ({ getSession: jest.fn(), isFirstIntakePending: jest.fn().mockResolvedValue(false) }));

describe('application entry', () => {
  beforeEach(() => jest.clearAllMocks());
  test('offers screening and opens login on user request when signed out', async () => {
    jest.mocked(getSession).mockResolvedValue(null);
    await render(<EntryScreen />);
    expect(await screen.findByText('Kiểm tra dấu hiệu nguy hiểm')).toBeTruthy();
    await fireEvent.press(screen.getByText('Tôi đã có tài khoản'));
    expect(router.push).toHaveBeenCalledWith('/login');
  });
  test('keeps an existing account in its authenticated workspace', async () => {
    jest.mocked(getSession).mockResolvedValue({ token: 'test', user: { user_id: 7, role_id: 2, full_name: 'Doctor', phone: '0900000000' } });
    await render(<EntryScreen />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/home'));
  });
});
