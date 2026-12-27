import * as T from 'three';
import {palette,group} from './shapes';
import {garden} from './garden';
import {puppy} from './puppy';

const clamp=(n)=>T.MathUtils.clamp(n,0,1);
const smooth=(value)=>T.MathUtils.smoothstep(value,0,1);
const restingHeight=.302;

export function buildStage(canvas, paused, onAction) {
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!context) throw new Error('WebGL 2 unavailable');
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-3,3,2,-2,.1,40);
  camera.position.set(0,5.55,13);
  camera.lookAt(0,1.19,0);
  scene.add(new T.HemisphereLight('#fff9ed','#fbdac4',1.82));
  const sun=new T.DirectionalLight('#fff1dd',2.21);
  sun.position.set(-3.8,7.21,4.8);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.009;
  sun.shadow.bias=-.00032;
  sun.shadow.radius=3;
  Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:16});
  sun.shadow.camera.updateProjectionMatrix();
  const rim=new T.DirectionalLight('#fff8da',2.34);
  rim.position.set(4,3,-4);
  scene.add(sun,rim);
  const root=group(scene);
  const s=palette();
  const pup=puppy(root,s);
  const yard=garden(root,s);

  let clock=0, last=0, frame=0, visible=false, disposed=false;
  let petAt=-10, waterAt=-10, throwAt=-10;
  let from=1.51, to=1.51, initialHeight=0, initialRoll=0;
  let lookX=0, lookY=0, yaw=0, yawGoal=0, drag=null;
  const ray=new T.Raycaster();
  const pointer=new T.Vector2();
  const events=new AbortController();
  function listen(name,handler){
    canvas.addEventListener(name,handler,{signal:events.signal});
  }
  function play(action) {
    if(action==='pet') petAt=paused?clock-.55:clock;
    if(action==='water') waterAt=clock;
    if(action==='toss') {
      from=yard.ball.position.x;
      initialHeight=yard.ball.position.y-restingHeight;
      initialRoll=yard.ball.rotation.z;
      to=-to;
      throwAt=clock;
    }
    if(paused){
      if(action==='toss') throwAt=clock-3;
      if(action==='water') waterAt=clock-2;
      draw(0);
    }
  }
  function position(event){
    const rect=canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
  }
  listen('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0) return;
    drag={x:event.clientX,y:event.clientY,start:yawGoal,id:event.pointerId};
    canvas.setPointerCapture(event.pointerId);
  });
  listen('pointermove',event=>{
    position(event);
    if(drag?.id===event.pointerId){
      yawGoal=drag.start+(event.clientX-drag.x)*5.2/canvas.clientWidth;
      if(paused){ yaw=yawGoal; draw(0); }
    }else if(!paused){
      lookX=pointer.x;
      lookY=pointer.y;
    }
  });
  function release(){ drag=null; lookX=lookY=0; }
  listen('pointercancel',release);
  listen('lostpointercapture',release);
  listen('pointerleave',()=>{lookX=lookY=0;});
  listen('pointerup',event=>{
    if(!drag || drag.id!==event.pointerId) return;
    if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6){
      position(event);
      ray.setFromCamera(pointer,camera);
      const [hit]=ray.intersectObjects([pup.dog,yard.ball,yard.bowl],true);
      let node=hit?.object;
      while(node && !node.userData.action) node=node.parent;
      if(node) onAction(node.userData.action);
    }
    release();
  });
  listen('keydown',event=>{
    if(!['ArrowRight','ArrowLeft','Home'].includes(event.key)) return;
    event.preventDefault();
    yawGoal=event.key==='Home'?0:yawGoal+(event.key==='ArrowRight'?1:-1)*Math.PI/8;
    if(paused){ yaw=yawGoal; draw(0); }
  });

  function props(){
    const {ball,ballShadow,water,ripple,drops,hearts}=yard;
    const tossTime=clock-throwAt;
    // Parabolic flights under constant gravity. At each impact a rubber ball
    // retains half its vertical speed, and friction gradually halts the roll.
    const gravity=12;
    const speed=6.18;
    let velocity=Math.sqrt(speed**2+2*gravity*initialHeight);
    const first=(speed+velocity)/gravity;
    let height=initialHeight+speed*tossTime-gravity*tossTime**2/2;
    let remaining=tossTime-first;
    if(remaining>=0){
      height=0;
      for(let i=0;i<4;i++){
        velocity*=.50;
        const duration=2*velocity/gravity;
        if(remaining<duration){
          height=velocity*remaining-gravity*remaining**2/2;
          break;
        }
        remaining-=duration;
      }
    }
    const progress=1-(1-clamp(tossTime/(first+1.11)))**1.57;
    ball.position.x=T.MathUtils.lerp(from,to,progress);
    ball.position.y=restingHeight+height;
    ball.rotation.z=initialRoll-(ball.position.x-from)/restingHeight;
    ballShadow.position.x=ball.position.x;
    ballShadow.material.opacity=.46/(1+height*3);
    ballShadow.scale.setScalar(.46+height*.185);
    const fillTime=clock-waterAt;
    water.position.y=.119+.149*smooth((fillTime-.34)/.97)*(1-smooth((fillTime-3.6)/6));
    ripple.visible=fillTime>.35 && fillTime<1.82;
    ripple.scale.setScalar(.2+((fillTime-.35)*2.6)%1);
    drops.forEach((drop,i)=>{
      const phase=(fillTime-i*.157)/.49;
      drop.visible=phase>=0 && phase<1;
      drop.position.set(-.27*(1-phase),1.21-phase**2,.072*Math.sin(i*3.67));
    });
    hearts.forEach((heart,i)=>{
      const rise=(clock-petAt-.23*i)/1.15;
      heart.visible=rise>0 && rise<1;
      heart.position.set((i===1?-.31:.29)+.12*Math.sin(rise*6+i),2.83+.62*rise,.42);
      heart.rotation.z=Math.sin(rise*5)*.28;
      heart.scale.setScalar(.1+Math.sin(rise*Math.PI)*.91);
    });
  }

  function pose(dt){
    const {eyes,ears,head,chest,tail,tongue}=pup;
    const joy=clock-petAt, fill=clock-waterAt, flight=clock-throwAt;
    const stroke=smooth(joy/.21)*(1-smooth((joy-1.48)/.39));
    const drink=smooth(fill/.42)*(1-smooth((fill-1.27)/.56));
    const follow=smooth(flight/.18)*(1-smooth((flight-1.86)/.4));
    const smile=stroke*Math.sin(joy*6);
    const breathing=Math.sin(2.5*clock);
    const excited=Math.max(stroke,follow);
    const targetX=follow*yard.ball.position.x*.33-.56*drink+lookX*.34;
    const targetY=follow*(yard.ball.position.y-1.7)*.28-.37*drink+lookY*.19+.16*stroke;
    head.position.y=1.917+.018*breathing+.045*smile+.07*excited*Math.abs(Math.sin(clock*6));
    head.rotation.y=T.MathUtils.damp(head.rotation.y,targetX,8.5,dt);
    head.rotation.x=T.MathUtils.damp(head.rotation.x,-.16-targetY,8.5,dt);
    head.rotation.z=.089+.049*Math.sin(clock*.96)+smile*.157;
    chest.scale.y=1+.015*breathing;
    tail.rotation.y=.032+.84*Math.sin(clock*5.1)+.28*excited*Math.sin(clock*15);
    tail.rotation.z=-1.079+.15*Math.cos(clock*5.1);
    tongue.rotation.x=.095*breathing+.19*smile;
    ears.forEach(({node,side})=>{
      node.rotation.z=-side*(.47+.033*Math.sin(clock*2.4)+.22*stroke+.11*excited*Math.sin(clock*11));
    });
    const blink=Math.max(stroke,1-clamp(Math.abs(clock%4.61-3.4)/.115));
    eyes.forEach(({eye,iris,side})=>{
      eye.scale.y=1-.922*blink;
      iris.position.x=-side*.021+.026*head.rotation.y;
      iris.position.y=.009-.02*(head.rotation.x+.16);
    });
  }
  function draw(dt){
    yaw=T.MathUtils.damp(yaw,yawGoal,13,dt);
    root.rotation.y=yaw;
    props();
    pose(dt);
    renderer.render(scene,camera);
  }
  function tick(now){
    if(disposed || !visible || paused) return;
    frame=requestAnimationFrame(tick);
    if(now-last<1000/46) return;
    const dt=last? Math.min((now-last)/1000,.1):0;
    last=now;
    clock+=dt;
    draw(dt);
  }
  function sync(){
    cancelAnimationFrame(frame);
    last=0;
    if(!disposed && visible && !paused) frame=requestAnimationFrame(tick);
  }
  function resize(){
    const {clientWidth:w, clientHeight:h}=canvas;
    if(!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,1400/w));
    renderer.setSize(w,h,false);
    const vertical=Math.max(4.53,5.89*h/w)/2;
    const side=vertical*w/h;
    Object.assign(camera,{left:-side,right:side,top:vertical,bottom:-vertical});
    camera.updateProjectionMatrix();
    draw(0);
  }
  const size=new ResizeObserver(resize);
  size.observe(canvas);
  const viewport=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting; sync();});
  viewport.observe(canvas);
  resize();
  return {
    play,
    setPaused(value){paused=value;sync();},
    destroy(){
      disposed=true;
      events.abort();
      sync();
      size.disconnect();
      viewport.disconnect();
      const resources=new Set();
      scene.traverse(node=>{
        if(node.isMesh){
          resources.add(node.geometry);
          resources.add(node.material);
          if(node.material.map) resources.add(node.material.map);
        }
      });
      resources.forEach(asset=>asset.dispose());
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
