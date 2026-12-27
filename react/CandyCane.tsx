/** The brass point at (x,y) goes through the eyelet, not the centre of the bauble.
 * Draw from the hook towards the mitten so the stripes stay fixed on the hook
 * as the shaft telescopes out from the sleeve. */
export const caneTip = {x: -85, y: 253}
const handle = {x: 63, y: 264}

export function crookPath(x = caneTip.x, y = caneTip.y, scale = 1, tension = 0) {
  const neck = {x: x + 23 * scale, y: y - 32 * scale}
  const dx = handle.x - neck.x, dy = handle.y - neck.y
  const flex = Math.min(Math.hypot(dx, dy) * .115, 64) * tension
  // Trim both curves and bridge them along their tangents. The hook keeps
  // its circular bend even as the moving wrist changes the shaft angle.
  const top = { x: x - 12 * scale, y: y - 35 * scale }
  const bow = { x: neck.x + dx / 2, y: neck.y + dy / 2 - flex }
  const length = Math.hypot(bow.x - neck.x, bow.y - neck.y)
  const t = Math.min(.38, 10 * scale / Math.max(1, length))
  const blend = (a: typeof neck, b: typeof neck) => ({
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t
  })
  const shoulder = blend(neck, bow)
  const control = blend(bow, handle)
  const joint = blend(shoulder, control)
  const xy = (p: typeof neck) => p.x.toFixed(3) + ' ' + p.y.toFixed(3)
  const at = (u: number, v: number) => xy({x: x + u * scale, y: y + v * scale})
  return 'M' + at(-12, 4)
    + ' C' + at(-44, 9) + ' ' + at(-44, -35) + ' ' + xy(top)
    + ' C' + at(7, -35) + ' ' + xy(shoulder) + ' ' + xy(joint)
    + ' Q' + xy(control) + ' ' + xy(handle)
}

export function CandyCane() {
  return <svg className="candy-crook" viewBox="0 0 547 714" aria-hidden="true">
    <defs><path id="cane-shape" d={crookPath()}/></defs>
    <g className="crook-grip" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <use href="#cane-shape" transform="translate(1 4)" stroke="#612d24" strokeOpacity=".24" strokeWidth="21"/>
      <use href="#cane-shape" stroke="#43222b" strokeWidth="20"/>
      <use href="#cane-shape" stroke="#f8c892" strokeWidth="15.6"/>
      <use href="#cane-shape" transform="translate(0 -1.6)" stroke="#fff9db" strokeWidth="12"/>
      <use href="#cane-shape" stroke="#BD2038" strokeWidth="14.8" strokeDasharray="15 23" strokeLinecap="butt"/>
      <use href="#cane-shape" stroke="#DE4652" strokeWidth="14.4" strokeDasharray="3 35" strokeDashoffset="-20" strokeLinecap="butt"/>
      <use href="#cane-shape" transform="translate(-1 -4)" stroke="#fff8d8" strokeOpacity=".65" strokeWidth="2.6"/>
      <g className="crook-tip" transform={`translate(${caneTip.x} ${caneTip.y})`}>
        <path d="M-14 4Q-4 5 0 0" stroke="#43222b" strokeWidth="9"/>
        <path d="M-14 4Q-4 5 0 0" stroke="#ffce5f" strokeWidth="4.3"/>
        <path d="M-15 -4L-13 12" stroke="#593226" strokeWidth="8"/>
        <path d="M-15 -4L-13 12" stroke="#f7be4f" strokeWidth="4.6"/>
        <g className="crook-glint" opacity="0">
          <path d="M-51 -7l-12-3M-42 9l-12 8M18 0l11-6M19 11l10 4" stroke="#984c20" strokeWidth="8"/>
          <path d="M-51 -7l-12-3M-42 9l-12 8M18 0l11-6M19 11l10 4" stroke="#fff3ba" strokeWidth="5"/>
        </g>
      </g>
    </g>
  </svg>
}
