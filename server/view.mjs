// Build one player's legal view of a live Match. The browser has always treated
// players[0] as "me", so every view rotates seats until the viewer is at 0.
// Hidden cards never carry a real card id, blood flag or reversible key.
import {def} from './engine.mjs';

const realKey = card => card.key;
const fakeKey = (viewerSeat, bucket, slot) => -1_000_000 - viewerSeat * 10_000 - bucket * 1_000 - slot;

function hiddenCard(key, owner) {
  return {key, owner, blood: false, up: false, known: false};
}

function visibleCard(card, toView) {
  return {
    key: realKey(card),
    id: card.id,
    owner: typeof card.owner === 'number' ? toView(card.owner) : card.owner,
    blood: !!card.blood,
    up: !!card.up,
    known: !!card.known,
  };
}

/** True when the card's face is allowed to reach this viewer. */
function faceKnown(card, {viewerSeat, fieldSeat}) {
  return fieldSeat === viewerSeat || !!card.up || !!card.known;
}

function publicOptionCard(card, toView) {
  return {
    key: card.key,
    id: card.id,
    owner: typeof card.owner === 'number' ? toView(card.owner) : card.owner,
    blood: !!card.blood,
    up: !!card.up,
    known: !!card.known,
  };
}

function sanitizeRequest(req, viewerSeat, toView) {
  if (!req) return null;
  if (req.seat !== viewerSeat) {
    // Waiting players need enough information to render the correct screen,
    // but never the active player's legal choices, labels or hidden cards.
    return {kind: req.kind, seat: toView(req.seat), text: '', options: [], min: 0, max: 0};
  }
  const out = {...req, seat: 0};
  out.options = req.options.map(option => {
    const copy = {...option};
    if ('seat' in copy) copy.seat = toView(copy.seat);
    if (copy.card) copy.card = publicOptionCard(copy.card, toView);
    return copy;
  });
  if (Array.isArray(req.groups)) {
    out.groups = req.groups.map(group => ({
      ...group,
      center: group.center ? publicOptionCard(group.center, toView) : group.center,
    }));
  }
  if(req.rescue)out.rescue={fatal:!!req.rescue.fatal,target:req.rescue.target?publicOptionCard(req.rescue.target,toView):null};
  return out;
}

export function projectMatch(match, viewerSeat) {
  const players = match.players;
  if (!Number.isInteger(viewerSeat) || viewerSeat < 0 || viewerSeat >= players.length)
    throw Error('Invalid viewer seat');
  const n = players.length;
  const toView = seat => ((seat - viewerSeat) % n + n) % n;
  const visible = card => visibleCard(card,toView);
  const viewPlayers = Array.from({length: n}, (_, viewId) => {
    const player = players[(viewId + viewerSeat) % n];
    return {
      id: viewId,
      name: player.name,
      avatar: player.avatar,
      back: player.back || 'classic',
      ready: !!player.ready,
      dead: player.dead || '',
      bank: Number.isFinite(player.bank) ? player.bank : 300000,
      position: player.position,
      hand: [],
      deck: [],
      fields: [],
    };
  });
  const byViewId = new Map(viewPlayers.map(player => [player.id, player]));

  const visibleFieldCard = (card, fieldSeat, fieldIndex, layer, viewerSeat) => {
    // The local table has always shown the viewer's own field face-up and
    // remembers cards that were previously revealed. Keep that convention.
    if (faceKnown(card, {viewerSeat, fieldSeat})) return visible(card);
    const viewFieldSeat = toView(fieldSeat);
    return hiddenCard(
      fakeKey(viewerSeat, 1 + viewFieldSeat * 4 + fieldIndex, layer + 1),
      viewFieldSeat,
    );
  };

  players.forEach((player, seat) => {
    const viewPlayer = byViewId.get(toView(seat));
    const isViewer = seat === viewerSeat;
    viewPlayer.hand = player.hand.map((card, index) =>
      isViewer
        ? visible(card)
        : hiddenCard(fakeKey(viewerSeat, 100, viewPlayer.id * 64 + index + 1), viewPlayer.id),
    );
    viewPlayer.deck = player.deck.map((card, index) =>
      hiddenCard(fakeKey(viewerSeat, 200, viewPlayer.id * 64 + index + 1), viewPlayer.id),
    );
  });

  players.forEach((player, seat) => {
    const viewPlayer = byViewId.get(toView(seat));
    viewPlayer.fields = player.fields.map((field, fieldIndex) => {
      const viewField = {
        index: field.index,
        center: field.center
          ? visibleFieldCard(field.center, seat, fieldIndex, 0, viewerSeat)
          : null,
        mis: field.mis.map((card, layer) =>
          visibleFieldCard(card, seat, fieldIndex, layer + 1, viewerSeat),
        ),
        locked: !!field.locked,
        supportLocked: !!field.supportLocked,
        withdrawn: !!field.withdrawn,
        // A plain seat reference keeps the payload serializable; the browser
        // hydrates it back to the matching player object before rendering.
        playerId: viewPlayer.id,
      };
      return viewField;
    });
  });

  const view = {
    id: match.id,
    round: match.round || 0,
    investigationUsed: !!match.investigationUsed,
    forcedEnd: !!match.forcedEnd,
    players: viewPlayers,
    // Keep player references pointing at the same objects the UI sees.
    order: match.order.map(player => byViewId.get(toView(player.id))),
    turn: match.turn ? byViewId.get(toView(match.turn.id)) : null,
    winner: match.winner ? byViewId.get(toView(match.winner.id)) : null,
    grave: match.grave.map(visible),
    request: sanitizeRequest(match.request, viewerSeat, toView),
    // Only public engine announcements cross the wire. A placed hidden card
    // has no face in its event; private choices and command history stay here.
    events: match.events.slice(-250).map((event,index)=>({
      id:event.id ?? Math.max(0,match.events.length-250)+index+1,
      text:event.text,type:event.type,turn:event.turn,
      actor:Number.isInteger(event.actor)?toView(event.actor):null,
      cards:(event.cards || []).map(card=>publicOptionCard(card,toView)),
      ...(event.field?{field:{seat:toView(event.field.seat),index:event.field.index}}:{}),
      ...(event.count?{count:event.count}:{}),
    })),
    inv: null,
  };

  if (match.inv && match.turn?.id === viewerSeat) {
    const src = match.inv;
    view.inv = {
      field: {seat: toView(src.field.player.id), index: src.field.index},
      attack: src.attack ? visible(src.attack) : null,
      target: src.target ? visible(src.target) : null,
      q: [...(src.q || [])],
      shared: [...(src.shared || [])],
      result: src.result,
      reward: src.reward,
    };
  }
  return view;
}

export function mapSeat(viewerSeat, n, seat) {
  return ((seat - viewerSeat) % n + n) % n;
}

export const _test = {faceKnown, sanitizeRequest, fakeKey};
