/** A small WebGL globe. One quad, one shader: the sphere is ray-traced per pixel, so its edge is always sharp. No 3D library. */
export interface GlobeState { lon: number; lat: number; zoom: number }
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 res,rot;uniform float r,light;uniform vec3 atm;
void main(){vec2 q=v*res/min(res.x,res.y);float d=length(q);vec3 L=normalize(vec3(-.55,.5,.75));
 if(d<r){vec2 s=q/r;vec3 n=vec3(s,sqrt(max(0.,1.-dot(s,s))));float cy=cos(rot.y),sy=sin(rot.y);vec3 m=vec3(n.x,n.y*cy+n.z*sy,-n.y*sy+n.z*cy);
  float la=asin(clamp(m.y,-1.,1.)),lo=atan(m.x,m.z)+rot.x;vec2 uv=vec2(fract(lo/6.2831853+.5),.5-la/3.14159265);
  vec3 c=texture2D(t,uv).rgb;float dif=max(0.,dot(n,L));c*=mix(.62+.5*dif,.86+.2*dif,light);float rim=pow(1.-n.z,3.2);c=mix(c,atm,rim*mix(.62,.35,light));
  float a=smoothstep(r,r-3./min(res.x,res.y),d);c=mix(atm*.62,c,a);gl_FragColor=vec4(c,1.);}
 else{float g=exp(-(d-r)*mix(19.,26.,light))*mix(.46,.22,light)*(.55+.45*dot(normalize(vec3(q,.2)),L));g=max(0.,g);gl_FragColor=vec4(atm*g,g);}}`;
export class Globe {
  gl: WebGLRenderingContext; s: GlobeState = { lon: 60, lat: 18, zoom: 1 }; private u: Record<string, WebGLUniformLocation | null> = {}; private raf = 0; light = 0; atm = [0.32, 0.62, 1]; onframe?: () => void;
  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) throw new Error('WebGL is not available'); this.gl = gl;
    const mk = (k: number, src: string) => { const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); return s; };
    const p = gl.createProgram()!; gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['t', 'res', 'rot', 'r', 'light', 'atm']) this.u[n] = gl.getUniformLocation(p, n);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  }
  get radius() { return 0.84 * this.s.zoom; }
  texture(c: HTMLCanvasElement) { const g = this.gl; g.bindTexture(g.TEXTURE_2D, g.getParameter(g.TEXTURE_BINDING_2D)); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, c); this.draw(); }
  draw() { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(() => this.now()); }
  now() {
    const c = this.canvas, d = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = this.gl; g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.uniform2f(this.u.res, w, h); g.uniform2f(this.u.rot, (this.s.lon * Math.PI) / 180, (this.s.lat * Math.PI) / 180); g.uniform1f(this.u.r, this.radius); g.uniform1f(this.u.light, this.light); g.uniform3fv(this.u.atm, this.atm); g.drawArrays(g.TRIANGLES, 0, 3); this.onframe?.();
  }
  /** Longitude and latitude under a point of the canvas, or null beside the globe. */
  pick(x: number, y: number): [number, number] | null {
    const c = this.canvas, m = Math.min(c.clientWidth, c.clientHeight), qx = (2 * x - c.clientWidth) / m / this.radius, qy = (c.clientHeight - 2 * y) / m / this.radius, d = qx * qx + qy * qy; if (d >= 1) return null;
    const z = Math.sqrt(1 - d), a = (this.s.lat * Math.PI) / 180, my = qy * Math.cos(a) + z * Math.sin(a), mz = -qy * Math.sin(a) + z * Math.cos(a); let lon = (Math.atan2(qx, mz) * 180) / Math.PI + this.s.lon; lon = ((((lon + 180) % 360) + 360) % 360) - 180; return [lon, (Math.asin(Math.max(-1, Math.min(1, my))) * 180) / Math.PI];
  }
}
