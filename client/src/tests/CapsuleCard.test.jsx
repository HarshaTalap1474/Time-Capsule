import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import CapsuleCard from '../components/CapsuleCard';

it('displays the IST date rollover while preserving the remaining countdown', () => {
  render(
    <CapsuleCard
      capsule={{
        _id: 'capsule-1',
        title: 'A new day in India',
        unlockDate: '2030-01-01T20:00:00.000Z',
      }}
      now={new Date('2030-01-01T19:59:00.000Z').getTime()}
      onOpen={vi.fn()}
      onDelete={vi.fn()}
      busy={false}
    />,
  );

  expect(screen.getByText(/Opens 2 Jan 2030, 1:30 am IST/)).toBeVisible();
  expect(screen.getByText('00h 01m 00s')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Open capsule' })).not.toBeInTheDocument();
});
