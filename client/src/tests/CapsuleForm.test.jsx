import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import CapsuleForm from '../components/CapsuleForm';

describe('CapsuleForm', () => {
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
