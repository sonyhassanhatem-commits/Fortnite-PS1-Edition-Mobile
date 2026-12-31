import * as THREE from 'three';

export const ps1Uniforms = {
  uPs1SnapRes: { value: new THREE.Vector2(320, 240) },
  uJitterEnabled: { value: 1.0 },
  uAffineAmount: { value: 0.0 },
};

export function setPs1ShaderSettings(jitterEnabled: boolean, width: number, height: number): void {
  ps1Uniforms.uJitterEnabled.value = jitterEnabled ? 1.0 : 0.0;
  // Authentic subtle PS1 fixed-point vertex snapping when toggled ON
  const snapW = Math.max(200, Math.min(440, Math.round(width * 0.68)));
  const snapH = Math.max(150, Math.min(330, Math.round(height * 0.68)));
  ps1Uniforms.uPs1SnapRes.value.set(snapW, snapH);
}

/**
 * Patches a Three.js MeshLambertMaterial or MeshBasicMaterial with optional subtle PS1
 * vertex quantization while keeping textures crisp and free of trippy affine warping.
 */
export function applyPs1MaterialEffect<T extends THREE.Material>(
  mat: T,
  options: { affine?: boolean; jitterScale?: number } = {}
): T {
  const jitterScale = options.jitterScale ?? 1.0;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPs1SnapRes = ps1Uniforms.uPs1SnapRes;
    shader.uniforms.uJitterEnabled = ps1Uniforms.uJitterEnabled;

    shader.vertexShader =
      `uniform vec2 uPs1SnapRes;\nuniform float uJitterEnabled;\n` +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      if (uJitterEnabled > 0.5) {
        vec4 ps1Snapped = gl_Position;
        float wSafe = max(abs(ps1Snapped.w), 0.001) * sign(ps1Snapped.w == 0.0 ? 1.0 : ps1Snapped.w);
        vec3 ndc = ps1Snapped.xyz / wSafe;
        vec2 grid = uPs1SnapRes / ${jitterScale.toFixed(2)};
        ndc.x = floor(grid.x * ndc.x + 0.5) / grid.x;
        ndc.y = floor(grid.y * ndc.y + 0.5) / grid.y;
        ps1Snapped.xyz = ndc * wSafe;
        gl_Position = ps1Snapped;
      }
      `
    );
  };
  mat.customProgramCacheKey = () => `ps1_clean_${jitterScale}`;
  return mat;
}
