import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CapsuleForm from '../components/CapsuleForm';

describe('CapsuleForm', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses an explicitly entered IST time instead of a previously selected quick option', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue({});
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2030-01-01T08:00:00Z').getTime());
    render(<CapsuleForm onCreate={onCreate} />);

    await user.click(screen.getByRole('button', { name: '1 minute' }));
    fireEvent.change(screen.getByLabelText(/Open it on \(IST\)/), {
      target: { value: '2030-01-01T14:30' },
    });
    expect(screen.getByRole('button', { name: '1 minute' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await user.type(screen.getByLabelText(/Give it a title/), 'An afternoon in India');
    await user.type(screen.getByLabelText(/Your message/), 'Open at 2:30 pm IST.');
    await user.click(screen.getByRole('button', { name: 'Seal this capsule' }));

    expect(onCreate).toHaveBeenCalledExactlyOnceWith({
      title: 'An afternoon in India',
      message: 'Open at 2:30 pm IST.',
      unlockDate: '2030-01-01T09:00:00.000Z',
    });
  });

  it('starts the one-minute duration at submission even after a two-minute typing delay', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue({});
    const clickedAt = new Date('2030-01-01T09:00:00Z').getTime();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(clickedAt);
    render(<CapsuleForm onCreate={onCreate} />);

    await user.click(screen.getByRole('button', { name: '1 minute' }));
    clock.mockReturnValue(clickedAt + 120000);
    await user.type(screen.getByLabelText(/Give it a title/), 'Take your time');
    await user.type(screen.getByLabelText(/Your message/), 'A message worth waiting for.');
    await user.click(screen.getByRole('button', { name: 'Seal this capsule' }));

    expect(onCreate).toHaveBeenCalledExactlyOnceWith({
      title: 'Take your time',
      message: 'A message worth waiting for.',
      unlockDate: '2030-01-01T09:03:00.000Z',
    });
    expect(screen.queryByText('The unlock date must be in the future.')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Give it a title/)).toHaveValue('');
  });

  it('shows inline errors, then creates a one-minute capsule and clears the form', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue({});
    render(<CapsuleForm onCreate={onCreate} />);
    await user.click(screen.getByRole('button', { name: 'Seal this capsule' }));
    expect(screen.getByText('Give your capsule a title.')).toBeVisible();
    expect(screen.getByText('Write a message for your future self.')).toBeVisible();
    expect(screen.getByText('Choose an unlock date and time.')).toBeVisible();
    expect(onCreate).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Give it a title/), 'A note for tomorrow');
    await user.type(screen.getByLabelText(/Your message/), 'Remember how far you have come.');
    const before = Date.now();
    await user.click(screen.getByRole('button', { name: '1 minute' }));
    await user.click(screen.getByRole('button', { name: 'Seal this capsule' }));
    expect(onCreate).toHaveBeenCalledOnce();
    const input = onCreate.mock.calls[0][0];
    expect(input).toMatchObject({
      title: 'A note for tomorrow',
      message: 'Remember how far you have come.',
    });
    expect(new Date(input.unlockDate).getTime()).toBeGreaterThanOrEqual(before + 59000);
    expect(new Date(input.unlockDate).getTime()).toBeLessThanOrEqual(Date.now() + 60000);
    expect(input.unlockDate).toMatch(/Z$/);
    expect(screen.getByLabelText(/Give it a title/)).toHaveValue('');
    expect(screen.getByLabelText(/Your message/)).toHaveValue('');
  });

  it('keeps the draft and displays API errors if saving fails', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockRejectedValue(
      Object.assign(new Error('The unlock date must be in the future.'), {
        fields: { unlockDate: 'Choose a later time.' },
      }),
    );
    render(<CapsuleForm onCreate={onCreate} />);
    await user.type(screen.getByLabelText(/Give it a title/), 'Keep this draft');
    await user.type(screen.getByLabelText(/Your message/), 'Something to remember.');
    await user.click(screen.getByRole('button', { name: '1 minute' }));
    await user.click(screen.getByRole('button', { name: 'Seal this capsule' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The unlock date must be in the future.',
    );
    expect(screen.getByLabelText(/Give it a title/)).toHaveValue('Keep this draft');
    expect(screen.getByText('Choose a later time.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Seal this capsule' })).toBeEnabled();
  });
});
