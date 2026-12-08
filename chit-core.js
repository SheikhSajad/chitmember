/* IBN Chit — shared client core: API, live channel, WebRTC organiser audio, draw timing.
   Used by chit.sbnapps.com (organiser) and chitmember.sbnapps.com (members). */
window.Chit = (() => {
  const URL_ = 'https://ryolwbifazhxyzmkuala.supabase.co';
  const KEY = 'sb_publishable_dYiIysUcn5QKGcUvkn597g_s4t7GAgo';
  const SPIN_MS = 3500;                          // spin animation length, same on every phone
  const sb = supabase.createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

  /* ---------- API ---------- */
  async function rpc(fn, args) {
    let r; try { r = await fetch(URL_ + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }); }
    catch (e) { throw new Error('OFFLINE'); }
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
    if (!r.ok) throw new Error((j && j.message) || 'SERVER_ERROR');
    return j;
  }
  async function fn(action, body) {
    let r; try { r = await fetch(URL_ + '/functions/v1/chit', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...body }) }); }
    catch (e) { throw new Error('OFFLINE'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'SERVER_ERROR');
    return j;
  }
  const audioUrl = p => URL_ + '/storage/v1/object/public/chit-audio/' + encodeURIComponent(p).replace(/%2F/g, '/');

  /* ---------- clock: everyone animates against server time ---------- */
  let offset = 0;
  const syncTime = (serverNow, sentAt, gotAt) => { const mid = (sentAt + gotAt) / 2; offset = new Date(serverNow).getTime() - mid; };
  const now = () => Date.now() + offset;

  /* Which winners are revealed right now, and is a spin running? */
  function liveView(live, t = now()) {
    const w = (live && live.winners) || [];
    if (!live || !live.spin_at || !w.length) return { revealed: w, spinning: false, left: 0 };
    const end = new Date(live.spin_at).getTime() + SPIN_MS;
    return t < end ? { revealed: w.slice(0, -1), spinning: true, left: end - t } : { revealed: w, spinning: false, left: 0 };
  }

  /* ---------- realtime channel ---------- */
  function channel(name, { onPoke, onSignal, onPresence, presenceKey, presenceData } = {}) {
    const ch = sb.channel('chit-live-' + name, { config: { broadcast: { self: false }, presence: { key: presenceKey || ('p' + Math.random().toString(36).slice(2)) } } });
    ch.on('broadcast', { event: 'poke' }, () => onPoke && onPoke());
    ch.on('broadcast', { event: 'sig' }, ({ payload }) => onSignal && onSignal(payload));
    if (onPresence) ch.on('presence', { event: 'sync' }, () => onPresence(ch.presenceState()));
    let ready = false;
    ch.subscribe(async st => { if (st === 'SUBSCRIBED') { ready = true; if (presenceData) { try { await ch.track(presenceData); } catch (e) { } } onPoke && onPoke(); } });
    return {
      send: (event, payload) => ready && ch.send({ type: 'broadcast', event, payload }),
      poke: () => ready && ch.send({ type: 'broadcast', event: 'poke', payload: {} }),
      close: () => { try { sb.removeChannel(ch); } catch (e) { } },
      get ready() { return ready; }
    };
  }

  /* ---------- live audio (WebRTC, organiser → each member) ---------- */
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };

  function Broadcaster(chan, stream) {
    const peers = new Map();
    async function offerTo(peer) {
      if (peers.has(peer)) { try { peers.get(peer).close(); } catch (e) { } }
      const pc = new RTCPeerConnection(ICE); peers.set(peer, pc);
      stream.getAudioTracks().forEach(t => pc.addTrack(t, stream));
      pc.onicecandidate = e => e.candidate && chan.send('sig', { t: 'ice', to: peer, c: e.candidate.toJSON() });
      pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) { peers.delete(peer); try { pc.close(); } catch (e) { } } };
      const o = await pc.createOffer(); await pc.setLocalDescription(o);
      chan.send('sig', { t: 'offer', to: peer, sdp: pc.localDescription.toJSON() });
    }
    return {
      handle: async s => {
        try {
          if (s.t === 'hello') await offerTo(s.peer);
          else if (s.t === 'answer' && peers.has(s.from)) await peers.get(s.from).setRemoteDescription(s.sdp);
          else if (s.t === 'ice-m' && peers.has(s.from)) await peers.get(s.from).addIceCandidate(s.c);
        } catch (e) { console.warn('rtc', e); }
      },
      announce: () => chan.send('sig', { t: 'org-on' }),
      listeners: () => [...peers.values()].filter(p => p.connectionState === 'connected').length,
      close: () => { chan.send('sig', { t: 'org-off' }); peers.forEach(p => { try { p.close(); } catch (e) { } }); peers.clear(); }
    };
  }

  function Listener(chan, audioEl, onState) {
    const peer = 'm' + Math.random().toString(36).slice(2, 10);
    let pc = null, on = false;
    const set = s => onState && onState(s);
    const hello = () => on && chan.send('sig', { t: 'hello', peer });
    return {
      start: () => { on = true; set('connecting'); try { audioEl.play().catch(() => { }); } catch (e) { } hello(); },
      stop: () => { on = false; if (pc) { try { pc.close(); } catch (e) { } pc = null; } audioEl.srcObject = null; set('off'); },
      hello,
      handle: async s => {
        if (!on) return;
        try {
          if (s.t === 'org-on') hello();
          else if (s.t === 'org-off') { if (pc) { try { pc.close(); } catch (e) { } pc = null; } set('waiting'); }
          else if (s.t === 'offer' && s.to === peer) {
            if (pc) { try { pc.close(); } catch (e) { } }
            pc = new RTCPeerConnection(ICE);
            pc.ontrack = e => { audioEl.srcObject = e.streams[0]; audioEl.play().catch(() => set('tap')); set('live'); };
            pc.onicecandidate = e => e.candidate && chan.send('sig', { t: 'ice-m', from: peer, c: e.candidate.toJSON() });
            pc.onconnectionstatechange = () => { if (pc && pc.connectionState === 'failed') set('failed'); };
            await pc.setRemoteDescription(s.sdp);
            const a = await pc.createAnswer(); await pc.setLocalDescription(a);
            chan.send('sig', { t: 'answer', from: peer, sdp: pc.localDescription.toJSON() });
          } else if (s.t === 'ice' && s.to === peer && pc) await pc.addIceCandidate(s.c);
        } catch (e) { console.warn('rtc', e); set('failed'); }
      }
    };
  }

  /* ---------- drum renderer shared by live view and replay ---------- */
  function spinNames(el, pool, ms) {
    if (!el || !pool.length) return () => { };
    let i = Math.floor(Math.random() * pool.length), alive = true;
    const step = () => { if (!alive) return; el.textContent = pool[i++ % pool.length]; setTimeout(step, 70); };
    step(); const stop = () => { alive = false; }; if (ms) setTimeout(stop, ms); return stop;
  }

  /* ---------- replay: rebuild the draw from its timeline (+ organiser audio) ---------- */
  function replayState(draw, tMs) {
    const ev = (draw.timeline && draw.timeline.events) || [];
    const spins = ev.filter(e => e.e === 'spin' && e.t <= tMs);
    const last = spins[spins.length - 1];
    const spinning = !!last && tMs < last.t + SPIN_MS;
    const revealedIds = spins.filter(e => tMs >= e.t + SPIN_MS).map(e => e.w);
    return { spinning, revealed: (draw.winners || []).filter(w => revealedIds.includes(w.id)), end: Math.max(0, ...ev.map(e => e.t + (e.e === 'spin' ? SPIN_MS : 0))) + 1500 };
  }

  const ERR = {
    OFFLINE: 'No internet connection — please try again.', SESSION_EXPIRED: 'Your session ended — please log in again.', BAD_PIN: 'Wrong PIN.', NOT_REGISTERED: 'This number is not registered with IBN Chit Fund.',
    LOCKED: 'Too many wrong PINs — try again in 15 minutes.', BAD_LOGIN: 'Wrong email or password.', PHONE_EXISTS: 'Another member already has this phone number.', BAD_PHONE: 'Enter a 10-digit mobile number.',
    BAD_PIN_FORMAT: 'PIN must be 4 to 6 digits.', NAME_REQUIRED: 'Enter a name.', IS_WINNER: 'This member has already won — they can\'t be removed.', DRAWS_STARTED: 'Draws have started — edit members one by one instead.',
    PLAN_LOCKED: 'Draws have started — draw dates, winners per draw and first month are locked.', NOT_OPEN: 'Open the draw room first.', ALL_WINNERS_DRAWN: 'All winners for this draw are already drawn.',
    STILL_SPINNING: 'Wait for the wheel to stop.', NO_ELIGIBLE: 'No members left in the pot.', HAS_WINNERS: 'Winners are already drawn — publish the result instead.', NEED_WINNERS: 'Draw all winners first.',
    ALL_DONE: 'All draws are complete.', WEAK_PASSWORD: 'New password must be at least 8 characters.', OLD_QR: 'This is an old Aadhaar QR without UIDAI\'s signature. Download a fresh e-Aadhaar or use the Aadhaar app.',
    NOT_AADHAAR: 'That QR isn\'t an Aadhaar Secure QR. Scan the large QR on your Aadhaar card or e-Aadhaar.', ALREADY_VERIFIED: 'Your Aadhaar is already verified.', BAD_FILE: 'That file can\'t be used — try another photo.',
    BAD_NUMBER: 'Check the Aadhaar number.', OWNER_ONLY: 'Only the owner can manage organisers.', BAD_EMAIL: 'Enter a valid email address.', EMAIL_EXISTS: 'An organiser with this email already exists.', CANT_REMOVE_OWNER: 'The owner account can\'t be removed here.', SERVER_ERROR: 'Something went wrong on our side — please try again.'
  };
  const errText = e => ERR[e && e.message] || (e && e.message) || ERR.SERVER_ERROR;

  return { rpc, fn, audioUrl, syncTime, now, liveView, channel, Broadcaster, Listener, spinNames, replayState, SPIN_MS, errText };
})();
