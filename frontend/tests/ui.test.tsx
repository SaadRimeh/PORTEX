import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge, EmptyState } from '../src/components/ui.tsx';

describe('shared UI', () => {
  it('renders status badges accessibly', () => { render(<Badge tone="green">APPROVED</Badge>); expect(screen.getByText('APPROVED')).toBeVisible(); });
  it('renders an empty state', () => { render(<EmptyState title="No records" description="Adjust filters"/>); expect(screen.getByText('No records')).toBeVisible(); });
});
