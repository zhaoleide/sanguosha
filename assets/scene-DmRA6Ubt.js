import{F as J,m as E,k as e2,s as Q,a as n2,p as t2,l as o2,r as s2}from"./scene-rjFmKwvp.js";import"./index-BlEzz2XR.js";import"./react-DJiRVR1m.js";const w=8,a2=[[0,-1,-5,-18,17,9,14,-6,1,13,3,.03],[.58,-2,-9,-24,37,14,16,-9,-7,17,6,.02],[1.17,-3,-10,-22,47,12,9,-7,6,17,5,.09],[1.7,0,3,-5,17,-7,4,-6,12,7,-2,.55],[2.13,1,6,1,3,-7,-1,-4,6,-3,-3,1],[2.5,2,5,-2,-7,6,-5,-11,9,-7,2,.59],[3.29,3,0,-25,-8,-10,-17,-21,-6,-13,4,.09],[3.91,4,-4,-36,2,-10,-23,-22,-10,-15,-3,.01],[4.59,2,-9,-38,14,1,-10,-19,4,-4,-5,-.23],[4.96,1,-7,-34,18,-2,-12,-20,7,2,-5,-.42],[5.5,2,2,-27,10,-13,-25,-28,-8,-10,2,-.98],[5.9,2,4,-17,9,-10,-21,-16,12,-12,4,-.53],[6.86,1,3,-4,8,1,1,-7,19,1,0,-.09],[7.29,0,0,-7,14,10,7,-5,12,6,0,.14]];function i2(n){return e2(a2,w,n)}function _(n){const[t,l,r,o,s,f,c,b,a,p,e]=i2(n),m=new J,d=m.turn(457,1295,t*.12),L=d.turn(384,574,t,t*1.8),u=L.turn(433,303,l,-t*1.1),i=L.turn(337,340,r,-r*.14),h=i.turn(243,239,o,0,-o*.22),v=h.turn(230,137,s,.35*s),g=(n%w+w)%w,x=Q(1.83,2.32,g)-Q(6.05,6.93,g),M=v.turn(267,67,6-21*x),F=v.turn(271,76,-4+21*x),y=L.turn(466,366,f,f*.25),A=y.turn(647,421,c,c*.36),C=A.turn(775,438,b,0,b*.6),k=Q(3.02,3.88,g)-Q(5.26,5.78,g),Z=C.turn(836,451,4-13*k),j=C.turn(831,458,10*k),I=d.turn(446,790,a,a*.42),B=I.turn(621,675,p);return{frames:{root:m,hip:d,spine:L,head:u,raised:i,highElbow:h,highPalm:v,highIndex:M,highThumb:F,open:y,farElbow:A,farPalm:C,farIndex:Z,farFingers:j,shin:I,slipper:B},wind:e}}function X(n,{frames:t}=_(n)){const l=(n%w+w)%w,r=t.highPalm.at(328,64);if(l<=2.04||l>=6.86)return r;const o=t.farPalm.at(893,443);if(l>=3.91&&l<=5.46)return o;const s=l<3.91,f=s?2.04:5.46,c=s?3.91:6.86,b=s?r:o,a=s?o:r,p=s?_(f).frames.highPalm.at(328,64):_(f).frames.farPalm.at(893,443),e=s?_(c).frames.farPalm.at(893,443):_(c).frames.highPalm.at(328,64),m=s?[527,55,70]:[767,51,100],d=s?[798,66,100]:[485,46,70],L=Q(f,c,l),u=1-L;return[0,1,2].map(i=>u*u*u*E(b[i],p[i],Q(f,f+.25,l))+3*u*u*L*m[i]+3*u*L*L*d[i]+L*L*L*E(a[i],e[i],Q(c-.25,c,l)))}function r2(n,t=1/0){return n-.1*Q(0,.32,t)+.48*Q(.32,1.1,t)-.38*Q(1.1,2.36,t)}const c2=`#version 300 es
  layout(location=0) in vec2 point;
  layout(location=1) in vec4 values;
  out vec4 v;
  void main() {
    gl_Position=vec4(point*vec2(1./512.,-1./768.)+vec2(-1.,1.),0.,1.);
    v=values;
  }`,l2=`#version 300 es
  precision highp float;
  in vec4 v;
  uniform float beat;
  out vec4 result;
  void main(){
    float u=v.x, x=v.y;
    float spark = pow(.5+.5*cos(6.2831853*(u-beat)),36.);
    float broad = exp(-x*x*4.);
    float core = 1.-smoothstep(.012,.045+fwidth(x)*.7,abs(x));
    float side = abs(x-.19*sin(9.*u+1.));
    float edge = 1.-smoothstep(.004,.027+fwidth(x)*.5,side);
    float power = v.z * (.23*broad + .64*core + .21*edge + spark*.45*broad);
    vec3 color = mix(vec3(1.,.56,.16),vec3(.06,.78,1.),v.w);
    result = vec4(mix(color, vec3(1.,.98,.86),core*.55)*power, 0.);
  }`,T=48,z=60;function L2([n,t,l,r],o){const s=1-o;return[0,1].map(f=>n[f]*s*s*s+3*t[f]*s*s*o+3*l[f]*s*o*o+r[f]*o*o*o)}let O;function K(n){O??(O=Array.from({length:w*z},(s,f)=>X(f/z)));const t=(n%w+w)%w*z,l=Math.floor(t),r=O[l],o=O[(l+1)%O.length];return[E(r[0],o[0],t-l),E(r[1],o[1],t-l)]}function f2({gl:n,link:t}){const l=t(c2,l2),r=n.getUniformLocation(l,"beat"),o=new Float32Array(12800),s=n.createVertexArray(),f=n.createBuffer();n.bindVertexArray(s),n.bindBuffer(n.ARRAY_BUFFER,f),n.bufferData(n.ARRAY_BUFFER,o.byteLength,n.DYNAMIC_DRAW),n.enableVertexAttribArray(0),n.enableVertexAttribArray(1),n.vertexAttribPointer(0,2,n.FLOAT,!1,24,0),n.vertexAttribPointer(1,4,n.FLOAT,!1,24,8);let c=0;function b(e,m,d,L=0,u=!1){let i=e(0),h=i;for(let v=0;v<=T;v++){const g=v/T,x=v===T?h:e((v+1)/T),M=x[0]-i[0],F=x[1]-i[1],y=u?g:Math.sin(Math.PI*g),A=m*(.4+.6*y)/(Math.hypot(M,F)||1);for(let C=v===0?-1:0;C<(v===T?3:2);C++){const k=C<=0?-1:1;o[c++]=h[0]-F*A*k,o[c++]=h[1]+M*A*k,o[c++]=g,o[c++]=k,o[c++]=d*y,o[c++]=L}i=h,h=x}}function a(e,m,d,L=0){b(u=>L2(e,u),m,d,L)}function p(e){n.useProgram(l),n.uniform1f(r,e*3/w),n.bindVertexArray(s),n.bindBuffer(n.ARRAY_BUFFER,f),n.bufferSubData(n.ARRAY_BUFFER,0,o,0,c),n.drawArrays(n.TRIANGLE_STRIP,0,c/6),c=0}return{behind(e){a([[250,131],[30,256],[329,448],[755,408]],15,.58,1),a([[403,468],[81,356],[-90,591],[312,614]],15,.64,1),a([[810,426],[1107,532],[644,702],[176,693]],20,.75),a([[561,627],[52,685],[-10,803],[120,854]],16,.86,1),a([[328,809],[82,945],[891,986],[351,1091]],18,.75,1),a([[633,1007],[6,1083],[293,1095],[468,1221]],13,.84,1),a([[389,1326],[288,1188],[764,1131],[540,1246]],13,.87),p(e)},front(e,m,d){const[L,u]=m.frames.spine.at(327,529);a([[L-20,u-94],[L-170,u+11],[L+387,u+45],[L+185,u-12]],8,.49),a([[415,928],[154,813],[484,730],[683,648]],8,.78),a([[408,854],[841,1011],[204,996],[263,1110]],15,.83),a([[290,1177],[195,998],[675,1036],[533,938]],8,.6),b(i=>K(e-.45*(1-i)),22,1+d*.4,0,!0),b(i=>K(e-.31*(1-i)),7,.7,.57,!0),p(e)},dispose(){n.deleteVertexArray(s),n.deleteBuffer(f)}}}const W=[{name:"turquoise train",bone:"hip",bounds:[328,549,798,1250],lining:.8,silk:{softness:.76,billow:1,spine:[[428,570],[441,694],[469,772],[517,853],[607,934],[634,997],[577,1043],[487,1083],[439,1139],[470,1193],[443,1228]]},path:`M414 565 C547 579 511 759 645 864 Q768 913 775 1018
      C795 1073 681 1141 607 1066 C493 1096 527 1198 443 1229
      Q498 1205 410 1155 Q373 1134 394 1084 Q412 1063 490 1039
      C538 1025 589 1024 543 963 C444 921 401 879 413 790
      Q346 715 414 565Z`},{name:"back hem",bone:"hip",bounds:[194,533,575,1068],lining:.8,silk:{softness:.53,billow:-1,spine:[[404,567],[382,683],[342,758],[297,855],[323,959],[261,1044]]},path:`M327 568 L440 535 L503 549 Q558 631 571 730 Q563 824 550 991
      C510 950 433 910 380 902 Q459 983 357 1057 Q398 979 346 945
      C373 1027 224 979 267 1055 C212 980 347 1007 266 899
      Q170 841 269 782 Q313 659 327 568Z`},{name:"side sash",bone:"hip",bounds:[74,551,438,935],silk:{softness:.79,billow:-.8,spine:[[387,588],[345,680],[293,742],[221,779],[146,775],[100,817],[145,876],[225,922]]},path:`M413 571 C387 623 382 703 322 751 C288 789 269 833 195 790
      C101 740 60 813 145 848 Q162 861 170 888 Q199 920 234 911
      Q192 954 156 895 C113 862 78 862 82 818 C87 751 165 729 226 748
      Q296 771 333 668 L362 580Z`},{name:"side veil",bone:"hip",bounds:[190,570,432,940],silk:{softness:.67,billow:.92,spine:[[385,585],[367,665],[323,760],[256,812],[225,858],[265,901],[310,930]]},path:`M410 584 L363 709 Q338 791 288 816 C253 843 232 865 276 900
      L307 934 Q291 920 265 916 C204 911 176 857 208 817 Q223 798 252 789
      C319 744 318 689 330 610 L379 574Z`},{name:"lotus brocade",bone:"hip",bounds:[438,546,1024,1121],lining:.94,silk:{softness:.75,billow:1,spine:[[468,568],[486,676],[525,760],[604,861],[690,893],[786,888],[863,902],[955,938],[975,1030],[884,1115]]},path:`M456 561 Q527 587 547 721 C592 828 669 869 760 804
      Q904 713 982 842 Q1058 905 989 969
      C1038 1034 973 1117 879 1119 Q947 1105 917 1028
      C755 1011 769 1011 713 953 Q673 918 599 950
      C480 969 458 821 473 694Z
      M680 862 C788 835 837 786 894 807 Q943 818 982 845
      C859 782 800 877 680 862Z`},{name:"embroidered sleeve",bone:"open",bounds:[503,375,1024,864],silk:{softness:.68,billow:.91,spine:[[547,394],[565,468],[612,519],[687,542],[756,522],[831,520],[912,556],[977,627],[988,686],[942,727],[858,715],[792,725],[729,786],[667,832],[575,807]]},path:`M532 390 L561 381 Q590 456 632 501 Q677 541 736 504
      C823 472 876 535 957 553 C1068 591 1041 759 928 760
      Q804 708 752 810 C679 890 595 856 534 766
      C650 884 698 794 736 732 Q796 660 906 690
      Q967 676 890 562 C833 462 739 580 677 568 Q554 553 532 390Z
      M531 391 Q499 508 607 501 Q518 484 537 393Z`},{name:"hair behind nape",bone:"head",bounds:[445,167,788,419],silk:{softness:.39,billow:-1,spine:[[485,224],[513,297],[563,337],[629,353],[692,345],[761,317]]},path:`M459 216 Q484 159 554 178 Q514 253 555 287
      Q585 308 684 282 Q728 252 782 302 Q712 291 668 356
      Q633 383 575 370 Q625 394 722 352 Q656 413 580 390
      Q532 375 493 348 Q474 331 452 333 L452 296Z`},{name:"high lock",bone:"head",bounds:[502,0,1024,357],silk:{softness:.72,billow:-.94,spine:[[516,236],[598,326],[689,283],[765,282],[854,289],[912,247],[954,159],[1014,99]]},path:`M509 239 Q543 249 565 293 C614 329 655 217 743 262
      C810 299 869 227 904 203 Q911 174 939 144
      C921 93 928 48 1019 30 Q956 64 958 132 Q973 95 1023 101
      C962 108 980 179 933 215 C989 163 994 152 1023 145
      C968 164 983 266 912 298 C876 315 845 349 745 304
      Q664 283 627 342 Q532 353 509 239Z`},{name:"streaming lock",bone:"head",bounds:[535,0,1024,310],silk:{softness:.89,billow:1,spine:[[549,233],[629,265],[705,243],[791,224],[839,151],[898,116],[909,48],[974,15]]},path:`M545 252 C604 312 667 202 735 236 C792 262 795 129 881 139
      C929 141 941 154 945 185 C921 120 853 147 830 193
      C803 281 794 276 739 254 Q695 232 638 274 C605 294 555 285 545 252Z`},{name:"silver wisps",bone:"head",bounds:[573,0,1007,280],silk:{softness:.65,billow:.85,spine:[[575,252],[630,261],[679,238],[738,231],[802,173],[880,132],[907,74],[978,8]]},path:`M574 249 Q616 282 670 246 C705 222 743 263 769 206
      C792 139 849 121 904 137 Q783 130 763 230
      Q750 251 721 241 Q689 232 649 256 Q610 289 574 249Z
      M857 139 C931 84 856 21 978 8 C924 11 887 53 907 83
      Q914 130 873 140Z`},{name:"far sleeve",bone:"raised",bounds:[123,249,340,507],silk:{softness:.92,billow:-1,spine:[[276,277],[258,339],[258,383],[272,445],[317,481]]},path:`M255 276 L294 264 Q261 314 277 367 Q282 435 322 478
      L296 471 C248 423 236 399 255 328 Q222 385 145 419
      Q209 382 232 313Z`},{name:"sleeve pennant",bone:"raised",bounds:[112,242,321,444],silk:{softness:1,billow:.84,spine:[[276,278],[258,318],[224,377],[180,402],[126,438]]},path:`M269 272 L302 274 Q264 364 201 394 L117 442
      Q198 384 211 377 Q256 337 269 272Z`},{name:"lunar arm",bone:"spine",bounds:[207,36,399,375],joins:[["raised",(n,t)=>Q(698,624,n+t)],["highElbow",(n,t)=>Q(264,219,t)],["highPalm",(n,t)=>Q(153,123,t)]],path:`M388 344 Q363 332 330 312 L317 305 Q313 284 292 279 L280 263
      L265 247 Q259 237 256 211 L243 159 L247 148 L242 137
      Q248 134 241 129 L239 120 Q246 108 257 98 Q268 83 277 83
      L285 74 Q303 81 311 79 Q312 75 282 68 L271 67 L262 66
      Q249 68 242 78 L223 98
      Q218 105 218 129 L212 134 L216 146 L220 157 L218 197
      Q219 238 226 247 L250 284 L247 292 L255 301 L270 302
      L281 316 L290 315 Q312 350 341 365Z`},{name:"lifting finger",bone:"highIndex",bounds:[250,36,316,86],path:`M253 75 L262 66 L279 52 Q296 42 303 42 Q310 45 301 51
      Q286 56 274 68 L266 77Z`},{name:"folding thumb",bone:"highThumb",bounds:[257,63,315,94],path:"M265 81 L269 72 Q282 68 310 88 Q312 93 306 91 Q292 81 277 83Z"},{name:"bent leg",bone:"shin",bounds:[427,596,755,838],joins:[["slipper",(n,t)=>Q(591,646,n-.23*(t-675))]],path:`M435 774 Q519 711 594 667 L601 660 L614 658 Q620 643 623 633
      Q627 615 650 619 C684 635 703 588 751 607 L750 611
      Q722 624 697 650 L655 677 L641 684 L633 700 L620 700
      C578 724 514 808 451 826 L430 813Z`},{name:"ankle jewel",bone:"shin",pendant:[626,694],bounds:[614,686,649,776],path:"M620 686 L633 686 L631 706 L636 713 L630 720 L634 734 L632 742 L626 750 L632 759 Q635 766 628 771 Q620 766 624 752 L621 738 L624 723 L621 711Z"},{name:"supporting leg",bone:"root",bounds:[364,564,533,1306],joins:[["hip",(n,t)=>Q(1150,640,t)]],path:`M394 596 Q441 561 496 567 C525 618 503 680 494 723
      C483 783 474 826 492 881 Q507 935 497 994
      C492 1044 481 1092 481 1112 L491 1117 L486 1124 L493 1132
      L485 1146 C498 1154 504 1170 500 1186 C484 1209 474 1234 477 1258 L472 1282
      L463 1301 Q457 1306 453 1297 Q437 1272 439 1240 L434 1220
      Q429 1191 439 1145 L435 1133 L439 1126 L435 1116 L444 1112
      C439 1049 446 970 431 904 L425 859 Q422 843 412 790
      Q394 694 394 664Z`},{name:"torso",bone:"spine",bounds:[286,258,534,612],joins:[["hip",(n,t)=>Q(504,575,t)]],path:`M413 265 L462 258 L459 311 L466 335 Q477 332 489 343
      L478 370 L469 393 Q458 403 444 427 L424 449 Q407 475 428 489
      L473 521 Q433 568 367 608 L330 575 L329 533
      L316 490 L310 480 L307 457 L299 432 Q286 408 300 387
      L323 363 L348 343 L372 333 L400 322 L409 314Z`},{name:"waist and lapel",bone:"hip",bounds:[265,511,549,774],path:`M325 559 Q343 574 367 562 L404 553 Q434 507 469 518
      Q504 535 519 577 Q489 555 472 553 Q481 601 520 640
      Q532 673 509 705 L503 662 L470 606 L444 567
      Q425 627 395 675 L367 738 L345 713 L365 626
      Q331 672 290 714 L328 617 L322 602 L326 589 L313 583 L328 577Z
      M337 599 C286 650 266 640 271 693 L268 678 Q267 637 336 594Z
      M440 555 Q483 605 519 604 L515 611 Q474 611 439 562Z
      M439 558 Q470 623 514 623 L511 629 Q465 627 436 560Z
      M444 565 Q469 638 505 659 L503 664 Q464 644 438 568Z`},{name:"front sash",bone:"hip",bounds:[274,563,458,795],silk:{softness:.43,billow:.73,spine:[[442,576],[415,635],[369,688],[332,718],[283,775]]},path:`M438 566 L450 569 C429 693 368 679 311 748 L276 792
      Q325 708 362 684 C411 657 419 627 438 566Z`},{name:"belt drop",bone:"hip",pendant:[378,602],bounds:[362,595,391,693],path:"M372 601 L382 599 385 622 381 643 386 657 378 681 375 676 376 650 371 644 374 621Z"},{name:"head",bone:"head",bounds:[388,111,675,327],path:`M414 302 L414 277 Q386 271 397 260 L403 254
      L400 248 L405 241 L410 239 Q402 226 412 226
      L416 227 L424 215 L419 211 L430 211 Q438 200 449 201
      Q454 177 485 186 L493 168 L489 158 L497 159 L504 143
      L509 165 Q557 87 597 151 Q612 171 600 203
      L631 182 L620 196 L644 188 L632 202 L649 200
      L603 216 Q630 238 671 206 Q655 234 613 232
      Q640 266 664 243 Q649 274 609 245 L601 260
      Q555 263 562 290 L525 297 L493 273 L477 274 L459 301 L448 298Z
      M501 183 Q557 94 594 154 Q604 171 595 200
      L578 199 L573 179 L585 167 L562 173 L577 142 L550 173 L525 175Z
      M611 218 Q642 231 657 218 Q635 239 611 222Z
      M592 237 Q630 257 644 255 Q616 258 592 237Z`},{name:"earring",bone:"head",pendant:[466,268],bounds:[451,262,483,321],path:"M462 264 L476 267 L470 282 L477 290 L469 301 L466 314 L458 306 L456 296 L457 286 L463 274Z"},{name:"hair jewels",bone:"head",pendant:[526,255],bounds:[504,246,574,377],path:`M511 256 L549 249 L551 271 L536 283 Q536 313 562 341 Q532 319 530 282
      L524 285 Q530 331 554 358 Q524 336 517 284 L514 298 L506 295 L514 309 L505 290Z`},{name:"reaching arm",bone:"spine",bounds:[426,329,900,510],joins:[["open",n=>Q(456,513,n)],["farElbow",n=>Q(618,672,n)],["farPalm",n=>Q(753,792,n)]],path:`M432 351 Q473 321 522 361 L534 365 L547 363 L554 369
      L573 373 L590 386 Q619 404 656 402 L735 421
      L748 418 L755 424 L769 427 L778 424 L785 429
      Q824 435 841 447 L846 460 L833 474 L804 460
      L789 449 L777 453 L766 448 L751 448 L744 453 L729 446
      Q650 446 628 436 L579 424 L572 431 L554 418 L546 427 L528 412
      L515 405 Q490 391 476 394 Q465 397 446 420 L436 397Z`},{name:"catching fingers",bone:"farFingers",bounds:[807,433,878,510],path:`M819 456 L839 444 L848 455 L860 474 Q867 480 870 499
      Q869 505 865 500 L855 482 L841 468 L834 465 L845 488
      Q846 495 840 492 L829 476 L816 467Z`},{name:"catching index",bone:"farIndex",bounds:[809,432,900,485],path:"M819 444 Q827 440 841 447 L868 460 L890 471 L888 475 Q879 475 851 463 L823 456Z"},{name:"gold cuff",bone:"open",bounds:[509,354,632,514],silk:{softness:.7,billow:-.45,spine:[[547,389],[560,436],[577,473],[615,502]]},path:`M515 371 L536 364 L560 370 L574 367 L587 383 L595 383 L575 410
      Q578 459 629 512 Q572 493 545 417 L532 402 L522 415 L516 405Z`},{name:"upper bracelet",bone:"highElbow",pendant:[215,146],bounds:[199,128,238,244],path:`M212 133 L227 134 L226 148 L219 155 L217 172 L219 193 L216 201 L221 215
      L216 230 Q213 247 209 230 L210 215 L213 201 L211 195 L214 167 L205 192
      L201 186 L210 159 L207 151Z`},{name:"long tassel",bone:"raised",pendant:[306,304],bounds:[263,289,324,515],path:`M301 293 L318 296 L305 312 Q289 339 283 368 L277 453
      L281 468 L276 484 L279 499 L273 508 L267 500 L271 485
      L268 472 L273 454 L279 366 Q282 347 301 293Z`},{name:"jade bracelet",bone:"farElbow",pendant:[740,444],bounds:[715,418,762,498],path:`M744 421 L759 425 L749 450 L744 456 L746 464 L743 472 L748 481
      L742 492 L736 484 L740 473 L737 463 L741 451 L733 450 L728 472 L720 472
      L722 458 L731 447 L728 440Z`}],D=60,U=w*D;function u2(){const n=Array.from({length:U},(r,o)=>_(o/D)),t=n.map(r=>r.wind),l=new Map;for(const r of W){if(!r.silk&&!r.pendant)continue;const o=r.silk?n2(r.silk.spine,r.silk.softness,r.silk.billow,D,106):t2(r.pendant,Math.max(25,r.bounds[3]-r.pendant[1]),D,5200,n[U-2].frames[r.bone],n[U-1].frames[r.bone]),s=[];for(let f=0;f<U*2;f++){const c=f%U,b=o(n[c].frames[r.bone],c,t);f>=U&&s.push(b)}l.set(r,s)}return l}let d2;function b2(){return d2??(d2=u2())}const N=Object.keys(_(0).frames),S=8;function p2(n,t){const l=document.createElement("canvas");l.width=2048;const r=new Map,o=a=>a.bounds[3]-a.bounds[1]+2*S;let s=80,f=0,c=80;for(const a of[...W].sort((p,e)=>o(e)-o(p))){const p=a.bounds[2]-a.bounds[0]+2*S;s+p>l.width&&(f+=c,c=s=0),r.set(a,[s+S-a.bounds[0],f+S-a.bounds[1]]),s+=p,c=Math.max(c,o(a))}l.height=f+c;const b=l.getContext("2d");b.drawImage(n,288,24,80,80,0,0,80,80);for(const[a,p]of r){b.save(),b.translate(...p);const[e,m,d,L]=a.bounds;b.beginPath(),b.rect(e,m,d-e,L-m),b.clip(),b.clip(new Path2D(a.path),"evenodd");const u=a.lining??1;b.drawImage(a.lining?t:n,0,550*(1-u),1024,1536*u),b.restore()}return{sheet:l,slots:r}}function h2(n,t,l,r){if(n.silk){const s=n.silk.spine;let f=1/0,c=0,b=0;for(let a=1;a<s.length;a++){const[p,e]=s[a-1],[m,d]=s[a],L=m-p,u=d-e,i=Math.max(0,Math.min(1,((l-p)*L+(r-e)*u)/(L*L+u*u))),h=(l-p-L*i)**2+(r-e-u*i)**2;h<f&&(f=h,c=a-1,b=i)}return[t+c,t+c+1,b]}if(n.pendant)return[t,t,0];let o=N.indexOf(n.bone);for(const[s,f]of n.joins??[]){const c=f(l,r);if(c>=1)o=N.indexOf(s);else if(c>0)return[o,N.indexOf(s),c]}return[o,o,0]}function m2(n,t){var m;const{sheet:l,slots:r}=p2(n,t),o=b2(),s=[],f=[];let c=N.length;for(const d of W){const[L,u,i,h]=d.bounds,[v,g]=r.get(d),x=d.silk?9:d.joins?8:200,M=Math.ceil((i-L+4)/x),F=Math.ceil((h-u+4)/x);for(let y=0;y<=F;y++)for(let A=0;A<=M;A++){const C=s.length/7,k=E(L-2,i+2,A/M),Z=E(u-2,h+2,y/F);s.push(k,Z,(k+v)/l.width,(Z+g)/l.height,...h2(d,c,k,Z)),y&&A&&f.push(C-M-2,C-1,C,C-M-2,C,C-M-1)}c+=((m=o.get(d))==null?void 0:m[0].length)??0}if(s.length/7>=65536)throw new Error("Portrait mesh needs 32-bit indices");const b=new Float32Array(c*12);let a=0;function p(d,L=d,u=0){for(let i=0;i<3;i++)b[a+i]=E(d.x[i],L.x[i],u),b[a+4+i]=E(d.y[i],L.y[i],u),b[a+8+i]=E(d.origin[i],L.origin[i],u);a+=12}function e(d,L){a=0,N.forEach(h=>p(L[h]));const u=(d%w+w)%w*D,i=Math.floor(u);for(const h of o.values()){const v=h[i],g=h[(i+1)%h.length];for(let x=0;x<v.length;x++)p(v[x],g[x],u-i)}return b}return{sheet:l,joints:c,pose:e,vertices:new Float32Array(s),elements:new Uint16Array(f)}}const Q2=`#version 300 es
  in vec2 grid;
  out vec2 uv;
  void main() {
    uv = grid;
    gl_Position = vec4(grid*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  }`,v2=`#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D layer;
  out vec4 result;
  void main() {
    result = texture(layer,uv);
  }`,g2=n=>`#version 300 es
  layout(location=0) in vec2 local;
  layout(location=1) in vec2 coord;
  layout(location=2) in vec3 blend;
  layout(std140) uniform Bones { mat3 rig[${n}]; };
  out vec2 uv, pos;
  out float light;
  void main() {
    mat3 a = rig[int(blend.x)], b = rig[int(blend.y)];
    mat3 frame = a*(1.-blend.z) + b*blend.z;
    vec3 p = frame * vec3(local,1.);
    // Orthographic lens. Light follows the rotating cloth normals.
    pos = p.xy;
    uv = coord;
    vec3 n = normalize(cross(frame[0],frame[1]));
    light = clamp(.92 + .08*n.z + dot(n.xy,vec2(-.15,-.18)),.8,1.14);
    gl_Position = vec4(pos*vec2(1./512.,-1./768.)+vec2(-1.,1.),0.,1.);
  }`,x2=`#version 300 es
  precision highp float;
  in vec2 uv, pos;
  in float light;
  uniform vec2 orb;
  uniform sampler2D layer;
  out vec4 result;
  void main() {
    vec4 c = texture(layer,uv);
    vec2 d = (pos-orb)/112.;
    float bounce = exp(-dot(d,d));
    result = vec4(c.rgb*light + vec3(.19,.118,.038)*bounce*c.a,c.a);
  }`,w2=`#version 300 es
  in vec2 grid;
  out vec2 delta;
  uniform vec2 orb;
  void main() {
    delta=(grid-.5)*288.;
    gl_Position=vec4((orb+delta)*vec2(1./512.,-1./768.)+vec2(-1.,1.),0.,1.);
  }`,M2=`#version 300 es
  precision highp float;
  in vec2 delta;
  uniform float accent, clock;
  uniform sampler2D layer;
  out vec4 result;
  void main() {
    vec2 v = delta;
    float d = length(v);
    if (d>144.) discard;
    vec3 color = texture(layer,(v+40.)/vec2(textureSize(layer,0))).rgb;
    float a = 1.-smoothstep(23.,31.,d);
    vec3 glow = vec3(1.,.62,.16)*(.5*exp(-d*d/2048.) + .13*exp(-d*d/7400.));
    float angle = clock * 3.14159265 / 4.;
    float c = cos(angle), s = sin(angle);
    vec2 axis = abs(mat2(c,s,-s,c)*v);
    float ray = max(exp(-axis.x*.48-axis.y*.022),exp(-axis.y*.48-axis.x*.022));
    float ring = abs(d-36.-accent*14.);
    float halo = exp(-ring*ring*.44) * (.28+.20*cos(4.*atan(v.y,v.x)+angle));
    vec3 edge = vec3(1.,.73,.26) * (.88*ray+halo);
    result = vec4(color*a + glow*(.86+.54*accent)+edge,a);
  }`;async function R2(n,t=o2){const[l,r,o]=await Promise.all([t(n),t(n.replace(/\.webp$/,"-sky.webp")),t(n.replace(/\.webp$/,"-silk.webp"))]);return{image:l,title:"天镜司月",duration:w,mount:s=>C2(s,l,r,o)}}function C2(n,t,l,r){const{sheet:o,vertices:s,elements:f,joints:c,pose:b}=m2(t,r),a=f.length,p=s2(n),{gl:e,link:m,texture:d,surface:L,dispose:u}=p,i=f2(p);e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA);const h=m(Q2,v2),v=L(h,1,1,d(l)),g=m(g2(c),x2),x=d(o);o.width=o.height=0;const M=m(w2,M2),F=L(M,1,1,x),y=e.getUniformLocation(g,"orb"),A=e.getUniformLocation(M,"orb"),C=e.getUniformLocation(M,"clock"),k=e.getUniformLocation(M,"accent"),Z=e.createVertexArray();e.bindVertexArray(Z);const j=e.createBuffer(),I=e.createBuffer(),B=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,j),e.bufferData(e.ARRAY_BUFFER,s,e.STATIC_DRAW);for(let R=0;R<3;R++)e.enableVertexAttribArray(R),e.vertexAttribPointer(R,R===2?3:2,e.FLOAT,!1,28,R*8);e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,I),e.bufferData(e.ELEMENT_ARRAY_BUFFER,f,e.STATIC_DRAW),e.bindBuffer(e.UNIFORM_BUFFER,B),e.bufferData(e.UNIFORM_BUFFER,c*12*4,e.DYNAMIC_DRAW),e.uniformBlockBinding(g,e.getUniformBlockIndex(g,"Bones"),0),e.bindBufferBase(e.UNIFORM_BUFFER,0,B);function G(R,V=1/0){const P=r2(R,V),q=Q(.15,.8,V)-Q(.8,2.16,V),Y=_(P),[H,$]=X(P,Y);e.viewport(0,0,n.width,n.height),e.useProgram(h),v(0),i.behind(P),e.useProgram(g),e.uniform2f(y,H,$),e.bindVertexArray(Z),e.bindTexture(e.TEXTURE_2D,x),e.bindBuffer(e.UNIFORM_BUFFER,B),e.bufferSubData(e.UNIFORM_BUFFER,0,b(P,Y.frames)),e.drawElements(e.TRIANGLES,a,e.UNSIGNED_SHORT,0),i.front(P,Y,q),e.useProgram(M),e.uniform1f(C,P),e.uniform1f(k,q),e.uniform2f(A,H,$),F(0)}return{draw:G,dispose(){i.dispose(),e.deleteVertexArray(Z);for(const R of[j,I,B])e.deleteBuffer(R);u()}}}export{R2 as prepareMoon};
