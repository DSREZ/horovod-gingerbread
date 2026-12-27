/** Printed night sky and two snowdrifts behind the die-cut figure. */
export function winterSky(): string {
  return `<svg class="winter-sky" viewBox="0 0 800 340" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="night-ink" x2=".3" y2="1" gradientUnits="objectBoundingBox">
        <stop stop-color="#183e46"/><stop offset=".67" stop-color="#356063"/><stop offset="1" stop-color="#547771"/>
      </linearGradient>
    </defs>
    <path d="M17 317C46 279 25 232 79 209 110 194 98 153 144 144 172 136 177 126 192 99 217 57 265 73 295 48 329 18 368 34 394 25 454-1 490 17 519 34 552 54 595 28 626 65 651 94 668 82 688 115 716 164 743 150 743 199 742 242 786 253 784 311l-20 21H38Z" fill="#0e322d" transform="translate(0 4)"/>
    <path d="M17 317C46 279 25 232 79 209 110 194 98 153 144 144 172 136 177 126 192 99 217 57 265 73 295 48 329 18 368 34 394 25 454-1 490 17 519 34 552 54 595 28 626 65 651 94 668 82 688 115 716 164 743 150 743 199 742 242 786 253 784 311l-20 21H38Z" fill="url(#night-ink)"/>
    <path d="M186 115q13-35 36-41m72-23q24-22 57-21m252 20q14 5 21 15" fill="none" stroke="#8ea79a" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>
    <path transform="translate(-28 -8) scale(.98)" d="M241 93a21 21 0 1 0 22 28c-16 4-28-12-22-28Z" fill="#e6c791"/>
    <g fill="#eef0d3"><path d="m294 83 2 7 6 1-6 3-2 7-2-7-6-2 6-2Zm287 8 2 7 6 2-6 2-2 6-2-6-5-2 5-2ZM148 162l2 5 4 2-4 1-2 5-1-5-4-1 4-2Z"/>
    <circle cx="196" cy="135" r="1.7"/><circle cx="276" cy="123" r="1.5"/><circle cx="320" cy="58" r="1.9"/><circle cx="542" cy="60" r="1.4"/><circle cx="619" cy="127" r="2"/><circle cx="653" cy="114" r="1.4"/><circle cx="701" cy="169" r="2"/><circle cx="691" cy="227" r="1.6"/></g>
    <path d="M27 309q73-58 145-80 63-21 127-15 49 4 101-15 78-28 134-10 70 23 115 20 86-4 127 65l12 47H24Z" fill="#5a8280"/>
    <path d="M30 307q79-65 164-81-44 13-81 38 65-24 120-28-89 18-124 47l-7 10Z" fill="#91a99c"/>
    <path d="M507 190q50-6 91 9t68 9q26 0 44 13-39-9-67-3-61 2-99-17Z" fill="#aec1b0"/>
  </svg>`
}

export function snowyFootlights(): string {
  return `<svg class="snow-apron" viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M15 80q31-25 69-28 62-7 109-26 30-13 76-13 54 0 102 10 77 18 146 8 57-10 106-7 59 2 92 17 22 11 48 10l25 26-8 13-128-2-211 3-162-6-181 4Z" fill="#71918a"/>
    <path d="M15 77q26-22 69-28 61-6 111-26 35-13 77-13 61 4 98 11 86 18 144 8 63-10 109-8 57 3 89 16 27 13 51 12l17 18q-53-8-92-1-72 12-160 6-138-11-214-1-58 10-139 5-96-6-160 8Z" fill="#c6cdb4"/>
    <path d="M37 65q29-14 65-18 56-6 99-24 34-11 65-10-54 8-74 21 18-3 28-2-70 20-132 20Z" fill="#eee4c4"/>
    <path d="M532 32q48-12 88-9 41 1 68 11-48-7-82-2l13-4q-46 1-87 9Z" fill="#e7ddbf"/>
    <g fill="#68877f"><ellipse cx="552" cy="62" rx="10" ry="2.4" transform="rotate(9 552 62)"/><ellipse cx="526" cy="57" rx="8" ry="2.3" transform="rotate(-12 526 57)"/><ellipse cx="505" cy="61" rx="9" ry="2.2" transform="rotate(10 505 61)"/></g>
  </svg>`
}
