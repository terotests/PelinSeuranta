'use strict';

// Veikkauksen Pitkäveto / Live-veto käyttää OpenBet-alustaa. Sama julkinen
// JSON-rajapinta, jota veikkaus.fi:n in-play-sivu käyttää:
//   drilldownTagIds=11  -> jalkapallo
//   liveNow=true        -> vain parhaillaan käynnissä olevat ottelut
//   includeCommentary   -> kello, jaksot ja tilanne
const LIVE_FOOTBALL_URL =
  process.env.VEIKKAUS_URL ||
  'https://content.ob.veikkaus.fi/content-service/api/v1/q/event-list' +
  '?eventSortsIncluded=MTCH&includeCommentary=true&drilldownTagIds=11&liveNow=true&lang=fi';

const EVENT_URL = (id) => `https://www.veikkaus.fi/fi/pitkaveto/in-play/event/${id}`;

async function fetchLiveFootball() {
  const res = await fetch(LIVE_FOOTBALL_URL, {
    headers: {
      Accept: 'application/json',
      Origin: 'https://www.veikkaus.fi',
      Referer: 'https://www.veikkaus.fi/',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Veikkaus vastasi HTTP ${res.status}`);
  return res.json();
}

// Kellon sekunnit annetulla hetkellä. OpenBet antaa offsetin (s) hetkellä
// lastUpdate; jos kello on käynnissä, siihen lisätään kulunut aika.
function clockSeconds(clock, now = Date.now()) {
  if (!clock || typeof clock.offset !== 'number') return null;
  let sec = clock.offset;
  if (clock.state === 'RUNNING' && clock.lastUpdate) {
    sec += Math.max(0, (now - Date.parse(clock.lastUpdate)) / 1000);
  }
  return Math.floor(sec);
}

// Jaksot eivät tule aikajärjestyksessä: nykyinen jakso on se, joka alkoi viimeksi.
function currentPeriod(periods) {
  if (!Array.isArray(periods) || periods.length === 0) return null;
  return periods.reduce((a, b) => (Date.parse(b.startTime) > Date.parse(a.startTime) ? b : a)).type;
}

function score(commentary, role) {
  const p = (commentary.participants || []).find((x) => x.roleCode === role);
  if (!p) return null;
  const f = (commentary.facts || []).find((x) => x.type === 'SCORE' && x.participantId === p.id);
  return f ? Number(f.value) : null;
}

function normalize(json) {
  const events = (json && json.data && json.data.events) || [];
  return events
    .filter((e) => e.liveNow)
    .map((e) => {
      const c = e.commentary || {};
      const team = (side) => ((e.teams || []).find((t) => t.side === side) || {}).name;
      return {
        id: e.id,
        name: e.name,
        home: team('HOME') || e.name,
        away: team('AWAY') || '',
        league: (e.type && e.type.name) || '',
        country: (e.class && e.class.name) || '',
        scoreHome: score(c, 'HOME'),
        scoreAway: score(c, 'AWAY'),
        period: currentPeriod(c.periods),
        clock: c.clock
          ? { offset: c.clock.offset, lastUpdate: c.clock.lastUpdate, state: c.clock.state }
          : null,
        url: EVENT_URL(e.id),
      };
    });
}

// Hälytysehto: toinen puoliaika ja peliaikaa kulunut yli `minute` minuuttia.
function isAlert(match, minute = 80, now = Date.now()) {
  const sec = clockSeconds(match.clock, now);
  return match.period === 'SECOND_HALF' && sec !== null && sec > minute * 60;
}

module.exports = { LIVE_FOOTBALL_URL, fetchLiveFootball, normalize, clockSeconds, currentPeriod, isAlert };
