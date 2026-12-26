import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Select } from '@/components/ui/Select';

const OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'locked', label: 'Locked option', disabled: true },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

describe('Custom themed Select dropdown', () => {
  it('supports controlled options prop, click selection, and keeps hidden select synced', async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Theme"
        name="theme"
        value="light"
        options={OPTIONS}
        onChange={onChange}
        helperText="Choose your studio appearance"
      />
    );

    expect(screen.getByText('Choose your studio appearance')).toBeInTheDocument();
    expect(screen.getByLabelText('Theme', { selector: 'select' })).toHaveValue('light');

    const trigger = screen.getByRole('combobox', { name: 'Theme' });
    fireEvent.click(trigger);

    expect(await screen.findByRole('listbox', { name: 'Theme' })).toBeInTheDocument();
    // Clicking disabled option does nothing
    fireEvent.click(screen.getByRole('option', { name: 'Locked option' }));
    expect(onChange).not.toHaveBeenCalled();

    // Selecting enabled option emits synthetic event and closes popover
    fireEvent.click(screen.getByRole('option', { name: 'Dark' }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        target: expect.objectContaining({ value: 'dark', name: 'theme' }),
      })
    );
    await waitFor(() =>
      expect(screen.queryByRole('listbox', { name: 'Theme' })).not.toBeInTheDocument()
    );
  });

  it('supports keyboard navigation skipping disabled options and Escape closing', async () => {
    const onChange = vi.fn();
    const parentKeyDown = vi.fn();
    render(
      <div onKeyDown={parentKeyDown}>
        <Select label="Mode" value="light" options={OPTIONS} onChange={onChange} />
      </div>
    );

    const trigger = screen.getByRole('combobox', { name: 'Mode' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(await screen.findByRole('listbox', { name: 'Mode' })).toBeInTheDocument();

    // ArrowDown from light skips disabled option -> lands on Dark
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        target: expect.objectContaining({ value: 'dark' }),
      })
    );

    // Reopen and close via Escape (capture phase prevents bubbling)
    fireEvent.keyDown(trigger, { key: ' ' });
    expect(await screen.findByRole('listbox', { name: 'Mode' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('listbox', { name: 'Mode' })).not.toBeInTheDocument()
    );
  });

  it('supports uncontrolled <option> children, placeholder, error state, outside click, and disabled trigger', async () => {
    render(
      <div>
        <button type="button">Outside</button>
        <Select label="Role" placeholder="Pick role" error="Role is required">
          <option value="creator">Creator</option>
          <option value="lead">Lead</option>
        </Select>
        <Select label="Disabled field" options={OPTIONS} value="light" disabled />
      </div>
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Role is required');
    expect(screen.getByRole('combobox', { name: 'Disabled field' })).toBeDisabled();

    const trigger = screen.getByRole('combobox', { name: 'Role' });
    expect(trigger).toHaveTextContent('Pick role');
    fireEvent.click(trigger);
    expect(await screen.findByRole('option', { name: 'Creator' })).toBeInTheDocument();

    // Outside click dismisses
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }));
    await waitFor(() =>
      expect(screen.queryByRole('listbox', { name: 'Role' })).not.toBeInTheDocument()
    );

    // Label click reopens and selection updates uncontrolled value
    fireEvent.click(screen.getByText('Role'));
    fireEvent.click(await screen.findByRole('option', { name: 'Lead' }));
    expect(trigger).toHaveTextContent('Lead');
  });
});
