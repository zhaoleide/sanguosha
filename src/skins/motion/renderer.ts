import { assetUrl } from '../../assets';
export interface Scene {
  draw: (seconds: number, elapsed?: number) => void;
  dispose: () => void;
}

export async function loadImage(src: string) {
  const image = new Image();
  image.src = assetUrl(src);
  await image.decode();
  return image;
}

export function renderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: false });
  if (!context) throw new Error('WebGL 2 unavailable');
  const gl = context;
  const cleanup: (() => void)[] = [];
  function link(vertex: string, fragment: string) {
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Link failed');
    cleanup.push(() => gl.deleteProgram(program));
    return program;
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  function texture(source: TexImageSource, repeat = false) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    cleanup.push(() => gl.deleteTexture(tex));
    return tex;
  }

  function surface(program: WebGLProgram, cols: number, rows: number, source: WebGLTexture) {
    const uniform = gl.getUniformLocation(program, 'layer');
    const points: number[] = [], indices: number[] = [];
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x <= cols; x++) {
        points.push(x / cols, y / rows);
        if (x && y) {
          const i = y * (cols + 1) + x;
          indices.push(i - cols - 2, i - 1, i, i - cols - 2, i, i - cols - 1);
        }
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const pos = gl.getAttribLocation(program, 'grid');
    const buffers = [gl.createBuffer(), gl.createBuffer()];
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    cleanup.push(() => {
      gl.deleteVertexArray(vao);
      buffers.forEach(buffer => gl.deleteBuffer(buffer));
    });
    return (layer: number) => {
      gl.uniform1i(uniform, layer);
      gl.bindVertexArray(vao);
      gl.bindTexture(gl.TEXTURE_2D, source);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    };
  }

  return { gl, link, texture, surface, dispose() {
    cleanup.forEach(fn => fn());
    // Every portrait owns its canvas. Retire the context on rapid skin changes.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } };
}
