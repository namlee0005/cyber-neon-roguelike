import Phaser from "phaser";

const FRAG_SHADER = `
precision mediump float;

uniform sampler2D uMainSampler;
uniform float     uTime;
uniform vec2      uResolution;

varying vec2 outTexCoord;

void main(void) {
  vec2 uv = outTexCoord;

  // Chromatic aberration (RGB split)
  float shift = 0.0018;
  vec4 col;
  col.r = texture2D(uMainSampler, uv + vec2(shift, 0.0)).r;
  col.g = texture2D(uMainSampler, uv).g;
  col.b = texture2D(uMainSampler, uv - vec2(shift, 0.0)).b;
  col.a = 1.0;

  // CRT scanlines
  float line    = floor(uv.y * uResolution.y);
  float scanline = 1.0 - mod(line, 2.0) * 0.12;
  col.rgb *= scanline;

  // Vignette
  vec2  center  = uv - 0.5;
  float vignette = 1.0 - dot(center, center) * 1.5;
  col.rgb *= clamp(vignette, 0.0, 1.0);

  // Phosphor flicker
  float flicker = 0.97 + 0.03 * sin(uTime * 60.0);
  col.rgb *= flicker;

  // Bloom: simple 5-tap blur on bright pixels
  float blurSize = 1.5 / uResolution.x;
  vec4  bloom    = vec4(0.0);
  bloom += texture2D(uMainSampler, uv + vec2(-blurSize * 2.0, 0.0));
  bloom += texture2D(uMainSampler, uv + vec2(-blurSize,       0.0));
  bloom += texture2D(uMainSampler, uv);
  bloom += texture2D(uMainSampler, uv + vec2( blurSize,       0.0));
  bloom += texture2D(uMainSampler, uv + vec2( blurSize * 2.0, 0.0));
  bloom /= 5.0;
  // Only add bloom where pixels are bright (neon colors)
  float brightness = dot(bloom.rgb, vec3(0.299, 0.587, 0.114));
  col.rgb += bloom.rgb * clamp(brightness - 0.4, 0.0, 1.0) * 0.6;

  gl_FragColor = col;
}
`;

export class CRTPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  private elapsed = 0;

  constructor(game: Phaser.Game) {
    super({
      game,
      name: "CRTPipeline",
      fragShader: FRAG_SHADER,
    });
  }

  onPreRender(): void {
    this.elapsed += 0.016;
    this.set1f("uTime", this.elapsed);
    this.set2f("uResolution", this.renderer.width, this.renderer.height);
  }
}

export function registerFX(game: Phaser.Game): void {
  if (!(game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) {
    console.warn("CRT FX requires WebGL renderer — skipped (Canvas fallback active)");
    return;
  }
  game.renderer.pipelines.addPostPipeline("CRTPipeline", CRTPipeline);
}

export function applyFXToCamera(camera: Phaser.Cameras.Scene2D.Camera): void {
  camera.setPostPipeline("CRTPipeline");
}