/** Coordinates in the cane SVG. The knitted mitten masks the first part of the shaft. */
export const caneTip = {x: -85, y: 253}
const handle = {x: 63, y: 264}

export function crookPath(x = caneTip.x, y = caneTip.y, scale = 1, tension = 0) {
  const neck = {x: x + 24 * scale, y: y - 25 * scale}
  const lengthX = neck.x - handle.x
  const lengthY = neck.y - handle.y
  const flex = Math.min(Math.hypot(lengthX, lengthY) * .08, 24) * tension
  const at = (dx: number, dy: number) => (x + dx * scale).toFixed(2) + ' ' + (y + dy * scale).toFixed(2)
  return `M${handle.x} ${handle.y} Q${handle.x + lengthX * .55} ${handle.y + lengthY * .55 + flex} ${neck.x} ${neck.y}`
    + ' C' + at(-23, -46) + ' ' + at(-43, -14) + ' ' + at(-24, 7)
    + ' Q' + at(-10, 20) + ' ' + at(0, 0)
}

export function CandyCane() {
  return <svg className="candy-crook" viewBox="0 0 547 714" aria-hidden="true">
    <defs><path id="cane-shape" d={crookPath()}/></defs>
    <g className="crook-grip" fill="none" strokeLinecap="round">
      <use href="#cane-shape" stroke="#693E36" strokeWidth="17"/>
      <use href="#cane-shape" stroke="#ffefd3" strokeWidth="13"/>
      <use href="#cane-shape" stroke="#b33b48" strokeWidth="12.1" strokeDasharray="10 22" strokeLinecap="butt"/>
      <use href="#cane-shape" transform="translate(-1.3 -2.5)" stroke="#fff9da" strokeOpacity=".65" strokeWidth="2.1"/>
    </g>
  </svg>
}
