import 'crypto-lab-hidden-bit/experiments/style.css';
import './style.css';
import { boot } from './ui/app';
import { mountSplitChallenge } from './student-challenge';
import { trackExhibitStrip } from './ui/strip';

boot();

const challenge = document.getElementById('challenge-host');
if (challenge) mountSplitChallenge(challenge);
trackExhibitStrip();

const challengeHashes = new Set(['#challenge', '#student-adversary', '#attack-challenge']);
function activateChallengeHash(): void {
  const sharedProgram = location.hash.startsWith('#share=');
  if (!sharedProgram && !challengeHashes.has(location.hash)) return;
  if (!sharedProgram && location.hash !== '#challenge') history.replaceState(null, '', '#challenge');
  requestAnimationFrame(() => document.getElementById('challenge')?.scrollIntoView({ block: 'start' }));
}
window.addEventListener('hashchange', activateChallengeHash);
activateChallengeHash();
