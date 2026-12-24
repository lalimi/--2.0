import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, sign } from './server.js';
import { nextAt } from '../src/store.js';
import { parse, weekly } from '../src/bot.js';

let s; before(async () => { s = await boot(8901); }); after(() => s.stop());
const wish = (n, text, more = {}) => ({ id: `wish-${String(n).padStart(6, '0')}`, n, text, thread: 'home', made: 1_700_000_000_000 + n, ...more });
const jpeg = (size = 5000) => { const b = new Uint8Array(size); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; };

test('час нагадування: завжди попереду, у місцевому часі, і коли переводять годинник', () => {
  const u = { tz: 'Europe/Kyiv', day: 0, hour: 19 }, at = iso => Date.parse(iso);
  assert.equal(nextAt(at('2026-12-24T12:00:00Z'), u), at('2026-12-27T17:00:00Z'));
  assert.equal(nextAt(at('2026-12-27T16:59:00Z'), u), at('2026-12-27T17:00:00Z'));
  assert.equal(nextAt(at('2026-12-27T17:00:00Z'), u), at('2027-01-03T17:00:00Z'));
  assert.equal(nextAt(at('2026-03-26T12:00:00Z'), u), at('2026-03-29T16:00:00Z')); // день переходу на літній час
  assert.equal(nextAt(at('2026-12-24T12:00:00Z'), { tz: 'America/New_York', day: 4, hour: 10 }), at('2026-12-24T15:00:00Z'));
});
test('список із повідомлення', () => {
  assert.deepEqual(parse('1. Море\n2) Гори\n- Кава\n• Собака\n\n   \n☐ Книга\n100 км велосипедом\n5 км без зупинки'), ['Море', 'Гори', 'Кава', 'Собака', 'Книга', '100 км велосипедом', '5 км без зупинки']);
});
test('чужих не пускаємо', async () => {
  assert.equal((await s.api(1, 'wishes', { auth: 'user=%7B%22id%22%3A1%7D&hash=00' })).status, 401);
  assert.equal((await s.api(1, 'wishes', { auth: sign(1, { token: 'інший' }) })).status, 401);
  assert.equal((await s.api(1, 'wishes', { auth: sign(1, { at: Date.now() / 1000 - 5 * 86400 | 0 }) })).status, 401);
  assert.equal((await s.api(1, 'wishes', { auth: sign(1).replace('id%22%3A1', 'id%22%3A2') })).status, 401);
  assert.equal((await s.update({ message: { text: 'x' } }, 'wrong')).status, 403);
});
test('бот підключається сам', async () => {
  s.calls.length = 0; const r = await (await fetch(s.base + '/api/bot')).json(); assert.equal(r.name, 'sto_test_bot');
  const hook = s.calls.find(c => c.method === 'setWebhook').body; assert.equal(hook.url, s.base + '/tg'); assert.match(hook.secret_token, /^[0-9a-f]{64}$/);
  assert.equal(s.calls.find(c => c.method === 'setChatMenuButton').body.menu_button.web_app.url, s.base + '/');
  assert.ok(s.calls.find(c => c.method === 'setMyProfilePhoto').body.form > 100_000);
  assert.equal(s.calls.find(c => c.method === 'setMyName').body.name, '100 бажань');
  s.calls.length = 0; await fetch(s.base + '/api/bot'); assert.equal(s.calls.length, 0);
});
test('файли застосунку', async () => {
  const home = await fetch(s.base + '/'), tag = home.headers.get('etag'); assert.match(home.headers.get('content-type'), /text\/html/); assert.match(await home.text(), /telegram-web-app\.js/);
  assert.equal((await fetch(s.base + '/', { headers: { 'If-None-Match': tag } })).status, 304);
  const face = new Uint8Array(await (await fetch(s.base + '/avatar.jpg')).arrayBuffer()); assert.deepEqual([face[0], face[1]], [0xff, 0xd8]);
  for (const path of ['/app.js', '/live.js', '/style.css', '/hello.jpg']) assert.equal((await fetch(s.base + path)).status, 200, path);
  for (const path of ['/constructor', '/wrangler.jsonc', '/../src/bot.js']) assert.equal((await fetch(s.base + path)).status, 404, path);
});
test('застосунок: записати, змінити, видалити; кожен бачить лише своє', async () => {
  const first = await s.api(10, 'wishes?tz=Europe/Warsaw'); assert.deepEqual([first.wishes, first.settings], [[], { remind: true, day: 0, hour: 19 }]);
  await s.api(10, 'wishes', { method: 'POST', body: { put: [wish(1, 'Море', { thread: 'travel', why: 'бо люблю', near: 5 }), wish(2, "Лапки ' і \" та <b>")] } });
  let { wishes } = await s.api(10, 'wishes'); assert.equal(wishes.length, 2); assert.equal(wishes[1].text, "Лапки ' і \" та <b>"); assert.equal(wishes[0].done, null); assert.equal(wishes[0].near, 5);
  await s.api(10, 'wishes', { method: 'POST', body: { put: [{ ...wishes[0], done: 1_700_000_100_000, note: 'Рядок\nдругий' }], del: [wishes[1].id] } });
  ({ wishes } = await s.api(10, 'wishes')); assert.equal(wishes.length, 1); assert.equal(wishes[0].done, 1_700_000_100_000); assert.equal(wishes[0].note, 'Рядок\nдругий');
  assert.deepEqual((await s.api(11, 'wishes')).wishes, []);
  assert.equal(s.sql('SELECT tz FROM users WHERE id = 10')[0].tz, 'Europe/Warsaw');
});
test('зайнятий номер замінюється вільним, понад сотню не записується, сміття відкидається', async () => {
  await s.api(12, 'wishes', { method: 'POST', body: { put: [wish(1, 'Перше')] } });
  const r = await s.api(12, 'wishes', { method: 'POST', body: { put: [{ ...wish(1, 'Друге'), id: 'another-wish-1' }] } }); assert.deepEqual(r.moved, { 'another-wish-1': 2 });
  const many = Array.from({ length: 100 }, (_, i) => wish(i + 1, `Б ${i}`, { id: `many-${1000 + i}` })), big = await s.api(12, 'wishes', { method: 'POST', body: { put: many } });
  assert.equal(big.refused.length, 2); const { wishes } = await s.api(12, 'wishes'); assert.equal(wishes.length, 100); assert.equal(new Set(wishes.map(w => w.n)).size, 100);
  await s.api(13, 'wishes', { method: 'POST', body: { put: [null, 5, { id: 'x' }, wish(1, '   '), wish(3, 'Я'.repeat(500), { thread: 'zzz', pic: '<script>', made: 'x' })] } });
  const [w, ...rest] = (await s.api(13, 'wishes')).wishes; assert.equal(rest.length, 0); assert.deepEqual([w.text.length, w.thread, w.pic], [120, 'home', null]);
  assert.equal((await s.api(13, 'wishes', { method: 'POST', body: 'x'.repeat(300_000) })).status, 400);
});
test('чат: старт, одне бажання, зміна нитки, скасування', async () => {
  const hi = await s.say(20, '/start'); assert.equal(hi.photo, s.base + '/hello.jpg'); assert.equal(hi.reply_markup.inline_keyboard[0][0].web_app.url, s.base + '/');
  const r = await s.say(20, 'побачити океан'); assert.match(r.text, /№ 1, нитка «Мандри»/);
  let [w] = (await s.api(20, 'wishes')).wishes; assert.equal(w.text, 'Побачити океан'); assert.equal(w.thread, 'travel');
  const buttons = r.reply_markup.inline_keyboard.flat(); assert.ok(buttons.every(b => !b.callback_data || Buffer.byteLength(b.callback_data) <= 64));
  const turn = await s.press(20, buttons.find(b => b.text === 'Тіло й душа').callback_data); assert.match(turn.find(c => c.method === 'editMessageText').body.text, /Тіло й душа/);
  [w] = (await s.api(20, 'wishes')).wishes; assert.equal(w.thread, 'body');
  await s.press(21, `u|${w.made}`); assert.equal((await s.api(20, 'wishes')).wishes.length, 1); // чужа кнопка нічого не робить
  await s.press(20, `u|${w.made}`); assert.equal((await s.api(20, 'wishes')).wishes.length, 0);
});
test('чат: цілий список, повтори, переповнення', async () => {
  let r = await s.say(22, '1. Море\n2. Гори\n3. Море\n4. Навчитися малювати'); assert.match(r.text, /Записано 3 бажання\. Тепер на полотні 3 зі 100\.\nПовторів пропущено: 1/);
  assert.match((await s.say(22, 'гори')).text, /вже є на полотні/);
  r = await s.say(22, Array.from({ length: 110 }, (_, i) => `Бажання ${i}`).join('\n')); assert.match(r.text, /Записано 97 бажань.*100 зі 100\.\nНе вмістилося: 13/s);
  assert.match((await s.say(22, 'ще одне')).text, /Усі сто місць зайняті/);
});
test('чат: відповідь на питання бере його нитку, стікер і група не ламають', async () => {
  await s.say(23, 'щось тихе', { reply_to_message: { text: 'Кого давно хочеться обійняти?' } }); assert.equal((await s.api(23, 'wishes')).wishes[0].thread, 'love');
  assert.match((await s.say(23, undefined, { sticker: {} })).text, /текст і голосові/);
  await s.update({ message: { chat: { id: -5, type: 'group' }, from: { id: 23 }, text: 'не для бота' } }); await new Promise(r => setTimeout(r, 200)); assert.equal(s.calls.length, 0);
});
test('голосове: розшифровка, поділ на бажання, скасування', async () => {
  s.files.set('v1', Buffer.from('OggS-запис')); let said = 'Хочу поїхати в Японію, а ще навчитися плавати. І, мабуть, собаку.';
  s.ai.hear = () => ({ text: said }); s.ai.split = () => ({ choices: [{ message: { content: '```json\n["Поїхати в Японію","Навчитися плавати.","Завести собаку"]\n```' } }] });
  const voice = (id, more = {}, extra = {}) => s.say(id, undefined, { voice: { file_id: 'v1', duration: 7, file_size: 9000, ...more }, ...extra });
  const r = await voice(70); assert.ok(s.calls.some(c => c.method === 'sendChatAction')); assert.equal(r.reply_parameters.message_id > 0, true);
  assert.match(r.text, /^«Хочу поїхати в Японію, а ще/); assert.match(r.text, /№ 1\. Поїхати в Японію\n№ 2\. Навчитися плавати\n№ 3\. Завести собаку/); assert.match(r.text, /Записано 3 бажання/);
  assert.equal(Buffer.from(s.heard[0].input.audio, 'base64').toString(), 'OggS-запис'); assert.equal(s.heard[0].input.language, 'uk'); assert.equal(s.heard[1].input.messages[1].content, said);
  assert.deepEqual((await s.api(70, 'wishes')).wishes.map(w => w.text), ['Поїхати в Японію', 'Навчитися плавати', 'Завести собаку']);
  await s.press(70, r.reply_markup.inline_keyboard.flat().find(b => b.text === 'Скасувати').callback_data); assert.equal((await s.api(70, 'wishes')).wishes.length, 0);
  // одне бажання: текст, нитка й вибір іншої
  said = 'Навчитися грати на піаніно'; s.ai.split = () => ({ choices: [{ message: { content: '["Навчитися грати на піаніно"]' } }] });
  const one = await voice(71); assert.match(one.text, /Навчитися грати на піаніно\nЗаписано під № 1, нитка/);
  // модель поділу мовчить: ділимо самі
  said = 'Ну, я хочу поїхати в Карпати. А ще хочу велосипед.'; s.ai.split = () => undefined;
  await voice(72); assert.deepEqual((await s.api(72, 'wishes')).wishes.map(w => w.text), ['Поїхати в Карпати', 'Велосипед']);
  // без бажань, тиша, збій, задовгий, денна межа
  s.ai.split = () => ({ response: '[]' }); assert.match((await voice(73)).text, /Бажання тут не чути/);
  said = 'Дякую за перегляд!'; assert.match((await voice(73)).text, /не чути слів/);
  s.ai.hear = () => undefined; assert.match((await voice(73)).text, /Не вдалося розшифрувати/);
  assert.match((await voice(73, { duration: 181 })).text, /задовгий/);
  s.ai.hear = () => ({ text: 'Море' }); s.ai.split = () => ({ response: ['Море'] });
  for (const n of [1, 2, 3]) await voice(74, { duration: 180 }); assert.match((await voice(74, { duration: 90 })).text, /На сьогодні/); assert.match((await voice(75)).text, /Записано під № 1/);
  assert.equal(s.sql("SELECT value FROM meta WHERE key = 'voice:74'")[0].value.slice(11), '540');
  assert.equal((await s.api(75, 'wishes')).wishes.length, 1);
  assert.ok(Number(s.sql("SELECT value FROM meta WHERE key = 'voice:all'")[0].value.slice(11)) >= 540 + 3 * 10); // разом із поділом
});
test('нагадування: налаштування з чату й застосунку', async () => {
  assert.match((await s.say(24, '/remind')).text, /у неділю о 19:00/);
  const done = await s.press(24, 'd|3', 'Полотно приходить щотижня'); assert.match(done.at(-1).body.text, /у середу о 19:00/);
  await s.press(24, 'r|0', 'Полотно приходить щотижня'); assert.equal((await s.api(24, 'wishes')).settings.remind, false);
  assert.deepEqual((await s.api(24, 'settings', { method: 'POST', body: { remind: true, day: 6, hour: 10 } })).settings, { remind: true, day: 6, hour: 10 });
  assert.deepEqual((await s.api(24, 'settings', { method: 'POST', body: { day: 9, hour: 'x', tz: 'Nope/Zone' } })).settings, { remind: true, day: 6, hour: 10 });
});
test('щотижневе полотно: з малюнком, раз, без вимкнених і тих, хто заблокував', async () => {
  await s.api(30, 'wishes', { method: 'POST', body: { put: [wish(1, 'Є', { done: Date.now() - 1000 }), wish(2, 'Дуже довге бажання, яке точно не влізе на кнопку в телефоні цілком'), wish(3, 'Обране', { near: 7 })] } });
  assert.equal((await s.api(30, 'shot?mark=a1', { method: 'POST', body: jpeg() })).ok, true); assert.equal((await s.api(30, 'wishes')).shot, 'a1');
  for (const id of [31, 32, 33]) await s.api(id, 'wishes'); await s.api(32, 'settings', { method: 'POST', body: { remind: false } });
  s.fail.set('sendMessage:33', { error_code: 403, description: 'Forbidden: bot was blocked by the user' });
  s.sql('UPDATE users SET next_at = CASE WHEN id IN (30, 31, 32, 33) THEN 1 ELSE 9e12 END'); s.calls.length = 0; await s.cron();
  await s.wait(c => c.body.chat_id === 33); const photo = s.calls.find(c => c.body.chat_id === 30);
  assert.equal(photo.method, 'sendPhoto'); assert.match(photo.body.caption, /1 стібок, з них за тиждень 1\. Попереду 2 бажання/);
  assert.equal(photo.body.reply_markup.inline_keyboard[0][0].text, 'Збулося: Обране'); assert.match(photo.body.reply_markup.inline_keyboard[0][0].web_app.url, /\?wish=wish-000003$/);
  const picture = await fetch(photo.body.photo); assert.equal(picture.headers.get('content-type'), 'image/jpeg'); assert.equal((await picture.arrayBuffer()).byteLength, 5000);
  assert.match(s.calls.find(c => c.body.chat_id === 31).body.text, /Полотно ще чисте/); assert.ok(!s.calls.some(c => c.body.chat_id === 32));
  s.calls.length = 0; await s.cron(); await new Promise(r => setTimeout(r, 300)); assert.equal(s.calls.length, 0);
  assert.equal(s.sql('SELECT blocked FROM users WHERE id = 33')[0].blocked, 1);
});
test('листівка: у чат, у сторіз, і коли бота ще не запускали', async () => {
  s.calls.length = 0; assert.equal((await s.api(40, 'card', { method: 'POST', body: jpeg() })).ok, true); assert.equal(s.calls[0].method, 'sendPhoto');
  const { link } = await s.api(40, 'card?to=story', { method: 'POST', body: jpeg(900) }); assert.equal((await fetch(link)).status, 200);
  s.fail.set('sendPhoto:41', { error_code: 403, description: "Forbidden: bot can't initiate conversation with a user" });
  assert.equal((await s.api(41, 'card', { method: 'POST', body: jpeg() })).status, 409);
  assert.equal((await s.api(40, 'card', { method: 'POST', body: new Uint8Array(500) })).status, 400);
  assert.equal((await fetch(s.base + '/i/' + '0'.repeat(32) + '.jpg')).status, 404);
});
test('стерти все', async () => {
  await s.api(30, 'forget', { method: 'POST' }); assert.deepEqual(s.sql('SELECT (SELECT COUNT(*) FROM wishes WHERE user = 30) + (SELECT COUNT(*) FROM users WHERE id = 30) + (SELECT COUNT(*) FROM images WHERE user = 30) AS n')[0].n, 0);
  assert.equal((await s.api(10, 'wishes')).wishes.length, 1);
});
test('повідомлення без бажань і коли все збулося', () => {
  assert.match(weekly([], 'https://x').text, /Полотно ще чисте/); assert.match(weekly([wish(1, 'А', { done: 5 })], 'https://x').text, /1 стібок\. Усе записане збулося/);
});
