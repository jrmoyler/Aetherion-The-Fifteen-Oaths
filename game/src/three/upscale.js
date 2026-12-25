// The last pass: the finished picture, drawn at the resolution the tier can afford, brought up to the canvas.
// Stretched by the browser, 1080 lines on a 1620-line window are mush. This looks at each output pixel's neighbourhood,
// finds the edge that runs through it and filters along that edge instead of across it, after the edge-adaptive kernel
// of AMD FidelityFX Super Resolution 1 (MIT). A contrast-aware sharpen follows, held inside what the four nearest
// source pixels contain, so it can neither ring nor invent sparkle. Twelve fetches; no pass when nothing is scaled.
export const Upscale = {
  uniforms: { tDiffuse: { value: null }, sharpness: { value: .55 } },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform float sharpness; varying vec2 vUv;
  float luma(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
  void edge(inout vec2 dir, inout float len, float w, float up, float left, float mid, float right, float down){
    float dx=right-left, dy=down-up;
    float lx=clamp(abs(dx)/max(max(abs(right-mid),abs(mid-left)),1e-4),0.,1.), ly=clamp(abs(dy)/max(max(abs(down-mid),abs(mid-up)),1e-4),0.,1.);
    dir+=vec2(dx,dy)*w; len+=(lx*lx+ly*ly)*w;
  }
  void main(){
    ivec2 size=textureSize(tDiffuse,0), top=size-1; vec2 p=vUv*vec2(size)-.5, base=floor(p), f=p-base; ivec2 at=ivec2(base);
    // A four by four block without its corners, rows from -1 to 2.
    vec3 c[16]; float l[16];
    for(int y=0;y<4;y++) for(int x=0;x<4;x++){ if((x==0||x==3)&&(y==0||y==3)) continue; int i=y*4+x; c[i]=texelFetch(tDiffuse,clamp(at+ivec2(x-1,y-1),ivec2(0),top),0).rgb; l[i]=luma(c[i]); }
    vec2 dir=vec2(0.); float len=0.;
    edge(dir,len,(1.-f.x)*(1.-f.y),l[1],l[4],l[5],l[6],l[9]);
    edge(dir,len,f.x*(1.-f.y),l[2],l[5],l[6],l[7],l[10]);
    edge(dir,len,(1.-f.x)*f.y,l[5],l[8],l[9],l[10],l[13]);
    edge(dir,len,f.x*f.y,l[6],l[9],l[10],l[11],l[14]);
    float d2=dot(dir,dir); dir=d2<1./32768.?vec2(1.,0.):dir*inversesqrt(d2); len=len*.5; len*=len;
    float stretch=1./max(abs(dir.x),abs(dir.y)); vec2 scale=vec2(1.+(stretch-1.)*len,1.-.5*len); float lobe=.5-.29*len, reach=1./lobe;
    vec3 sum=vec3(0.), wide=vec3(0.); float total=0.;
    for(int y=0;y<4;y++) for(int x=0;x<4;x++){ if((x==0||x==3)&&(y==0||y==3)) continue; int i=y*4+x;
      vec2 o=vec2(float(x-1),float(y-1))-f; o=vec2(dot(o,dir),dot(o,vec2(-dir.y,dir.x)))*scale; float r=min(dot(o,o),reach);
      float b=.4*r-1., a=lobe*r-1.; b=1.5625*b*b-.5625; float w=b*a*a; sum+=c[i]*w; total+=w; wide+=c[i]; }
    vec3 colour=sum/total; wide/=12.;
    vec3 low=min(min(c[5],c[6]),min(c[9],c[10])), high=max(max(c[5],c[6]),max(c[9],c[10]));
    // Strong edges are already crisp; it is the soft middle contrasts of cloth, stone and grass that scaling dulls.
    float contrast=luma(high)-luma(low); colour+=(colour-wide)*sharpness*(1.-smoothstep(.12,.5,contrast));
    vec3 slack=(high-low)*.12; gl_FragColor=vec4(clamp(colour,max(low-slack,0.),min(high+slack,1.)),1.);
  }`,
};
