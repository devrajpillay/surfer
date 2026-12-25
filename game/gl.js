// WebGL 2 renderer. All lighting is calculated in scene space.
let renderEye,
  software = false,
  gl,
  programs,
  ocean,
  lipMesh,
  quad,
  skyTex,
  noiseTex,
  assets,
  renderWidth = 0,
  resolution = 1,
  cameraMatrix,
  underwater;
const common = `#version 300 es
precision highp float;
precision highp int;
uniform mat4 vp,model;
uniform vec3 eye,person;
uniform float shadowPass;
uniform float clock,below,aspect,lens;
uniform vec3 tide;
uniform sampler2D noiseMap,skyMap;
const vec3 sun=vec3(.249,.114,-.96176);
float beach(vec2 p){
 return max(-9.,p.y*.087+min(p.y+2.,0.)*.36)+.036*sin(.55*p.x+.3*p.y)+.024*sin(1.5*p.x-.73*p.y);
}
`;
const lighting = `
vec3 horizon(vec3 ray){
 float angle=atan(ray.x,-ray.z)-.253;
 vec2 uv=vec2(.5+.487*sin(angle),1.-clamp(ray.y*1.6,0.,.995));
 vec3 col=texture(skyMap,clamp(uv,.002,.998)).rgb;
 col=mix(col,vec3(.34,.58,.82),smoothstep(.53,1.,ray.y));
 col=mix(col,vec3(.87,.58,.62),.68*(1.-smoothstep(-1.,1.,cos(angle)))*(1.-max(0.,ray.y)));
 float d=length(ray-sun);
 col+=vec3(1.,.62,.23)*(.057/(d+.046)+.13*exp(-4.*d));
 col+=vec3(.9,.93,.81)*(1.-smoothstep(.031,.033,d));
 return col;
}
vec3 seaFog(vec3 col,float dist,vec3 ray){
 vec3 fog=mix(vec3(.018,.155,.275),vec3(.032,.71,.74),clamp(.37+ray.y*.65,0.,1.));
 float rays=texture(noiseMap,vec2(atan(ray.x,-ray.z)*.15+ray.y*.055+clock*.009,.32)).a;
 float light=pow(max(0.,dot(ray,normalize(sun+vec3(0.,.39,0.)))),4.);
 fog+=vec3(.065,.25,.208)*light*(.55+rays);
 return mix(col*vec3(.57,.965,1.),fog,1.-exp(-dist*.072));
}
vec3 haze(vec3 col,float dist,vec3 ray){
 vec3 air=mix(vec3(.84,.61,.67),vec3(1.,.8,.55),pow(max(0.,dot(ray,sun)),6.));
 float fog=1.-exp(-max(0.,dist-18.)*.0024);
 return mix(col,air,fog);
}
float n(vec2 x){return texture(noiseMap,x).r;}
float layers(vec2 x){
 return n(x*.057)*.48+n(x*.13)*.28+n(x*.32)*.16+n(x*.82)*.08;
}
float caustic(vec2 p){
 vec2 q=p*.145;
 vec2 cr=texture(noiseMap,q*.32+clock*.029).gb-.5;
 return pow(max(0.,1.-5.*abs(n(q+cr*.45-clock*.028)-.5)),4.);
}
`;
const surfVertex = `
layout(location=0) in vec3 position;
out vec3 world,normals;
out float breaker;
uniform float seabed;
void main(){
 vec2 p=position.xz+person.xz;
 float x=p.x,z=p.y,t=clock*tide.y;
 float sh=smoothstep(-2.,24.,-z);
 float inner=.074*x+.025*z+.27*t;
 float a=.158*z-.92*t+.029*x+.47*sin(inner)+2.2;
 float b=.232*z-1.23*t-.095*x+.54*sin(.04*z+.13*t);
 float u=.048*z-.32*t-.047*x,v=.092*x+.17*t;
 float group=1.+.34*sin(u)+.19*sin(v);
 float f=cos(a),g=cos(b),h=.312*z+.23*x-1.74*t;
 float amplitude=mix(.16,tide.x,sh);
 float short1=.78*z-.42*x-2.18*t,short2=1.53*z+.51*x-2.54*t;
 float base=f+.29*(2.*f*f-1.)+.09*(4.*f*f*f-3.*f);
 float height=tide.z+amplitude*(base*group+.31*g+.13*sin(h))+.058*sin(short1)+.032*sin(short2);
 vec2 grad=amplitude*((-sin(a)*(.73+1.16*f+1.08*f*f))*group*(vec2(.029,.158)+.47*cos(inner)*vec2(.074,.025))+
 base*(.34*cos(u)*vec2(-.047,.048)+vec2(.01748*cos(v),0.))-.31*sin(b)*vec2(-.095,.232+.0216*cos(.04*z+.13*t))+.13*cos(h)*vec2(.23,.312))
 +.058*cos(short1)*vec2(-.42,.78)+.032*cos(short2)*vec2(.51,1.53);
 normals=normalize(vec3(-grad.x,1.,-grad.y));
 breaker=f+.19*(group-1.)+.063*g+.06*sin(a);
 if(seabed>.5)height=beach(p);
 world=vec3(p.x,height,p.y);
 gl_Position=vp*vec4(world,1.);
}
`;
const barrelVertex = `
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float foam;
out vec3 world,normals;
out float breaker;
void main(){
 world=position; normals=normal; breaker=foam;
 gl_Position=vp*vec4(world,1.);
}
`;
const surfFragment = `
in vec3 world,normals;
in float breaker;
out vec4 outColor;
uniform float seabed;
void main(){
 vec3 beam=world-eye,ray=normalize(beam);
 vec2 p=world.xz;
 float dist=length(beam);
 float t=clock;
 vec3 col;
 vec2 shadow=p-person.xz;
 if(seabed>.5){
  float depth=tide.z-world.y;
  float grain=n(p*.48)*.45+n(p*2.3)*.32+n(4.25*p)*.23;
  float bands=layers(p*.16);grain+=.24*(texture(noiseMap,p*.59).a-.5);
  vec3 sand=mix(vec3(.46,.275,.25),vec3(1.,.76,.48),bands*.92+.35*grain);
  sand+=.10*(grain-.5)+.04*sin(.55*p.y+1.6*p.x+7.*bands);
  float wet=1.-smoothstep(.06,.94,-depth+bands*.25);
  vec3 ref=horizon(reflect(ray,vec3(.022*(grain-.5),1.,0.)));
  float glint=pow(max(0.,dot(reflect(ray,vec3(0.,1.,0.)),sun)),60.);
  col=mix(sand,sand*vec3(.51,.39,.45)+ref*(.24+.24*grain)+vec3(1.,.47,.24)*glint*grain,wet);
  col*=1.-.39*exp(-dot(shadow,shadow)*3.);
  if(below>.5){
   col=mix(vec3(.07,.28,.27),vec3(.38,.74,.61),bands+.12*grain);
   col+=vec3(.26,.5,.32)*caustic(p*.55);
   col=seaFog(col,dist,ray);
  }
 }else{
  float dep=world.y-beach(p);
  if(dep<-.015&&p.y>-3.)discard;
  vec2 wind=vec2(.17,.37)*t;
  vec2 drift=p+vec2(.11,.55)*t;
  vec2 rip=texture(noiseMap,(p-wind)*.125).gb-.5;
  vec2 ripple=rip*.16+(texture(noiseMap,(p+wind)*vec2(.38,.53)).gb-.5)*.084+
     (texture(noiseMap,(p-wind*1.38)*vec2(1.1,1.88)).gb-.5)*.071;
  vec3 N=normalize(normals+vec3(ripple.x,0.,ripple.y));

  vec3 R=reflect(ray,N);
  float incidence=clamp(dot(-ray,N),0.,1.);
  float fresnel=.035+.82*pow(1.-incidence,3.75);
  float depth=smoothstep(.05,1.85,dep);
  float through=smoothstep(-.6,1.6,(world.y-tide.z)/tide.x);
  float skyward=pow(max(0.,dot(R,sun)),18.);
  float sunDot=max(0.,dot(R,sun));
  float glitter=pow(sunDot,680.)*3.6+.8*pow(sunDot,135.)+.18*skyward;
  float pattern=layers(drift+rip*.28);
  vec3 teal=mix(vec3(.014,.115,.21),vec3(.025,.55,.59),.14+through*.6+pattern*.22+.11*N.z);
  teal+=vec3(.015,.30,.19)*through*through*smoothstep(-.08,.57,N.z);
  vec3 refl=horizon(vec3(R.x,abs(R.y)*.75,R.z));
  refl=mix(refl,vec3(.09,.31,.46),.46-.31*skyward);
  col=mix(mix(vec3(.39,.51,.46),teal,depth),refl,fresnel);
  col+=glitter*vec3(1.,.65,.29)+.046*through*pattern;
  col+=vec3(.023,.055,.043)*smoothstep(.55,.81,pattern)*smoothstep(.32,.78,through);
  float noise1=layers((p-vec2(-.38,1.9)*t)*1.82+rip*.19);
  float lace=n(p*.64-rip*.1-t*.077);
  float white=clamp(smoothstep(.84,1.1,breaker+(noise1-.5)*.46)*smoothstep(1.,8.,-p.y)+
    smoothstep(.70,.88,noise1)*.56+1.-smoothstep(.04,.58,dep+.62*(pattern-.48)),0.,1.);
  float grains=texture(noiseMap,p*.33-rip*.1-t*.034).a;
  float foam=smoothstep(.26,.77,white+.64*(noise1-.46)+.38*(lace-.49)+.31*(grains-.5));
  foam=max(foam,.33*smoothstep(.63,.83,pattern)*white);
  col=mix(col,vec3(.77,.88,.93)*(.67+.54*noise1)+vec3(.21,.05,.0)*skyward,foam);
  col*=1.-exp(-dot(shadow*vec2(1.8,.92),shadow*vec2(1.8,.92)))*.45*clamp(1.45-abs(person.y-world.y),0.,1.);
  if(below>.5){
   col=vec3(.04,.45,.59)+vec3(.39,.59,.43)*pow(max(0.,ray.y),1.4)*(.1+noise1)+foam*.21+glitter*.1;
   col=seaFog(col,dist*.6,ray);
  }
 }
 if(below<.5) col=haze(col,dist,ray);
 outColor=vec4(col,1.);
}
`;
const skyVS = `
layout(location=0) in vec3 position;
out vec3 dir;
void main(){
 gl_Position=vec4(position.xy,.99999,1.);
 dir=mat3(model)*vec3(position.x*aspect*lens,position.y*lens,-1.);
}`;
const skyFS = `
in vec3 dir;out vec4 outColor;
void main(){
 vec3 ray=normalize(dir);
 vec3 col=horizon(ray);
 if(below>.5)col=seaFog(col,100.,ray);
 outColor=vec4(col,1.);
}`;
const solidVS = `
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in vec4 ids;
layout(location=4) in vec4 weights;
out vec3 world,N,rgb,local;
out float cloth;
uniform mat4 bones[16];
uniform vec4 profile;
uniform int kind;
void main(){
 mat4 M=model;cloth=0.;
 if(kind==1){
  M*=bones[int(ids.x)]*weights.x+bones[int(ids.y)]*weights.y+bones[int(ids.z)]*weights.z+bones[int(ids.w)]*weights.w;
  if(ids.x==8.||ids.x==13.){
    float side=sign(position.x);
    vec3 wrist=vec3(side*.496,1.091,-.208);
    float along=dot(position-wrist,normalize(vec3(side*.046,-.081,-.123)));
    float hinge=smoothstep(-.023,.027,along);
    M=M*(1.-hinge)+(model*bones[side<0.?14:15])*hinge;
  }
  cloth=float(ids.x<6.5||ids.x==9.||ids.x==10.||ids.x==11.);
 }
 vec3 body=position;
 if(kind==1){
  float torso=smoothstep(.83,1.33,body.y)*(1.-smoothstep(1.4,1.54,body.y));
  float head=smoothstep(1.51,1.56,body.y);
  // Taper body differences at the wrists and ankles to retain contact.
  float fit=(1.-smoothstep(.22,.45,abs(body.x)))*smoothstep(.12,.5,body.y);
  body.x*=1.+fit*(profile.y-1.)*(.3+.7*torso+.37*head);
  body.z*=1.+fit*(profile.y-1.)*(.47+.59*torso-.43*head);
 }
 world=(M*vec4(body,1.)).xyz;
 N=mat3(M)*normal;rgb=color;local=position;
 if(shadowPass>.5){
  float height=max(0.,world.y-beach(world.xz));
  world.xz+=vec2(-.81,2.65)*height;
  world.y=beach(world.xz)+.021;
 }
 gl_Position=vp*vec4(world,1.);
}`;
const solidFS = `
in vec3 world,N,rgb,local;
in float cloth;
uniform int kind;
uniform bool lifeVest;
uniform vec4 profile;
uniform vec3 skinTone,trim;
out vec4 outColor;
void main(){
 if(shadowPass>.5){
  outColor=vec4(.46,.476,.624,1.);return;
 }
 vec3 beam=world-eye,ray=normalize(beam),normal=normalize(N);
 vec3 base=rgb;
 float shine=.15;
 float diffuse=max(dot(normal,sun),0.);
 float rim=pow(1.-abs(dot(normal,ray)),3.);
 if(kind==1){
  vec2 uv=(local.xy+local.z*vec2(.73,.38));
  float h=local.y;
  bool woman=profile.x>.5;
  float edge=abs(local.x);
  base=skinTone*(.91+.14*n(uv*5.)+.1*n(uv*.8));
  shine=.28;
  if(h>1.512 && local.z<-.083){
   float lips=length(vec2(local.x/.024,(h-1.588+.002*cos(113.*local.x))/.009));
   float jaw=1.-smoothstep(1.555+edge,1.577+edge,h);
   float stubble=max(jaw,1.-smoothstep(.007,.015,abs(h-1.602)+.16*edge));
   base*=1.-profile.z*stubble*(.56+.25*n(uv*71.));
   base=mix(base,base*vec3(1.03,.47,.54),(.65+.26*profile.x)*(1.-smoothstep(.62,1.12,lips)));
   if(h>1.67 && h<1.702 && edge>.013 && edge<.065 && abs(h-1.678-.004*sin(68.*edge))<.0042)base*=.24;
   if(profile.w>4.5&&h>1.608&&h<1.655)base*=1.-.31*smoothstep(.78,.87,n(uv*49.));
  }
  float hem=h+.009*sin(local.x*17.);
  if(cloth>.4 && hem>(woman?.691:.562) && h<(woman?1.054:1.04)){
    float band=hem+(woman?-.692:-.562)-edge*.157;
    base=vec3(.058,.074,.105)*(.85+.31*n(uv*6.));
    if((band>.02&&band<.061)||(band>.076&&band<.09)||edge>.223)base=trim;
    if(h>1.001)base*=.57;
    shine=.11;
  }
  // Opaque performance top with contrasting collar, side binding and back panel.
  float neck=1.415+.084*smoothstep(.022,.116,edge);
  if(woman && cloth>.28 && h>1.137 && h<neck && edge<.187){
   float seam=edge+.04*smoothstep(1.305,1.43,h);
   base=vec3(.043,.059,.094)*(.9+.24*n(uv*6.));
   float panel=h+.55*edge;
   if(seam>.144||neck-h<.017||h<1.163||abs(panel-1.325)<.013)base=trim;
   if(local.z>0.&&edge<.044&&abs(h-1.36-.54*edge)<.012)base=trim;
   if(h<1.146||seam>.184)base*=.46;
   shine=.24;
  }
  // Close-fitting life vest with side panels, straps and twin chevrons.
  if(lifeVest&&cloth>.4&&h>1.015&&h<1.49&&edge<.185&&
     h<1.43+min(.06,edge*.85)){
    float band=h-.52*edge;
    base=mix(vec3(.042,.057,.088),vec3(.125,.139,.167),smoothstep(.1,.155,edge));
    base*=.88+.2*n(uv*9.);
    if((band>1.21&&band<1.27)||(band>1.159&&band<1.184))base=vec3(1.,.637,.014);
    if(h<1.06||abs(h-1.118)<.015||edge<.009)base*=.43;
    shine=.26;
  }
  if(cloth<.4&&local.x<-.478&&local.y>1.084&&local.y<1.115)base=vec3(.045,.061,.073);
  base*=1.-.24*(1.-smoothstep(.002,.043,abs(h-1.527)))*(1.-smoothstep(.055,.098,edge));
 }else if(kind==2){
  float stripe=local.z+local.x*.77;
  float edge=abs(local.x);
  if((stripe>.43&&stripe<.57)||abs(local.x)<.004)base=vec3(.042,.053,.07);
  if(stripe>.6&&stripe<.73)base=trim;
  if(stripe>.76&&stripe<.79)base=vec3(.05,.06,.09);
  if(edge<.185&&local.z>.16&&local.z<.78&&local.y>.013){
    base=vec3(.064,.083,.102)*(.87+.15*sin(local.z*291.)*sin(local.x*330.));
  }
  shine=.63;
 }else if(kind==3)shine=.46;
 vec3 light=mix(vec3(.41,.32,.4),vec3(.89,.90,1.04),normal.y*.5+.5);
 light+=vec3(.21,.18,.155)*max(0.,dot(normal,normalize(vec3(-.68,.43,.41))));
 vec3 color=base*(light+vec3(1.,.58,.27)*diffuse*.99);
 float spec=pow(max(0.,dot(reflect(ray,normal),sun)),52.);
 color+=vec3(1.,.53,.22)*(shine*spec*3.+rim*(.16+.55*diffuse));
 color+=vec3(.52,.67,.97)*shine*pow(max(0.,reflect(ray,normal).y),6.)*.41;
 if(kind==7){
    vec3 mirror=reflect(ray,normal);
    color=mix(rgb*.24,vec3(.1,.13,.17)+.78*rgb,smoothstep(-.06,.45,mirror.y));
    color+=.52*horizon(mirror)*smoothstep(0.,.8,mirror.y);
 }
 if(kind==4)color=rgb;
 if(kind==6){
   // Louvered facades, concrete piers and windows.
   float a=world.x+world.z;
   vec2 pane=vec2(a*.43,world.y*.29);
   vec2 uv=fract(pane);
   float hash=n(floor(pane)*.192);
   vec3 glass=mix(vec3(.12,.155,.26),vec3(.73,.46,.49),.4*hash+.27*normal.x+.1);
   if(hash>.78)glass=vec3(1.,.68,.27)*hash;
   color=mix(color,glass,step(.11,uv.x)*step(.19,uv.y)*step(.01,world.y));
 }
 if(kind==5){
  vec2 p=world.xz;
  float tex=layers(p*1.32+clock*.26);
  float broken=n(.57*p+tex*.08-clock*.12);
  float foam=rgb.x*min(1.,rgb.y*(1.+broken*.73))*smoothstep(.28,.68,tex*.67+.33*broken);
  outColor=vec4(vec3(.84,.965,1.)*(.81+.35*tex),foam);return;
 }
 if(below>.5){
  color+=vec3(.04,.31,.34)*caustic(world.xz+world.xy);
  color=seaFog(color,length(beam),ray);
 }else color=haze(color,length(beam),ray);
 outColor=vec4(color,1.);
}
`;
const sprayVS = `
layout(location=0) in vec3 position;
layout(location=1) in vec3 info;
uniform float screen;
out vec2 attr;
void main(){
 gl_Position=vp*vec4(position,1.);
 gl_PointSize=clamp(info.x*screen/max(.1,gl_Position.w),1.,156.);
 attr=info.yz;
}`;
const sprayFS = `
in vec2 attr;
out vec4 outColor;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 float d=length(q);
 float alpha=(1.-smoothstep(.36,1.,d))*attr.x;
 vec3 col=vec3(.89,.95,1.);
 if(attr.y>.5){
   alpha*=.35+.65*texture(noiseMap,gl_PointCoord*.18).r;
 }else if(below>.5){
   col=vec3(.53,.96,1.);
   alpha*=.28+1.5*smoothstep(.42,.8,d);
 }
 outColor=vec4(col,alpha);
}`;
function program(v, f, lit = false) {
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, common + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const id = gl.createProgram();
  gl.attachShader(id, shader(gl.VERTEX_SHADER, v));
  gl.attachShader(id, shader(gl.FRAGMENT_SHADER, (lit ? lighting : "") + f));
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
  let u = {};
  for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(id, i).name.replace("[0]", "");
    u[name] = gl.getUniformLocation(id, name);
  }
  return { id, u };
}
function mesh(vertices, indices, layout = [3, 3, 3], stream = false) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  const stride = layout.reduce((a, b) => a + b, 0);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), stream ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  let off = 0;
  layout.forEach((s, i) => {
    if (s) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride * 4, off * 4);
    }
    off += s;
  });
  const count = indices ? indices.length : vertices.length / stride;
  if (indices) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return { vao, count, vbo, stride, indexed: !!indices };
}
function draw(m, mode = gl.TRIANGLES, update) {
  gl.bindVertexArray(m.vao);
  if (update) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(update), gl.DYNAMIC_DRAW);
    if (!m.indexed) m.count = update.length / m.stride;
  }
  if (m.indexed) gl.drawElements(mode, m.count, gl.UNSIGNED_INT, 0);
  else gl.drawArrays(mode, 0, m.count);
}
let active;
function use(program) {
  const c = conditions[tide],
    u = program.u;
  active = u;
  gl.useProgram(program.id);
  if (u.vp) gl.uniformMatrix4fv(u.vp, false, cameraMatrix);
  gl.uniform3fv(u.eye, renderEye);
  gl.uniform3f(u.person, P.x, P.y, P.z);
  gl.uniform1f(u.clock, P.time);
  gl.uniform1f(u.below, underwater ? 1 : 0);
  gl.uniform3f(u.tide, c.amp, c.rate, c.level);
  gl.uniform1i(u.noiseMap, 0);
  gl.uniform1i(u.skyMap, 1);
}
function solid(m, transform = identity, kind = 0, update) {
  gl.uniformMatrix4fv(active.model, false, transform);
  gl.uniform1i(active.kind, kind);
  draw(m, gl.TRIANGLES, update);
}
function seaGrid(radius) {
  const a = [],
    idx = [],
    step = 2 * radius + 1;
  function space(k) {
    let x = abs(k) / radius;
    return Math.sign(k) * (11 * x + 30 * x ** 3 + 630 * x ** 13);
  }
  for (let i = -radius; i <= radius; i++)
    for (let j = -radius; j <= radius; j++) {
      const n = a.length / 3;
      a.push(space(j), 0, space(i));
      if (i < radius && j < radius) idx.push(n, n + step, n + 1, n + 1, n + step, n + step + 1);
    }
  return mesh(a, idx, [3]);
}
function texture(unit, image) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  let tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (!image) {
    // Packed, tileable, band-limited random fields used for foam and normals.
    const N = 256,
      pixels = new Uint8Array(N * N * 4);
    for (let ch = 0; ch < 4; ch++) {
      const f = ch === 0 ? 32 : ch === 3 ? 128 : 16;
      let values = Array.from({ length: f * f }, random);
      const get = (x, y) => values[(x % f) + f * (y % f)];
      for (let i = 0; i < N; i++)
        for (let j = 0; j < N; j++) {
          let x = (j * f) / N,
            y = (i * f) / N,
            u = floor(x),
            v = floor(y),
            a = smooth(0, 1, x - u),
            b = smooth(0, 1, y - v);
          pixels[4 * (i * N + j) + ch] =
            255 * mix(mix(get(u, v), get(u + 1, v), a), mix(get(u, v + 1), get(u + 1, v + 1), a), b);
        }
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    for (let d of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, d, gl.CLAMP_TO_EDGE);
  }
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return tex;
}
const canvas = document.getElementById("world");
function initialize() {
  const probe = document.createElement("canvas").getContext("webgl2");
  if (probe) {
    const dbg = probe.getExtension("WEBGL_debug_renderer_info");
    software = !!dbg && /swiftshader|llvmpipe/i.test(probe.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
    probe.getExtension("WEBGL_lose_context")?.loseContext();
  }
  gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: !software,
    stencil: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  });
  if (!gl)
    throw Error(
      "This ride needs WebGL 2. Enable hardware acceleration or try a current Chrome, Safari or Firefox browser.",
    );
  programs = {
    water: program(surfVertex, surfFragment, true),
    barrel: program(barrelVertex, surfFragment.replace("vec3 R=reflect(ray,N);", "if(dot(N,-ray)<0.) N=-N; vec3 R=reflect(ray,N);"), true),
    sky: program(skyVS, skyFS, true),
    solid: program(solidVS, solidFS, true),
    spray: program(sprayVS, sprayFS),
  };
  skyTex = texture(1, document.getElementById("skyImage"));
  noiseTex = texture(0);
  quad = mesh([-1, -1, 0, 3, -1, 0, -1, 3, 0], null, [3]);
  ocean = seaGrid(software ? 48 : 112);
  const columns = 32, rows = 15, indices = [];
  for (let strip = 0; strip < 5; strip++) {
    const base = strip * (columns+1) * (rows+1);
    for (let i=0; i<columns; i++) for(let j=0; j<rows; j++) {
      const a=base+i*(rows+1)+j, b=a+rows+1;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  lipMesh = mesh(new Float32Array(5*(columns+1)*(rows+1)*7), indices, [3,3,1], true);
  if (software) resolution = min(1, 635 / innerWidth);
  assets = buildScene();
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}
function resize() {
  const width = max(1, canvas.clientWidth), height = max(1, canvas.clientHeight);
  const cap = coarse() ? 1150000 : 2350000;
  const r = min(devicePixelRatio || 1, coarse() ? 1.35 : 1.65, sqrt(cap / (width * height))) * resolution;
  canvas.width = max(1, round(width * r));
  canvas.height = max(1, round(height * r));
  gl.viewport(0, 0, canvas.width, canvas.height);
  renderWidth = width;
}
// Render several shoreward-travelling curling lips. The curve is evaluated from
// the same crest/profile used for barrel detection, not a screen-space effect.
function curlingWaves(p) {
  if (!tide || p.run || p.z > -19) return;
  const columns = 32, rows = 15, reach = 42;
  const base = round(waveFace(p.x, p.z, p.time).value / TAU) * TAU;
  const vertices = [];
  for (let offset = -2; offset <= 2; offset++) {
    const phase = base + offset * TAU;
    const grid = [];
    for (let i = 0; i <= columns; i++) {
      const x = p.x - reach + 2 * reach * i / columns;
      const z = crestAt(x, p.z + offset * TAU / 0.158, p.time, phase);
      const profile = barrelProfile(x, z, p.time);
      const stripe = [], swell = smooth(-15, -25, z) *
        // Blend both strip ends into the original sea.
        smooth(0, 3, i) * smooth(columns, columns-3, i);
      for (let j = 0; j <= rows; j++) {
        const u = j / rows, [wz, y] = barrelPoint(profile, u);
        stripe.push({pos: [x, mix(wave(x,wz,p.time)-0.06,y,swell), wz],
          foam: (-0.12 + 1.52 * smooth(0.68,1,u))*swell});
      }
      grid.push(stripe);
    }
    for (let i=0; i<=columns; i++) for (let j=0; j<=rows; j++) {
      const point=grid[i][j], a=grid[max(0,i-1)][j], b=grid[min(columns,i+1)][j],
        c=grid[i][max(0,j-1)], d=grid[i][min(rows,j+1)];
      vertices.push(...point.pos, ...norm(cross(sub(d.pos,c.pos),sub(b.pos,a.pos))), point.foam);
    }
  }
  use(programs.barrel);
  gl.uniform1f(active.seabed, 0);
  draw(lipMesh, gl.TRIANGLES, vertices);
}
function render() {
  if (!renderWidth) resize();
  const p = P,
    aspect = canvas.width / canvas.height;
  const fov =
    (frontView ? 0.865 : firstPerson ? 1.29 : 1.027) +
    min(0.34, max(0, 1.32 - aspect) * 0.32) +
    p.speed * 0.0044 +
    0.021 * p.boost +
    0.13 * smooth(0, 2.6, p.burst) -
    0.106 * p.under;
  let camera;
  if (frontView) {
    // Close tracking view from off the bow. Lift over approaching crests.
    const carried = 1 - smooth(0, 1, p.pop),
      yaw = p.heading + 0.43 - 0.91 * carried;
    const dist = p.ski ? 3.68 : 3.13;
    const x = p.x + dist * sin(yaw),
      z = p.z - dist * cos(yaw);
    const y = p.y + (p.ski ? 1.82 : 1.31) + 0.145 * p.pitch;
    let safe = max(y, wave(x, z) + 0.68);
    // Lift over any shorter crests between the bow camera and the rider.
    for (const f of [0.48, 0.72]) {
      const water = wave(mix(p.x, x, f), mix(p.z, z, f));
      safe = max(safe, p.y + 0.73 + (water - p.y - 0.58) / f);
    }
    renderEye = [x, mix(safe, y, smooth(0.08, 0.5, p.under)), z];
    camera = view(renderEye, [p.x, p.aim[1] - 0.13 * carried + 0.079 * p.pitch, p.z], -p.roll * 0.4);
  } else if (firstPerson) {
    const h = p.run
      ? 1.595 + 0.032 * sin(2 * p.phase)
      : p.ski
        ? 1.53
        : 1.292 - 0.16 * p.under - 0.067 * p.impact;
    const theta = p.heading;
    const g = p.run ? 0.21 : 0.32 - p.pitch * 0.55;
    const back = p.run ? 0.15 : p.ski ? 0.485 : 0.32;
    renderEye = [p.x - sin(theta) * back, p.y + h, p.z + cos(theta) * back];
    camera = view(renderEye, add(renderEye, [sin(theta), -g, -cos(theta)]), -0.46 * p.bank);
  } else {
    const shock = exp(-max(0, 2.7 - p.burst) * 7) * Number(p.burst > 0);
    renderEye = add(p.cam, [shock * 0.046 * sin(p.time * 74), 0.093 * shock * cos(p.time * 55), 0]);
    camera = view(renderEye, p.aim, p.roll);
  }
  cameraMatrix = mul(proj(fov, aspect), camera);
  underwater = renderEye[1] < wave(renderEye[0], renderEye[2]);
  gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  use(programs.water);
  gl.uniform1f(active.seabed, 0);
  draw(ocean);
  if (p.z > -10 || underwater || (frontView && p.z > -150)) {
    gl.uniform1f(active.seabed, 1);
    draw(ocean);
  }
  curlingWaves(p);
  use(programs.sky);
  gl.uniformMatrix4fv(active.model, false, transpose(camera));
  gl.uniform1f(active.lens, Math.tan(fov / 2));
  gl.uniform1f(active.aspect, aspect);
  gl.depthMask(false);
  draw(quad);
  gl.depthMask(true);
  use(programs.solid);

  environment();
  rider();
  if (p.run) {
    // One multiplicative shadow layer. Stencil prevents overlap darkening.
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 255);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    gl.depthMask(false);
    gl.uniform1f(active.shadowPass, 1);
    rider(true);
    solid(assets.town);
    gl.uniform1f(active.shadowPass, 0);
    gl.disable(gl.STENCIL_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  effects();
  gl.depthMask(true);
  gl.disable(gl.BLEND);
}
