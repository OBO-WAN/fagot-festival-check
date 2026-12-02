import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const migration = await readFile(new URL('../charla-survey.sql', import.meta.url), 'utf8');
let db;
async function asRole(role, id, callback) {
  await db.exec('reset role;');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? '']);
  await db.exec(`set role ${role};`);
  try { return await callback(); } finally { await db.exec('reset role;'); }
}
const denied = query => assert.rejects(query, error => error.code === '42501');

describe('Short poll database permissions and constraints', { concurrency: false }, () => {
  before(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create table auth.users (id uuid primary key);
      insert into auth.users values ('${owner}'), ('${other}');
      create function auth.uid() returns uuid language sql stable set search_path = ''
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid; $$;
      grant usage on schema auth to anon, authenticated;
    `);
    for (const path of ['schema.sql', 'organizer-access.sql']) await db.exec(await readFile(new URL('../' + path, import.meta.url), 'utf8'));
    await db.query('insert into festival_private.organizer_account(user_id) values ($1)', [owner]);
    await db.exec(migration);
  });
  after(async () => { await db.close(); });

  it('accepts anonymous one/two-topic answers and optional questions, without read/change rights', async () => {
    await asRole('anon', null, async () => {
      await db.query('insert into public.festival_charla(topics) values ($1)', [['first-aid']]);
      await db.query('insert into public.festival_charla(topics,question) values ($1,$2)', [['common-problems', 'other'], 'Mi pregunta']);
      await denied(db.query('select * from public.festival_charla'));
      await denied(db.query("update public.festival_charla set question='Changed'"));
      await denied(db.query('delete from public.festival_charla'));
      await denied(db.query('insert into public.festival_charla(id,topics) values ($1,$2)', [other, ['first-aid']]));
    });
  });

  it('rejects missing, duplicated, unknown, excessive, null and unusual array selections or oversized questions', async () => {
    await asRole('anon', null, async () => {
      for (const topics of [[], ['first-aid', 'first-aid'], ['unknown'], ['first-aid', 'common-problems', 'other'], ['maintenance'], ['reeds-bocals'], ['comfort'], ['choosing-instrument'], [null], [['first-aid']]]) {
        await assert.rejects(db.query('insert into public.festival_charla(topics) values ($1::text[])', [topics]));
      }
      await assert.rejects(db.query("insert into public.festival_charla(topics) values ('[0:1]={first-aid,first-aid}'::text[])"));
      await assert.rejects(db.query('insert into public.festival_charla(topics,question) values ($1,$2)', [['other'], 'x'.repeat(1001)]));
    });
  });

  it('permits reads only for the bound organizer and no client-side edits for that organizer', async () => {
    await asRole('authenticated', owner, async () => {
      assert.equal((await db.query('select * from public.festival_charla')).rows.length, 2);
      await denied(db.query("insert into public.festival_charla(topics) values ('{first-aid}')"));
      await denied(db.query("update public.festival_charla set question='Changed'"));
      await denied(db.query('delete from public.festival_charla'));
    });
    for (const id of [other, null]) await asRole('authenticated', id, async () => {
      assert.equal((await db.query('select * from public.festival_charla')).rows.length, 0);
    });
  });

  it('preserves answers on rerun and leaves original anonymous intake and organizer access working', async () => {
    await db.exec(migration);
    assert.equal((await db.query('select count(*)::integer as total from public.festival_charla')).rows[0].total, 2);
    await asRole('anon', null, async () => {
      await db.exec("insert into public.festival_intake(name,email,bassoon_system,ownership,playability) values ('Original','test@example.com','No lo sé','Es mío','Sí')");
      await denied(db.query('select * from public.festival_intake'));
    });
    await asRole('authenticated', owner, async () => {
      assert.equal((await db.query('select public.festival_organizer_access() as allowed')).rows[0].allowed, true);
      assert.equal((await db.query('select * from public.festival_intake')).rows.length, 1);
    });
  });

  it('upgrades an earlier topic constraint without discarding or relabeling earlier answers', async () => {
    await db.exec(`
      alter table public.festival_charla drop constraint festival_charla_topics_check;
      alter table public.festival_charla add constraint festival_charla_topics_check
        check (topics <@ array['maintenance','common-problems','reeds-bocals','comfort','choosing-instrument','other']::text[]) not valid;
    `);
    const previous = (await db.query('insert into public.festival_charla(topics,question) values ($1,$2) returning id', [['maintenance', 'comfort'], 'Earlier preview'])).rows[0];
    await db.exec(migration);
    assert.deepEqual((await db.query('select topics from public.festival_charla where id=$1', [previous.id])).rows[0].topics, ['maintenance', 'comfort']);
    await asRole('anon', null, async () => {
      await db.query('insert into public.festival_charla(topics) values ($1)', [['first-aid']]);
      await denied(db.query('insert into public.festival_charla(topics) values ($1)', [['maintenance']]));
    });
  });

  it('refuses unexpected policies and follows organizer access revocation', async () => {
    await db.exec('create policy "Unexpected" on public.festival_charla for select to anon using(true)');
    await assert.rejects(db.exec(migration), /Unexpected festival_charla policies/);
    await db.exec('rollback; drop policy "Unexpected" on public.festival_charla; delete from festival_private.organizer_account;');
    await asRole('authenticated', owner, async () => {
      assert.equal((await db.query('select * from public.festival_charla')).rows.length, 0);
    });
  });
});
