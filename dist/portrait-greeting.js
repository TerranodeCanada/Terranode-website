// Use the photographed head as the trigger. Cursor position never steers
// the pose. Once a greeting starts it finishes even if the pointer moves on.
function ease(t, from, to) {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

export function greetingFor([cx, cy, rx, ry], inward) {
  let near = false, start = -Infinity;
  const duration = inward > 0 ? 1.08 : 1.16;

  function approach(x, y, time) {
    // Include the brim above the eyes, with a wider exit boundary so
    // a pointer hovering at the edge cannot repeatedly trigger the nod.
    const d = Math.hypot((x - cx) / (1.85 * rx), (y - cy + .24 * ry) / (1.65 * ry));
    if (d > 1.22) near = false;
    if (near || d > 1) return;
    near = true;
    if (time - start >= duration + .45) start = time;
  }

  function pose(time) {
    const t = (time - start) / duration;
    // A slight inward turn leads the dip. The chin comes back up more
    // slowly and the head finishes turning back after the lift.
    const turn = inward * ease(t, 0, .31) * (1 - ease(t, .51, 1));
    const dip = ease(t, .105, .43) * (1 - ease(t, .465, .945));
    return { turn, dip };
  }

  function leave() { near = false; }
  function reset() { leave(); start = -Infinity; }
  return { approach, pose, leave, reset };
}
