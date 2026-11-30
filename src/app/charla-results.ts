import { afterNextRender, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ORGANIZER_CLIENT } from './organizer-client';
import { CharlaResponse, charlaCsv, charlaTotals } from './charla-data';
import { loadCharlaResponses } from './organizer-loader';

@Component({
  selector: 'app-charla-results',
  imports: [DatePipe],
  templateUrl: './charla-results.html',
  styleUrls: ['./organizer-dashboard.css', './charla-results.css'],
})
export class CharlaResults {
  private readonly client = inject(ORGANIZER_CLIENT);
  private readonly destroyRef = inject(DestroyRef);
  private generation = 0;
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly rows = signal<CharlaResponse[]>([]);
  protected readonly totals = computed(() => charlaTotals(this.rows()));
  protected readonly questions = computed(() => this.rows().filter(row => row.question.trim()));

  constructor() {
    afterNextRender(() => { void this.refresh(); });
    this.destroyRef.onDestroy(() => { this.generation += 1; this.rows.set([]); });
  }

  protected async refresh(): Promise<void> {
    const generation = ++this.generation;
    this.rows.set([]);
    this.state.set('loading');
    try {
      if (!this.client) throw new Error('Unavailable');
      const { data, error } = await this.client.rpc('festival_organizer_access');
      if (generation !== this.generation || this.destroyRef.destroyed) return;
      if (error || data !== true) throw new Error('Denied');
      const rows = await loadCharlaResponses(this.client);
      if (generation !== this.generation || this.destroyRef.destroyed) return;
      this.rows.set(rows);
      this.state.set('ready');
    } catch {
      if (generation === this.generation && !this.destroyRef.destroyed) this.state.set('error');
    }
  }

  protected exportCsv(): void {
    if (this.state() !== 'ready' || !this.rows().length) return;
    const url = URL.createObjectURL(new Blob([charlaCsv(this.rows())], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `festival-encuentro-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
