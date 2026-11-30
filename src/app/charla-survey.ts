import { Component, inject, InjectionToken, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment';
import { CHARLA_TOPICS, validTopics } from './charla-data';

export const CHARLA_CLIENT = new InjectionToken<SupabaseClient | null>('Anonymous poll client', {
  providedIn: 'root',
  factory: () => typeof window === 'undefined' || !environment.supabaseUrl || !environment.supabasePublishableKey ? null :
    createClient(environment.supabaseUrl, environment.supabasePublishableKey, {
      auth: { storageKey: 'festival-charla-public', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }),
});

@Component({
  selector: 'app-charla-survey',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './charla-survey.html',
  styleUrl: './charla-survey.css',
})
export class CharlaSurvey {
  private readonly client = inject(CHARLA_CLIENT);
  protected readonly topics = CHARLA_TOPICS;
  protected readonly selected = signal<string[]>([]);
  protected readonly status = signal<'idle' | 'sending' | 'success'>('idle');
  protected readonly message = signal('');
  protected readonly form = new FormGroup({
    question: new FormControl('', { nonNullable: true, validators: Validators.maxLength(1000) }),
  });

  protected toggleTopic(value: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selected.update(current => checked ? [...current, value] : current.filter(topic => topic !== value));
    this.message.set('');
  }

  protected async submit(): Promise<void> {
    if (this.status() === 'sending' || this.status() === 'success') return;
    this.message.set('');
    if (!validTopics(this.selected())) { this.message.set('Elige uno o dos temas.'); return; }
    if (this.form.invalid) { this.message.set('Tu pregunta puede tener como máximo 1000 caracteres.'); return; }
    if (!this.client) { this.message.set('El envío aún no está disponible. Inténtalo de nuevo más tarde.'); return; }
    this.status.set('sending');
    try {
      const { error } = await this.client.from('festival_charla').insert({
        topics: [...this.selected()], question: this.form.controls.question.value.trim(),
      });
      if (error) throw error;
      this.status.set('success');
      this.form.reset();
      this.selected.set([]);
    } catch {
      this.status.set('idle');
      this.message.set('No hemos podido guardar tu respuesta. Tus respuestas siguen aquí; inténtalo de nuevo más tarde.');
    }
  }
}
