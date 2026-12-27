import * as T from 'three';
import {group} from './shapes';

const cream = '#fff3df';
const honey = '#eb8537';
const soft = T.MathUtils.smoothstep;
const fur = new T.Color(cream);
const orange = new T.Color(honey);

export function puppy(parent, s) {
  const {sculpt,oval,line,mesh,shadow} = s;
  const dog = group(parent,0,0,-.13);
  dog.userData.action = 'pet';
  shadow(parent,0,-.08,1.48,1.35,.43);
  const chest = group(dog,0,.88,0);
  const head = group(dog,0,1.92,.11);
  const tail = group(dog,.27,.43,-.52);
  const tongue = group(head,0,-.376,.93);
  const eyes=[],ears=[];
  const coffee = new T.MeshStandardMaterial({color:'#341d1e',roughness:.46});
  const gloss = new T.MeshStandardMaterial({color:'#1a1217',roughness:.28});
  const gleam = new T.MeshBasicMaterial({color:'#fffef7'});

  sculpt(chest,[.78,.84,.7],v=>{
    v.x*=1-.17*v.y;
    return orange.clone().lerp(fur,soft(v.z,.42,.56));
  },64);

  // A broad lower face, creamy cheeks and the white blaze between the eyes.
  sculpt(head,[1.08,.9,.857],v=>{
    const {x,y,z}=v;
    v.x *= 1-.13*y;
    v.z *= 1-.05*y;
    const bib = 1-soft(y,-.33+Math.abs(x)*.16,-.28+Math.abs(x)*.16);
    const blaze = .105+.23*Math.pow(y-.42,2);
    const mark = 1-soft(Math.abs(x),blaze-.021,blaze+.02);
    const color = new T.Color('#d96e25').lerp(new T.Color('#ffab51'),.46+.41*y+.16*z);
    return color.lerp(fur,Math.max(bib,mark*soft(z,-.25,.2)));
  },128);

  for(const side of [-1,1]){
    const haunch=oval(dog,honey,side*.574,.412,-.155,.38,.428,.54);
    haunch.rotation.z=-side*.22;
    oval(dog,cream,side*.73,.16,.197,.239,.166,.32);
    const arm = sculpt(dog,[.237,.536,.256],v=>orange.clone().lerp(fur,1-soft(v.y,-.36,-.25)));
    arm.position.set(side*.386,.642,.523);
    arm.rotation.x=-.26;
    const paw = group(dog,side*.386,.204,.74);
    oval(paw,cream,0,0,0,.305,.222,.337);
    for(const toe of [-1,0,1]) oval(paw,cream,toe*.15,-.018,.17-Math.abs(toe)*.032,.125,.17,.197);
    shadow(parent,side*.386,.648,.46,.49,.37);
    shadow(parent,side*.764,.08,.495,.456,.31);

    // Slightly cupped ears with two rings of colour on the inside.
    const ear=group(head,side*.665,.37,-.074);
    const pinna=sculpt(ear,[.443,.695,.231],v=>{
      const {x,y,z} = v;
      v.x *= 1-.43*y;
      v.z = z-.47*soft(z,.53,1);
      const border=orange.clone().lerp(fur,soft(z,.46,.66));
      const inner=new T.Color('#df776b').lerp(new T.Color('#ffb4a0'),.53+.45*y);
      return border.lerp(inner,soft(z,.636,.71));
    },72);
    pinna.position.y=.36;
    ear.rotation.y=-side*.11;
    ears.push({node:ear,side});

    // The pupil, iris and catchlights sit in the same pivot as the eyelid.
    const eye = group(head,side*.444,.095,.756);
    eye.rotation.y=side*.31;
    eye.rotation.x=-.082;
    oval(eye,'#7c3a18',0,.011,-.01,.207,.224,.11);
    oval(eye,cream,0,0,0,.205,.207,.105);
    const iris = group(eye,-side*.021,.009,.035);
    oval(iris,coffee,0,0,0,.178,.192,.117);
    oval(iris,'#8f461f',0,-.026,.015,.162,.164,.115);
    oval(iris,gloss,0,.017,.047,.145,.151,.11);
    oval(iris,gleam,-.049,.086,.136,.043);
    oval(iris,gleam,.084,-.049,.125,.016);
    oval(head,'#ffe1ae',side*.49,.386,.63,.106,.048,.063).rotation.z=-side*.145;
    eyes.push({eye,iris,side});
    oval(head,'#fff0d9',side*.603,-.257,.565,.338,.24,.19);
    oval(head,'#ffb69b',side*.622,-.196,.749,.093,.045,.019).rotation.y=side*.27;
  }

  // Smile and tongue come forward from under two plump whisker pads.
  oval(head,'#4d2022',0,-.361,.786,.307,.25,.127);
  oval(tongue,'#ef7382',0,-.137,.02,.176,.193,.089).rotation.x=-.47;
  line(tongue,'#ce5568',[[0,-.103,.102],[0,-.158,.129],[0,-.215,.145]],.008);
  for (const side of [-1,1]) {
    line(head,coffee,[[side*.168,-.333,.872],[side*.32,-.321,.829],[side*.427,-.25,.775]],.029);
    oval(head,cream,side*.18,-.168,.797,.307,.218,.236).rotation.z=side*.205;
    for (const [x,y,z] of [[.25,-.19,1.027],[.317,-.167,1.013],[.31,-.235,.997]])
      oval(head,'#b67a5d',side*x,y,z,.016);
  }
  const nose = sculpt(head,[.223,.145,.151],v=>{
    v.x*=1+.25*v.y;
    return new T.Color('#24171a').lerp(new T.Color('#5f3932'),soft(v.y,-.1,1));
  });
  nose.position.set(0,-.031,1.012);
  for(const side of [-1,1]) oval(head,'#201319',side*.103,-.062,1.14,.043,.029,.015);
  oval(head,'#bd8d7d',-.049,.051,1.13,.046,.016,.009);

  // Soft tip and curved plume, with the pivot at the base of the tail.
  const plume = sculpt(tail,[.24,.622,.25],v=>{
    v.x-=.68*(v.y**2);
    v.x*=1+.17*v.y;
    return orange.clone().lerp(fur,soft(v.y,.285,.365));
  });
  plume.position.y=.55;
  tail.rotation.z=-1.14;
  bandana(chest,{oval,mesh,line});

  return {dog,head,chest,tail,tongue,eyes,ears};
}

