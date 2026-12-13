"use client";
import { useState, useRef } from "react";
import {
  CirclePlay,
  ArrowRight,
  X,
  Mic,
  Camera,
  Check,
  Search,
  Clock3,
  Star,
  MapPin,
  SlidersHorizontal,
  ShieldCheck,
} from "lucide-react";
const copy = {
  ops: [
    "Quick tour",
    "Next",
    "Back",
    "Close",
    "Find a worker",
    [
      "Check the queue",
      "Start with Waiting for a worker. An unassigned job needs a new match. Select View all to see today’s requests.",
    ],
    [
      "Narrow the view",
      "Choose an area or trade, then select a job status. The weekly chart shows jobs confirmed by families.",
    ],
    [
      "Find a worker",
      "Search by name, area or trade. Select a name to see their verified work and ratings.",
    ],
  ],
  en: [
    "How it works",
    "Next",
    "Back",
    "Close",
    "Got it",
    ["Describe the problem", "Choose your area. Type a few words, record a voice note or add a photo."],
    [
      "Pick your worker",
      "Check nearby work and ratings. Choose Book, review the time and address, then confirm.",
    ],
    [
      "Check the work",
      "Follow the job here. Review the photo, pay the worker directly and leave a rating.",
    ],
  ],
  kn: [
    "ಹೇಗೆ?",
    "ಮುಂದೆ",
    "ಹಿಂದೆ",
    "ಮುಚ್ಚಿ",
    "ಸರಿ",
    ["ಸಮಸ್ಯೆ ತಿಳಿಸಿ", "ಪ್ರದೇಶ ಆರಿಸಿ. ಸಮಸ್ಯೆ ಬರೆಯಿರಿ, ಧ್ವನಿ ಸಂದೇಶ ನೀಡಿ ಅಥವಾ ಫೋಟೋ ಸೇರಿಸಿ."],
    ["ಕೆಲಸಗಾರರನ್ನು ಆರಿಸಿ", "ಹಿಂದಿನ ಕೆಲಸ ಮತ್ತು ರೇಟಿಂಗ್ ನೋಡಿ. ಬುಕ್ ಮಾಡಿ, ಸಮಯ ಮತ್ತು ವಿಳಾಸ ಪರಿಶೀಲಿಸಿ."],
    ["ಕೆಲಸ ಪರಿಶೀಲಿಸಿ", "ಕೆಲಸದ ಫೋಟೋ ನೋಡಿ. ನೇರವಾಗಿ ಪಾವತಿಸಿ ಮತ್ತು ರೇಟಿಂಗ್ ಕೊಡಿ."],
  ],
  hi: [
    "कैसे करें",
    "आगे",
    "पीछे",
    "बंद करें",
    "समझ गया",
    ["समस्या बताएँ", "इलाक़ा चुनें। समस्या लिखें, बोलें या फ़ोटो जोड़ें।"],
    ["कामगार चुनें", "पिछला काम और रेटिंग देखें। बुक करें, समय और पता जाँचें और पुष्टि करें।"],
    ["काम जाँचें", "काम की फ़ोटो देखें, सीधे कामगार को भुगतान करें और रेटिंग दें।"],
  ],
};
export default function Tour({ mode = "en" }) {
  const [i, set] = useState(0),
    ref = useRef(null);
  const [open, next, back, close, done, ...steps] = copy[mode];
  const ops = mode === "ops";
  const icons = (
    ops
      ? [
          [Clock3, Check],
          [SlidersHorizontal, MapPin],
          [Search, ShieldCheck],
        ]
      : [
          [Mic, Camera],
          [MapPin, Star],
          [ShieldCheck, Check],
        ]
  )[i];
  return (
    <>
      <button
        className="tourLaunch"
        aria-haspopup="dialog"
        onClick={() => {
          set(0);
          ref.current.showModal();
        }}
      >
        <CirclePlay size={19} />
        {open}
      </button>
      <dialog
        ref={ref}
        className="tour"
        aria-labelledby="tourTitle"
        onClick={(e) => {
          if (e.target === ref.current) ref.current.close();
        }}
      >
        <div className="tourBody">
          <div className="between">
            <span className="label">Saarthi　/　0{i + 1} / 03</span>
            <button aria-label={close} onClick={() => ref.current.close()}>
              <X size={21} />
            </button>
          </div>
          <div className="tourArt" aria-hidden="true">
            {icons.map((Icon, k) => (
              <Icon key={k} size={42} strokeWidth={1.7} />
            ))}
          </div>
          <div aria-live="polite">
            <h2 id="tourTitle">{steps[i][0]}</h2>
            <p>{steps[i][1]}</p>
          </div>
          <div className="between tourFoot">
            {i > 0 ? <button onClick={() => set(i - 1)}>{back}</button> : <span />}
            <button
              className="primary"
              onClick={() => {
                if (i < 2) return set(i + 1);
                ref.current.close();
                if (ops) document.querySelector(".rosterSearch input")?.focus();
              }}
            >
              {i === 2 ? done : next}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
