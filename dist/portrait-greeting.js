// Ease in and out with zero velocity and acceleration at each end.
function ease(t, from, to) {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * u * (10 + u * (6 * u - 15));
}

const rest = { turn: 0, dip: 0 };

export function greetingFor([cx, cy, rx, ry], inward) {
  let near = false, pending = null, start = -Infinity;
  const duration = inward > 0 ? 1.19 : 1.26;

  function approach(x, y, time) {
    // Include the brim, with a wider exit boundary to avoid retriggering
    // when the pointer rests near the edge.
    const d = Math.hypot((x - cx) / (1.85 * rx), (y - cy + .24 * ry) / (1.65 * ry));
    if (d > 1.22) leave();
    if (near || d > 1) return;
    near = true;
    if (time - start >= duration + .9) pending = time + .125;
  }

  function pose(time) {
    if (pending !== null && time >= pending) {
      start = pending;
      pending = null;
    }
    const t = (time - start) / duration;
    if (t <= 0 || t >= 1) return rest;
    // A small inward turn leads the chin. Ease through the low point
    // without holding the pose, then let the head rise more slowly.
    const turn = .42 * inward * ease(t, 0, .36) * (1 - ease(t, .39, 1));
    const dip = .60 * ease(t, .075, .435) * (1 - ease(t, .435, .95));
    return { turn, dip };
  }

  function leave(tap = false) {
    near = false;
    // A quick tap is deliberate. Ignore a passing cursor or cancelled touch.
    if (tap && pending !== null) start = pending;
    pending = null;
  }
  function reset() { leave(); start = -Infinity; }
  return { approach, pose, leave, reset };
}
