import React, { useEffect, useState } from 'react';
import { OpeningScreen } from './OpeningScreen';

const URL_INTRO = `${import.meta.env.BASE_URL}intro.html`;

/** Memakai public/intro.html (intro buatan sendiri) bila ada. */
export const IntroGate: React.FC<{ onProceed: () => void }> = ({ onProceed }) => {
  const [has, setHas] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    fetch(URL_INTRO).then((r) => r.text()).then((t) => setHas(t.includes('id="c"'))).catch(() => setHas(false));
  }, []);
  if (has === null) return <div className="w-full h-full bg-black" />;
  if (!has) return <OpeningScreen onProceed={onProceed} />;
  return (
    <div className="relative w-full h-full bg-black">
      <iframe title="Intro Everreal" src={URL_INTRO} className="w-full h-full border-0" onLoad={(e) => {
        e.currentTarget.contentDocument?.querySelector('button')?.addEventListener('click', () => window.setTimeout(() => setReady(true), 5600));
      }} />
      {ready && <button onClick={onProceed} className="absolute inset-0 w-full h-full" aria-label="Lanjut" />}
    </div>
  );
};
