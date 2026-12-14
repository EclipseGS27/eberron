import { MaterialPluginBase, type StandardMaterial, type UniformBuffer } from '@babylonjs/core';

type Surface = 'cloth' | 'grass' | 'crown' | 'flame';

export function windSurface(name: string, glowing: boolean): Surface | undefined {
  if (glowing) return name === 'tfire' || name === 'kbrazier' ? 'flame' : undefined;
  if (name === 'kbanner' || name === 'tbanner') return 'cloth';
  if (/^(tuft_|flowers_)/.test(name)) return 'grass';
  if (/^(tree_|pine_|bush_)/.test(name)) return 'crown';
  return undefined;
}

// All displacements are in world space, so rotated thin instances bend downwind together.
// The banner meshes have horizontal cloth rows. The crossbar, pole ends and base stay rigid.
const movement: Record<Surface, string> = {
  cloth: `
    float hem = clamp((windTop - position.y) / 1.8, 0., 1.);
    hem *= smoothstep(1.30, 1.56, position.y);
    float ripple = sin(7.0*hem - 5.2*windTime + windPhase + 1.4*position.x);
    worldPos.x += hem * (.20 + .21*gust + .12*ripple);
    worldPos.z += hem * (.19 + .24*ripple + .08*gust);
    worldPos.y += hem*hem * (.10 + .09*ripple);
  `,
  grass: `
    float tip = clamp(position.y * 2., 0., 1.);
    worldPos.xz += vec2(1., .42) * tip*tip * (.06 + .11*gust);
  `,
  crown: `
    float tip = smoothstep(.15, 4.3, position.y);
    worldPos.xz += vec2(1., .42) * tip * (.055 + .095*gust);
  `,
  flame: `
    float tip = smoothstep(windTop, windTop + .7, position.y);
    float lick = sin(11.*windTime + windPhase + 2.*position.x);
    worldPos.x += tip * (.10 + .08*gust + .07*lick);
    worldPos.y += tip * (.10*lick + .09*sin(windTime*17.+windPhase));
  `,
};

export class Wind extends MaterialPluginBase {
  constructor(mat: StandardMaterial, private surface: Surface, private time: () => number, private top: number) {
    super(mat, 'CrossingWind', 200, {}, true, true);
  }

  override getUniforms() {
    return {
      ubo: [{ name: 'windTime', size: 1, type: 'float' }, { name: 'windTop', size: 1, type: 'float' }],
      vertex: '#ifndef UNIFORMBUFFERS\nuniform float windTime;\nuniform float windTop;\n#endif',
    };
  }

  override bindForSubMesh(buffer: UniformBuffer) {
    buffer.updateFloat('windTime', this.time());
    buffer.updateFloat('windTop', this.top);
  }

  override getCustomCode(stage: string) {
    if (stage !== 'vertex') return null;
    return { CUSTOM_VERTEX_UPDATE_WORLDPOS: `
      float windPhase = dot(finalWorld[3].xz, vec2(.46, .21));
      float gust = .68*sin(windPhase - windTime*2.1) + .32*sin(1.9*windPhase - windTime*3.7);
      ${movement[this.surface]}
    ` };
  }
}
