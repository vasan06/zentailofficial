import * as T from 'three';
import {group} from './shapes';

const turn = Math.PI*2;

export function garden(root, s){
  const {spun,oval,line,mesh,shadow} = s;
  const garden=group(root);
  const grass=spun(garden,'#adcf65',[[0,-.176],[2.61,-.176],[2.69,-.117],[2.701,-.09],[2.69,-.056],[2.652,-.018],[2.598,0],[0,0]]);
  grass.castShadow=false;
  spun(garden,'#d39050',[[0,-.361],[2.5,-.361],[2.585,-.329],[2.616,-.286],[2.63,-.141],[2.59,-.13],[0,-.13]]);
  spun(garden,'#f5c27d',[[2.62,-.269],[2.633,-.254],[2.637,-.22],[2.632,-.215],[2.621,-.206]]);
  shadow(root,0,0,3.16,2.98,.36,-.445);
  shadow(root,0,0,3.69,3.27,.12,-.445);
  // Small plantings around the edge leave the foreground clear for play.
  for(const [x,z,h,color] of [[-2.1,-.74,.61,'#fffdee'],[-1.92,-1.25,.38,'#ff997a'],[1.94,-.56,.56,'#fff7e4'],[2.25,-.04,.32,'#fffdf4'],[1.52,-1.56,.39,'#ffd575'],[-.78,-2.13,.37,'#fff7e4']]){
    const flower=group(garden,x,0,z);
    flower.rotation.z=-.14*x;
    oval(flower,'#60934e',0,h/2,0,.025,h/2,.021);
    const petals=group(flower,0,h,0);
    petals.rotation.x=-.44;
    petals.rotation.y=-.14*x;
    petals.scale.setScalar(.7+h*.52);
    for(let i=0;i<6;i++){
      const a=i*turn/6;
      oval(petals,color,.119*Math.sin(a),.119*Math.cos(a),0,.073,.111,.04).rotation.z=-a;
    }
    oval(petals,'#ffb031',0,0,.03,.088,.088,.061);
    for(const side of [-1,1]){
      oval(flower,'#548e45',side*.091,.122,0,.067,.163,.04).rotation.z=-side*.78;
    }
    shadow(garden,x,z,.36,.25,.21);
  }
  for(const [x,z] of [[-2.21,.26],[-2,1.16],[-1,-1.8],[2.21,.84],[.64,-2.27],[.7,1.954],[-.48,2.176],[1.19,-2.04],[-2.3,-.29]]){
    for(const i of [-1,0,1]) oval(garden,i===0?'#6a9a45':'#7eb148',x+i*.058,.077,z,.038,i===0?.124:.098,.032).rotation.z=-i*.58;
  }

  const bowl=group(root,-1.61,0,.407);
  bowl.userData.action='water';
  shadow(bowl,0,0,.695,.68,.49);
  spun(bowl,'#158b87',[[0,0],[.496,0],[.524,.016],[.524,.06],[.428,.293],[.421,.308],[.408,.32],[.366,.306],[.352,.281],[.334,.086],[0,.067]]);
  spun(bowl,'#ecf6d7',[[.436,.272],[.43,.307],[.416,.326],[.391,.335],[.368,.328],[.356,.31],[.352,.27]]);
  const water=mesh(bowl,new T.CylinderGeometry(.349,.336,.052,40),new T.MeshStandardMaterial({color:'#65ddef',roughness:.29}),0,.156,0);
  const ripple=mesh(water,new T.TorusGeometry(.259,.012,8,32),'#dcffff',0,.03,0);
  ripple.rotation.x=Math.PI*.5;
  const drops=Array.from({length:7},()=>oval(bowl,'#68cbe8',0,0,0,.061,.102,.061));
  const ball=group(root,1.51,.301,1.37);
  ball.userData.action='toss';
  const ballShadow=shadow(root,ball.position.x,ball.position.z,.48,.5,.42);
  oval(ball,'#ff6739',0,0,0,.302);
  const seam=Array.from({length:64},(_,i)=>{
    const a=i*turn/64;
    const phi=.73*Math.sin(2*a+.44);
    return [.302*Math.cos(a)*Math.cos(phi),.302*Math.sin(phi),.302*Math.sin(a)*Math.cos(phi)];
  });
  line(ball,'#fff5dd',seam,.015,true);
  ball.rotation.x=.39;
  const hearts=[];
  const heartShape=new T.Shape();
  heartShape.moveTo(0,-.103);
  heartShape.bezierCurveTo(-.252,.063,-.065,.167,0,.065);
  heartShape.bezierCurveTo(.065,.167,.252,.063,0,-.103);
  const charm=new T.ExtrudeGeometry(heartShape,{depth:.026,bevelSize:.013,bevelThickness:.017,bevelSegments:4});
  for(let i=0;i<3;i++) hearts.push(mesh(root,charm,'#ff5d53'));
  return {bowl,water,ripple,drops,ball,ballShadow,hearts};
}
