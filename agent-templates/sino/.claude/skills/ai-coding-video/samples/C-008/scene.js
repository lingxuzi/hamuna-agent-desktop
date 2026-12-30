// C-008 一笔画：不断笔画出山居、松林、牵手的人和风筝，按每段弧长跟拍，最后沿风筝线拉回整张画纸。
scene({
  id:'C-008', name:'一笔画', dur:6.5, still:6.1, fonts:["84px 'Ma Shan Zheng'"],text:'一笔到底山有风',
  init(){
    // 各段首尾相接，先采样再沿同一条折线作画，避免拐弯处忽快忽慢。
    const strokes=[
      'M14 585 Q64 579 107 583 L107 438 L211 348 L319 438 L83 438 L212 327 L253 362 L253 326 L277 326 L277 384 L341 438 L313 438 L313 584 L267 584 L267 476 L219 476 L219 584 L219 529 L145 529 L145 468 L191 468 L191 530 L168 530 L168 468 L168 501 L145 501 L145 529 L219 530 L219 584 Q299 582 355 586',
      'M355 586 L367 462 L321 488 L358 422 L331 439 L368 366 L348 376 L382 307 L410 377 L394 368 L434 436 L407 425 L448 489 L394 462 L407 586 L474 587 L484 492 L450 508 L478 451 L458 462 L497 387 L533 461 L516 454 L543 512 L507 491 L515 586 Q546 590 566 583',
      'M566 583 L597 504 L630 586 L597 504 L597 426 C539 416 564 347 606 363 C660 384 622 440 597 426 L556 487 L597 426 Q659 495 688 468 L729 433 C680 409 708 353 744 375 C782 392 771 430 729 433 L691 524 L765 524 L729 433 Q762 460 798 417 Q762 460 729 433 L765 524 L748 524 L761 585 L747 525 L708 525 L699 586 Q858 588 924 584',
      'M924 584 C1070 581 1078 492 967 524 Q1056 456 969 416 Q919 392 878 415 C927 462 970 311 853 340 Q867 288 815 258 L745 204 L791 148 L873 198 L815 258 L791 148 L815 258 L873 198 L745 204 Q677 196 638 149 Q615 129 590 156 Q563 115 543 136 Q519 150 487 109 C436 47 393 115 435 148 Q458 166 483 191 C506 154 558 115 517 89 Q486 77 487 109',
      'M487 109 C431 179 412 220 341 194 Q319 172 295 199 Q279 172 249 181 C223 183 227 129 197 131 C130 138 127 243 203 247 C289 249 311 129 222 104 C125 77 76 218 123 250 Q71 225 29 275'
    ];
    const pieces=strokes.map(d=>{
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);
      const len=path.getTotalLength();
      return Array.from({length:501},(_,j)=>{
        const {x,y}=path.getPointAtLength(j*len/500);
        return [x,LAND?y:y-293*(1-smooth(268,417,y))];
      });
    });
    return {pieces,paper:makePaper('#fff9ec',{grain:18,fiber:.6,blot:6,seed:8})};
  },
  draw(g,t,{pieces,paper}){
    g.drawImage(paper,0,0,W,H);
    const u=SHORT/1080,w=W/u,h=H/u,ink='#172e37',red='#d6452b';
    const focus=keyAt([[0,[124,535,2.44]],[1.08,[235,469,2.5]],[2.05,[424,440,2.13]],
      [3.33,[763,472,2.29]],[3.81,[897,445,1.88]],[4.25,[864,277,1.98]],[4.96,[485,159,1.95]],[5.62,LAND?[534,342,1.43]:[534,155,.925]],[6.5,LAND?[534,342,1.45]:[534,155,.94]]],t,x=>x*x*(3-2*x));
    let [x,y,k]=focus;
    if(!LAND){
      y-=293*(1-smooth(268,417,y))*(1-smooth(4.96,5.62,t));
      k*=1-.26*smooth(3.1,3.53,t)*(1-smooth(5.12,5.62,t));
    }
    g.save();g.scale(u,u);g.translate(w*.5,LAND?474:822);g.scale(k,k);g.translate(-x,-y);
    const times=[0,1.16,2.17,3.5,4.91,5.56];
    g.lineCap=g.lineJoin='round';
    const sun=smooth(5.05,5.55,t);
    g.fillStyle='#f3a15c';g.globalAlpha=.6*sun;
    g.beginPath();g.ellipse(196,LAND?176:-117,83,80,0,0,TAU);g.fill();g.globalAlpha=1;
    let tip=pieces[0][0];
    pieces.forEach((pts,i)=>{
      if(t<times[i])return;
      const p=inv(times[i],times[i+1],t);
      g.strokeStyle=ink;g.lineWidth=LAND?4.35:6.2;
      tip=drawPartial(g,pts,p)||pts[0];
    });
    if(t<5.64){
      g.save();g.translate(...tip);g.rotate(-.84);
      g.fillStyle='#1a2e3538';g.fill(new Path2D('M0 4 L45 0 H228 V22 H46Z'));
      g.fillStyle=ink;g.fill(new Path2D('M0 0 L42 -11 H212 V11 H42Z'));
      g.fillStyle='#e8bc7a';g.fill(new Path2D('M10 0 L43 -11 V11Z'));
      g.fillStyle=red;g.fillRect(44,-11,146,22);g.fillStyle='#ffae78';g.fillRect(44,-8,146,4);
      g.restore();
    }
    g.restore();g.save();g.scale(u,u);g.globalAlpha=smooth(5.32,5.76,t);
    g.font=(LAND?90:113)+"px 'Ma Shan Zheng'";g.fillStyle=ink;
    const ty=LAND?998:1565;
    textReveal(g,'一笔到底',w/2-32,ty,inv(5.31,5.8,t),'center');
    const a=smooth(5.8,6,t);g.globalAlpha=a;
    g.fillStyle=red;rr(g,w/2+(LAND?180:223),ty-79,55,89,7);g.fill();
    g.font="41px 'Ma Shan Zheng'";g.textAlign='center';g.fillStyle='#fff9ec';
    for(let i=0;i<2;i++)g.fillText('山风'[i],w/2+(LAND?207:250),ty-40+40*i);
    g.restore();
  }
});
