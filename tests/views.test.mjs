import assert from 'node:assert/strict';
import test from 'node:test';
import ejs from 'ejs';
import { fileURLToPath } from 'node:url';

const render = (name, values) => ejs.renderFile(fileURLToPath(new URL(`../views/${name}.ejs`, import.meta.url)), values);
const user = { id: 1, display_name: 'Avery <script>unsafe()</script>', avatar_url: null };
const post = { id: 7, user_id: 1, author_name: user.display_name, title: '<img src=x onerror=unsafe()>', content: '<script>unsafe()</script>', date: '2026-12-04' };

test('sign-in preserves Google and email destinations and escapes status messages', async () => {
  const html = await render('login', { user: null, error: '<script>unsafe()</script>', info: 'Ready to sign in.' });
  assert.match(html, /href="\/auth\/google"/);
  assert.match(html, /method="POST" action="\/auth\/login"/);
  assert.match(html, /type="email" name="email"[\s\S]*?required autocomplete="email"/);
  assert.match(html, /type="password" name="password"[\s\S]*?required autocomplete="current-password"/);
  assert.match(html, /role="alert">&lt;script&gt;/);
  assert.match(html, /role="status">Ready to sign in\./);
  assert.match(html, /aria-controls="password" aria-pressed="false"/);
});

test('registration keeps required fields, password rules and sign-in navigation', async () => {
  const html = await render('register', { user: null, error: null });
  assert.match(html, /method="POST" action="\/auth\/register"/);
  for (const name of ['display_name', 'email', 'password', 'confirm_password']) assert.match(html, new RegExp(`name="${name}"`));
  for (const rule of ['r-len', 'r-upper', 'r-lower', 'r-digit', 'r-special']) assert.match(html, new RegExp(`id="${rule}"`));
  assert.match(html, /href="\/auth\/login"/);
  assert.match(html, /id="strengthLabel" aria-live="polite"/);
});

test('feed preserves post escaping and shows edit and delete actions only to the owner', async () => {
  const data = { posts: [post], fmtDate: () => '4 December 2026' };
  const owned = await render('index', { ...data, user });
  const other = await render('index', { ...data, user: { ...user, id: 2 } });
  const anonymous = await render('index', { ...data, user: null });
  assert.match(owned, /href="\/edit\/7"/);
  assert.match(owned, /href="\/posts\/delete\/7"/);
  for (const html of [owned, other, anonymous]) {
    assert.ok(!html.includes(post.title));
    assert.ok(!html.includes(post.content));
    assert.match(html, /&lt;script&gt;unsafe\(\)&lt;\/script&gt;/);
  }
  for (const html of [other, anonymous]) assert.doesNotMatch(html, /href="\/(?:edit\/7|posts\/delete\/7)"/);
  assert.match(await render('index', { posts: [], fmtDate: data.fmtDate, user }), /Write the first post/);
});

test('post editor keeps new and edit form actions, existing text and escaped author names', async () => {
  for (const existing of [null, post]) {
    const html = await render('modify', { heading: existing ? 'Edit Post' : 'New Post', submit: existing ? 'Update Post' : 'Publish Post', post: existing, user });
    assert.match(html, new RegExp(`method="POST" action="${existing ? '/posts/7' : '/posts'}"`));
    assert.match(html, /name="title"/);
    assert.match(html, /name="content"/);
    assert.match(html, /Publishing as/);
    assert.ok(!html.includes(user.display_name));
    assert.ok(!html.includes(post.title));
  }
});
