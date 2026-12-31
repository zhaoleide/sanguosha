export const period = 9;
export const gestureTime = 2.74;

export function blinkAt(seconds: number) {
  for (const start of [1.22, 4.63, 7.86]) {
    const offset = seconds - start;
    if (offset >= 0 && offset < .24) return Math.min(1, offset / .075, (.24 - offset) / .13);
  }
  return 0;
}

// Load the arm, lead with the wrist, then let the torso and fabric catch up.
export function poseAt(elapsed: number) {
  const pulse = (delay: number, duration: number) => {
    const progress = (elapsed - delay) / duration;
    return progress > 0 && progress < 1 ? Math.sin(Math.PI * progress) ** 2 : 0;
  };
  return {
    flourish: pulse(.22, 1.94),
    sweep: -.32 * pulse(0, .62) + pulse(.34, 1.24) - .21 * pulse(1.46, .92),
    lean: -.42 * pulse(0, .76) + pulse(.42, 1.51) - .22 * pulse(1.81, .83),
    gust: pulse(.52, 1.78) - .12 * pulse(2.04, .7),
  };
}