function bandana(chest,{oval,mesh,line}){
  const green='#008e86';
  const scarf=group(chest,0,.276,.005);
  const ring=mesh(scarf,new T.TorusGeometry(.677,.097,14,60),green);
  ring.rotation.x=Math.PI*.5-.116;
  const bib=group(scarf,0,-.056,.704);
  bib.rotation.x=-.246;
  const pattern = new T.Shape();
  pattern.moveTo(-.454,0);
  pattern.quadraticCurveTo(0,-.144,.454,0);
  pattern.quadraticCurveTo(.425,-.076,.063,-.421);
  pattern.quadraticCurveTo(0,-.485,-.063,-.421);
  pattern.quadraticCurveTo(-.425,-.076,-.454,0);
  const cloth=new T.ExtrudeGeometry(pattern,{depth:.047,bevelThickness:.03,bevelSize:.026,bevelSegments:4});
  mesh(bib,cloth,green);
  line(bib,'#64cec2',[[-.349,-.106,.078],[0,-.424,.078],[.349,-.106,.078]],.007);
  const stitch=group(bib,0,-.25,.08);
  oval(stitch,cream,0,-.02,0,.066,.043,.012);
  for (const side of [-1,1]){
    oval(stitch,cream,side*.029,.062,0,.022,.031,.012);
    oval(stitch,cream,side*.077,.026,0,.022,.031,.012);
  }
  const knot = group(scarf,-.521,-.06,.546);
  oval(knot,green,0,0,0,.139,.12,.133);
  oval(knot,green,-.11,-.162,.03,.083,.185,.058).rotation.z=-.49;
  oval(knot,green,-.189,-.02,-.053,.189,.091,.063).rotation.z=.215;
}
