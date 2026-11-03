/*!
 * Моя медіатека — плагін для Lampa
 * Фільми й серіали з твого Jellyfin, Emby, Plex або M3U-плейлиста.
 * Оригінальна якість без перекодування, вибір озвучки й субтитрів,
 * продовження перегляду з того ж місця.
 *
 * https://github.com/lalimi/--2.0
 */
(function () {
    'use strict';

    if (window.mediateka_plugin_ready) return;
    window.mediateka_plugin_ready = true;

    var VERSION = '1.0.0';
    var NAME = 'Моя медіатека';
    var P = 'mediateka_';
    var PRODUCT = 'Lampa Mediateka';

    var ICON = '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<rect x="2" y="4" width="20" height="16" rx="3" stroke="currentColor" stroke-width="2"/>' +
        '<path d="M10 8.9v6.2c0 .6.6.9 1.1.6l4.7-3.1c.4-.3.4-.9 0-1.2l-4.7-3.1c-.5-.3-1.1 0-1.1.6z" fill="currentColor"/>' +
        '</svg>';

    var BITRATE = { 2160: 40000000, 1080: 12000000, 720: 5000000, 480: 2000000 };

    var LANGS = {
        uk: 'Українська', ukr: 'Українська', ru: 'Російська', rus: 'Російська', en: 'Англійська', eng: 'Англійська',
        pl: 'Польська', pol: 'Польська', de: 'Німецька', ger: 'Німецька', deu: 'Німецька', fr: 'Французька', fre: 'Французька',
        fra: 'Французька', es: 'Іспанська', spa: 'Іспанська', it: 'Італійська', ita: 'Італійська', ja: 'Японська', jpn: 'Японська',
        ko: 'Корейська', kor: 'Корейська', zh: 'Китайська', chi: 'Китайська', zho: 'Китайська', tr: 'Турецька', tur: 'Турецька'
    };

    /* ------------------------------------------------------------------ */
    /*  Дрібні утиліти                                                    */
    /* ------------------------------------------------------------------ */

    function str(key) {
        var v = Lampa.Storage.get(key, '');
        if (v === null || v === undefined) return '';
        return String(v).trim();
    }

    function field(key, def) {
        var v;
        try { v = Lampa.Storage.field(key); } catch (e) { v = null; }
        if (v === null || v === undefined || v === '') v = Lampa.Storage.get(key, def);
        return v === null || v === undefined || v === '' ? def : String(v);
    }

    function extend(target) {
        for (var i = 1; i < arguments.length; i++) {
            var src = arguments[i];
            if (!src) continue;
            for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
        }
        return target;
    }

    function first(arr, fn) {
        for (var i = 0; i < arr.length; i++) if (fn(arr[i], i)) return arr[i];
        return null;
    }

    function uniq(arr) {
        var out = [];
        for (var i = 0; i < arr.length; i++) {
            var v = arr[i];
            if (v && out.indexOf(v) < 0) out.push(v);
        }
        return out;
    }

    function escapeHtml(s) {
        return String(s === undefined || s === null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function qs(params) {
        var out = [];
        for (var k in params) {
            if (!Object.prototype.hasOwnProperty.call(params, k)) continue;
            var v = params[k];
            if (v === undefined || v === null || v === '') continue;
            out.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
        }
        return out.join('&');
    }

    function addQuery(url, params) {
        var q = qs(params || {});
        if (!q) return url;
        return url + (url.indexOf('?') >= 0 ? '&' : '?') + q;
    }

    function normServer(url) {
        url = String(url || '').trim();
        if (!url) return '';
        if (!/^https?:\/\//i.test(url)) url = 'http://' + url;
        url = url.replace(/#.*$/, '');
        url = url.replace(/\/web(\/.*)?$/i, '');
        url = url.replace(/\/index\.html.*$/i, '');
        url = url.replace(/\/+$/, '');
        return url;
    }

    function norm(s) {
        return String(s || '').toLowerCase()
            .replace(/ё/g, 'е')
            .replace(/['’`ʼ]/g, '')
            .replace(/&/g, ' and ')
            .replace(/[\s.,:;!?\-–—_\/\\()\[\]{}"«»*#№@~|<>+=]+/g, ' ')
            .trim();
    }

    function randomId() {
        return Math.random().toString(36).slice(2) + Date.now().toString(36);
    }

    function deviceId() {
        var id = str(P + 'device_id');
        if (!id) {
            id = 'lampa-' + randomId();
            Lampa.Storage.set(P + 'device_id', id);
        }
        return id;
    }

    function langName(code) {
        code = String(code || '').toLowerCase();
        return LANGS[code] || (code ? code.toUpperCase() : '');
    }

    function heightLabel(h) {
        h = parseInt(h, 10) || 0;
        if (!h) return '';
        if (h > 1600) return '4K';
        if (h > 1100) return '1440p';
        if (h > 800) return '1080p';
        if (h > 600) return '720p';
        if (h > 400) return '480p';
        return h + 'p';
    }

    function noty(text, error) {
        try { Lampa.Noty.show(text, error ? { style: 'error', time: 6000 } : undefined); }
        catch (e) { Lampa.Noty.show(text); }
    }

    function log() {
        try {
            var args = ['Mediateka'];
            for (var i = 0; i < arguments.length; i++) args.push(arguments[i]);
            console.log.apply(console, args);
        } catch (e) { /* ignore */ }
    }

    /* ------------------------------------------------------------------ */
    /*  Мережа: таймаут, повтор при збої, зрозумілі помилки               */
    /* ------------------------------------------------------------------ */

    function httpError(status) {
        if (status === 0) return 'Сервер не відповідає. Перевір адресу, що сервер увімкнений і пристрій у тій самій мережі';
        if (status === 401) return 'Невірний логін, пароль або ключ';
        if (status === 403) return 'Доступ заборонено (перевір права користувача)';
        if (status === 404) return 'Не знайдено. Перевір адресу сервера';
        if (status >= 500) return 'Помилка сервера (код ' + status + ')';
        return 'Помилка запиту (код ' + status + ')';
    }

    function request(opt, ok, fail) {
        var attempts = 0;
        var maxAttempts = (opt.retries || 0) + 1;
        var finished = false;
        var current = null;

        function done(success, data) {
            if (finished) return;
            finished = true;
            if (success) { if (ok) ok(data); }
            else if (fail) fail(data);
        }

        function attempt() {
            if (finished) return;
            attempts++;

            var xhr = new XMLHttpRequest();
            var timedOut = false;
            var timer;

            current = xhr;

            try {
                xhr.open(opt.method || 'GET', opt.url, true);
                if (opt.headers) {
                    for (var h in opt.headers) {
                        if (Object.prototype.hasOwnProperty.call(opt.headers, h)) xhr.setRequestHeader(h, opt.headers[h]);
                    }
                }
            } catch (e) {
                return done(false, { status: 0, message: 'Неправильна адреса: ' + opt.url });
            }

            xhr.onreadystatechange = function () {
                if (xhr.readyState !== 4 || finished) return;
                clearTimeout(timer);

                var st = timedOut ? 0 : xhr.status;

                if (st >= 200 && st < 300) {
                    var body = xhr.responseText;
                    if (opt.json === false) return done(true, body);
                    if (!body) return done(true, null);
                    try { body = JSON.parse(body); }
                    catch (e) { return done(false, { status: st, message: 'Сервер повернув незрозумілу відповідь' }); }
                    return done(true, body);
                }

                if ((st === 0 || st >= 500) && attempts < maxAttempts) {
                    return setTimeout(attempt, 700 * attempts);
                }

                done(false, {
                    status: st,
                    message: timedOut ? 'Сервер не відповів вчасно' : httpError(st)
                });
            };

            timer = setTimeout(function () {
                timedOut = true;
                try { xhr.abort(); } catch (e) { /* ignore */ }
            }, opt.timeout || 15000);

            try { xhr.send(opt.body || null); }
            catch (e) {
                clearTimeout(timer);
                done(false, { status: 0, message: httpError(0) });
            }
        }

        attempt();

        return {
            cancel: function () {
                finished = true;
                try { if (current) current.abort(); } catch (e) { /* ignore */ }
            }
        };
    }

    /* ------------------------------------------------------------------ */
    /*  Скасування: якщо користувач натиснув «Назад», старі відповіді     */
    /*  більше нічого не відкривають                                       */
    /* ------------------------------------------------------------------ */

    var job_id = 0;

    function newJob() {
        job_id++;
        var id = job_id;
        return { alive: function () { return id === job_id; } };
    }

    function cancelJob() { job_id++; }

    function guard(job, fn) {
        return function () {
            if (!job.alive()) return;
            fn.apply(this, arguments);
        };
    }

    var loading_on = false;

    function showLoading(job, text) {
        if (loading_on) {
            try { if (text && Lampa.Loading.setText) Lampa.Loading.setText(text); } catch (e) { /* ignore */ }
            return;
        }
        loading_on = true;
        Lampa.Loading.start(function () {
            cancelJob();
            hideLoading();
        }, text);
    }

    function hideLoading() {
        if (!loading_on) return;
        loading_on = false;
        Lampa.Loading.stop();
    }

    /* ------------------------------------------------------------------ */
    /*  Jellyfin / Emby                                                   */
    /* ------------------------------------------------------------------ */

    var play_session = randomId();
    var active_hls = null;

    function EmbySource(kind) {
        var self = this;
        var isJelly = kind === 'jellyfin';
        var session = null;

        self.kind = kind;
        self.title = isJelly ? 'Jellyfin' : 'Emby';
        self.hls = true;

        function server() { return normServer(str(P + 'server')); }

        function cred() {
            return { login: str(P + 'login'), password: str(P + 'password'), apikey: str(P + 'apikey') };
        }

        function sessKey() {
            var c = cred();
            return [kind, server(), c.login, c.apikey ? 'key:' + c.apikey : 'pw:' + c.password.length].join('|');
        }

        function tokenParams(token) {
            // Jellyfin 10.9+ читає ApiKey, Emby і старий Jellyfin — api_key
            return { ApiKey: token, api_key: token };
        }

        function authHeader() {
            return 'MediaBrowser Client="' + PRODUCT + '", Device="Lampa", DeviceId="' + deviceId() + '", Version="' + VERSION + '"';
        }

        self.ready = function () {
            if (!server()) return 'вкажи адресу сервера';
            var c = cred();
            if (!c.apikey && !c.login) return 'вкажи логін і пароль (або API-ключ)';
            return '';
        };

        self.reset = function () {
            session = null;
            Lampa.Storage.set(P + 'session', {});
        };

        function pickUser(users, login) {
            if (login) {
                var byName = first(users, function (u) { return String(u.Name || '').toLowerCase() === login.toLowerCase(); });
                if (byName) return byName;
            }
            return first(users, function (u) { return u.Policy && u.Policy.IsAdministrator; }) || users[0];
        }

        function login(ok, fail) {
            var key = sessKey();
            if (session && session.key === key) return ok(session);

            var saved = Lampa.Storage.get(P + 'session', {});
            if (saved && saved.key === key && saved.token && saved.userId) {
                session = saved;
                return ok(session);
            }

            var c = cred();
            var base = server();

            if (c.apikey) {
                request({ url: addQuery(base + '/Users', tokenParams(c.apikey)), retries: 1 }, function (users) {
                    users = users || [];
                    var user = pickUser(users, c.login);
                    if (!user) return fail({ message: 'На сервері немає користувачів' });
                    session = { key: key, server: base, token: c.apikey, userId: user.Id };
                    Lampa.Storage.set(P + 'session', session);
                    ok(session);
                }, fail);
            }
            else {
                request({
                    url: base + '/Users/AuthenticateByName',
                    method: 'POST',
                    retries: 1,
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': authHeader(),
                        'X-Emby-Authorization': authHeader()
                    },
                    body: JSON.stringify({ Username: c.login, Pw: c.password })
                }, function (res) {
                    if (!res || !res.AccessToken || !res.User) return fail({ message: 'Сервер не видав токен входу' });
                    session = { key: key, server: base, token: res.AccessToken, userId: res.User.Id };
                    Lampa.Storage.set(P + 'session', session);
                    ok(session);
                }, fail);
            }
        }

        function get(path, params, ok, fail, retried) {
            login(function (s) {
                var url = addQuery(s.server + path, extend({}, params || {}, tokenParams(s.token)));
                request({ url: url, retries: 1 }, ok, function (err) {
                    if (err.status === 401 && !retried && !cred().apikey) {
                        self.reset();
                        get(path, params, ok, fail, true);
                    }
                    else fail(err);
                });
            }, fail);
        }

        function items(params, ok, fail) {
            login(function (s) {
                var p = extend({}, params);
                var path;
                if (isJelly) { path = '/Items'; p.userId = s.userId; }
                else path = '/Users/' + s.userId + '/Items';
                get(path, p, function (r) { ok((r && r.Items) || []); }, fail);
            }, fail);
        }

        function providerId(it, name) {
            var ids = it.ProviderIds || {};
            for (var k in ids) if (k.toLowerCase() === name) return ids[k];
            return '';
        }

        function toCand(it) {
            return {
                id: it.Id,
                name: it.Name,
                original: it.OriginalTitle || '',
                names: [it.Name, it.OriginalTitle],
                year: it.ProductionYear || (it.PremiereDate ? parseInt(String(it.PremiereDate).slice(0, 4), 10) : 0),
                tmdb: providerId(it, 'tmdb'),
                imdb: providerId(it, 'imdb'),
                type: it.Type === 'Series' ? 'tv' : 'movie'
            };
        }

        self.search = function (info, ok, fail) {
            var terms = searchTerms(info);
            var seen = {};
            var list = [];
            var left = terms.length;
            var failed = null;

            if (!left) return ok([]);

            function next() {
                left--;
                if (left > 0) return;
                if (!list.length && failed) fail(failed);
                else ok(list);
            }

            terms.forEach(function (term) {
                items({
                    Recursive: true,
                    IncludeItemTypes: 'Movie,Series',
                    SearchTerm: term,
                    Fields: 'ProviderIds,ProductionYear,OriginalTitle,PremiereDate',
                    Limit: 40,
                    EnableImages: false,
                    EnableUserData: false
                }, function (arr) {
                    arr.forEach(function (it) {
                        if (seen[it.Id]) return;
                        seen[it.Id] = true;
                        list.push(toCand(it));
                    });
                    next();
                }, function (e) { failed = e; next(); });
            });
        };

        function container(ms) {
            var c = String(ms.Container || '').toLowerCase();
            if (c.indexOf('mp4') >= 0) return 'mp4';
            if (c.indexOf('matroska') >= 0 || c.indexOf('mkv') >= 0 || c.indexOf('webm') >= 0) return 'mkv';
            c = c.split(',')[0];
            return /^[a-z0-9]{2,5}$/.test(c) ? c : 'mkv';
        }

        function isTextSub(s) {
            if (s.Type !== 'Subtitle') return false;
            if (s.IsTextSubtitleStream === true) return true;
            if (s.IsTextSubtitleStream === false) return false;
            return /^(srt|subrip|ass|ssa|vtt|webvtt|mov_text|text|sub|smi|ttml)$/i.test(s.Codec || '');
        }

        function audioLabel(a) {
            var parts = [];
            if (a.Title && (a.DisplayTitle || '').indexOf(a.Title) < 0) parts.push(a.Title);
            if (a.DisplayTitle) parts.push(a.DisplayTitle);
            else {
                if (a.Language) parts.push(langName(a.Language));
                if (a.Codec) parts.push(String(a.Codec).toUpperCase());
                if (a.Channels) parts.push(a.Channels > 2 ? (a.Channels - 1) + '.1' : 'стерео');
            }
            return parts.join(' · ') || ('Доріжка ' + a.Index);
        }

        function versionLabel(ms, video) {
            var parts = [];
            var h = heightLabel(video.Height);
            if (h) parts.push(h);
            if (video.Codec) parts.push(String(video.Codec).toUpperCase());
            if (video.VideoRange && /hdr|dovi|dolby/i.test(String(video.VideoRangeType || video.VideoRange))) {
                parts.push(String(video.VideoRangeType || video.VideoRange).toUpperCase());
            }
            if (ms.Bitrate) parts.push(Math.round(ms.Bitrate / 100000) / 10 + ' Мбіт/с');
            if (ms.Size) parts.push(Math.round(ms.Size / 107374182.4) / 10 + ' ГБ');
            var name = ms.Name && parts.join(' ').indexOf(ms.Name) < 0 ? ms.Name : '';
            return (name ? name + ' — ' : '') + (parts.join(' · ') || 'Файл');
        }

        function buildVersion(it, ms) {
            var streams = ms.MediaStreams || it.MediaStreams || [];
            var video = first(streams, function (s) { return s.Type === 'Video'; }) || {};
            var audio = streams.filter(function (s) { return s.Type === 'Audio'; });
            var defIndex = ms.DefaultAudioStreamIndex;

            if (defIndex === undefined || defIndex === null) {
                var def = first(audio, function (s) { return s.IsDefault; }) || audio[0];
                defIndex = def ? def.Index : null;
            }

            var height = video.Height || 0;

            return {
                label: versionLabel(ms, video),
                height: height,
                hls: true,
                audio: audio.map(function (a) {
                    return {
                        key: a.Index,
                        label: audioLabel(a),
                        lang: String(a.Language || '').toLowerCase(),
                        title: a.Title || '',
                        isDefault: a.Index === defIndex
                    };
                }),
                subs: streams.filter(isTextSub).map(function (s) {
                    return {
                        label: s.DisplayTitle || langName(s.Language) || ('Субтитри ' + s.Index),
                        url: addQuery(session.server + '/Videos/' + it.Id + '/' + ms.Id + '/Subtitles/' + s.Index + '/Stream.srt', tokenParams(session.token))
                    };
                }),
                url: function (audioKey, mode) {
                    return streamUrl(it, ms, audioKey, defIndex, mode);
                }
            };
        }

        function streamUrl(it, ms, audioKey, defIndex, mode) {
            var s = session;
            var tp = tokenParams(s.token);
            var otherAudio = audioKey !== null && audioKey !== undefined && audioKey !== defIndex;

            if (mode === 'original' && !otherAudio) {
                return addQuery(s.server + '/Videos/' + it.Id + '/stream.' + container(ms), extend({
                    Static: true,
                    MediaSourceId: ms.Id,
                    DeviceId: deviceId()
                }, tp));
            }

            var p = {
                MediaSourceId: ms.Id,
                DeviceId: deviceId(),
                PlaySessionId: play_session,
                AudioStreamIndex: audioKey !== null && audioKey !== undefined ? audioKey : undefined,
                VideoCodec: 'h264',
                AudioCodec: 'aac',
                SegmentContainer: 'ts',
                MinSegments: 1,
                BreakOnNonKeyFrames: true,
                TranscodingMaxAudioChannels: 6,
                MaxAudioChannels: 6,
                EnableAutoStreamCopy: true,
                AllowVideoStreamCopy: true,
                AllowAudioStreamCopy: true
            };

            if (mode === 'original') {
                // відео без перекодування, міняємо лише озвучку
                p.VideoCodec = 'h264,hevc';
                if (isJelly) p.SegmentContainer = 'mp4';
            }
            else if (mode !== 'compat') {
                var h = parseInt(mode, 10) || 1080;
                p.MaxHeight = h;
                p.MaxWidth = Math.round(h * 16 / 9);
                p.VideoBitRate = BITRATE[h] || BITRATE[1080];
            }

            active_hls = { server: s.server, token: s.token, session: play_session };

            return addQuery(s.server + '/Videos/' + it.Id + '/master.m3u8', extend(p, tp));
        }

        function buildPlayable(it) {
            var sources = it.MediaSources || [];
            if (!sources.length) {
                sources = [{ Id: it.Id, Name: '', MediaStreams: it.MediaStreams || [], Container: it.Container }];
            }
            return {
                id: it.Id,
                title: it.Name,
                versions: sources.map(function (ms) { return buildVersion(it, ms); })
            };
        }

        self.movie = function (cand, ok, fail) {
            items({ Ids: cand.id, Fields: 'MediaSources,MediaStreams,ProviderIds', EnableImages: false }, function (arr) {
                var it = arr[0];
                if (!it) return fail({ message: 'Фільм зник із сервера' });
                ok(buildPlayable(it));
            }, fail);
        };

        self.seasons = function (cand, ok, fail) {
            login(function (s) {
                get('/Shows/' + cand.id + '/Seasons', { UserId: s.userId, EnableImages: false, EnableUserData: false }, function (r) {
                    var arr = (r && r.Items) || [];
                    ok(arr.map(function (x) {
                        return { id: x.Id, number: x.IndexNumber !== undefined && x.IndexNumber !== null ? x.IndexNumber : 0, title: x.Name };
                    }));
                }, fail);
            }, fail);
        };

        self.episodes = function (cand, season, ok, fail) {
            login(function (s) {
                get('/Shows/' + cand.id + '/Episodes', {
                    UserId: s.userId,
                    SeasonId: season.id,
                    IsMissing: false,
                    Fields: 'MediaSources,MediaStreams',
                    EnableImages: false,
                    EnableUserData: false
                }, function (r) {
                    var arr = ((r && r.Items) || []).filter(function (e) { return e.LocationType !== 'Virtual'; });
                    ok(arr.map(function (e) {
                        return {
                            season: e.ParentIndexNumber !== undefined && e.ParentIndexNumber !== null ? e.ParentIndexNumber : season.number,
                            episode: e.IndexNumber,
                            title: e.Name,
                            playable: buildPlayable(e)
                        };
                    }));
                }, fail);
            }, fail);
        };

        self.check = function (ok, fail) {
            self.reset();
            login(function (s) {
                request({ url: s.server + '/System/Info/Public', retries: 1 }, function (info) {
                    info = info || {};
                    items({ Recursive: true, IncludeItemTypes: 'Movie,Series', Limit: 1, EnableImages: false }, function () {
                        ok('Підключено: ' + (info.ServerName || self.title) + (info.Version ? ' (' + self.title + ' ' + info.Version + ')' : ''));
                    }, fail);
                }, fail);
            }, fail);
        };

        self.stopTranscode = function () {
            if (!active_hls) return;
            var a = active_hls;
            active_hls = null;
            request({
                url: addQuery(a.server + '/Videos/ActiveEncodings', extend({ DeviceId: deviceId(), PlaySessionId: a.session }, tokenParams(a.token))),
                method: 'DELETE',
                timeout: 5000
            });
        };
    }

    /* ------------------------------------------------------------------ */
    /*  Plex                                                              */
    /* ------------------------------------------------------------------ */

    function PlexSource() {
        var self = this;

        self.kind = 'plex';
        self.title = 'Plex';
        self.hls = true;

        function server() { return normServer(str(P + 'server')); }
        function token() { return str(P + 'plex_token'); }

        function plexParams(extra) {
            return extend({
                'X-Plex-Token': token(),
                'X-Plex-Client-Identifier': deviceId(),
                'X-Plex-Product': PRODUCT
            }, extra || {});
        }

        function get(path, params, ok, fail) {
            request({
                url: addQuery(server() + path, plexParams(params)),
                headers: { 'Accept': 'application/json' },
                retries: 1
            }, function (r) { ok((r && r.MediaContainer) || {}); }, fail);
        }

        self.ready = function () {
            if (!server()) return 'вкажи адресу Plex-сервера (або увійди через plex.tv/link)';
            if (!token()) return 'увійди в Plex (Налаштування → ' + NAME + ' → Увійти в Plex)';
            return '';
        };

        self.reset = function () { /* токен живе в налаштуваннях */ };

        function guids(m) {
            var out = { tmdb: '', imdb: '' };
            (m.Guid || []).forEach(function (g) {
                var id = String(g.id || '');
                if (id.indexOf('tmdb://') === 0) out.tmdb = id.slice(7);
                if (id.indexOf('imdb://') === 0) out.imdb = id.slice(7);
            });
            return out;
        }

        function toCand(m) {
            var g = guids(m);
            return {
                id: m.ratingKey,
                name: m.title,
                original: m.originalTitle || '',
                names: [m.title, m.originalTitle],
                year: parseInt(m.year, 10) || 0,
                tmdb: g.tmdb,
                imdb: g.imdb,
                type: m.type === 'show' ? 'tv' : 'movie'
            };
        }

        function enrich(list, info, ok) {
            // hubs/search не завжди віддає tmdb/imdb, добираємо для найкращих збігів
            var need = list.filter(function (c) { return !c.tmdb && !c.imdb && titleScore(c, info) > 0; }).slice(0, 6);
            var left = need.length;
            if (!left) return ok(list);
            need.forEach(function (c) {
                get('/library/metadata/' + c.id, { includeGuids: 1 }, function (mc) {
                    var m = (mc.Metadata || [])[0];
                    if (m) {
                        var g = guids(m);
                        c.tmdb = g.tmdb;
                        c.imdb = g.imdb;
                    }
                    if (--left === 0) ok(list);
                }, function () { if (--left === 0) ok(list); });
            });
        }

        self.search = function (info, ok, fail) {
            var terms = searchTerms(info);
            var seen = {};
            var list = [];
            var left = terms.length;
            var failed = null;

            if (!left) return ok([]);

            function next() {
                left--;
                if (left > 0) return;
                if (!list.length && failed) return fail(failed);
                enrich(list, info, ok);
            }

            terms.forEach(function (term) {
                get('/hubs/search', { query: term, limit: 30, includeGuids: 1 }, function (mc) {
                    (mc.Hub || []).forEach(function (hub) {
                        if (hub.type !== 'movie' && hub.type !== 'show') return;
                        (hub.Metadata || []).forEach(function (m) {
                            if (seen[m.ratingKey]) return;
                            seen[m.ratingKey] = true;
                            list.push(toCand(m));
                        });
                    });
                    next();
                }, function (e) { failed = e; next(); });
            });
        };

        function resToHeight(r) {
            r = String(r || '').toLowerCase();
            if (r === '4k') return 2160;
            if (r === 'sd') return 480;
            return parseInt(r, 10) || 0;
        }

        function setAudio(partId, streamId, cb) {
            request({
                url: addQuery(server() + '/library/parts/' + partId, plexParams({ audioStreamID: streamId, allParts: 1 })),
                method: 'PUT',
                timeout: 8000
            }, function () { cb(); }, function () { cb(); });
        }

        function transcodeUrl(m, mi, mode) {
            var sid = play_session;
            var h = mode === 'original' ? 2160 : mode === 'compat' ? 2160 : (parseInt(mode, 10) || 1080);
            var kbps = mode === 'original' ? 200000 : mode === 'compat' ? 40000 : Math.round((BITRATE[h] || BITRATE[1080]) / 1000);
            return addQuery(server() + '/video/:/transcode/universal/start.m3u8', plexParams({
                path: '/library/metadata/' + m.ratingKey,
                mediaIndex: mi,
                partIndex: 0,
                protocol: 'hls',
                fastSeek: 1,
                directPlay: 0,
                directStream: 1,
                directStreamAudio: 0,
                videoQuality: 100,
                maxVideoBitrate: kbps,
                videoResolution: Math.round(h * 16 / 9) + 'x' + h,
                subtitleSize: 100,
                audioBoost: 100,
                location: 'lan',
                session: sid,
                'X-Plex-Session-Identifier': sid,
                'X-Plex-Platform': 'Chrome',
                'X-Plex-Device': 'Lampa'
            }));
        }

        function buildVersion(m, media, mi) {
            var part = (media.Part || [])[0] || {};
            var streams = part.Stream || [];
            var audio = streams.filter(function (s) { return s.streamType === 2; });
            var def = first(audio, function (s) { return s.default; }) || audio[0];
            var height = parseInt(media.height, 10) || resToHeight(media.videoResolution);

            var parts = [];
            if (height) parts.push(heightLabel(height));
            if (media.videoCodec) parts.push(String(media.videoCodec).toUpperCase());
            if (media.bitrate) parts.push(Math.round(media.bitrate / 100) / 10 + ' Мбіт/с');
            if (part.size) parts.push(Math.round(part.size / 107374182.4) / 10 + ' ГБ');

            return {
                label: parts.join(' · ') || 'Файл',
                height: height,
                hls: true,
                audio: audio.map(function (a) {
                    return {
                        key: a.id,
                        label: a.extendedDisplayTitle || a.displayTitle || a.title || langName(a.languageCode) || ('Доріжка ' + a.index),
                        lang: String(a.languageCode || a.languageTag || '').toLowerCase(),
                        title: a.title || '',
                        isDefault: def ? a.id === def.id : false
                    };
                }),
                subs: streams.filter(function (s) { return s.streamType === 3 && s.key; }).map(function (s) {
                    return {
                        label: s.extendedDisplayTitle || s.displayTitle || langName(s.languageCode) || 'Субтитри',
                        url: addQuery(server() + s.key, { 'X-Plex-Token': token() })
                    };
                }),
                prepare: function (audioKey, cb) {
                    if (audio.length > 1 && audioKey !== null && audioKey !== undefined && part.id) setAudio(part.id, audioKey, cb);
                    else cb();
                },
                url: function (audioKey, mode) {
                    var otherAudio = def && audioKey !== null && audioKey !== undefined && audioKey !== def.id;
                    if (mode === 'original' && !otherAudio && part.key) {
                        return addQuery(server() + part.key, { 'X-Plex-Token': token() });
                    }
                    return transcodeUrl(m, mi, mode);
                }
            };
        }

        function buildPlayable(m) {
            return {
                id: m.ratingKey,
                title: m.title,
                versions: (m.Media || []).map(function (media, mi) { return buildVersion(m, media, mi); })
            };
        }

        self.movie = function (cand, ok, fail) {
            get('/library/metadata/' + cand.id, {}, function (mc) {
                var m = (mc.Metadata || [])[0];
                if (!m) return fail({ message: 'Не знайдено на сервері' });
                ok(buildPlayable(m));
            }, fail);
        };

        self.seasons = function (cand, ok, fail) {
            get('/library/metadata/' + cand.id + '/children', {}, function (mc) {
                ok((mc.Metadata || []).filter(function (s) { return s.type === 'season'; }).map(function (s) {
                    return { id: s.ratingKey, number: s.index !== undefined && s.index !== null ? s.index : 0, title: s.title };
                }));
            }, fail);
        };

        self.episodes = function (cand, season, ok, fail) {
            get('/library/metadata/' + season.id + '/children', {}, function (mc) {
                ok((mc.Metadata || []).filter(function (e) { return e.type === 'episode'; }).map(function (e) {
                    var part = (((e.Media || [])[0] || {}).Part || [])[0];
                    return {
                        season: e.parentIndex !== undefined && e.parentIndex !== null ? e.parentIndex : season.number,
                        episode: e.index,
                        title: e.title,
                        directUrl: part && part.key ? addQuery(server() + part.key, { 'X-Plex-Token': token() }) : '',
                        load: function (cb, err) {
                            self.movie({ id: e.ratingKey }, cb, err || function () { cb({ versions: [] }); });
                        }
                    };
                }));
            }, fail);
        };

        self.check = function (ok, fail) {
            get('/', {}, function (mc) {
                ok('Підключено: ' + (mc.friendlyName || 'Plex') + (mc.version ? ' (Plex ' + mc.version + ')' : ''));
            }, fail);
        };

        self.stopTranscode = function () {
            if (!server() || !token()) return;
            request({
                url: addQuery(server() + '/video/:/transcode/universal/stop', plexParams({ session: play_session })),
                timeout: 5000
            });
        };
    }

    /* ------------------------------------------------------------------ */
    /*  M3U-плейлист                                                      */
    /* ------------------------------------------------------------------ */

    function parseSE(text) {
        text = String(text || '');
        var m = text.match(/\bS(\d{1,2})\s*[.\-_ ]?\s*E(\d{1,3})\b/i) ||
            text.match(/\b(\d{1,2})x(\d{1,3})\b/i);
        if (m) return { s: parseInt(m[1], 10), e: parseInt(m[2], 10) };
        m = text.match(/(\d{1,2})\s*(?:сезон|season)[^\d]{1,10}(\d{1,3})\s*(?:сер[іиi][яй]|episode|еп)/i) ||
            text.match(/(?:сезон|season)\s*(\d{1,2})[^\d]{1,10}(?:сер[іиi][яй]|episode|еп\.?)\s*(\d{1,3})/i);
        if (m) return { s: parseInt(m[1], 10), e: parseInt(m[2], 10) };
        return null;
    }

    function cleanTitle(t) {
        return String(t || '')
            .replace(/\bS\d{1,2}\s*[.\-_ ]?\s*E\d{1,3}\b.*$/i, '')
            .replace(/\b\d{1,2}x\d{1,3}\b.*$/i, '')
            .replace(/(\d{1,2}\s*(сезон|season)|(сезон|season)\s*\d{1,2}).*$/i, '')
            .replace(/[(\[]\s*(19|20)\d{2}\s*[)\]]/g, ' ')
            .replace(/\[[^\]]*\]/g, ' ')
            .replace(/\b(2160p|1080p|720p|480p|4k|uhd|hdr|sdr|web-?dl|web-?rip|bdrip|hdrip|bluray|remux)\b/ig, ' ')
            .replace(/\s+/g, ' ')
            .replace(/[\s\-–—|.,]+$/, '')
            .trim();
    }

    function parseExtinf(line) {
        var attrs = {};
        var re = /([\w-]+)="([^"]*)"/g;
        var m;
        while ((m = re.exec(line))) attrs[m[1].toLowerCase()] = m[2];

        var body = line.replace(/^#EXTINF:/i, '');
        var quoted = false;
        var idx = -1;
        for (var i = 0; i < body.length; i++) {
            var c = body.charAt(i);
            if (c === '"') quoted = !quoted;
            else if (c === ',' && !quoted) { idx = i; break; }
        }

        return { title: idx >= 0 ? body.slice(idx + 1).trim() : '', attrs: attrs };
    }

    function makeEntry(meta, url, group) {
        var a = meta.attrs || {};
        var title = meta.title || a['tvg-name'] || decodeURIComponent(url.split('?')[0].split('/').pop() || '');
        var se = parseSE(title) || parseSE(a['tvg-name']);
        var season = parseInt(a.season, 10);
        var episode = parseInt(a.episode, 10);
        var yearMatch = title.match(/[(\[]\s*((19|20)\d{2})\s*[)\]]/);
        var base = cleanTitle(title);
        var names = base.split(/\s+\/\s+|\s+\|\s+/);

        return {
            title: title,
            url: url,
            group: a['group-title'] || group || '',
            names: names,
            base: names[0] || base,
            year: parseInt(a.year, 10) || (yearMatch ? parseInt(yearMatch[1], 10) : 0),
            tmdb: a['tmdb-id'] || a.tmdb || a['tvg-tmdb'] || '',
            imdb: a['imdb-id'] || a.imdb || '',
            season: !isNaN(season) ? season : se ? se.s : null,
            episode: !isNaN(episode) ? episode : se ? se.e : null,
            voice: a.voice || a['tvg-voice'] || a.dub || ''
        };
    }

    function parseM3U(text) {
        var lines = String(text || '').split(/\r?\n/);
        var out = [];
        var meta = null;
        var group = '';

        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (!line) continue;
            if (/^#EXTINF/i.test(line)) meta = parseExtinf(line);
            else if (/^#EXTGRP:/i.test(line)) group = line.slice(8).trim();
            else if (line.charAt(0) === '#') continue;
            else if (/^(https?|rtmp|rtsp):\/\//i.test(line) || line.indexOf('/') >= 0) {
                out.push(makeEntry(meta || { title: '', attrs: {} }, line, group));
                meta = null;
            }
        }

        return out;
    }

    function M3USource() {
        var self = this;
        var cache = { url: '', time: 0, list: [] };

        self.kind = 'm3u';
        self.title = 'M3U';
        self.hls = false;

        self.ready = function () {
            return str(P + 'm3u') ? '' : 'вкажи посилання на M3U-плейлист';
        };

        self.reset = function () { cache = { url: '', time: 0, list: [] }; };

        function load(ok, fail) {
            var url = str(P + 'm3u');
            if (cache.url === url && cache.list.length && Date.now() - cache.time < 10 * 60 * 1000) return ok(cache.list);
            request({ url: url, json: false, timeout: 30000, retries: 1 }, function (text) {
                var list = parseM3U(text);
                if (!list.length) return fail({ message: 'Плейлист порожній або має неправильний формат' });
                cache = { url: url, time: Date.now(), list: list };
                ok(list);
            }, fail);
        }

        self.search = function (info, ok, fail) {
            load(function (list) {
                var groups = {};
                var cands = [];
                list.forEach(function (e) {
                    var tv = e.season !== null && e.season !== undefined;
                    var key = norm(e.base) + '|' + (tv ? 'tv' : 'movie|' + (e.year || ''));
                    var c = groups[key];
                    if (!c) {
                        c = groups[key] = {
                            id: key,
                            name: e.base,
                            original: e.names[1] || '',
                            names: e.names,
                            year: e.year,
                            tmdb: e.tmdb,
                            imdb: e.imdb,
                            type: tv ? 'tv' : 'movie',
                            entries: []
                        };
                        cands.push(c);
                    }
                    if (!c.tmdb && e.tmdb) c.tmdb = e.tmdb;
                    if (!c.imdb && e.imdb) c.imdb = e.imdb;
                    if (!c.original && e.names[1]) c.original = e.names[1];
                    c.entries.push(e);
                });
                ok(cands);
            }, fail);
        };

        function entryVersion(e) {
            var label = e.voice || e.title;
            if (e.group && label.indexOf(e.group) < 0) label += ' · ' + e.group;
            return {
                label: label,
                height: 0,
                hls: false,
                audio: [],
                subs: [],
                url: function () { return e.url; }
            };
        }

        self.movie = function (cand, ok) {
            ok({ title: cand.name, versions: cand.entries.map(entryVersion) });
        };

        self.seasons = function (cand, ok) {
            var nums = [];
            cand.entries.forEach(function (e) { if (nums.indexOf(e.season) < 0) nums.push(e.season); });
            nums.sort(function (a, b) { return a - b; });
            ok(nums.map(function (n) { return { id: n, number: n, title: 'Сезон ' + n }; }));
        };

        self.episodes = function (cand, season, ok) {
            var byEp = {};
            var eps = [];
            cand.entries.forEach(function (e) {
                if (e.season !== season.number) return;
                var ep = byEp[e.episode];
                if (!ep) {
                    ep = byEp[e.episode] = { season: e.season, episode: e.episode, title: '', playable: { versions: [] } };
                    eps.push(ep);
                }
                ep.playable.versions.push(entryVersion(e));
            });
            ok(eps);
        };

        self.check = function (ok, fail) {
            self.reset();
            load(function (list) { ok('Плейлист завантажено: ' + list.length + ' записів'); }, fail);
        };

        self.stopTranscode = function () { };
    }

    /* ------------------------------------------------------------------ */
    /*  Пошук фільму з картки Lampa у медіатеці                           */
    /* ------------------------------------------------------------------ */

    var sources = {};

    function sourceKind() {
        var k = field(P + 'source', 'jellyfin');
        return k === 'emby' || k === 'plex' || k === 'm3u' ? k : 'jellyfin';
    }

    function getSource() {
        var kind = sourceKind();
        if (!sources[kind]) {
            if (kind === 'plex') sources[kind] = new PlexSource();
            else if (kind === 'm3u') sources[kind] = new M3USource();
            else sources[kind] = new EmbySource(kind);
        }
        return sources[kind];
    }

    function cardInfo(movie) {
        var tv = !!(movie.original_name || movie.number_of_seasons || movie.first_air_date || (movie.name && !movie.title));
        var date = movie.release_date || movie.first_air_date || '';
        var src = movie.source || 'tmdb';
        return {
            tv: tv,
            names: uniq([movie.title, movie.name, movie.original_title, movie.original_name]),
            year: parseInt(String(date).slice(0, 4), 10) || 0,
            tmdb: src === 'tmdb' || src === 'cub' ? movie.id : null,
            imdb: movie.imdb_id || ''
        };
    }

    function searchTerms(info) {
        var out = [];
        info.names.forEach(function (n) {
            n = String(n).trim();
            if (n && out.indexOf(n) < 0) out.push(n);
            var cut = n.split(/\s*[:(]\s*|\s+[\-–—]\s+/)[0].trim();
            if (cut.length >= 3 && cut !== n && out.indexOf(cut) < 0) out.push(cut);
        });
        return out.slice(0, 4);
    }

    function titleScore(c, info) {
        var names = uniq(c.names || [c.name, c.original]).map(norm).filter(Boolean);
        var want = info.names.map(norm).filter(Boolean);
        var s = 0;
        names.forEach(function (n) {
            want.forEach(function (w) {
                if (n === w) s = Math.max(s, 60);
                else if (Math.min(n.length, w.length) >= 4 && (n.indexOf(w) === 0 || w.indexOf(n) === 0)) s = Math.max(s, 30);
            });
        });
        return s;
    }

    function score(c, info) {
        var sameType = (c.type === 'tv') === info.tv;
        if (info.tmdb && c.tmdb && String(c.tmdb) === String(info.tmdb) && sameType) return 1000;
        if (info.imdb && c.imdb && String(c.imdb).toLowerCase() === String(info.imdb).toLowerCase()) return 1000;

        var s = titleScore(c, info);
        if (!s) return 0;

        if (info.year && c.year) {
            var d = Math.abs(info.year - c.year);
            s += d === 0 ? 30 : d === 1 ? 15 : -40;
        }
        if (!sameType) s -= 25;

        return Math.max(s, 0);
    }

    function candTitle(c) {
        return escapeHtml(c.name + (c.year ? ' (' + c.year + ')' : ''));
    }

    function pickCandidate(info, cands, back, cb) {
        var scored = cands.map(function (c) { return { c: c, s: score(c, info) }; })
            .filter(function (x) { return x.s > 0; })
            .sort(function (a, b) { return b.s - a.s; });

        if (!scored.length) {
            hideLoading();
            noty('«' + (info.names[0] || '') + '» немає у твоїй медіатеці');
            return;
        }

        var top = scored[0];
        var second = scored[1];

        if (top.s >= 1000 && (!second || second.s < 1000)) return cb(top.c);
        if (top.s >= 90 && (!second || second.s < top.s)) return cb(top.c);
        if (scored.length === 1 && top.s >= 60) return cb(top.c);

        hideLoading();

        Lampa.Select.show({
            title: 'Що саме відкрити?',
            items: scored.slice(0, 30).map(function (x) {
                var sub = [];
                if (x.c.original && x.c.original !== x.c.name) sub.push(x.c.original);
                sub.push(x.c.type === 'tv' ? 'Серіал' : 'Фільм');
                return { title: candTitle(x.c), subtitle: escapeHtml(sub.join(' · ')), cand: x.c };
            }),
            onSelect: function (a) { cb(a.cand); },
            onBack: back
        });
    }

    /* ------------------------------------------------------------------ */
    /*  Озвучка: запам'ятовуємо вибір для кожного фільму/серіалу          */
    /* ------------------------------------------------------------------ */

    function voiceKey(movie) {
        return String(movie.id || '') + ':' + (movie.original_title || movie.original_name || movie.title || movie.name || '');
    }

    function loadVoice(movie) {
        var all = Lampa.Storage.get(P + 'voices', {});
        return (all && all[voiceKey(movie)]) || null;
    }

    function saveVoice(movie, a) {
        var all = Lampa.Storage.get(P + 'voices', {}) || {};
        var keys = Object.keys(all);
        if (keys.length > 300) delete all[keys[0]];
        all[voiceKey(movie)] = { lang: a.lang, title: a.title, label: a.label };
        Lampa.Storage.set(P + 'voices', all);
    }

    function matchAudio(list, pref) {
        if (!list.length) return null;
        if (pref) {
            var m = first(list, function (a) { return a.label === pref.label; }) ||
                (pref.title ? first(list, function (a) { return a.title === pref.title && a.lang === pref.lang; }) : null) ||
                (pref.title ? first(list, function (a) { return a.title === pref.title; }) : null) ||
                (pref.lang ? first(list, function (a) { return a.lang === pref.lang; }) : null);
            if (m) return m;
        }
        return first(list, function (a) { return a.isDefault; }) || list[0];
    }

    function pickVersion(playable, choice) {
        var vs = playable.versions || [];
        if (!vs.length) return null;
        return first(vs, function (v) { return v.label === choice.version.label; }) || vs[choice.vIndex] || vs[0];
    }

    function choosePlayable(playable, movie, back, done) {
        var versions = playable.versions || [];

        if (!versions.length) {
            noty('На сервері немає файлу для відтворення', true);
            return back();
        }

        function chooseAudio(v, vi, backFromAudio) {
            if (v.audio.length <= 1) return done({ version: v, vIndex: vi, audio: v.audio[0] || null });

            var saved = loadVoice(movie);
            var pref = saved ? matchAudio(v.audio, saved) :
                first(v.audio, function (a) { return a.lang === 'ukr' || a.lang === 'uk'; }) || matchAudio(v.audio, null);

            Lampa.Select.show({
                title: 'Озвучка',
                items: v.audio.map(function (a) {
                    return {
                        title: escapeHtml(a.label),
                        subtitle: a.isDefault ? 'у файлі за замовчуванням' : '',
                        selected: a === pref,
                        audio: a
                    };
                }),
                onSelect: function (item) {
                    saveVoice(movie, item.audio);
                    done({ version: v, vIndex: vi, audio: item.audio });
                },
                onBack: backFromAudio
            });
        }

        function chooseVersion() {
            Lampa.Select.show({
                title: 'Версія',
                items: versions.map(function (v, i) { return { title: escapeHtml(v.label), index: i }; }),
                onSelect: function (item) {
                    chooseAudio(versions[item.index], item.index, chooseVersion);
                },
                onBack: back
            });
        }

        if (versions.length > 1) chooseVersion();
        else chooseAudio(versions[0], 0, back);
    }

    /* ------------------------------------------------------------------ */
    /*  Запуск плеєра                                                     */
    /* ------------------------------------------------------------------ */

    function origTitle(movie, forEpisode) {
        if (forEpisode) return movie.original_name || movie.original_title || movie.name || movie.title || '';
        return movie.original_title || movie.original_name || movie.title || movie.name || '';
    }

    function timelineFor(movie, ep) {
        try {
            var hash = ep ?
                Lampa.Utils.hash([ep.season, ep.season > 10 ? ':' : '', ep.episode, origTitle(movie, true)].join('')) :
                Lampa.Utils.hash(origTitle(movie, false));
            var link = Lampa.Timeline.link ? (ep ? Lampa.Timeline.link(movie, ep.season, ep.episode) : Lampa.Timeline.link(movie)) : undefined;
            return Lampa.Timeline.view(hash, link);
        }
        catch (e) {
            return undefined;
        }
    }

    function episodeTitle(ep) {
        var s = 'S' + (ep.season < 10 ? '0' : '') + ep.season + 'E' + (ep.episode < 10 ? '0' : '') + ep.episode;
        return ep.title ? s + ' · ' + ep.title : s;
    }

    function playTitle(movie, ep) {
        var name = movie.title || movie.name || '';
        return ep ? name + ' / ' + episodeTitle(ep) : name;
    }

    function qualityMap(v, audioKey) {
        if (!v.hls) return null;

        var map = {};
        map['Оригінал'] = { url: v.url(audioKey, 'original'), label: heightLabel(v.height) || '' };
        map['Сумісний'] = { url: v.url(audioKey, 'compat'), label: 'H.264' };

        [2160, 1080, 720, 480].forEach(function (h) {
            if (v.height && h >= v.height - 40) return;
            map['≤' + (h === 2160 ? '4K' : h + 'p')] = { url: v.url(audioKey, String(h)), label: 'легше' };
        });

        return map;
    }

    function buildData(movie, v, audioKey, mode, ep) {
        var data = {
            url: v.url(audioKey, mode),
            title: playTitle(movie, ep),
            card: movie,
            movie: movie
        };

        var tl = timelineFor(movie, ep);
        if (tl) data.timeline = tl;

        var q = qualityMap(v, audioKey);
        if (q) data.quality = q;

        if (v.subs && v.subs.length) data.subtitles = v.subs;

        if (ep) {
            data.season = ep.season;
            data.episode = ep.episode;
        }

        return data;
    }

    function buildPlaylist(movie, eps, current, currentData, choice, mode) {
        return eps.map(function (ep) {
            if (ep === current) return currentData;

            var cell = {
                title: playTitle(movie, ep),
                card: movie,
                movie: movie,
                season: ep.season,
                episode: ep.episode
            };

            var tl = timelineFor(movie, ep);
            if (tl) cell.timeline = tl;

            function fill(playable) {
                var v = pickVersion(playable, choice);
                if (!v) { cell.url = ''; return null; }
                var a = matchAudio(v.audio, choice.audio);
                var key = a ? a.key : null;
                cell.url = v.url(key, mode);
                var q = qualityMap(v, key);
                if (q) cell.quality = q;
                if (v.subs && v.subs.length) cell.subtitles = v.subs;
                return { v: v, key: key };
            }

            var defaultAudio = !choice.audio || choice.audio.isDefault;

            if (ep.playable && !(ep.playable.versions[0] && ep.playable.versions[0].prepare)) {
                fill(ep.playable);
            }
            else if (ep.directUrl && mode === 'original' && defaultAudio) {
                cell.url = ep.directUrl;
            }
            else {
                cell.url = function (call) {
                    function finish(playable) {
                        var r = fill(playable);
                        if (r && r.v.prepare) r.v.prepare(r.key, call);
                        else call();
                    }
                    if (ep.playable) finish(ep.playable);
                    else ep.load(finish, function () { cell.url = ''; call(); });
                };
            }

            return cell;
        });
    }

    function startPlayback(src, movie, choice, ep, eps) {
        var mode = field(P + 'quality', 'original');
        var v = choice.version;
        var key = choice.audio ? choice.audio.key : null;

        play_session = randomId();

        function go() {
            var data = buildData(movie, v, key, mode, ep);
            var list = ep && eps && eps.length > 1 ? buildPlaylist(movie, eps, ep, data, choice, mode) : [data];

            if (list.length > 1) data.playlist = list;

            try { if (movie.id) Lampa.Favorite.add('history', movie, 100); } catch (e) { /* ignore */ }

            current_source = src;
            Lampa.Player.play(data);
            Lampa.Player.playlist(list);
        }

        if (v.prepare) v.prepare(key, go);
        else go();
    }

    /* ------------------------------------------------------------------ */
    /*  Головний сценарій: кнопка на картці → пошук → вибір → плеєр       */
    /* ------------------------------------------------------------------ */

    var current_source = null;

    function failWith(err) {
        hideLoading();
        noty(NAME + ': ' + ((err && err.message) || 'щось пішло не так'), true);
        Lampa.Controller.toggle('content');
    }

    function openMovie(src, movie, cand, job, back) {
        showLoading(job, 'Відкриваю…');
        src.movie(cand, guard(job, function (playable) {
            hideLoading();
            choosePlayable(playable, movie, back, function (choice) {
                startPlayback(src, movie, choice);
            });
        }), guard(job, failWith));
    }

    function progressLabel(movie, ep) {
        var t = timelineFor(movie, ep);
        if (!t || !t.percent) return '';
        return t.percent >= 90 ? '✓ переглянуто' : 'переглянуто ' + t.percent + '%';
    }

    function openSeries(src, movie, cand, job, back, context) {
        var seasons = [];

        function showSeasons() {
            Lampa.Select.show({
                title: escapeHtml(cand.name),
                items: seasons.map(function (s) {
                    return { title: s.number ? 'Сезон ' + s.number : escapeHtml(s.title || 'Спецвипуски'), season: s };
                }),
                onSelect: function (a) { openSeason(a.season); },
                onBack: back
            });
        }

        function openSeason(season) {
            var backToSeasons = seasons.length > 1 ? showSeasons : back;

            showLoading(job, 'Завантажую серії…');
            src.episodes(cand, season, guard(job, function (eps) {
                hideLoading();

                eps = eps.filter(function (e) { return e.episode !== null && e.episode !== undefined; });
                eps.sort(function (a, b) { return a.episode - b.episode; });

                if (!eps.length) {
                    noty('У цьому сезоні немає серій');
                    return backToSeasons();
                }

                var lastWatched = -1;
                eps.forEach(function (ep, i) {
                    var t = timelineFor(movie, ep);
                    if (t && t.percent) lastWatched = i;
                });

                function showEpisodes() {
                    Lampa.Select.show({
                        title: season.number ? 'Сезон ' + season.number : escapeHtml(season.title || ''),
                        items: eps.map(function (ep, i) {
                            return {
                                title: ep.episode + '. ' + escapeHtml(ep.title || ('Серія ' + ep.episode)),
                                subtitle: progressLabel(movie, ep),
                                selected: i === lastWatched,
                                ep: ep
                            };
                        }),
                        onSelect: function (a) { playEpisode(a.ep, eps, showEpisodes); },
                        onBack: backToSeasons
                    });
                }

                showEpisodes();
            }), guard(job, failWith));
        }

        function playEpisode(ep, eps, backToEpisodes) {
            function withPlayable(playable) {
                hideLoading();
                choosePlayable(playable, movie, backToEpisodes, function (choice) {
                    startPlayback(src, movie, choice, ep, eps);
                });
            }

            if (ep.playable) return withPlayable(ep.playable);

            showLoading(job, 'Відкриваю серію…');
            ep.load(guard(job, withPlayable), guard(job, failWith));
        }

        showLoading(job, 'Завантажую сезони…');
        src.seasons(cand, guard(job, function (list) {
            hideLoading();

            seasons = list.slice().sort(function (a, b) {
                if (!a.number) return 1;
                if (!b.number) return -1;
                return a.number - b.number;
            });

            if (!seasons.length) {
                noty('Сезонів не знайдено');
                return back();
            }

            var want = context && context.season ? first(seasons, function (s) { return s.number === context.season; }) : null;

            if (want) openSeason(want);
            else if (seasons.length === 1) openSeason(seasons[0]);
            else showSeasons();
        }), guard(job, failWith));
    }

    function watch(movie, context) {
        if (!movie) return;

        var src = getSource();
        var problem = src.ready();

        if (problem) {
            noty(NAME + ': ' + problem + '. Налаштування → ' + NAME, true);
            return;
        }

        var back = function () {
            if (context && typeof context.onBack === 'function') context.onBack();
            else Lampa.Controller.toggle('content');
        };

        var info = cardInfo(movie);
        var job = newJob();

        showLoading(job, 'Шукаю в медіатеці…');

        src.search(info, guard(job, function (cands) {
            pickCandidate(info, cands, back, function (cand) {
                if (cand.type === 'tv') openSeries(src, movie, cand, job, back, context);
                else openMovie(src, movie, cand, job, back);
            });
        }), guard(job, failWith));
    }

    /* ------------------------------------------------------------------ */
    /*  Вхід у Plex кодом на plex.tv/link                                 */
    /* ------------------------------------------------------------------ */

    function bestPlexConnection(resources) {
        var servers = (resources || []).filter(function (r) { return String(r.provides || '').indexOf('server') >= 0; });
        if (!servers.length) return '';

        var conns = servers[0].connections || [];
        var https = window.location && window.location.protocol === 'https:';

        var local = conns.filter(function (c) { return c.local && !c.relay; });
        var pick = null;

        if (https) pick = first(local, function (c) { return c.protocol === 'https'; });
        else {
            var lc = first(local, function (c) { return c.address && c.port; });
            if (lc) return 'http://' + lc.address + ':' + lc.port;
        }

        pick = pick || local[0] || first(conns, function (c) { return !c.relay; }) || conns[0];
        return pick ? pick.uri : '';
    }

    function plexLink() {
        var base = 'https://plex.tv/api/v2';
        var common = { 'X-Plex-Product': PRODUCT, 'X-Plex-Client-Identifier': deviceId() };
        var stopped = false;
        var timer;
        var prev = Lampa.Controller.enabled().name;

        function close() {
            stopped = true;
            clearTimeout(timer);
            Lampa.Modal.close();
            Lampa.Controller.toggle(prev);
        }

        request({
            url: addQuery(base + '/pins', extend({ strong: false }, common)),
            method: 'POST',
            headers: { 'Accept': 'application/json' }
        }, function (pin) {
            if (!pin || !pin.code) return noty('Plex не видав код входу', true);

            var html = $('<div style="padding:0.5em 0 1em">' +
                '<div style="font-size:1.2em;margin-bottom:0.8em">1. Відкрий на телефоні або комп\'ютері <b>plex.tv/link</b></div>' +
                '<div style="font-size:1.2em;margin-bottom:0.8em">2. Увійди у свій акаунт і введи код:</div>' +
                '<div style="font-size:3em;font-weight:700;letter-spacing:0.25em;text-align:center;margin:0.4em 0">' + escapeHtml(pin.code) + '</div>' +
                '<div style="opacity:0.6;text-align:center">Чекаю підтвердження…</div></div>');

            Lampa.Modal.open({ title: 'Вхід у Plex', html: html, size: 'medium', onBack: close });

            var started = Date.now();

            (function poll() {
                if (stopped) return;
                request({ url: addQuery(base + '/pins/' + pin.id, common), headers: { 'Accept': 'application/json' } }, function (r) {
                    if (stopped) return;
                    if (r && r.authToken) return linked(r.authToken);
                    if (Date.now() - started > 5 * 60 * 1000) {
                        close();
                        return noty('Час на вхід вийшов, спробуй ще раз', true);
                    }
                    timer = setTimeout(poll, 2000);
                }, function () {
                    if (!stopped) timer = setTimeout(poll, 3000);
                });
            })();

            function linked(token) {
                Lampa.Storage.set(P + 'plex_token', token);
                Lampa.Storage.set(P + 'source', 'plex');

                request({
                    url: addQuery(base + '/resources', extend({ includeHttps: 1, 'X-Plex-Token': token }, common)),
                    headers: { 'Accept': 'application/json' }
                }, function (res) {
                    var uri = bestPlexConnection(res);
                    if (uri && !str(P + 'server')) Lampa.Storage.set(P + 'server', uri);
                    close();
                    noty('Plex підключено' + (uri ? ': ' + uri : '') + '. Перевідкрий налаштування, щоб побачити зміни');
                }, function () {
                    close();
                    noty('Plex підключено. Вкажи адресу сервера в налаштуваннях');
                });
            }
        }, function (e) {
            noty('Не вдалося зв\'язатися з plex.tv (' + e.message + '). Встав токен вручну', true);
        });
    }

    function checkConnection() {
        var src = getSource();
        var problem = src.ready();
        if (problem) return noty(problem, true);

        noty('Перевіряю підключення до ' + src.title + '…');
        src.check(function (text) { noty(text); }, function (e) { noty(src.title + ': ' + e.message, true); });
    }

    /* ------------------------------------------------------------------ */
    /*  Налаштування                                                      */
    /* ------------------------------------------------------------------ */

    function addParam(param, fieldInfo, onChange, onRender) {
        var data = { component: 'mediateka', param: param, field: fieldInfo };
        if (onChange) data.onChange = onChange;
        if (onRender) data.onRender = onRender;
        Lampa.SettingsApi.addParam(data);
    }

    function resetSessions() {
        for (var k in sources) if (sources[k] && sources[k].reset) sources[k].reset();
    }

    function addSettings() {
        Lampa.SettingsApi.addComponent({ component: 'mediateka', name: NAME, icon: ICON });

        addParam({
            name: P + 'source',
            type: 'select',
            values: { jellyfin: 'Jellyfin', emby: 'Emby', plex: 'Plex', m3u: 'M3U-плейлист' },
            default: 'jellyfin'
        }, { name: 'Джерело', description: 'Звідки брати фільми' }, resetSessions);

        addParam({
            name: P + 'quality',
            type: 'select',
            values: {
                original: 'Оригінал (найкраща)',
                compat: 'Сумісний режим',
                2160: 'До 4K',
                1080: 'До 1080p',
                720: 'До 720p',
                480: 'До 480p'
            },
            default: 'original'
        }, {
            name: 'Якість',
            description: 'Оригінал — файл як є, без втрат. Якщо не грає або гальмує — Сумісний чи нижча. У плеєрі можна перемкнути на льоту'
        });

        addParam({ name: P + 'title_server', type: 'title' }, { name: 'Сервер' });

        addParam({ name: P + 'server', type: 'input', values: '', placeholder: 'http://192.168.1.10:8096', default: '' }, {
            name: 'Адреса сервера',
            description: 'Jellyfin та Emby зазвичай на порту 8096, Plex — 32400'
        }, resetSessions);

        addParam({ name: P + 'title_jf', type: 'title' }, { name: 'Jellyfin / Emby' });

        addParam({ name: P + 'login', type: 'input', values: '', placeholder: 'Логін', default: '' }, {
            name: 'Логін'
        }, resetSessions);

        addParam({ name: P + 'password_set', type: 'button' }, {
            name: 'Пароль',
            description: str(P + 'password') ? 'Збережено ••••••' : 'Не задано'
        }, function () {
            var item = $('.settings-param[data-name="' + P + 'password_set"]');
            Lampa.Input.edit({ value: '', free: true, nosave: true, nomic: true, password: true, title: 'Пароль' }, function (value) {
                Lampa.Storage.set(P + 'password', value || '');
                resetSessions();
                item.find('.settings-param__descr').text(value ? 'Збережено ••••••' : 'Не задано');
            });
        });

        addParam({ name: P + 'apikey', type: 'input', values: '', placeholder: 'Необов\'язково', default: '' }, {
            name: 'API-ключ',
            description: 'Замість пароля. Jellyfin: Панель керування → API-ключі'
        }, resetSessions);

        addParam({ name: P + 'title_plex', type: 'title' }, { name: 'Plex' });

        addParam({ name: P + 'plex_login', type: 'button' }, {
            name: 'Увійти в Plex',
            description: 'Покаже код, який треба ввести на plex.tv/link'
        }, plexLink);

        addParam({ name: P + 'plex_token', type: 'input', values: '', placeholder: 'Необов\'язково', default: '' }, {
            name: 'Plex-токен',
            description: 'Можна вставити вручну замість входу кодом'
        });

        addParam({ name: P + 'title_m3u', type: 'title' }, { name: 'M3U-плейлист' });

        addParam({ name: P + 'm3u', type: 'input', values: '', placeholder: 'https://…/playlist.m3u', default: '' }, {
            name: 'Посилання на плейлист',
            description: 'Фільми шукаються за назвою та роком'
        }, resetSessions);

        addParam({ name: P + 'title_check', type: 'title' }, { name: 'Перевірка' });

        addParam({ name: P + 'check', type: 'button' }, {
            name: 'Перевірити підключення',
            description: 'Версія плагіна ' + VERSION
        }, checkConnection);
    }

    /* ------------------------------------------------------------------ */
    /*  Кнопка на картці фільму                                           */
    /* ------------------------------------------------------------------ */

    function makeButton() {
        return $('<div class="full-start__button selector view--mediateka" data-subtitle="' + escapeHtml(getSource().title) + '">' +
            ICON + '<span>Медіатека</span></div>');
    }

    function addCardButton(e) {
        if (e.type !== 'complite') return;

        try {
            var root = e.object && e.object.activity ? e.object.activity.render() : e.body;
            var movie = e.data && e.data.movie;

            if (!root || !movie || root.find('.view--mediateka').length) return;

            var btn = makeButton();

            btn.on('hover:enter', function (event, context) {
                watch(movie, context);
            });

            var torrent = root.find('.view--torrent');
            if (torrent.length) torrent.eq(0).after(btn);
            else root.find('.buttons--container, .full-start-new__buttons, .full-start__buttons').eq(0).append(btn);
        }
        catch (err) {
            log('button error', err);
        }
    }

    function addContextMenu() {
        try {
            Lampa.Manifest.plugins = {
                type: 'video',
                version: VERSION,
                name: NAME,
                description: 'Фільми з Jellyfin, Emby, Plex або M3U',
                onContextMenu: function () {
                    return { name: 'Дивитись у медіатеці', description: '' };
                },
                onContextLauch: function (card) {
                    watch(card);
                }
            };
        }
        catch (e) {
            log('manifest error', e);
        }
    }

    /* ------------------------------------------------------------------ */
    /*  Старт                                                             */
    /* ------------------------------------------------------------------ */

    function init() {
        addSettings();
        addContextMenu();

        Lampa.Listener.follow('full', addCardButton);

        // звільняємо сервер від перекодування, коли плеєр закрили
        Lampa.Player.listener.follow('destroy', function () {
            if (current_source && current_source.stopTranscode) {
                try { current_source.stopTranscode(); } catch (e) { /* ignore */ }
            }
        });

        log('ready', VERSION);
    }

    window.mediateka_plugin = {
        version: VERSION,
        watch: watch,
        parseM3U: parseM3U,
        score: score,
        cardInfo: cardInfo
    };

    if (window.appready) init();
    else {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') init();
        });
    }
})();
