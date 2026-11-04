// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from '@renderer/components/shared/Modal';

const body = (
  <>
    <button type="button">Pertama</button>
    <button type="button">Terakhir</button>
  </>
);

describe('Modal', () => {
  it('open=false tidak merender apa pun', () => {
    const { container } = render(<Modal open={false} title="Judul" onClose={() => {}}>{body}</Modal>);
    expect(container).toBeEmptyDOMElement();
  });
  it('open: dialog bernama sesuai judul dengan aria-modal', () => {
    render(<Modal open title="Judul" onClose={() => {}}>{body}</Modal>);
    expect(screen.getByRole('dialog', { name: 'Judul' })).toHaveAttribute('aria-modal', 'true');
  });
  it('Esc dan klik latar menutup; klik isi tidak', () => {
    const onClose = vi.fn();
    render(<Modal open title="Judul" onClose={onClose}>{body}</Modal>);
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Pertama' }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
  it('fokus awal berada di dalam dialog', () => {
    render(<Modal open title="Judul" onClose={() => {}}>{body}</Modal>);
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
  });
  it('Tab terjebak: terakhir → pertama, Shift+Tab pertama → terakhir', async () => {
    render(<Modal open title="Judul" onClose={() => {}}>{body}</Modal>);
    const first = screen.getByRole('button', { name: 'Pertama' }); const last = screen.getByRole('button', { name: 'Terakhir' });
    last.focus(); await userEvent.tab();
    expect(first).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(last).toHaveFocus();
  });
  it('fokus kembali ke pemicu setelah ditutup', () => {
    const { rerender } = render(<><button type="button">Pemicu</button><Modal open={false} title="Judul" onClose={() => {}}>{body}</Modal></>);
    const trigger = screen.getByRole('button', { name: 'Pemicu' }); trigger.focus();
    rerender(<><button type="button">Pemicu</button><Modal open title="Judul" onClose={() => {}}>{body}</Modal></>);
    expect(trigger).not.toHaveFocus();
    rerender(<><button type="button">Pemicu</button><Modal open={false} title="Judul" onClose={() => {}}>{body}</Modal></>);
    expect(screen.getByRole('button', { name: 'Pemicu' })).toHaveFocus();
  });
});
