import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

const go = (name: RegExp) => fireEvent.click(screen.getByRole('link', { name }));

describe('dashboard', () => {
  beforeEach(() => history.replaceState(null, '', '#brief'));
  it('shows the synthetic label and reconciled KPIs', () => {
    render(<App />);
    expect(screen.getByTestId('synthetic-tag').textContent).toContain('Synthetic Demo Dataset');
    expect(screen.getByTestId('kpi-mrr').textContent).toBe('$134,800');
    expect(screen.getByTestId('kpi-variance').textContent).toBe('$23,600');
    expect(screen.getByTestId('kpi-sla').textContent).toBe('74%');
    expect(screen.getByTestId('bottlenecks').children.length).toBe(3);
  });

  it('filters update every view consistently', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('CSM pod'), { target: { value: 'B' } });
    const mrrB = screen.getByTestId('kpi-mrr').textContent;
    expect(mrrB).not.toBe('$134,800');
    const varB = screen.getByTestId('kpi-variance').textContent;
    go(/CRM vs Billing/);
    expect(screen.getByTestId('bridge-billing').textContent).toBe(mrrB);
    expect(screen.getByTestId('bridge-var').textContent).toBe(varB);
    expect(screen.getByTestId('pod-B-unlogged').textContent).toContain('3');
    fireEvent.change(screen.getByLabelText('Role tier'), { target: { value: 'SPEC' } });
    expect(screen.getByTestId('acct-count').textContent).toMatch(/\d+ accounts in view/);
    fireEvent.click(screen.getByText('Reset'));
    expect(screen.getByTestId('bridge-crm').textContent).toBe('$158,400');
  });

  it('segment filter narrows every tab and stacks with channel', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Client segment'), { target: { value: 'SMB' } });
    fireEvent.change(screen.getByLabelText('Channel'), { target: { value: 'Outbound' } });
    const n = Number(screen.getByTestId('acct-count').textContent!.split(' ')[0]);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(173);
    const mrr = screen.getByTestId('kpi-mrr').textContent;
    expect(mrr).not.toBe('$134,800');
    go(/CRM vs Billing/);
    expect(screen.getByTestId('bridge-billing').textContent).toBe(mrr);
    go(/Early-Life Health/);
    for (const row of screen.queryAllByRole('button', { name: /^Open / })) expect(row.textContent).toContain('Outbound · SMB');
  });

  it('opens the account drawer from the stalled queue, ledger and intervention queue', () => {
    render(<App />);
    go(/Onboarding Pipeline/);
    expect(screen.getByTestId('kpi-stalled').textContent).toBe('7');
    expect(screen.getByTestId('breach-spec').textContent).toBe('62%');
    expect(screen.getByTestId('match-spec').textContent).toBe('31h');
    expect(screen.getByTestId('match-gen').textContent).toBe('11h');
    const rows = screen.getAllByRole('button', { name: /^Open / });
    fireEvent.click(rows[0]);
    const dlg = screen.getByRole('dialog');
    expect(within(dlg).getByText('Next action')).toBeTruthy();
    expect(within(dlg).getByText(/Escalate to PH Recruiting/)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    go(/CRM vs Billing/);
    fireEvent.change(screen.getByLabelText('Search the ledger'), { target: { value: 'zzzz' } });
    expect(screen.getByText('No exceptions match.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search the ledger'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Variance category'), { target: { value: 'Unlogged Cancellations' } });
    const ledgerRows = screen.getAllByRole('button', { name: /^Open / });
    expect(ledgerRows.length).toBe(4);
    fireEvent.keyDown(ledgerRows[0], { key: 'Enter' });
    expect(within(screen.getByRole('dialog')).getByText('Cancellation')).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText('Close')[0]);

    go(/Early-Life Health/);
    fireEvent.click(screen.getAllByRole('button', { name: /^Open / })[0]);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('what-if sliders change estimated ARR', () => {
    render(<App />);
    const total = () => screen.getByTestId('whatif-total').textContent;
    const before = total();
    fireEvent.change(screen.getByLabelText(/Recover failed payments/), { target: { value: '100' } });
    expect(screen.getByTestId('wi-fail-arr').textContent).toContain('$77,928');
    expect(total()).not.toBe(before);
    fireEvent.change(screen.getByLabelText(/Cut Specialist matching/), { target: { value: '0' } });
    expect(screen.getByTestId('wi-match-arr').textContent).toContain('$0');
  });

  it('copies the weekly brief, with a fallback when the clipboard is blocked', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    render(<App />);
    await act(async () => { fireEvent.click(screen.getByText('Copy Weekly Brief')); });
    expect(write).toHaveBeenCalledOnce();
    expect(write.mock.calls[0][0]).toContain('# Wing Ops Pulse');
    expect(screen.getByRole('status').textContent).toContain('copied');
    write.mockRejectedValueOnce(new Error('blocked'));
    await act(async () => { fireEvent.click(screen.getByText('Copy Weekly Brief')); });
    expect((screen.getByLabelText('Copy weekly brief').querySelector('textarea') as HTMLTextAreaElement).value).toContain('## Fix first');
  });

  it('walkthrough steps through the 4 findings, switching tabs', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('CSM pod'), { target: { value: 'C' } });
    fireEvent.click(screen.getByRole('button', { name: /Interview Walkthrough/ }));
    expect(screen.getByTestId('acct-count').textContent).toBe('173 accounts in view');
    const titles: string[] = [];
    for (let i = 0; i < 4; i++) {
      titles.push(screen.getByTestId('wt-title').textContent!);
      expect(document.querySelector('.hl')).toBeTruthy();
      if (i < 3) fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    }
    expect(titles[0]).toMatch(/Specialist/);
    expect(titles[1]).toMatch(/72-hour/);
    expect(titles[2]).toMatch(/Pod B/);
    expect(titles[3]).toMatch(/Outbound SMB/);
    expect(screen.getByRole('link', { name: /Retention/ }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('region', { name: 'Interview walkthrough' }).textContent).toMatch(/22%|\d+%/);
    fireEvent.click(screen.getByText('Explore freely'));
    expect(screen.queryByRole('region', { name: 'Interview walkthrough' })).toBeNull();
  });

  it('retention tab toggles measures and compare-by', () => {
    render(<App />);
    go(/Retention/);
    fireEvent.click(screen.getByRole('tab', { name: 'Revenue: NRR' }));
    fireEvent.change(screen.getByLabelText('Compare by'), { target: { value: 'channel' } });
    expect(screen.getByText(/Cohort grid: revenue: nrr/)).toBeTruthy();
  });
});
