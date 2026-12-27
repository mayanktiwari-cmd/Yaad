export function BookArt() {
  return <svg viewBox="0 0 420 310" className="book-art" aria-hidden="true" fill="none">
    <circle cx="229" cy="150" r="121" fill="#e87331" />
    <circle cx="229" cy="150" r="135" stroke="#f5ae77" strokeDasharray="2 8" />
    <path d="M45 232Q2 225 32 187T152 101M355 94Q446 97 391 155L353 183" stroke="#ffcb92" strokeWidth="2"/>
    <g transform="rotate(-9 210 175)" stroke="#15203f" strokeWidth="3" strokeLinejoin="round">
      <path d="M51 131l159 38 159-38v116l-159 36-159-36z" fill="#f69750"/>
      <path d="M55 125q80-1 155 33 75-34 155-33v114q-83 0-155 35-72-35-155-35z" fill="#ffe2b6"/>
      <path d="M65 103q72-7 145 44 73-51 145-44v122q-82 1-145 45-63-44-145-45z" fill="#fff3d9"/>
      <path d="M210 147v123q42-57 121-63V85q-80 7-121 62Z" fill="#fff9ed"/>
      <path d="M210 147v123q-42-57-121-63V85q80 7 121 62Z" fill="#fff9ed"/>
      <path d="M115 92v59l13-6 11 14v-58" fill="#ed7936"/>
      {[0, 1, 2, 3].map(i => <path key={i} d={`M232 ${159+i*15}q32-34 75-41`} stroke="#a19b91" strokeWidth="3" strokeLinecap="round"/>)}
      <path d="M110 174q45 8 74 40m-74-24q34 7 53 24" stroke="#a19b91" strokeLinecap="round"/>
    </g>
    <g stroke="#ffca83" strokeWidth="3" strokeLinecap="round">
      <path d="M72 55v36m-18-18h36M358 33v24m-12-12h24M384 216v22m-11-11h22"/>
      <path d="M178 83v12m11-24v36m11-45v52m11-37v24m11-32v36m11-23v10" stroke="#fff4df" strokeWidth="5"/>
    </g>
  </svg>;
}
