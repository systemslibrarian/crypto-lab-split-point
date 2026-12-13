import 'crypto-lab-hidden-bit/experiments/style.css';
import './style.css';
import { boot } from './ui/app';
import { readingSectionMarkup } from './reading';
import { mountSplitChallenge } from './student-challenge';

boot();

const challenge = document.getElementById('challenge-host');
if (challenge) mountSplitChallenge(challenge);
const reading = document.getElementById('lecture-reading');
if (reading) reading.innerHTML = readingSectionMarkup();

const challengeHashes = new Set(['#challenge', '#student-adversary', '#attack-challenge']);
function activateChallengeHash(): void {
  const sharedProgram = location.hash.startsWith('#share=');
  if (!sharedProgram && !challengeHashes.has(location.hash)) return;
  if (!sharedProgram && location.hash !== '#challenge') history.replaceState(null, '', '#challenge');
  requestAnimationFrame(() => document.getElementById('challenge')?.scrollIntoView({ block: 'start' }));
}
window.addEventListener('hashchange', activateChallengeHash);
activateChallengeHash();
