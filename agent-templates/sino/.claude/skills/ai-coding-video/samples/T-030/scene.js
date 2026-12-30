// T-030 一次真实失败、两行补丁和四组复跑结果。按实跑 stdout/stderr 展示。
scene({
  id:'T-030',name:'代码运行与调试讲解',dur:15,still:8.33,dom:true,
  fonts:["700 28px 'JetBrains Mono'","900 62px 'Noto Sans SC'"],
  text:'订单均价调试空批次第行除以零在除法前拦截全部通过四组用例对应源码与运行结果',
  async init(){
    const [A,raw,src,patched]=await Promise.all([loadAssets(),loadText('run_log.json'),loadText('demo_calc.py'),loadText('demo_calc_fixed.py')]);
    const log=JSON.parse(raw);
    const node=(parent,css,txt='')=>el('div',{style:{cssText:css}},parent,txt);
    STAGE.style.cssText+=';font-family:"JetBrains Mono","Noto Sans SC",monospace;color:#e9f4ff;perspective:2400px';
    const bar=node(STAGE,'position:absolute;inset:'+(LAND?'217px 76px 144px':'315px 52px 178px')+';display:grid;gap:22px;'+(LAND?'grid-template-columns:1.42fr 1fr':'grid-template-rows:1fr 1fr'));
    function panel(label){
      const pane=node(bar,'display:flex;flex-direction:column;min-width:0;overflow:hidden;border-radius:25px;background:#101520;border:2px solid #46516c;box-shadow:0 28px 40px #070c225e');
      const header=node(pane,'height:77px;display:flex;gap:22px;align-items:center;background:#222938;padding:0 32px;font-size:26px');
      const tab=node(header,'color:#e6edf7;font-weight:700',label);
      const state=node(header,'margin-left:auto;font-weight:700;font-size:23px');
      const body=node(pane,'position:relative;display:flex;flex:1;flex-direction:column;justify-content:center;min-height:0');
      return {pane,state,body,tab};
    }
    const ed=panel('demo_calc.py'),tm=panel('>_  Terminal');
    const code=node(ed.body,'font-size:'+(LAND?27:25)+'px;white-space:pre;line-height:1.4;font-weight:700');
    const story=node(ed.body,'margin:29px 24px 0;position:relative;overflow:hidden;height:184px;flex-shrink:0;border-radius:15px;display:grid;align-items:center;grid-template-columns:1fr 54px 1fr 54px 1.18fr;padding:0 22px;text-align:center;font-weight:700;line-height:1.24');
    const out=node(tm.body,'margin:0 24px;white-space:pre-wrap;overflow-wrap:anywhere');
    const old=src.split('\n').slice(0,4),fixed=patched.split('\n').slice(0,6);
    const results=log.v2.stdout.trim().split('\n');
    // 从随片 Python 测试用例读取原价和件数，只解析用例中的 JSON 数组。
    const totals={};
    for(const [_,key,rows] of patched.matchAll(/\("(\w+)", (\[.*?\]), [\d.]+\)/g)){
      const orders=JSON.parse(rows);
      totals[key]=orders.reduce(([amt,qty],o)=>[amt+o.price*o.qty,qty+o.qty],[0,0]);
    }
    return {A,log,ed,tm,bar,code,story,out,old,fixed,results,totals};
  },
  draw(c,t,s){
    const {A,log,bar,code,story,ed,tm,out,old,fixed,results}=s;
    const pass=t>=6.2,edit=t>=4.35,err=t>=1.85&&!edit;
    const act=pass?3:edit?2:err?1:0;
    const color=['#86c4ff','#ff8272','#dbb1ff','#73f3ba'][act];
    const title=['空订单，均价怎么算？','第 4 行，除数为零','先判断，再做除法',t<6.61?'重新执行测试':'四组测试全部通过'][act];
    const mark=['01 / 04','02 / 04','03 / 04','04 / 04'][act];
    const bg=c.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,'#222e50');bg.addColorStop(.65,'#080e1f');bg.addColorStop(1,'#1d2a4a');
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    const glow=c.createRadialGradient(W*.83,0,0,W*.83,0,W*.69);
    glow.addColorStop(0,color+'42');glow.addColorStop(1,color+'00');
    c.fillStyle=glow;c.fillRect(0,0,W,H);
    for(let y=20;y<H;y+=35)for(let x=22;x<W;x+=35){
      c.fillStyle='#e4ebff14';c.fillRect(x,y,2,2)
    }
    const pad=LAND?78:54;
    c.fillStyle=color;c.font='700 27px "JetBrains Mono","Noto Sans SC"';
    c.fillText('PYTHON   /   订单均价   ·   '+mark,pad,LAND?69:99);
    c.fillStyle='#f4f7ff';c.font='900 '+(LAND?76:68)+'px "Noto Sans SC"';
    c.fillText(title,pad-3,LAND?168:213,LAND?1160:716);
    const reveal=pass?Math.ceil(results.length*inv(6.20,6.60,t)):0;
    const passed=Math.min(4,reveal);
    const x=W-pad-(LAND?102:96),y=LAND?115:156;
    c.beginPath();c.arc(x,y,74,0,TAU);c.fillStyle='#10192b';c.fill();
    c.strokeStyle='#ffffff42';c.lineWidth=9;c.stroke();
    c.strokeStyle=color;c.lineCap='round';c.beginPath();c.arc(x,y,74,-Math.PI/2,TAU*(pass?passed/4:(act+1)/4)-Math.PI/2);c.stroke();
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.font='700 43px "JetBrains Mono"';
    c.fillText(pass?passed+'/4':['avg','!','+2'][act],x,y);
    const cam=1-smooth(0,1,t);
    bar.style.transform='rotateX('+(cam*5)+'deg) rotateY('+(-cam*4)+'deg) scale('+(1-.063*cam+.008*Math.sin(t*1.1))+')';
    ed.tab.textContent=pass?'demo_calc_fixed.py':edit?'git diff · demo_calc.py':'demo_calc.py';
    ed.state.textContent=['计算函数','异常定位','插入补丁','已修复'][act];
    tm.state.textContent=pass?(reveal===5?'EXIT '+log.v2.returncode:'RUNNING'):t>2.8?'EXIT '+log.v1.returncode:'PYTHON 3';
    ed.state.style.color=color;tm.state.style.color=pass?color:t>2.8?'#ff8272':'#9ba9c0';
    ed.pane.style.borderColor=color+'99';tm.pane.style.borderColor=pass?color+'bb':err?'#e76e6499':'#485472';
    const escape=str=>str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const syntax=str=>escape(str).replace(/"[^"]+"|\b(def|return|for|in|if|sum|round|calc_avg_price|0\.0|0|2)\b/g,token=>{
      const col=token[0]==='"'?'#f0c897':/^(sum|round|calc)/.test(token)?'#83cdff':/^\d/.test(token)?'#8cdecf':'#d4a0ff';
      return '<span style="color:'+col+'">'+token+'</span>'
    });
    const lines=edit?fixed:old;
    const selected=pass&&t>=8.7&&t<13.5?Math.floor((t-8.7)/1.2):-1;
    const normal=selected===0||selected===1;
    code.innerHTML=lines.map((raw,i)=>{
      const add=edit&&(i===3||i===4),error=err&&i===3;
      const q=add?inv(i===3?4.43:5.24,i===3?5.24:5.97,t):1;
      const hot=error||add&&!normal||i===5&&normal||(!err&&!edit&&i===Math.floor(t*2));
      const light=add?'#62ffb9':color;
      const lineNo=add&&!pass?'+':i+1;
      const content=syntax(raw.slice(0,Math.floor(raw.length*q)))+(q>0&&q<1?'▌':'');
      return '<div style="box-sizing:border-box;padding:9px 7px;border-left:5px solid '+(hot?light:'transparent')+';background:'+(hot?light+'20':'transparent')+'"><span style="display:inline-block;text-align:center;width:53px;color:'+(hot?light:'#7d91b1')+'">'+lineNo+'</span>'+
        (error?content.replace('total_qty','<span style="text-decoration:underline wavy #ff7565;color:#ffb09f">total_qty</span>'):content)+'</div>';
    }).join('');
    const item=selected<0?2:selected;
    const result=results[item].match(/^PASS (\w+): avg=(.*)$/);
    const [amount,qty]=s.totals[result[1]];
    const guard=edit&&qty===0;
    const chain=[
      ['订单总额',amount],['商品数量',qty],
      [err?'除数不能为零':edit?(guard?'提前返回':'订单均价'):'订单均价',err?'异常':edit?result[2]:'?']
    ];
    story.style.background='linear-gradient(95deg,#1d2535,'+color+'24)';
    const elapsed=t-[0,1.85,4.35,6.2][act]-(selected<0?0:2.5+selected*1.2);
    const pulse=Math.min(1,elapsed/.63);
    const op=(symbol)=>'<span style="font-size:51px;color:'+color+'">'+symbol+'</span>';
    story.innerHTML=chain.map(([caption,value],i)=>{
      const scale=1+.12*Math.exp(-Math.pow((elapsed-.15*i-.16)/.124,2));
      const fg=i===2||(i===1&&qty===0)?color:'#edf3ff';
      const block='<div style="transform:scale('+scale+')"><div style="font-size:26px;color:#b9c4d7">'+caption+'</div>'+
        '<div style="margin-top:8px;font-size:65px;color:'+fg+'">'+value+'</div></div>';
      return (i===0?'':op(i===1?(guard?'│':'÷'):(guard||err?'→':'=')))+block;
    }).join('')+'<div style="position:absolute;left:0;bottom:0;width:'+pulse*100+'%;height:4px;background:'+color+'"></div>';
    const cmd=pass?log.v2.cmd:log.v1.cmd;
    let term='<div style="color:#97baff;font-size:'+(LAND?21:24)+'px;margin-bottom:15px">$ '+escape(cmd.slice(0,pass?cmd.length:Math.floor(inv(.1,1.35,t)*cmd.length)))+'</div>';
    out.style.fontSize=(pass?(LAND?28:33):(LAND?21:23))+'px';out.style.lineHeight=pass?'1.55':'1.45';
    if(pass){
      results.slice(0,reveal).forEach((r,i)=>{
        const hot=i===item||i===4;
        term+='<div style="background:'+(hot?'#174438':'#162331')+';color:'+(hot?'#87ffca':'#d5f1f7')+';margin:12px 0;padding:14px 17px;border-radius:11px;font-weight:700">'+escape(r)+'</div>';
      });
    }else if(t>=1.65){
      term+='<div style="color:#80eebf">'+escape(log.v1.stdout.trim())+'</div>';
      const tb=log.v1.stderr.trim().split('\n');
      term+=tb.slice(0,Math.ceil(tb.length*inv(1.86,2.73,t))).map(x=>'<div style="color:'+(x.includes('ZeroDivisionError')?'#ff806d;font-weight:700;margin-top:8px':'#ffbeb6')+'">'+escape(x)+'</div>').join('');
    }
    if(t>=2.78&&!pass){
      const fix=edit?'补丁  /  total_qty == 0':'ZeroDivisionError';
      term+='<div style="border-top:1px solid '+color+'55;color:'+color+';font-size:'+(LAND?40:46)+'px;font-weight:700;padding-top:17px;margin-top:24px">'+fix+'</div>';
    }
    out.innerHTML=term;
    const cue=cueAt(A,t);
    if(cue) caption(c,cue.text,{size:LAND?39:42,y:H-(LAND?44:61),maxW:W-95,bg:'#090d18cd'});
    c.fillStyle=color;c.fillRect(0,H-7,W*t/15,7);
  },
});
