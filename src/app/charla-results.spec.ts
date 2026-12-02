import { TestBed } from '@angular/core/testing';
import { ORGANIZER_CLIENT } from './organizer-client';
import { CharlaResults } from './charla-results';

describe('Private poll results', () => {
  let client: any;
  beforeEach(() => {
    const query: any = { select: () => query, order: () => query, limit: () => query, then: (resolve: any) => Promise.resolve({ data: [{ id: '00000000-0000-0000-0000-000000000001', created_at: '2026-11-30T12:00:00Z', topics: ['first-aid', 'common-problems'], question: '<img src=x onerror=alert(1)>' }], error: null }).then(resolve) };
    client = { rpc: vi.fn().mockResolvedValue({ data: true, error: null }), from: vi.fn(() => query) };
    TestBed.configureTestingModule({ imports: [CharlaResults], providers: [{ provide: ORGANIZER_CLIENT, useValue: client }] });
  });
  async function render() {
    const fixture = TestBed.createComponent(CharlaResults); fixture.detectChanges();
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.textContent).not.toContain('Cargando las preferencias'); });
    return fixture;
  }

  it('requires explicit organizer authorization before loading answers', async () => {
    client.rpc.mockResolvedValue({ data: false, error: null });
    const fixture = await render();
    expect(client.from).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role=alert]')).not.toBeNull();
  });

  it('shows per-submission percentages and displays optional questions as text', async () => {
    const fixture = await render();
    const host: HTMLElement = fixture.nativeElement;
    expect(client.from).toHaveBeenCalledWith('festival_charla');
    expect(host.querySelectorAll('.topic-totals li')).toHaveLength(3);
    expect(host.textContent).toContain('1 · 100 %');
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('shows a separate error when the poll table is unavailable', async () => {
    const query: any = { select: () => query, order: () => query, limit: () => query, then: (resolve: any) => Promise.resolve({ data: null, error: new Error('Missing table') }).then(resolve) };
    client.from.mockReturnValue(query);
    const fixture = await render();
    expect(fixture.nativeElement.querySelector('.topic-totals')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No se pudieron cargar las preferencias');
  });
});
