// Paths and pivots use the 1536 × 1024 illustration's coordinates.
const silhouette = `
M0 407 Q24 358 99 315 L37 307 Q86 269 171 298 Q151 276 74 277
Q135 257 197 303 Q229 320 281 311 Q355 326 387 290
Q426 267 470 276 Q482 243 506 218 L512 202
Q487 210 495 193 L473 181 485 170 474 169 486 155 481 139
L489 129 472 124 480 115 491 110 480 92 497 88 499 65 521 75
Q484 27 566 0 L681 0 705 11 708 0 723 13 741 42 748 54
Q788 30 868 12 L875 3 892 5 906 1 922 3
Q953 13 969 28 L1003 44 1048 72 Q1049 77 1008 62
L1022 84 Q1022 91 996 63 L1010 103 Q1004 116 980 73 L972 65
Q983 91 981 96 Q976 104 963 70 L913 49 875 58 787 88
Q821 102 826 170 L813 158 802 191
Q817 222 794 273 Q796 305 771 297 L780 315
Q896 362 917 365 C1009 384 1040 435 1015 498
Q1017 516 1024 556 Q1032 595 1004 656 Q993 694 981 750
L1044 771 Q1131 780 1230 776 C1402 766 1451 722 1536 704 L1536 1024 H0
V588 Q105 527 198 554 C291 402 414 502 495 534
Q565 501 605 498 L674 433 697 379
Q563 485 431 479 Q333 437 277 448 Q125 475 77 462 Q26 456 0 428 Z`;

const strands = [
  'M0 374 Q16 289 140 294 C170 301 203 360 378 373 Q260 411 178 352 Q24 282 0 374',
  'M147 291 C110 145 272 135 442 277 C311 188 160 168 166 276 C193 323 291 298 338 318 L197 378 Z',
  'M180 304 Q119 164 281 183 C165 181 149 253 180 304',
  'M229 308 Q200 172 368 223 Q268 197 261 309 L323 336 Z',
  'M323 207 Q392 208 464 291 Q332 189 268 279 L254 309 Q228 242 323 207',
  'M410 275 L431 219 428 262 444 280 Z',
  'M511 200 Q429 216 473 276 L527 238 Z',
  'M487 105 Q446 103 458 67 Q465 52 492 61 Q444 54 472 98 Z',
  'M510 84 Q476 35 475 96 L512 131 Z',
  'M485 94 Q438 96 439 140 Q433 121 485 115 Z',
  'M501 143 Q463 141 458 172 L501 169 Z',
  'M740 98 Q865 119 790 259 Q888 134 756 98',
  'M685 379 L711 358 701 402 669 438 644 453 Z',
  'M708 354 Q684 408 667 439 L633 456 680 367 Z',
  'M702 369 L671 435 650 443 Q653 428 688 386 Z',
  'M590 436 Q405 521 286 455 Q436 535 584 449',
  'M72 427 Q142 510 294 442 Q171 517 72 427',
  'M684 378 Q621 476 571 492 Q650 459 661 438 Z',
  'M242 417 C104 481 108 298 234 302 Q38 284 9 400 Q39 336 147 341 Q72 495 242 417',
];

export function dancerTexture(art: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fill(new Path2D(silhouette));
  for (const path of strands) ctx.fill(new Path2D(path));
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill(new Path2D(`M386 628 Q424 615 454 608 L514 597 Q605 587 633 565 L742 477
    Q804 528 843 587 L859 591 826 647 775 685 746 688 712 719 649 752 643 785
    Q606 796 510 761 C448 731 427 673 375 628 Z`));
  ctx.fill(new Path2D('M299 700 Q341 742 496 755 Q442 749 401 812 Q350 825 330 883 Q303 807 299 700 Z'));
  ctx.fill(new Path2D('M15 417 Q29 354 75 346 Q28 432 118 469 L42 452 Z'));
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(art, 0, 0, canvas.width, canvas.height);
  // Thin flyaways bridging the denser locks.
  ctx.globalCompositeOperation = 'destination-over';
  for (let i = 0; i < 11; i++) {
    ctx.lineWidth = i % 3 === 0 ? .7 : 1.3;
    ctx.strokeStyle = i % 3 === 0 ? '#ffc68eab' : '#271218ce';
    ctx.beginPath();
    ctx.moveTo(556, 213 + 70 * Math.sin(i * 3));
    ctx.bezierCurveTo(413, 394 - i * 12, 214, 28 + i * 22, 36 + i * 10, 304 + 31 * Math.cos(i));
    ctx.stroke();
  }
  return canvas;
}

// Draw both eyelids at the same phase. Lash tips follow the margin of the
// lid, so the eyes close without squeezing or scaling the whole face.
export function eyelids(phase: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 224;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(4, 4);
  function lid(x: number, y: number, width: number, angle: number, far: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(width / 46, far ? .87 : 1);
    const shade = ctx.createLinearGradient(0, -13, 0, 7);
    shade.addColorStop(0, 'rgba(181,83,72,0)');
    shade.addColorStop(.44, far ? '#ad5848' : '#bc655a');
    shade.addColorStop(.85, '#de8778');
    shade.addColorStop(1, '#aa5149');
    const arch = -10 + phase * 22;
    ctx.beginPath();
    ctx.moveTo(9, -13);
    ctx.lineTo(33, -13);
    ctx.lineTo(47, 1);
    ctx.bezierCurveTo(37, arch, 15, arch, -2, 0);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4, -1);
    ctx.bezierCurveTo(14, arch + 2, 33, arch + 2, 47, 1);
    ctx.bezierCurveTo(31, arch - 2, 14, arch - 2, -4, -1);
    ctx.fillStyle = '#361014';
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const k = .08 + i * .042;
      const at = far ? 1 - k : k;
      const tx = 46 * at, ty = 3 * at * (1 - at) * arch;
      ctx.beginPath();
      ctx.moveTo(tx + 1, ty);
      ctx.quadraticCurveTo(tx, ty + 2, tx + (far ? 5 : -5), ty + 5 * phase - 2);
      ctx.lineTo(tx - 1, ty);
      ctx.fill();
    }
    ctx.restore();
  }
  lid(9, 35, 45, -.126, false);
  lid(85, 18, 25, -.825, true);
  return canvas;
}
