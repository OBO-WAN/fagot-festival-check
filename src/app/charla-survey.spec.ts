import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CHARLA_CLIENT, CharlaSurvey } from './charla-survey';

describe('Short participant poll', () => {
  let insert: ReturnType<typeof vi.fn>;
  let from: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    insert = vi.fn().mockResolvedValue({ error: null });
    from = vi.fn(() => ({ insert }));
    TestBed.configureTestingModule({ imports: [CharlaSurvey], providers: [provideRouter([]), { provide: CHARLA_CLIENT, useValue: { from } }] });
  });
  function render() {
    const fixture = TestBed.createComponent(CharlaSurvey);
    fixture.detectChanges();
    return fixture;
  }
  function submit(host: HTMLElement) { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }

  it('asks only topics and an optional question, and limits selection to two while permitting changes', () => {
    const fixture = render();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('input[type=email],input[type=password],iframe')).toHaveLength(0);
    const choices = host.querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect(choices).toHaveLength(3);
    expect(host.textContent).toContain('Primeros auxilios para el fagot');
    expect(host.textContent).not.toContain('Limpieza y mantenimiento');
    expect(host.textContent).not.toContain('Cañas y tudeles');
    expect(host.textContent).not.toContain('Correas, apoyos');
    expect(host.textContent).not.toContain('Qué revisar al elegir');
    choices[0].click(); choices[1].click(); fixture.detectChanges();
    expect(choices[2].disabled).toBe(true);
    expect(choices[0].disabled).toBe(false);
    choices[0].click(); fixture.detectChanges();
    expect(choices[2].disabled).toBe(false);
  });

  it('requires a topic before attempting a database insert', () => {
    const fixture = render(); submit(fixture.nativeElement); fixture.detectChanges();
    expect(insert).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Elige uno o dos temas');
  });

  it('saves only the selected topics and optional question, then confirms success', async () => {
    const fixture = render();
    fixture.nativeElement.querySelector('input[type=checkbox]').click();
    const textarea = fixture.nativeElement.querySelector('textarea');
    textarea.value = '  Una duda concreta  '; textarea.dispatchEvent(new Event('input'));
    submit(fixture.nativeElement);
    await fixture.whenStable(); fixture.detectChanges();
    expect(from).toHaveBeenCalledWith('festival_charla');
    expect(insert).toHaveBeenCalledWith({ topics: ['first-aid'], question: 'Una duda concreta' });
    expect(fixture.nativeElement.textContent).toContain('Gracias por compartir tus intereses');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('keeps choices and text when saving fails, making retry possible', async () => {
    insert.mockResolvedValue({ error: new Error('Paused') });
    const fixture = render();
    fixture.nativeElement.querySelector('input[type=checkbox]').click();
    const textarea = fixture.nativeElement.querySelector('textarea');
    textarea.value = 'Mi duda'; textarea.dispatchEvent(new Event('input'));
    submit(fixture.nativeElement);
    await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('textarea').value).toBe('Mi duda');
    expect(fixture.nativeElement.querySelector('input[type=checkbox]').checked).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('No hemos podido guardar tu respuesta');
    expect(fixture.nativeElement.querySelector('button[type=submit]').disabled).toBe(false);
  });

  it('does not send duplicates while an insert is pending', async () => {
    let done!: (result: { error: null }) => void;
    insert.mockImplementation(() => new Promise(resolve => { done = resolve; }));
    const fixture = render();
    fixture.nativeElement.querySelector('input[type=checkbox]').click();
    submit(fixture.nativeElement); submit(fixture.nativeElement); fixture.detectChanges();
    expect(insert).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('fieldset').disabled).toBe(true);
    done({ error: null }); await fixture.whenStable();
  });
});
