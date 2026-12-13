// Small two-ink Bengaluru streetscape. Uses only local SVG paths.
export default function Street() {
  return (
    <svg
      aria-hidden="true"
      className="street"
      viewBox="0 0 310 118"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <g id="tree">
          <path
            d="M0 0q-3-33 4-64M3-64C-8-79-22-71-28-59q18-10 31-5Q-6-89 17-90 7-83 3-64q15-20 33-3-18-4-33 3 19-1 19 20Q14-60 3-64q-15 3-16 20 6-14 16-20Z"
            fill="currentColor"
          />
        </g>
        <g id="windows">
          <path d="M0 0h7v12H0zm14 0h7v12h-7zm14 0h7v12h-7z" fill="currentColor" />
        </g>
      </defs>
      <circle cx="186" cy="57" r="37" fill="#ef6327" stroke="none" />
      <path d="M83 20q6-3 11 3 2-6 10-7M114 32q4-2 7 2 2-4 7-4M55 45q4-3 9 1 1-4 6-5" />
      <g fill="var(--paper)">
        <path d="M108 115V73h18V57h36v22h12V66h38v49M134 57V44h16v13m-8-13V32m-6 4h14M181 66v-8h22v8M168 93h20v22" />
        <use href="#tree" transform="translate(258 116) rotate(7) scale(1.2)" />
        <path d="M25 116V92h42V79h42v37M20 92l23-18 28 18zM67 79v-7h46v7zM74 72V60h24v12M78 60v-4h16v4" />
        <path d="M192 116V83h48v33M187 83h58v-5h-58zM198 78V65h37v13M200 65l17-12 16 12M217 53v-8M240 89h41v27M246 89V76h25v13" />
        <path d="M102 116V94h63v22M96 94l18-15h35l20 15zM114 79l-8 15m18-15-5 15m14-15v15m10-15 5 15m0-15 10 15" />
        <use href="#windows" x="199" y="91" />
        <use href="#windows" x="115" y="101" />
        <path
          d="M32 100h10v10H32zm18 0h9v16h-9zm26-14h7v12h-7zm13 0h7v12h-7zm160 10h9v14h-9zm16 0h9v14h-9z"
          fill="currentColor"
        />
        <use href="#tree" transform="translate(65 116) rotate(-8) scale(.72)" />
        <path d="M3 116h302M8 116q0-15 12-12 5-15 16-1 12-4 14 13m220 0q2-16 13-12 5-12 12 0 7 1 7 12" />
      </g>
    </svg>
  );
}
